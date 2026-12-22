const fs = require('fs');
const dat = fs.readFileSync('/usr/share/mythes/th_de_DE_v2.dat'); const enc = dat.slice(0, 20).toString('latin1').split('\n')[0].trim();
const txt = new TextDecoder(enc.toLowerCase().includes('utf') ? 'utf-8' : 'latin1').decode(dat).split('\n');
const th = new Map(); for (let i = 1; i < txt.length; i++) { const [w, n] = txt[i].split('|'); if (!n || isNaN(+n)) continue; const syn = []; for (let k = 1; k <= +n; k++) syn.push(...txt[i + k].split('|').slice(1)); th.set(w.toLowerCase(), [...new Set(syn)]); i += +n; }
const syn = (w) => (th.get(w.toLowerCase()) || []).filter(s => !/\(/.test(s) && s.split(' ').length <= 2).slice(0, 6);
const i18n = fs.readFileSync(__dirname + '/../../public/js/i18n.js', 'utf8');
const texts = [...new Set([...i18n.matchAll(/^\s*'((?:[^'\\]|\\.)*)':/gm)].map(m => m[1]))];
const STOP = new Set('der die das und oder du dein deine deinen deiner dich ein eine einen einem einer nicht mit von zu zum zur im in am an auf für bei aus als wie so es ist sind wird werden noch nur auch den dem des sich vor nach pro bis was wenn dann etwa mehr alle alles jetzt hier dass man sie er ab um oben über'.split(' '));
console.log('DOPPELTE WÖRTER IM SELBEN TEXT:');
for (const t of texts) { const ws = (t.replace(/\{[^}]*\}/g, '').match(/[A-Za-zÄÖÜäöüß]{4,}/g) || []).map(w => w.toLowerCase()).filter(w => !STOP.has(w));
  const seen = new Map(); for (const w of ws) seen.set(w, (seen.get(w) || 0) + 1); const d = [...seen].filter(([, n]) => n > 1).map(([w]) => w);
  if (d.length) console.log(` „${t.slice(0, 90)}“ → ${d.map(w => w + ' (' + (syn(w).join(', ') || '–') + ')').join('; ')}`); }
console.log('\nFREMDWÖRTER/ANGLIZISMEN mit deutschen Synonymen:');
for (const w of ['Update', 'Filter', 'Cloud', 'Proxy', 'Server', 'Export', 'Markdown', 'Trackpad', 'Modus', 'Option', 'Optionen', 'Status', 'Tempo', 'Puffer', 'Profil']) { const s = syn(w); if (s.length) console.log(` ${w}: ${s.join(', ')}`); }
