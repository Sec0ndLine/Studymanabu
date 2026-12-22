// Was der Begleiter sagt: Pixelschrift auf dunkler Tafel neben ihm, Eckklammern um ihn. Vorlage: Planet mit Beschriftung.
import { clamp } from './pauseStage.js';
// Großbuchstaben, 5 x 7 Punkte, je Zeile eine Zahl von 0 bis 31
const Z = {
  A: '14 17 17 31 17 17 17', B: '30 17 17 30 17 17 30', C: '15 16 16 16 16 16 15', D: '30 17 17 17 17 17 30', E: '31 16 16 30 16 16 31', F: '31 16 16 30 16 16 16', G: '15 16 16 19 17 17 15', H: '17 17 17 31 17 17 17', I: '31 4 4 4 4 4 31', J: '7 1 1 1 1 17 14', K: '17 18 20 24 20 18 17', L: '16 16 16 16 16 16 31', M: '17 27 21 21 17 17 17',
  N: '17 25 25 21 19 19 17', O: '14 17 17 17 17 17 14', P: '30 17 17 30 16 16 16', Q: '14 17 17 17 21 18 13', R: '30 17 17 30 20 18 17', S: '15 16 16 14 1 1 30', T: '31 4 4 4 4 4 4', U: '17 17 17 17 17 17 14', V: '17 17 17 17 17 10 4', W: '17 17 17 21 21 27 17', X: '17 17 10 4 10 17 17', Y: '17 17 10 4 4 4 4', Z: '31 1 2 4 8 16 31',
  'Ä': '10 0 14 17 31 17 17', 'Ö': '10 0 14 17 17 17 14', 'Ü': '10 0 17 17 17 17 14', 'ß': '14 17 17 22 17 17 22', 0: '14 17 19 21 25 17 14', 1: '4 12 4 4 4 4 14', 2: '30 1 1 14 16 16 31', 3: '30 1 1 14 1 1 30', 4: '17 17 17 31 1 1 1', 5: '31 16 16 30 1 1 30', 6: '15 16 16 30 17 17 14', 7: '31 1 2 4 4 4 4', 8: '14 17 17 14 17 17 14', 9: '14 17 17 15 1 1 30',
  '.': '0 0 0 0 0 12 12', ',': '0 0 0 0 12 4 8', '!': '4 4 4 4 4 0 4', '?': '14 17 1 6 4 0 4', ':': '0 12 12 0 12 12 0', '-': '0 0 0 14 0 0 0', "'": '4 4 8 0 0 0 0', '■': '31 31 31 31 31 31 31', '□': '31 17 17 17 17 17 31', ' ': '0 0 0 0 0 0 0'
};
const BILD = Object.fromEntries(Object.entries(Z).map(([k, v]) => [k, v.split(' ').map(Number)]));
/** Großbuchstaben; fremde Akzente fallen weg, weil die Schrift sie nicht kennt. */
const gross = (t) => [...String(t).replace(/[’‘]/g, "'")].map((c) => { const g = c === 'ß' ? c : c.toUpperCase(); return g in BILD ? g : g.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }).join('');
const FARBE = ['#a3d48c', '#f5e4a0', '#f3c05c', '#ff9a5c', '#ff7a6c'], NAME = '#f7f1d6', BLAU = '#86aecd', GRUND = '#372b33';
const umbruch = (t, n) => { const z = ['']; for (const w of t.split(' ')) { const l = z.length - 1; if (!z[l]) z[l] = w; else if (z[l].length + 1 + w.length <= n) z[l] += ' ' + w; else z.push(w); } return z; };

// ---------- Texte: ruhig, dann vier Stufen Wut ----------
const REDE = {
  schwert: ['Lass die Karten stecken. Mach Pause!', 'Schnitt! Jetzt ist Pause.', 'Noch eine Karte? Die zerlege ich auch.', 'Ich bin scharf. Und langsam sauer!', 'Pause! Sofort!'],
  schleim: ['Blubb. Zeit für eine Pause!', 'Schlürf. Karte weg, Pause her.', 'Mir egal, wie viele noch kommen. Schlürf!', 'Ich koche gleich über!', 'Blubb! Pause! Jetzt!'],
  katze: ['Miau. Mach mal Pause.', 'Ich liege hier. Du machst Pause.', 'Wisch. Schon wieder weg. Pause!', 'Fauch! Hörst du schlecht?', 'Pause! Oder Krallen!'],
  hund: ['Wuff! Pause? Pause! Pause?', 'Hab die Karte. Komm, Pause!', 'Grrr. Erst Pause, dann Karte.', 'Wuff! Ich meine es ernst!', 'Grrr! Pause! Jetzt!'],
  yeti: ['Du hast genug gelernt. Mach Pause.', 'Tür zu. Pause.', 'Finger weg von der Tür!', 'Jetzt werde ich böse!', 'Pause! Uaaargh!'],
  alle: ['Du hast genug gelernt. Mach Pause.', 'Die Karte gehört jetzt mir. Pause!', 'Nichts da. Erst Pause!', 'Langsam werde ich sauer!', 'Pause! Sofort!']
};
class Funk {
  constructor(buehne, ruhig, wort) {
    const neu = (c, t = 'div') => { const e = document.createElement(t); e.className = c; e.setAttribute('aria-hidden', 'true'); return e; };
    Object.assign(this, { b: buehne, ruhig, wort: gross(wort), was: null, ab: 0, seite: '', bild: '', x: null, y: 0, zeigt: 0 });
    this.ecken = neu('ecken'); this.ecken.innerHTML = '<i></i><i></i><i></i><i></i>'; this.tafel = neu('funk', 'canvas'); buehne.el.append(this.ecken, this.tafel);
this.lauf = (t) => { this.laeuft = false; this.male(t); if (this.was && this.tafel.isConnected) this.los(); };
  }
  /** was: { name, geduld, text, wut, frei } oder null. frei: die Karte darunter muss lesbar bleiben. */
  los() { if (!this.laeuft) { this.laeuft = true; requestAnimationFrame(this.lauf); } }
  sage(was) { if (was?.text !== this.was?.text) { this.ab = performance.now() + (this.was ? 0 : 160); } this.was = was; this.los(); }
  platz() { // rechts neben ihm, sonst links, sonst oben
    const { b, was } = this, m = b.figur, K = b.karte, W = b.el.clientWidth, H = b.el.clientHeight, da = m.alpha > 0 && m.x > 0 && m.x < W;
    const gr = m.gr, halb = 18 * gr, kopf = m.y - m.hoehe * gr, unten = was.frei ? K.offsetTop - 8 : Math.min(H - 4, K.offsetTop + K.offsetHeight);
    const r = da ? W - 10 - (m.x + halb + 12) : 0, l = da ? m.x - halb - 12 - 10 : 0, reicht = (v) => v >= Math.min(330, W * .5);
    let seite = this.seite === 'l' && reicht(l) ? 'l' : reicht(r) ? 'r' : reicht(l) ? 'l' : 'o';
    return { m, W, da, gr, halb, kopf, unten, seite, breit: Math.min(404, seite === 'r' ? r : seite === 'l' ? l : W - 20) };
  }
  male(t) {
    const { was, tafel, ecken } = this; if (!was) { tafel.style.opacity = ecken.style.opacity = 0; this.x = null; this.seite = ''; return; }
    const still = this.ruhig(), p = this.platz(), q = 2, laut = was.wut === 4 && p.breit >= 300 ? 3 : 2, rand = 12, wort = gross(was.text);
    if (p.seite !== this.seite) { this.seite = p.seite; this.x = null; this.zeigt = t; }
    const cols = Math.floor((p.breit - 2 * rand) / (6 * laut)), zeilen = umbruch(wort, cols), eng = p.unten - 4 < 2 * rand + 40 + zeilen.length * 10 * laut && was.frei, kopfz = eng ? 1 : 2;
    const name = [...gross(was.name)].slice(0, Math.floor((p.breit - 2 * rand) / (6 * q))).join(''), w = Math.max(6 * q * Math.max(this.wort.length + 5, name.length), ...zeilen.map((z) => z.length * 6 * laut)) + 2 * rand, h = 2 * rand + kopfz * 20 + zeilen.length * 10 * laut - 3 * laut;
    const n = still ? 999 : Math.floor((t - this.ab) / 34), fl = still ? 0 : Math.floor(t / 420) % 4, cursor = n < wort.length || !still && Math.floor(t / 450) % 2 === 0, zit = was.wut === 4 && !still ? Math.floor(t / 60) % 3 - 1 : 0;
    const bild = [w, h, wort, Math.min(n, wort.length), fl, cursor, was.wut, was.geduld, zit, eng].join('|');
    if (bild !== this.bild) {
      this.bild = bild; const d = Math.min(2, Math.ceil(devicePixelRatio || 1)), g = tafel.getContext('2d'); tafel.width = w * d; tafel.height = h * d; tafel.style.width = w + 'px'; tafel.style.height = h + 'px'; g.scale(d, d);
      g.fillStyle = GRUND; g.fillRect(4, 0, w - 8, h); g.fillRect(0, 4, w, h - 8); g.fillRect(2, 2, w - 4, h - 4);
      for (let i = 0; i < 9; i++) { if ((i + fl) % 4 === 0) continue; g.fillStyle = ['#8c4a63', '#f7f1d6', '#5b7f9c'][i % 3]; const sx = (i * 97 + 31) % (w - 12) + 6, sy = i % 2 ? h - 5 : 5; g.fillRect(sx, sy, 2, 2); }
      const schreib = (text, x, y, s, farbe) => { g.fillStyle = farbe; [...text].forEach((c, i) => (BILD[c] || BILD['?']).forEach((z, j) => { for (let k = 0; k < 5; k++) if (z >> (4 - k) & 1) g.fillRect(x + (i * 6 + k) * s, y + j * s, s, s); })); };
      schreib(name, rand, rand, q, NAME); if (!eng) { schreib(this.wort + ' ', rand, rand + 20, q, BLAU); schreib('■'.repeat(was.geduld) + '□'.repeat(4 - was.geduld), rand + (this.wort.length + 1) * 12, rand + 20, q, was.geduld ? BLAU : FARBE[4]); }
      let rest = Math.max(0, n); zeilen.forEach((z, i) => { const s = z.slice(0, rest), y = rand + kopfz * 20 + i * 10 * laut; schreib(s, rand + zit, y, laut, FARBE[was.wut]); if (cursor && rest >= 0 && (rest < z.length + 1 || i === zeilen.length - 1) && s.length * 6 * laut + 5 * laut < w - rand) { g.fillStyle = FARBE[was.wut]; g.fillRect(rand + s.length * 6 * laut, y, 3 * laut, 7 * laut); } rest = rest - z.length - 1 < 0 ? -1 : rest - z.length - 1; });
      // Der Mund geht mit, solange getippt wird.
    }
    p.m.talk = !still && n >= 0 && n < wort.length;
    let zx = p.seite === 'r' ? p.m.x + p.halb + 12 : p.seite === 'l' ? p.m.x - p.halb - 12 - w : clamp((p.da ? p.m.x : p.W / 2) - w / 2, 10, p.W - w - 10), zy = p.seite === 'o' ? (p.da ? 4 : b4(this.b)) : clamp(p.kopf, 4, Math.max(4, p.unten - h));
    if (p.seite !== 'o') zx = clamp(zx, 8, p.W - w - 8); if (was.frei) zy = Math.max(2, Math.min(zy, p.unten - h));
    if (this.x == null || still) { this.x = zx; this.y = zy; } else { this.x += (zx - this.x) * .2; this.y += (zy - this.y) * .2; }
    tafel.style.transform = `translate(${Math.round(this.x)}px,${Math.round(this.y)}px)`; tafel.style.opacity = still ? 1 : clamp((t - this.zeigt) / 160, 0, 1);
    const eh = p.m.y + 4 - p.kopf + 6, puls = was.wut > 2 && !still ? Math.floor(t / 180) % 2 * 4 : 0;
    ecken.style.cssText = `opacity:${p.da ? 1 : 0};left:${Math.round(p.m.x - p.halb + puls)}px;top:${Math.round(p.kopf - 6 + puls)}px;width:${Math.round(p.halb * 2 - puls * 2)}px;height:${Math.round(eh - puls * 2)}px;--e:${was.wut > 1 ? '#d8443a' : 'var(--ink-2)'}`;
  }
}
const b4 = (b) => b.karte.offsetTop + 24;
export { Funk, BILD, gross, REDE };
