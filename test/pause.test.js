// Uhr des Pausen-Helfers: Lernzeit, Sperre, Pause, Hardcore-Modus.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const A = await import('../public/js/pause.js');
const { EN } = await import('../public/js/i18n.js');
const { REDE, BILD, gross } = await import('../public/js/pauseTalk.js');
const { artVon } = await import('../public/js/pauseHelper.js');
const T0 = new Date(2026, 11, 19, 10, 0, 0).getTime(), M = A.MIN;
const start = (o = {}) => A.neu(T0, A.wahl({ pauseLearn: 1, pauseBreak: 5, ...o }));
/** Läuft in Sekundenschritten, der Mensch ist dabei wach. */
function lauf(s, ab, ms, { wach = true, offen = true } = {}) { for (let t = ab + 1000; t <= ab + ms; t += 1000) { if (wach) s = A.eingabe(s, t); s = A.takt(s, t, offen); } return s; }
const gesperrt = (o) => A.bewertet(lauf(start(o), T0, M));

test('Wahl wird begrenzt, Unsinn wird zur Vorgabe', () => {
  assert.deepEqual(A.wahl({ pauseLearn: 500, pauseBreak: 0 }), { lern: 90, pause: 1, hart: false });
  assert.deepEqual(A.wahl({ pauseLearn: 'x', pauseBreak: '', pauseHard: 1 }), { lern: 15, pause: 5, hart: true });
});
test('Nach der Lernzeit wird gestupst, die angefangene Karte zählt noch, dann ist Schluss', () => {
  const s = lauf(start(), T0, M);
  assert.equal(s.phase, 'stups');
  assert.equal(A.bewertet(start()).phase, 'lernen', 'vorher sperrt Bewerten nichts');
  assert.equal(A.bewertet(s).phase, 'sperre');
});
test('Die Uhr steht bei verdeckter Übung, nach zwei Minuten Ruhe und bei Sprüngen', () => {
  const s = start({ pauseLearn: 15 });
  assert.equal(lauf(s, T0, M, { offen: false }).gelernt, 0);
  assert.equal(lauf(s, T0, 4 * M, { wach: false }).gelernt, A.RUHE);
  assert.equal(A.takt(s, T0 + 3600e3).gelernt, 0);
  assert.equal(A.takt(s, T0 - 5000).gelernt, 0);
});
test('So lange weg wie eine Pause: Die Pause gilt als gemacht, auch bei einer Sperre', () => {
  const s = lauf(start({ pauseLearn: 15 }), T0, 6 * M), t = T0 + 6 * M;
  assert.equal(A.eingabe(s, t + 4 * M).gelernt, 6 * M);
  assert.equal(A.eingabe(s, t + 5 * M).gelernt, 0);
  for (const pauseHard of [false, true]) {
    const z = gesperrt({ pauseHard });
    assert.equal(A.eingabe(z, T0 + M + 4 * M).phase, 'sperre');
    assert.equal(A.eingabe(z, T0 + M + 5 * M).phase, 'zurueck');
  }
});
test('Wer in der Sperre weiter herumklickt, wartet sie nicht aus', () => {
  assert.equal(lauf(gesperrt(), T0 + M, 20 * M).phase, 'sperre');
});
test('Pause hat ein festes Ende, danach beginnt eine neue Runde', () => {
  let s = A.pausiere(gesperrt(), T0 + M, 5);
  assert.equal(A.rest(s, T0 + 2 * M), 4 * M);
  assert.equal(A.weiter(s, T0 + 2 * M), s);
  assert.equal(A.takt(s, T0 + 6 * M - 1).phase, 'pause');
  s = A.takt(s, T0 + 3600e3); assert.equal(s.phase, 'zurueck');
  s = A.weiter(s, T0 + 3601e3);
  assert.equal(s.phase, 'lernen'); assert.equal(s.gelernt, 0); assert.equal(s.runde, 1);
});
test('Zurückgestellte Rechneruhr verlängert die Pause nicht', () => {
  const s = A.takt(A.pausiere(gesperrt(), T0, 5), T0 - 3600e3);
  assert.equal(A.rest(s, T0 - 3600e3), 5 * M);
});
test('Aufschub: zehn Minuten, einmal am Tag', () => {
  assert.equal(A.aufschubFrei(start(), T0), false);
  const n = A.aufschub(gesperrt(), T0 + M);
  assert.equal(n.phase, 'lernen'); assert.equal(A.rest(n, T0 + M), 10 * M);
  const wieder = lauf(n, T0 + M, 10 * M);
  assert.equal(wieder.phase, 'stups'); assert.equal(A.aufschub(wieder, T0 + 11 * M), wieder);
  assert.equal(A.aufschubFrei(wieder, T0 + 24 * 3600e3), true);
});
test('Hardcore: kein Aufschub, keine kürzere Pause, nichts umstellbar', () => {
  const s = gesperrt({ pauseHard: true });
  assert.equal(A.aufschubFrei(s, T0 + M), false); assert.equal(A.aufschub(s, T0 + M), s);
  assert.equal(A.pausiere(s, T0, 1).dauer, 5 * M); assert.equal(A.pausiere(s, T0, 20).dauer, 20 * M);
  assert.equal(A.pausiere(gesperrt(), T0, 1).dauer, M, 'ohne Hardcore darf sie kürzer sein');
  assert.equal(A.fest(s), true); assert.equal(A.fest(A.pausiere(s, T0)), true);
  assert.equal(A.fest(start({ pauseHard: true })), false); assert.equal(A.fest(gesperrt()), false);
});
test('Neue Lernzeit gilt sofort, eine laufende Pause behält ihre Länge', () => {
  assert.equal(A.stelle(start(), A.wahl({ pauseLearn: 30 })).ziel, 30 * M);
  const p = A.pausiere(gesperrt(), T0, 5);
  assert.equal(A.rest(A.takt(A.stelle(p, A.wahl({ pauseBreak: 1 })), T0 + M), T0 + M), 4 * M);
});
test('Wut steigt mit Versuchen und mit der Zeit', () => {
  const s = lauf(start(), T0, M);
  assert.deepEqual([0, 15e3, 90e3].map((t) => A.wut(s, t)), [0, 1, 2]);
  let z = A.bewertet(s); assert.equal(A.wut(z, 0), 1); assert.equal(A.wut(z, 60e3), 4);
  z = A.versuch(A.versuch(z)); assert.equal(A.wut(z, 0), 3);
  assert.equal(A.wut(A.pausiere(z, T0), 60e3), 0);
});
test('Laden setzt fort und verwirft Unsinn', () => {
  const w = A.wahl({ pauseLearn: 1 }), s = A.versuch(gesperrt());
  assert.deepEqual(A.lade(JSON.parse(JSON.stringify(s)), T0 + M, w), s);
  for (const roh of [null, 'x', {}, { phase: 'vor' }]) assert.equal(A.lade(roh, T0, w).phase, 'lernen');
  assert.equal(A.lade({ phase: 'pause', pausenEnde: 'x', dauer: 1e12 }, T0, w).dauer, 60 * M);
  assert.equal(A.lade({ ...s, eingabe: T0 + 9e9 }, T0, w).eingabe, T0, 'eine Eingabe aus der Zukunft zählt nicht');
});
test('Zustände werden nicht verändert', () => {
  const s = Object.freeze(start());
  A.versuch(A.bewertet(A.takt(A.eingabe(s, T0 + 500), T0 + 1000)));
});
test('Jede Mini-Art hat eine Masche, jeder Spruch ist übersetzt und in Pixeln schreibbar', () => {
  const mit = (body) => ({ seed: 1, genes: null, sp: { body, parts: [] } });
  assert.equal(artVon(mit('blade').sp), 'schwert'); assert.equal(artVon(mit('slime').sp), 'schleim');
  assert.equal(artVon(mit('cat').sp), 'katze'); assert.equal(artVon(mit('bear').sp), 'hund'); assert.equal(artVon(mit('yeti').sp), 'yeti');
  assert.equal(artVon({ secret: true }), 'schleim');
  for (const l of Object.values(REDE)) assert.equal(l.length, 5);
  const quelle = fs.readFileSync(new URL('../public/js/pauseHelper.js', import.meta.url), 'utf8');
  const texte = [...quelle.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]).concat([...quelle.matchAll(/\btn\('([^']+)', '([^']+)'/g)].flatMap((m) => [m[1], m[2]]));
  assert.ok(texte.length > 30);
  for (const de of [...Object.values(REDE).flat(), ...texte]) {
    assert.ok(de in EN, de);
    if (Object.values(REDE).flat().includes(de)) for (const z of [de, EN[de]]) for (const c of gross(z)) assert.ok(c in BILD, c + ' in ' + z);
  }
});
