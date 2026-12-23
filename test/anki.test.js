// Import from Anki: the two fixtures are small exports made by Anki itself (old and new format, made-up
// content). Broken and hostile files must end in an error with a reason: never a hang, never half an import.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

globalThis.fetch = async (url, o) => (o?.body ? { ok: true } : { ok: true, json: async () => ({ nodes: [], cards: [], items: [], reviews: [], settings: {}, meta: {} }) });
globalThis.BroadcastChannel = class { postMessage() {} };
const { openZip, crc32 } = await import('../public/js/zip.js');
const { openSqlite, columns } = await import('../public/js/sqlite.js');
const { zstd } = await import('../public/js/zstd.js');
const { readAnki, LIMITS } = await import('../public/js/ankiRead.js');
const { htmlToText, tokens, decodeEntities, escapeMarkup } = await import('../public/js/ankiHtml.js');
const { parseCloze, renderTemplate, convert, choose, build, importedCards, scheduleOf, difficultyFromEase, deckName, tagLine, imageType } = await import('../public/js/ankiImport.js');
const { render, plain } = await import('../public/js/markup.js');
const { cardFaces, clozes } = await import('../public/js/cards.js');
const S = await import('../public/js/store.js');
await S.load();

const fixture = (name) => fs.readFileSync(new URL('./fixtures/anki/' + name, import.meta.url));
const read = async (name) => { const data = await readAnki(new Blob([fixture(name)])); return { data, plan: await convert(data) }; };
const DAY = 864e5;

/** A ZIP built by hand: [name, bytes, { method, crc, size, flags }] */
function zipOf(files) {
  const parts = [], dir = [];
  let at = 0;
  for (const [name, bytes, o = {}] of files) {
    const raw = Buffer.from(bytes), method = o.method ?? 8, packed = method === 8 ? zlib.deflateRawSync(raw) : raw;
    const n = Buffer.from(name), local = Buffer.alloc(30), entry = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(o.flags || 0, 6); local.writeUInt16LE(method, 8); local.writeUInt16LE(n.length, 26);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(o.flags || 0, 8); entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(o.crc ?? crc32(raw), 16); entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(o.size ?? raw.length, 24);
    entry.writeUInt16LE(n.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(local, n, packed); dir.push(entry, n); at += 30 + n.length + packed.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(size, 12); end.writeUInt32LE(at, 16);
  return new Blob([...parts, ...dir, end]);
}
const code = (c) => (e) => e.code === c || assert.fail(`expected ${c}, got ${e.code || e.stack}`);

test('old and new export format give the same cards', async () => {
  const old = await read('old.apkg'), neu = await read('new.apkg');
  assert.equal(old.data.latest, false); assert.equal(neu.data.latest, true);
  const content = (p) => p.items.map((i) => [i.guid, i.deck, i.cardType, i.text, i.back, i.extra, i.ords]);
  assert.deepEqual(content(neu.plan), content(old.plan));
  assert.deepEqual(neu.plan.decks, old.plan.decks);
  assert.deepEqual(neu.plan.decks.map((d) => [d.name, d.cards]), [['Japanisch / Grammatik', 5], ['Japanisch / Vokabeln', 4], ['Japanisch / Vokabeln / Tiere', 3], ['Mathe', 7], ['Umlaute Äöü', 5]]);
  const png = await neu.data.readMedia(neu.plan.images[0]);
  assert.equal(imageType(png), 'image/png');
  assert.deepEqual(png, await old.data.readMedia(old.plan.images[0]));
});

test('the converted cards read like in Anki, and nothing in them becomes HTML', async () => {
  const { plan } = await read('new.apkg');
  const of = (start) => plan.items.find((i) => i.text.startsWith(start)) || assert.fail(start);
  assert.equal(of('犬').text, '犬 **(いぬ)**');
  assert.equal(of('Straße').cardType, 'both');
  assert.equal(of('Straße').back, 'street & road <x>');
  assert.match(render(of('Straße').back), /&lt;x&gt;/);
  const cloze = of('Die Hauptstadt');
  assert.equal(cloze.cardType, 'cloze');
  assert.equal(clozes(cloze.text).length, 2);
  for (const item of plan.items) {
    const card = item.cardType === 'cloze' ? { kind: 'c', key: clozes(item.text)[0].key } : { kind: 'f' };
    const faces = cardFaces(item, card);
    assert.ok(faces, item.text);
    assert.doesNotMatch(render(faces.front + faces.back), /<(script|img|iframe|style|a )/i);
  }
});

test('HTML becomes the app’s text; scripts and styles are dropped, markup signs stay as typed', () => {
  assert.equal(htmlToText('<style>a{}</style><b>fett</b> <i>schräg</i><br><ul><li>eins</li><li>zwei</li></ul><script>alert(1)</script>'), '**fett** *schräg*\n- eins\n- zwei');
  assert.equal(decodeEntities('&auml;&Uuml;&nbsp;&amp;amp; &#x6f22;&#23383; &unknown;'), 'äÜ\u00a0&amp; 漢字 &unknown;');
  for (const literal of ['**keine Fettschrift**', '2*3*4 und a*b*c', '[[kein Link]]', '#1 ==so== ~~so~~', '{{nicht}} $5 und $10', '![x](/files/0123456789abcdef01234567.png)']) {
    const out = render(htmlToText(literal));
    assert.doesNotMatch(out, /<(strong|b|i|em|mark|del|s|a|img|span class="cloze)[ >]/, literal);
    assert.equal(plain(htmlToText(literal)).replace(/\s+/g, ' '), literal.replace(/\s+/g, ' '));
  }
  assert.doesNotMatch(render(htmlToText('[harmlos](https://example.org)')), />harmlos<\/a>/, 'a typed link does not hide its address');
  assert.equal(escapeMarkup('ganz normal.'), 'ganz normal.');
  assert.match(htmlToText('\\(a^2\\) und [$]b[/$]'), /\$a\^2\$ und \$b\$/);
  assert.equal(htmlToText('<img src=x onerror=alert(1)>', { image: () => '[Bild]' }), '[Bild]');
});

test('only the app’s own stored pictures are shown', () => {
  assert.match(render('![a](/files/0123456789abcdef01234567.png)'), /<img class="md-img" src="\/files\/0123456789abcdef01234567\.png"/);
  for (const bad of ['![a](https://example.org/x.png)', '![a](/files/../server.token)', '![a](/files/0123456789abcdef01234567.svg)', '![a](javascript:alert(1))']) assert.doesNotMatch(render(bad), /<img/, bad);
  assert.doesNotMatch(render('![" onerror="x](/files/0123456789abcdef01234567.png)'), /onerror="x"/);
});

test('cloze fields and templates', () => {
  const [first] = parseCloze('{{c1::Australien::Land}}');
  assert.deepEqual([first.numbers, first.hint], [[1], 'Land']);
  const fields = { A: 'eins', Leer: '<br>', C: 'x {{c1::y}} {{c2::z}}' };
  const run = (tpl, ctx = {}) => renderTemplate(tpl, { field: (n) => fields[n], side: 'front', ...ctx });
  assert.equal(run('{{#A}}[{{A}}]{{/A}}{{^A}}nein{{/A}}{{#Leer}}nein{{/Leer}}{{^Leer}}leer{{/Leer}}{{Fehlt}}').html, '[eins]leer');
  assert.equal(run('{{type:A}}{{hint:A}}|{{text:A}}').html, '|eins');
  assert.deepEqual(run('{{hint:A}}').hints, ['A']);
  const cloze = run('{{cloze:C}}', { number: 2 }).html;
  assert.ok(cloze.includes('y') && !cloze.includes('z'), cloze);
  assert.equal(deckName('A::  B ::C'), 'A / B / C');
  assert.equal(tagLine(['a::b', 'c d']).startsWith('#a/b'), true);
});

test('learning progress is carried over, or everything starts new; suspended stays suspended', () => {
  const crt = 1_700_000_000_000, now = crt + 100 * DAY;
  const at = (c, progress = true) => scheduleOf(c, { crt, now, progress });
  const review = at({ type: 2, queue: 2, due: 130, ivl: 120, factor: 2500, reps: 9, lapses: 1, data: '{"s":8.2956,"d":1,"lrt":' + (now - DAY) / 1000 + '}' });
  assert.deepEqual([review.state, review.due, review.s, review.d, review.reps, review.lapses, review.last, review.known], ['review', crt + 130 * DAY, 8.2956, 1, 9, 1, now - DAY, true]);
  const sm2 = at({ type: 2, queue: 2, due: 130, ivl: 120, factor: 2500, reps: 9, lapses: 1, data: '' });
  assert.equal(sm2.s, 120); assert.ok(Math.abs(sm2.d - difficultyFromEase(2.5, 120)) < 0.001 && sm2.d > 1 && sm2.d < 10);
  assert.equal(at({ type: 1, queue: 1, due: now / 1000 + 600, ivl: 0, factor: 0, data: '' }).due, now + 600000);
  assert.equal(at({ type: 2, queue: 2, odid: 5, odue: 140, due: -100000, ivl: 3, factor: 2500, data: '' }).due, crt + 140 * DAY);
  assert.equal(at({ type: 2, queue: -1, due: 1, ivl: 3, data: '' }).suspended, true);
  const fresh = at({ type: 2, queue: -1, due: 130, ivl: 120, data: '' }, false);
  assert.deepEqual([fresh.state, fresh.reps, fresh.suspended, fresh.known], ['new', 0, true, undefined]);
  const wild = at({ type: 2, queue: 2, due: 1e15, ivl: 1e12, factor: -5, data: '{"d":1e99,"s":"x"}' });
  assert.ok(wild.due === now && wild.s <= 36500 && wild.d >= 1 && wild.d <= 10);
});

test('one undoable step, no duplicates the second time, own changes stay', async () => {
  const { data, plan } = await read('new.apkg');
  const all = new Set(plan.decks.map((d) => d.name));
  let n = 0;
  const run = () => {
    const pick = choose(plan, all, importedCards(S.nodes.values()));
    const decks = [...S.nodes.values()].filter((x) => x.kind === 'deck');
    const made = build(pick.items, { crt: data.crt, now: Date.now(), lastReview: data.lastReview, progress: true, images: new Map([[0, '/files/0123456789abcdef01234567.png']]), uid: () => 'u' + ++n, deckNodes: decks, posTop: 1, posIn: () => 1, color: () => 'blue' });
    S.addMany(made.nodes, made.cards);
    return { pick, made };
  };
  const first = run();
  assert.deepEqual([first.pick.cards, first.made.cards.length, first.made.decks.length, first.pick.skipped], [24, 24, 5, 0]);
  const size = [S.nodes.size, S.cards.size];
  const note = [...S.nodes.values()].find((x) => x.text?.startsWith('犬'));
  S.putNode(note.id, { back: 'mein eigener Text' });
  const second = run();
  assert.deepEqual([second.pick.cards, second.pick.skipped, second.made.nodes.length], [0, 24, 0]);
  assert.equal(S.nodes.get(note.id).back, 'mein eigener Text');
  assert.deepEqual([S.nodes.size, S.cards.size], size);
  assert.equal(S.reviews.length, 0, 'the history stays in Anki');
  S.undo(); S.undo(); // the own change, then the whole import
  assert.deepEqual([S.nodes.size, S.cards.size], [0, 0]);
});

test('ZIP: wrong, encrypted, oversized, altered and duplicate entries are refused', async () => {
  await assert.rejects(openZip(new Blob(['just text, no archive at all'])), code('notZip'));
  await assert.rejects(openZip(new Blob([fixture('old.apkg').subarray(0, 20000)])), code('damaged'));
  const zip = async (file, o) => openZip(zipOf([file]), o);
  await assert.rejects((await zip(['a', 'text', { flags: 1 }])).read('a', 100), code('encrypted'));
  await assert.rejects((await zip(['a', 'text', { method: 99 }])).read('a', 100), code('method'));
  await assert.rejects((await zip(['a', 'text', { crc: 1 }])).read('a', 100), code('damaged'));
  await assert.rejects((await zip(['a', 'x'.repeat(100000)])).read('a', 1000), code('tooBig'));
  await assert.rejects((await zip(['a', 'x'.repeat(100000), { size: 10 }])).read('a', 1000), (e) => ['tooBig', 'damaged'].includes(e.code));
  await assert.rejects(openZip(zipOf([['a', '1'], ['a', '2']])), code('damaged'));
  await assert.rejects(openZip(zipOf([['a', '1'], ['b', '2']]), { entries: 1 }), (e) => !!e.code);
});

test('wrong content: no collection, not a database, a newer format, limits', async () => {
  await assert.rejects(readAnki(zipOf([['readme.txt', 'hello']])), code('notAnki'));
  await assert.rejects(readAnki(zipOf([['collection.anki21', 'x'.repeat(5000)]])), code('damaged'));
  await assert.rejects(readAnki(zipOf([['meta', Buffer.from([8, 9])], ['collection.anki2', 'x']])), code('newer'));
  await assert.rejects(readAnki(new Blob([fixture('old.apkg')]), { limits: { ...LIMITS, file: 100 } }), code('tooBig'));
  await assert.rejects(readAnki(new Blob([fixture('old.apkg')]), { limits: { ...LIMITS, notes: 3 } }), code('tooMany'));
  await assert.rejects(readAnki(new Blob([fixture('new.apkg')]), { limits: { ...LIMITS, collection: 2000 } }), code('tooBig'));
  const stop = new AbortController(); stop.abort();
  await assert.rejects(readAnki(new Blob([fixture('old.apkg')]), { signal: stop.signal }), code('cancelled'));
});

test('Zstandard vectors from the reference implementation', () => {
  for (const [b64, sha] of [
    ['KLUv/SQUoQAAU3RhcGVsICBTdGFwZWzmvKLlrZckJ26F', '0c50774e82493e340745280d213de41a1c68e6184b06fcfc53b51b42915dfb10'],
    ['KLUv/WQ3Ad0EAAQDIMOcYnVuZwogS2FydGV7e2MxOjp4fX3mvKLlrZcgU3RhcGVsCiAKCgogICAKCgogM6iATa3pIERgnDsfEXRUKXBEpEg0NK0BWkxf9ej0qmFmhqk937GiRihDdFQjW1XVeXKAav3NGYg+fWs5/WDCQlxOOQpVJCWMQmrT0NVAiwklFxYVgLVJ20lxe1VQX9lqj8YiJz/cwUoKPprmoA==', 'c2b69085d9f7444f720e30832eacaa84a61913fa83b04e4ea9a5e6b7055c07fb'],
    ['KLUv/WQqAQUGAMQDe3tjMTo6eH19w5xidW5nS2FydGUgIAog5ryi5a2XU3RhcGVsICAKIAoKIAoKICAKCgoKCgoKIEthcnRlOiAwQgZZdqzArUAgA0kB1flJJQoMMLWAl4McHHDOgCePC0gO2mUiTB6wHzfOcXaz99hCg4UsPA4ADkABLo0zcQTOAZiB7Bwdx0m7w9A4YrPsEK+AzIHRAIIC6gFCDoUBswoQ9xhDEB8wMEA5QDusLYggMBBktCI9ZmIBlRgUmhShDiFMNq8=', '025d3e9ba1ee3f740be34934c355fbf975f0dbbac848b53cf412a27faf79d35a'],
  ]) assert.equal(crypto.createHash('sha256').update(zstd(Buffer.from(b64, 'base64'), 1e6)).digest('hex'), sha);
  assert.throws(() => zstd(Buffer.from('KLUv/SQUoQAAU3RhcGVsICBTdGFwZWzmvKLlrZckJ26F', 'base64'), 5), code('tooBig'));
});

test('damaged databases and compressed data end in an error with a reason, never in a hang', async () => {
  const whole = await (await openZip(new Blob([fixture('old.apkg')]))).read('collection.anki21', 1e7);
  const packed = await (await openZip(new Blob([fixture('new.apkg')]))).read('collection.anki21b', 1e7);
  let seed = 7;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const mutate = (bytes) => {
    const b = bytes.slice(0, random(4) ? bytes.length : random(bytes.length));
    for (let i = random(8) + 1; i && b.length; i--) b[random(b.length)] = random(256);
    return b;
  };
  const started = Date.now();
  for (let i = 0; i < 600; i++) {
    for (const run of [
      () => { const db = openSqlite(mutate(whole), { maxRows: 10000 }); for (const t of ['col', 'notes', 'cards', 'revlog']) if (db.has(t)) for (const row of db.rows(t)) assert.ok(row); },
      () => zstd(mutate(packed), 1e7),
    ]) try { run(); } catch (e) { assert.ok(['damaged', 'tooBig', 'tooMany', 'notAnki'].includes(e.code), `round ${i}: ${e.stack}`); }
  }
  assert.ok(Date.now() - started < 60000);
});

test('hostile templates and HTML stay quick', () => {
  const started = Date.now();
  for (const bad of ['<'.repeat(200000), '<!--'.repeat(50000), '<a b="'.repeat(30000), '{{c1::'.repeat(20000), '**'.repeat(20000), '['.repeat(100000), '<ul><li>'.repeat(20000), '&#'.repeat(50000), '$'.repeat(50000), '\\('.repeat(30000)]) {
    htmlToText(bad); tokens(bad); parseCloze(bad);
    renderTemplate(bad, { field: () => bad.slice(0, 1000), side: 'front' });
  }
  assert.ok(Date.now() - started < 30000, `${Date.now() - started} ms`);
});

test('column names of a table definition', () => {
  assert.deepEqual(columns('CREATE TABLE t (id integer primary key, "a b" text collate unicase, c blob)'), { order: ['id', 'a b', 'c'], rowid: 'id' });
  assert.deepEqual(columns('CREATE TABLE t (a text, b int, c blob, primary key (b, a)) without rowid'), { order: ['b', 'a', 'c'], rowid: null });
});
