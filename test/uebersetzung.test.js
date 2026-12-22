// Findet fehlende englische Texte, bevor sie jemand auf dem Bildschirm sieht.
// Schlägt etwas fehl: Text in t('…') oder tn('…', '…', n) setzen und die englische Fassung in EN (public/js/i18n.js) eintragen.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
delete globalThis.BroadcastChannel;
const { EN, bindLang, t, tn } = await import('../public/js/i18n.js');
const { m } = await import('../public/werkstatt/namen.js');
const { coreText } = await import('../public/js/net.js');
const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const inEnglish = (fn) => { bindLang(() => 'en'); try { return fn(); } finally { bindLang(() => 'de'); } };

// ---------- ein kleiner Zerleger für JavaScript: Texte, Vorlagen und Namen, ohne Kommentare ----------
/** [{ k: 'str' | 'tpl' | 'id' | 'p', v, line, parts? }]. Eine Vorlage bringt ihren Schlüssel mit {0}, {1} mit, wie T ihn bildet. */
function tokens(src, line = 1) {
  const out = []; let i = 0;
  const plain = (s) => s.replace(/\\(u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\n|.)/gis, (_, e) => (/^[ux]./.test(e) ? String.fromCodePoint(parseInt(e.replace(/[ux{}]/g, ''), 16)) : { n: '\n', t: '\t', '\n': '' }[e] ?? e));
  const regexAllowed = () => { const p = out.at(-1); return !p || (p.k === 'p' && !/[)\]}]/.test(p.v)) || (p.k === 'id' && /^(return|typeof|case|in|of|delete|void)$/.test(p.v)); };
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith('//', i)) { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (src.startsWith('/*', i)) { const e = src.indexOf('*/', i) + 2; line += src.slice(i, e).split('\n').length - 1; i = e; continue; }
    if (c === "'" || c === '"') { let e = i + 1; while (src[e] !== c) e += src[e] === '\\' ? 2 : 1; out.push({ k: 'str', v: plain(src.slice(i + 1, e)), line }); i = e + 1; continue; }
    if (c === '`') {
      const start = line, chunks = [''], inner = []; let e = i + 1;
      while (src[e] !== '`') {
        if (src[e] === '\\') { chunks[chunks.length - 1] += src.slice(e, e + 2); e += 2; continue; }
        if (src.startsWith('${', e)) {
          let depth = 1, a = e + 2, b = a;
          while (depth) { const q = src[b]; if (q === '`') b = skipTemplate(src, b); else if (q === "'" || q === '"') { b++; while (src[b] !== q) b += src[b] === '\\' ? 2 : 1; b++; } else { depth += q === '{' ? 1 : q === '}' ? -1 : 0; b++; } }
          inner.push(tokens(src.slice(a, b - 1), line)); line += src.slice(a, b - 1).split('\n').length - 1; chunks.push(''); e = b; continue;
        }
        if (src[e] === '\n') line++;
        chunks[chunks.length - 1] += src[e++];
      }
      const texts = chunks.map(plain);
      out.push({ k: 'tpl', v: texts.reduce((s, x, n) => s + `{${n - 1}}` + x), texts, inner, line: start }); i = e + 1; continue;
    }
    if (c === '/' && regexAllowed()) { let e = i + 1, set = false; while (set || src[e] !== '/') { if (src[e] === '\\') e++; else if (src[e] === '[') set = true; else if (src[e] === ']') set = false; e++; } i = e + 1; while (/[a-z]/.test(src[i] || '')) i++; out.push({ k: 'id', v: 'REGEX', line }); continue; }
    const word = /^[\p{L}\p{N}_$]+/u.exec(src.slice(i, i + 80));
    if (word) { out.push({ k: 'id', v: word[0], line }); i += word[0].length; continue; }
    out.push({ k: 'p', v: c, line }); i++;
  }
  return out;
}
function skipTemplate(src, i) {
  for (i++; src[i] !== '`';) {
    if (src[i] === '\\') { i += 2; continue; }
    if (!src.startsWith('${', i)) { i++; continue; }
    let depth = 1; i += 2;
    while (depth) { const q = src[i]; if (q === '`') i = skipTemplate(src, i); else if (q === "'" || q === '"') { i++; while (src[i] !== q) i += src[i] === '\\' ? 2 : 1; i++; } else { depth += q === '{' ? 1 : q === '}' ? -1 : 0; i++; } }
  }
  return i + 1;
}

/** Schlüssel, die eine Datei übersetzen lässt, und alle anderen Texte darin. */
function texts(src) {
  const names = {}, keys = [], rest = [];
  for (const [, list] of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*i18n\.js['"]/g)) for (const part of list.split(',')) { const [a, b] = part.trim().split(/\s+as\s+/); if (['t', 'T', 'tn', 'pick'].includes(a)) names[b || a] = a; }
  for (const [, name] of src.matchAll(/const (\w+) = \(one, many\b[^\n]*tn\(one, many/g)) names[name] = 'tn';
  const walk = (list) => {
    const done = new Set();
    list.forEach((tok, i) => {
      const kind = tok.k === 'id' && list[i - 1]?.v !== '.' && names[tok.v], next = list[i + 1];
      if (kind === 'T' && next?.k === 'tpl') { keys.push(next); done.add(next); }
      if (kind && next?.k === 'p' && next.v === '(') {
        let depth = 0, arg = 0; const take = kind === 'tn' ? 2 : 1;
        for (let j = i + 2; j < list.length && arg < take; j++) {
          const x = list[j];
          if (x.k === 'p' && /[([{]/.test(x.v)) depth++;
          else if (x.k === 'p' && /[)\]}]/.test(x.v)) { if (!depth--) break; }
          else if (x.k === 'p' && x.v === ',' && !depth) arg++;
          else if ((x.k === 'str' || (x.k === 'tpl' && (x.texts.length === 1 || kind === 'pick'))) && list[j - 1].v !== '=' && list[j + 1]?.v !== '=') {
            if (depth && list[j - 1].v !== ':' && kind !== 'pick') continue;
            done.add(x); if (kind !== 'pick') keys.push(Object.assign(x, { kind, call: i })); else x.inner = null; // was in einem Auftrag an die KI steckt, gehört dazu
          }
        }
      }
      if (tok.inner) tok.inner.forEach(walk);
      if ((tok.k === 'str' || tok.k === 'tpl') && !done.has(tok)) rest.push(...(tok.texts || [tok.v]).map((v) => ({ v, line: tok.line })));
    });
  };
  // Bekommt t() überhaupt Werte mit? Gezählt werden die Kommas auf der obersten Ebene des Aufrufs.
  const values = (list, i) => { let depth = 0, args = 1; for (let j = i + 2; j < list.length; j++) { const x = list[j]; if (x.k !== 'p') continue; if (/[([{]/.test(x.v)) depth++; else if (/[)\]}]/.test(x.v)) { if (!depth--) return args; } else if (x.v === ',' && !depth && list[j + 1]?.v !== ')') args++; } return args; };
  const check = (list) => list.forEach((tok) => { if (tok.call != null) tok.args = values(list, tok.call); tok.inner?.forEach(check); });
  const all = tokens(src); walk(all); check(all);
  return { keys, rest };
}
const files = ['public/js', 'public/werkstatt'].flatMap((d) => fs.readdirSync(new URL('../' + d, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => d + '/' + f)).filter((f) => f !== 'public/js/i18n.js');
const holes = (s) => (s.replace(/\{\{.*?\}\}/g, '').match(/\{\w+\}/g) || []).sort().join(' ');
/** Wörter, die nur in den deutschen Texten vorkommen: So fallen auch Beschriftungen ohne Umlaut auf („To-do-Liste“). */
const words = (s) => s.toLowerCase().match(/\p{L}{4,}/gu) || [];
const englishWords = new Set(Object.values(EN).flatMap(words)), germanWords = new Set(Object.keys(EN).flatMap(words).filter((w) => !englishWords.has(w)));
const label = (s) => /^\s*\p{Lu}|\s/u.test(s) && !/[_#=<>{};]|^[/.]|\.\w/.test(s) && words(s).some((w) => germanWords.has(w));
const german = (s) => label(s) || /[äöüÄÖÜß]/.test(s) || /(^|[\s(„])(und|der|die|das|dein|deine|ein|eine|nicht|ist|sind|von|mit|für|auf|noch|heute|kein|keine|wird|werden|Karte|Karten|Stapel|Notiz|Tage?|Lernen|Fehler)([\s.,!?:)“]|$)/.test(s);

test('Der Zerleger versteht, was in den Dateien steht', () => {
  const { keys, rest } = texts("import { t as _t, T, tn, pick } from './i18n.js';\n// t('Kommentar')\nconst a = _t('Eins'), b = T`Zwei ${x ? _t('Drei') : `vier ${y}`} da`, r = /['`]/g;\nf(tn('{n} Ei', '{n} Eier', z('x')), pick('für die KI', 'for AI'), n === 'ß' ? _t(q ? 'Fünf' : 'Sechs') : 'Nicht \\u00fcbersetzt');");
  assert.deepEqual(keys.map((k) => k.v).sort(), ['Drei', 'Eins', 'Fünf', 'Sechs', 'Zwei {0} da', '{n} Ei', '{n} Eier']);
  assert.ok(rest.some((r) => r.v === 'Nicht übersetzt')); assert.ok(!rest.some((r) => /KI|Kommentar/.test(r.v)));
});

test('Jeder Text in t(), tn() und T`…` hat eine englische Fassung', () => {
  const missing = []; let n = 0;
  for (const f of files) for (const k of texts(read(f)).keys) { n++; if (k.v && !Object.hasOwn(EN, k.v)) missing.push(`${f}:${k.line} ${JSON.stringify(k.v)}`); }
  assert.ok(n > 1200, `nur ${n} Texte gefunden, der Zerleger übersieht etwas`);
  assert.deepEqual(missing, []);
});

// Dateien, in denen Deutsch stehen darf, und warum.
const MAY = {
  'public/js/kana.js': 'Eselsbrücken in beiden Sprachen', 'public/js/memory.js': 'deutsche Merkwörter, auf Englisch ausgeblendet', 'public/js/petQuiz.js': 'Umlaute zum Vergleichen', 'public/js/pauseTalk.js': 'Umlaute für die Tonhöhe', 'public/js/blackhole.js': 'Umlaute für die Breite',
  'public/werkstatt/namen.js': 'das Wörterbuch der Minis', 'public/werkstatt/genes.js': 'Namen, übersetzt in bredLine()', 'public/werkstatt/life.js': 'Namen, übersetzt in speciesLine()', 'public/werkstatt/pixel.js': 'Namen, übersetzt in speciesLine()', 'public/werkstatt/food.js': 'Stichwörter zum Erkennen eines Fachs',
};
// Suchwörter, ein zweisprachiger Hinweis, eine Meldung für Entwickler, der Platzhalter für die KI, ein Name und CSS-Klassen
const FINE = new Set(['auf', '- [privat]', 'Blubb', 'pz-lage hinten', 'btn primary lg pz-weiter', 'prüfung plan zeit minuten automatisch profil exam plan time minutes automatic profile learning', 'Language / Sprache', 'Kartenglanz nicht verfügbar:']);
/** Farben hinter einer Aura und Listen von Namen, die einzeln übersetzt werden. */
const names = (v) => v.replace(/( [\da-f]{6}){2}$/, '').split(/^(?:[A-ZÄÖÜ][a-zäöüß]+ ){6,}/.test(v) ? ' ' : '\n');
/** Nie zu sehen: Suchwörter der Einstellungen in beiden Sprachen und der Vergleich mit alten Vorschlägen (review.js). */
const hidden = (src, line) => /\bkeys: '|const previous=|oldText\.startsWith/.test(src.split('\n')[line - 1]);
test('Kein deutscher Text steht ohne Übersetzung im Quelltext', () => {
  const raw = [];
  inEnglish(() => {
    for (const f of files) {
      if (MAY[f]) continue;
      const src = read(f);
      for (const { v, line } of texts(src).rest) if (german(v) && !Object.hasOwn(EN, v) && names(v).some((x) => m(x) === x) && !FINE.has(v) && !hidden(src, line)) raw.push(`${f}:${line} ${JSON.stringify(v.slice(0, 120))}`);
    }
  });
  assert.deepEqual(raw, []);
});

test('Platzhalter stimmen überein, und kein Eintrag steht doppelt da', () => {
  assert.deepEqual(Object.entries(EN).filter(([de, en]) => holes(de) !== holes(en) || !en).map(([de]) => de), []);
  const seen = new Set(), twice = [];
  for (const [, k] of read('public/js/i18n.js').matchAll(/^ {2}'((?:[^'\\]|\\.)*)':/gm)) seen.has(k) ? twice.push(k) : seen.add(k);
  assert.deepEqual(twice, []);
  assert.equal(seen.size, Object.keys(EN).length, 'jeder Eintrag steht in einer eigenen Zeile');
});

test('Jeder Aufruf füllt seine Platzhalter', () => {
  const open = (f, src) => texts(src).keys.filter((k) => k.kind && holes(k.v).replace(/\{n\}/g, k.kind === 'tn' ? '' : '{n}').trim() && k.args < (k.kind === 'tn' ? 4 : 2)).map((k) => `${f}:${k.line} ${JSON.stringify(k.v)}`);
  assert.equal(open('x', "import { t, tn } from './i18n.js';\nt('{a} da'); t('{a} da', { a: f(1, 2) }); tn('{n} x', '{n} y', 2); tn('{b} {n} x', '{b} {n} y', 2)").length, 3);
  assert.deepEqual(files.flatMap((f) => open(f, read(f))), []);
});

test('Englische Texte halten die Schreibweise ein', () => {
  const code = (s) => s.replace(/<[^>]*>|\$ … \$|\{\{ … \}\}/g, '');
  assert.deepEqual(Object.values(EN).filter((en) => /\w …|\w'\w|[„‚]|[äöüß]/.test(code(en))), []);
});

test('Meldungen aus server.js, ai.js und dem Rust-Kern sind auf Englisch lesbar', () => {
  const left = new Set(); let n = 0;
  inEnglish(() => {
    for (const f of ['server.js', 'ai.js', 'app/kern/src/lib.rs', 'app/kern/src/ai.rs', 'app/kern/src/backup.rs']) {
      const src = read(f).replace(/^\s*\/\/.*$/gm, '').split('#[cfg(test)]')[0];
      for (const [, a, b, c] of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`([^`]*)`/g)) {
        const s = (a ?? b ?? c).replace(/\$\{(?:[^{}]|\{[^}]*\})*\}|\{\w*\}/g, '7');
        if (!/^[A-ZÄÖÜ]/.test(s) || !german(s) && !/^KI-|lokal/.test(s)) continue;
        if (['KI-Fehler 4', 'StudyCraft-Sicherungen'].includes(s)) continue; // ein Vergleich und ein Ordnername
        n++; if (coreText(s) === s) left.add(`${f}: ${s}`);
      }
    }
  });
  assert.ok(n > 25, `nur ${n} Meldungen gefunden`);
  assert.deepEqual([...left], []);
});

test('Jede Art, jeder Körper und jede Welt der Minis hat einen englischen Namen', async () => {
  const { miniLines } = await import('../public/werkstatt/life.js'), { bodies, worlds, about } = await import('../public/werkstatt/genes.js'), N = await import('../public/werkstatt/namen.js');
  assert.equal(N.speciesCount, miniLines.length);
  assert.deepEqual(bodies.filter((b) => !(N.BODIES[b]?.length === about(b).name.length)), []);
  assert.deepEqual(worlds.filter((w) => !(N.LANDS[w]?.length === 3)), []);
});

test('Texte aus CSS gibt es auch auf Englisch', () => {
  const missing = [];
  for (const f of fs.readdirSync(new URL('../public/css', import.meta.url))) {
    const css = read('public/css/' + f);
    for (const [, sel, text] of css.matchAll(/([^{}]+)\{[^{}]*content:\s*["']([^"']*\p{L}{3}[^"']*)["']/gu)) {
      const s = sel.replace(/\/\*[\s\S]*?\*\//g, '').trim();
      if (!s.startsWith(':lang(en)') && text !== 'Text' && !css.includes(':lang(en) ' + s)) missing.push(f + ': ' + text);
    }
  }
  assert.deepEqual(missing, []);
});

test('Einzahl, Mehrzahl und Werte kommen richtig an', () => {
  inEnglish(() => {
    assert.equal(tn('{n} Karte', '{n} Karten', 1), '1 card'); assert.equal(tn('{n} Karte', '{n} Karten', 0), '0 cards');
    assert.equal(coreText('KI-Server nicht erreichbar (http://x): ECONNREFUSED'), 'Can’t reach the AI server (http://x): ECONNREFUSED');
    assert.equal(t('Gibt es nicht'), 'Gibt es nicht');
  });
});
