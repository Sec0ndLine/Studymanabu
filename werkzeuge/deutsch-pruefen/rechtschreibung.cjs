const fs = require('fs'); const nspell = require(__dirname + '/node_modules/nspell');
const base = '/usr/share/hunspell/de_DE_frami';
const lat = (p) => new TextDecoder('latin1').decode(fs.readFileSync(p));
const sp = nspell({ aff: lat(base + '.aff').replace(/^SET .*$/m, 'SET UTF-8'), dic: lat(base + '.dic') });
const js = __dirname + '/../../public/js/';
const i18n = fs.readFileSync(js + 'i18n.js', 'utf8');
const texts = [...i18n.matchAll(/^\s*'((?:[^'\\]|\\.)*)':/gm)].map(m => m[1]);
// zusätzlich Texte aus Konstanten in settings.js/lernstand.js, falls nicht als Schlüssel vorhanden
for (const f of ['settings.js', 'lernstand.js', 'erfolge.js']) for (const m of fs.readFileSync(js + f, 'utf8').matchAll(/\btn?\(\s*'((?:[^'\\]|\\.)*)'/g)) texts.push(m[1]);
const ok = (w) => sp.correct(w) || sp.correct(w.toLowerCase()) || sp.correct(w[0].toUpperCase() + w.slice(1));
const compound = (w) => { for (let i = 3; i <= w.length - 3; i++) { const a = w.slice(0, i), b = w.slice(i); const b2 = b[0].toUpperCase() + b.slice(1);
  for (const head of [a, a.replace(/s$/, ''), a.replace(/n$/, ''), a.replace(/en$/, '')]) if (head.length > 2 && ok(head) && (ok(b2) || ok(b) || compound(b2))) return true; } return false; };
const ALLOW = new Set(['Holo', 'Std', 'qwen', 'Cloud', 'Studymanabu', 'Canvas', 'Ollama', 'ollama', 'qwen3', 'Anthropic', 'Claude', 'Markdown', 'FSRS', 'Trackpad', 'Freeze', 'Eldertal', 'Hiragana', 'ai', 'json', 'pull', 'com', 'Strg', 'Esc', 'OK', 'KI', 'API', 'Proxy', 'Update', 'Changelog']);
const bad = new Map(), comp = new Map();
for (const t of new Set(texts)) for (const w of t.replace(/\{[^}]*\}/g, ' ').match(/[A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*/g) || []) {
  for (const part of w.split('-')) { if (part.length < 2 || ALLOW.has(part) || /^[A-Z]+$/.test(part)) continue;
    if (ok(part)) continue; if (compound(part)) { comp.set(part, (comp.get(part) || 0) + 1); continue; }
    if (!bad.has(part)) bad.set(part, { n: 0, ctx: t.slice(0, 70), sug: sp.suggest(part).slice(0, 3) }); bad.get(part).n++; } }
console.log('Texte:', new Set(texts).size);
console.log('\nUNBEKANNT (weder Wort noch Zusammensetzung):'); for (const [w, v] of bad) console.log(` ${w} ×${v.n}  Vorschläge: ${v.sug.join(', ') || '–'}  | „${v.ctx}“`);
console.log('\nZusammensetzungen (als gültig zerlegt):', [...comp.keys()].join(', '));
