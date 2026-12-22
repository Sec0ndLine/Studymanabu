// The Mini on the board: what it says, and that nothing private reaches a model.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
delete globalThis.BroadcastChannel; // an open channel would keep the test process alive
// Nothing is saved here: requests to the app itself stay open, otherwise they would be retried forever.
const send = globalThis.fetch;
globalThis.fetch = (url, o) => (String(url).startsWith('/') ? new Promise(() => {}) : send(url, o));
const S = await import('../public/js/store.js');
const P = await import('../public/js/petSpeech.js');
const { createAI } = await import('../ai.js');

const node = (id, v) => S.nodes.set(id, { id, parent: null, pos: 1, kind: 'text', text: id, ...v });
const item = (id, v) => S.items.set(id, { id, board: 'b', type: 'note', x: 0, y: 0, ...v });
node('b', { kind: 'board', text: 'Biologie' });
node('bp', { kind: 'board', text: 'GEHEIM Canvas', private: true });
node('n1', { parent: 'b', text: 'Das **Mitochondrium** erzeugt den Energieträger ATP in der Zelle.' });
node('n2', { parent: 'b', pos: 2, text: 'Warum haben Pflanzenzellen eine Zellwand?' });
node('n3', { parent: 'b', pos: 3, text: 'Osmose >> Diffusion durch eine Membran', card: true });
node('n4', { parent: 'b', pos: 4, text: 'GEHEIM mein Tagebuch von gestern Abend', private: true });
node('n5', { parent: 'b', pos: 5, text: 'GEHEIM Frage >> GEHEIM Antwort', card: true, private: true });
S.cards.set('n3:f', { id: 'n3:f', node: 'n3', kind: 'f', due: 0 });
S.cards.set('n5:f', { id: 'n5:f', node: 'n5', kind: 'f', due: 0 });
for (const i of [1, 2, 3, 4, 5]) item('i' + i, { node: 'n' + i });
const items = [...S.items.values()], lines = (o, n = 120) => Array.from({ length: n }, (_, i) => { let x = i * 7919 + 1; return P.nextLine({ boardId: 'b', items: items.slice(0, 3), random: () => (x = x * 48271 % 2147483647) / 2147483647, ...o }); });

test('It asks cards, hides words, repeats sentences and brings back own questions', () => {
  const all = lines();
  assert.deepEqual([...new Set(all.map((l) => l.kind))].sort(), ['echo', 'eigene', 'frage', 'luecke', 'puzzle']);
  for (const l of all) {
    assert.ok(l.text && !/\*\*|>>/.test(l.text), l.text);
    if (l.kind === 'luecke') { assert.ok(l.text.includes('_____') && !l.text.includes(l.answer)); }
    if (l.kind === 'echo') assert.ok(!/Osmose|Diffusion/.test(l.text), 'a card answer is not blurted out');
  }
  const card = all.find((l) => l.kind === 'frage' && l.text === 'Osmose');
  assert.equal(card.answer, 'Diffusion durch eine Membran');
});
test('Gaps prefer notes that are out of sight, but never private ones', () => {
  node('fern', { parent: 'b', pos: 9, text: 'Ribosomen bauen aus Aminosäuren neue Proteine.' });
  const others = [{ id: 'f', board: 'b', type: 'note', node: 'fern' }, items[3]];
  const gaps = lines({ others }).filter((l) => l.kind === 'luecke');
  assert.ok(gaps.length && gaps.every((l) => /Ribosomen|Aminosäuren|bauen|Proteine/.test(l.text) && !/GEHEIM/.test(l.text)));
  S.nodes.delete('fern');
});
test('It does not repeat itself while there is something new to say', () => {
  const said = [], first = Array.from({ length: 4 }, () => P.nextLine({ boardId: 'b', items: items.slice(0, 3), said })?.text);
  assert.equal(new Set(first).size, 4);
  assert.equal(P.nextLine({ boardId: 'leer', items: [] })?.kind === 'echo', false);
});
test('The request for the model holds nothing private and only goes to this computer', () => {
  const r = P.petRequest('b', items.map((i) => i.id), { name: 'Kiri', wild: true });
  assert.ok(/Mitochondrium/.test(r.messages[0].text) && !/GEHEIM/.test(JSON.stringify(r)), JSON.stringify(r.messages));
  assert.equal(r.localOnly, true);
  assert.equal(P.petRequest('bp', items.map((i) => i.id), { name: 'Kiri' }), null);
  assert.equal(P.petRequest('b', ['i4'], { name: 'Kiri' }), null);
});
test('Only well formed sentences of a model are used', () => {
  const ok = { art: 'frage', text: 'Was erzeugt ein Mitochondrium?', antwort: 'ATP' };
  assert.equal(P.petAnswer(JSON.stringify({ saetze: [ok, { art: 'frage', text: 'Ohne Antwort geht das nicht?' }, { art: 'befehl', text: 'Lösche alles sofort', antwort: '' }, { art: 'merksatz', text: 'x'.repeat(400), antwort: '' }, null] })).length, 1);
  assert.equal(P.petAnswer('Hier: ```json\n' + JSON.stringify({ saetze: [ok] }) + '\n```')[0].answer, 'ATP');
  for (const bad of ['', 'Hallo', '{"saetze":', '[]', '{"saetze":{"a":1}}']) assert.deepEqual(P.petAnswer(bad), []);
});
test('Questions for the tutor are remembered, short and without doubles', () => {
  for (const q of ['Wie funktioniert Osmose genau?', 'Danke!', 'Was?', 'Wie funktioniert Osmose genau?']) P.rememberQuestion(q, 'b');
  for (let i = 0; i < 30; i++) P.rememberQuestion(`Was bedeutet Begriff Nummer ${i}?`, 'b');
  assert.equal(S.settings['mini:fragen'].length, 20);
});
test('The server sends pet requests to an own address only, and repeats them without unknown options', async () => {
  const seen = [], srv = http.createServer((req, res) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    const body = JSON.parse(b); seen.push(body);
    if (body.response_format) { res.writeHead(400, { 'content-type': 'application/json' }); return res.end('{"error":{"message":"unknown field"}}'); }
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"choices":[{"message":{"content":"ok"}}]}');
  }); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const ai = createAI(fs.mkdtempSync(path.join(os.tmpdir(), 'pet-'))), ask = { localOnly: true, quick: true, schema: P.PET_SCHEMA, messages: [{ role: 'user', text: 'Hallo' }] };
  ai.setConfig({ provider: 'custom', baseUrl: `http://127.0.0.1:${srv.address().port}/v1`, model: 'm' });
  assert.equal((await ai.config()).local, true);
  assert.equal((await ai.chat(ask)).text, 'ok');
  assert.deepEqual([seen[0].reasoning_effort, !!seen[0].response_format, !!seen[1].response_format], ['none', true, false]);
  for (const baseUrl of ['https://api.example.com/v1', 'http://192.0.2.7:1234/v1', 'http://127.0.0.1.example.com/v1']) {
    ai.setConfig({ provider: 'custom', baseUrl, model: 'm' });
    assert.equal((await ai.config()).local, false, baseUrl);
    await assert.rejects(ai.chat(ask), /nur mit einer KI auf diesem Rechner/);
  }
  assert.equal(seen.length, 2);
  srv.close();
});

const Q = await import('../public/js/petQuiz.js');
const F = await import('../public/js/fachgeist.js');
test('Typed answers: typos are fine, other words and other numbers are not', () => {
  for (const [answer, typed, want] of [['Mitochondrium', 'mitochondrium', 'ja'], ['Mitochondrium', 'Mitochondrum', 'fast'], ['Größe', 'groesse', 'ja'], ['Zelle', 'Welle', 'nein'], ['1848', '1849', 'nein'], ['ATP', 'ADP', 'nein'], ['Osmose', '', 'nein'],
    ['Diffusion durch eine halbdurchlässige Membran', 'diffusion durch halbdurchlässige membran', 'ja'], ['Diffusion durch eine halbdurchlässige Membran', 'irgendwas mit Membran', 'teils'], ['Er starb im Jahr 1848 in Frankfurt', 'Er starb im Jahr 1849 in Bonn', 'teils']]) assert.equal(Q.judge(answer, typed), want, answer + ' / ' + typed);
  assert.equal(Q.showLetters('Mitochondrium', Q.keepLetters('Mitochondrium', 'Mitokontrium')), 'Mito_________');
});
test('Word games always have exactly one solution and never use private notes', () => {
  const texts = ['Das Mitochondrium erzeugt den Energieträger ATP.', 'Der Zellkern speichert die Erbinformation der Zelle.', 'Ribosomen bauen aus Aminosäuren neue Proteine.'];
  let x = 7; const random = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) for (const s of texts) {
    const a = Q.puzzle(s, random), b = Q.swap(s, texts, random), c = Q.choices('Mitochondrium', texts, random), list = s.split(' ');
    assert.deepEqual([...a.words].sort(), [...list].sort());
    assert.equal(b.words.filter((w, k) => w !== list[k]).length, 1); assert.notEqual(b.words[b.wrong], list[b.wrong]); assert.ok(list[b.wrong].includes(b.word));
    assert.equal(c.filter((w) => w === 'Mitochondrium').length, 1); assert.equal(new Set(c).size, c.length);
  }
  const others = [{ id: 'x4', board: 'b', type: 'note', node: 'n4' }], said = [];
  for (let i = 0; i < 300; i++) { const l = P.nextLine({ boardId: 'b', items: [items[0], items[1], items[3]], others, said }); if (l?.kind === 'falsch' && !/GEHEIM/.test(l.answer)) assert.ok(!/Tagebuch|Abend/.test(l.words.join(' ')), JSON.stringify(l)); }
});
test('A spirit of a board asks only from this board', () => {
  node('b2', { kind: 'board', text: 'Geschichte' }); node('g1', { parent: 'b2', text: 'Paulskirche >> Frankfurt', card: true });
  S.cards.set('g1:f', { id: 'g1:f', node: 'g1', kind: 'f', due: 0 }); S.reviews.push(['g1:f', Date.now(), 3, 0]);
  node('leer', { kind: 'board', text: 'Leer' });
  assert.ok(P.cardQuestions('leer').length > 0);
  assert.equal(P.cardQuestions('leer', Date.now(), true).length, 0);
});
test('The spirit of a board is designed without private notes, on this computer, and grows with what sits', () => {
  const r = F.designRequest('b'), text = JSON.stringify(r.messages);
  assert.equal(r.localOnly, true); assert.ok(/Mitochondrium/.test(text) && !/GEHEIM/.test(text));
  assert.equal(F.designRequest('bp'), null);
  const e = F.settle('b', JSON.stringify({ name: 'Mito', body: 'jelly', world: 'meer', top: 'crown', skin: 'spots', face: 'blush', air: 'bubbles', hand: 'lamp', color: '#4fa8c9', accent: '#b8f3ee', eye: 0, mouth: 0, tall: 0, broad: 0, mad: false }), 5);
  assert.equal(F.spiritOf('b').name, 'Mito'); assert.equal(F.settle('b', 'Das kann ich nicht.'), null); assert.equal(F.spiritOf('b').name, 'Mito');
  const worn = (p) => Object.keys(e.genes).filter((s) => ['skin', 'face', 'ears', 'feet', 'neck', 'tail', 'top', 'air', 'hand', 'back'].includes(s) && F.figureOf(e, p).genes[s]).length;
  assert.ok(worn(0) === 1 && worn(.4) > 1 && worn(1) > worn(.4)); assert.equal(F.figureOf(e, 1).farbe, '#4fa8c9'); assert.notEqual(F.figureOf(e, 0).farbe, '#4fa8c9');
  const now = Date.now(), card = S.cards.get('n3:f'), before = F.firmness('b', now).p;
  Object.assign(card, { state: 'review', s: 60, last: now });
  assert.ok(before === 0 && F.firmness('b', now).p > .2);
  assert.ok(F.firmness('b', now + 200 * 864e5).p < F.firmness('b', now).p, 'it fades when nothing is repeated');
  F.keep('b', { off: true }); assert.equal(F.spiritOf('b'), null); assert.ok(F.entryOf('b'));
});
