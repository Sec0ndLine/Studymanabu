// Die Bühne: eine Uhr für alle Bewegungen, Figuren aus echten Pixelroutinen, Requisiten und Kartenteile.
// Eine Szene ist eine async-Funktion. Beginnt die nächste, bricht die laufende an ihrer nächsten Wartestelle ab.
import { G, ORB, FRAMES, TURNS, draw, drawOrb, orbColours, palette, tube, mix as blend } from '../werkstatt/pixel.js';
import { figure } from '../werkstatt/life.js';
import { feed } from '../werkstatt/food.js';
import { form } from '../werkstatt/progress.js';

const AUS = Symbol('Szene beendet'), LOOP = 3840, SPRUNG = 850;
const E = {
  lin: (t) => t, rein: (t) => t * t, raus: (t) => 1 - (1 - t) ** 3, weich: (t) => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  ueber: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, fall: (t) => t ** 2.4,
  prall: (t) => (t < .6 ? (t / .6) ** 2 : t < .85 ? 1 - .12 * Math.sin((t - .6) / .25 * Math.PI) : 1 - .03 * Math.sin((t - .85) / .15 * Math.PI))
};
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };

// ---------- Takt ----------
const aufgaben = new Set(), laeufer = new Set(); let raf = 0;
function bild(jetzt) {
  raf = 0;
  for (const a of [...aufgaben]) {
    if (a.gilt && !a.gilt()) { aufgaben.delete(a); a.rej(AUS); continue; }
    a.von ??= jetzt;
    const t = a.ms ? Math.min(1, (jetzt - a.von) / a.ms) : 1;
    try { a.fn?.(t); } catch (e) { aufgaben.delete(a); a.rej(e); continue; }
    if (t >= 1) { aufgaben.delete(a); a.res(); }
  }
  for (const l of laeufer) l(jetzt);
  if (aufgaben.size || laeufer.size) raf = requestAnimationFrame(bild);
}
const los = () => { raf ||= requestAnimationFrame(bild); };
const zug = (ms, fn, gilt) => new Promise((res, rej) => { aufgaben.add({ ms, fn, gilt, res, rej }); los(); });

// ---------- Pixelbilder: eigene Puffer je Ziel, dunkle Kontur wie in der Karte von Studymanabu ----------
const RAND = 29;
function kontur(B, n) {
  const O = B.slice(), voll = (x, y) => { if (x < 0 || y < 0 || x >= n || y >= n) return false; const c = B[y * n + x]; return c > 0 && c !== 8 && c !== 20; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!B[y * n + x] && (voll(x - 1, y) || voll(x + 1, y) || voll(x, y - 1) || voll(x, y + 1))) O[y * n + x] = RAND;
  return O;
}
/** Farben je Bild und Wutstufe. Das Planeten-Mini hat eigene Farbnummern. */
function farben(k, sp, hue = 0, wut = 0) {
  const P = sp.secret ? Object.assign(Array(RAND + 1).fill('#0b0a10'), orbColours) : palette(k, sp, hue).slice();
  P[RAND] = blend(P[4] || '#15121b', '#15121b', .55);
  if (wut) for (const c of [1, 2, 3]) P[c] = blend(P[c], c === 3 ? '#a3202a' : '#ee4434', wut * .15);
  return P;
}

/** Eine Figur. x, y sind ihre Füße in Punkten der Bühne; gr: Punkte je Pixel, gerechnet auf 48 Pixel Breite. */
class Figur {
  constructor(k, ort, { gr = 3, sitz = false, ruhig = () => false } = {}) {
    Object.assign(this, { k, sp: k.sp || feed(figure(k), k.food), stufe: k.sp ? 2 : form(k), gr, sitz, ruhig, x: 0, y: 0, r: 0, w: 0, sx: 1, sy: 1, flip: 1, hoch: 0, alpha: 1, mood: 0, gaze: [0, 0], gape: 0, arms: '', shut: false, prop: '', talk: false, wut: 0, huepf: -1e9, wackel: 0 });
    this.n = this.sp.secret ? ORB : G; this.bilder = this.sp.secret ? TURNS : FRAMES; this.P = farben(k, this.sp); this.paletten = new Map();
    this.miss();
    this.el = el('figur'); this.cv = el('', 'canvas'); this.el.append(this.cv); ort.append(this.el); this.ctx = null; this.zuletzt = ''; this.lage = '';
    this.schlag = (t) => this.male(t); this.lebe();
  }
  miss() {
    // Wo die Füße und der Scheitel sind, zeigt das Bild selbst: Jede Art ist anders hoch.
    const B = this.zeichne({ u: 0 }), zeilen = []; for (let y = 0; y < this.n; y++) for (let x = 0; x < this.n; x++) { const c = B[y * this.n + x]; if (c && c !== 8 && c !== 20) { zeilen.push(y); break; } }
    const f = G / this.n; this.fuss = this.sitz ? 37 : Math.round((zeilen.at(-1) + 1) * f); this.hoehe = clamp(Math.round(this.fuss - zeilen[0] * f), 24, 41);
  }
  /** Nachziehen, wenn das Mini beim Lernen gewachsen ist. */
  wachse() { const n = this.k.sp ? 2 : form(this.k); if (n !== this.stufe) { this.stufe = n; this.zuletzt = ''; this.miss(); } }
  lebe() { laeufer.add(this.schlag); los(); }
  zeichne(o) { return this.sp.secret ? drawOrb(this.k, this.stufe, o) : draw(this.k, this.stufe, this.sp, { ...o, only: this.sitz ? '' : 'free' }); }
  palette(f) {
    const bunt = this.k.coat === 'Regenbogen', key = (bunt ? f : 0) + '|' + this.wut;
    if (!this.paletten.has(key)) this.paletten.set(key, farben(this.k, this.sp, bunt ? f * 360 / this.bilder : 0, this.wut));
    return this.paletten.get(key);
  }
  weg() { laeufer.delete(this.schlag); this.el.remove(); }
  springe() { this.huepf = performance.now(); }
  male(jetzt) {
    if (!this.el.isConnected) { laeufer.delete(this.schlag); return; }
    const ruhig = this.ruhig(), f = ruhig ? 0 : Math.floor(jetzt / LOOP % 1 * this.bilder), hop = ruhig || jetzt - this.huepf > SPRUNG ? null : (jetzt - this.huepf) / SPRUNG;
    const g = Math.max(1, Math.round(this.gr * G / this.n * Math.min(2, devicePixelRatio || 1))), shut = this.shut || !ruhig && f === this.bilder / 16 * 11;
    const key = [f, hop && hop.toFixed(3), g, shut, this.mood, this.gaze, this.gape, this.arms, this.prop, this.talk, this.sitz, this.wut].join();
    if (key !== this.zuletzt) {
      this.zuletzt = key;
      if (this.cv.width !== this.n * g) { this.cv.width = this.cv.height = this.n * g; this.ctx = this.cv.getContext('2d'); }
      const B = this.zeichne({ u: f / this.bilder, shut, hop, gaze: this.gaze, mood: this.mood, gape: Math.round(this.gape * 4) / 4, arms: this.arms, prop: this.prop, talk: this.talk, wut: this.wut });
      tube(this.ctx, kontur(B, this.n), this.n, this.palette(f), g);
    }
    const zorn = [0, 0, .5, 1.1, 2][this.wut], q = this.gr, wa = !ruhig ? Math.sin(jetzt / 45) * this.wackel + Math.sin(jetzt / 23) * zorn : 0;
    const lage = `translate(${(this.x - 24 * q).toFixed(1)}px,${(this.y - this.fuss * q - this.hoch).toFixed(1)}px) rotate(${(this.r + wa).toFixed(2)}deg) scale(${(this.sx * this.flip).toFixed(3)},${this.sy.toFixed(3)})|${this.w}|${q}|${this.alpha}`;
    if (lage !== this.lage) {
      this.lage = lage; const s = this.el.style;
      s.width = s.height = G * q + 'px'; s.transformOrigin = `50% ${this.fuss * q}px`; s.transform = lage.split('|')[0]; s.opacity = this.alpha;
      this.cv.style.transform = this.w ? `rotate(${this.w.toFixed(1)}deg)` : '';
    }
  }
}

/** Eine Requisite in denselben Farben und derselben Pixelgröße. mal(setze, scheibe, kasten) zeichnet auf n x n. */
function requisite(n, P, gr, mal, cls = 'requisite') {
  const B = new Uint8Array(n * n), p = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < n && y < n) B[y * n + x] = c; };
  const box = (x, y, b, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < b; i++) p(x + i, y + j, c); };
  const disc = (x, y, a, b, c, tief) => { for (let j = -b; j <= b; j++) { const e = Math.round(a * Math.sqrt(1 - (j / (b + .5)) ** 2)); for (let i = -e; i <= e; i++) p(x + i, y + j, tief && (j > b * .35 || i > e - 2 && i > 0) ? tief : c); } };
  mal(p, disc, box);
  const cv = el(cls, 'canvas'), g = Math.max(1, Math.round(gr * Math.min(2, devicePixelRatio || 1)));
  cv.width = cv.height = n * g; cv.style.width = cv.style.height = n * gr + 'px'; tube(cv.getContext('2d'), kontur(B, n), n, P, g);
  return cv;
}

// ---------- Karten zerlegen ----------
function klon(quelle) {
  const k = quelle.cloneNode(true), a = quelle.querySelectorAll('input'), b = k.querySelectorAll('input');
  a.forEach((e, i) => { b[i].setAttribute('value', e.value); b[i].tabIndex = -1; });
  k.removeAttribute('id'); k.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id')); k.querySelectorAll('[for]').forEach((e) => e.removeAttribute('for'));
  const c = quelle.style.getPropertyValue('--c'); k.style.cssText = c ? '--c:' + c : ''; k.classList.remove('weg'); k.setAttribute('aria-hidden', 'true'); k.inert = true; return k;
}
/** Teilt ein Vieleck an der Geraden durch p mit Richtung a (Grad). */
function teile(poly, p, a) {
  const r = a * Math.PI / 180, nx = -Math.sin(r), ny = Math.cos(r), d = ([x, y]) => (x - p[0]) * nx + (y - p[1]) * ny;
  return [1, -1].map((s) => poly.flatMap((q, i) => {
    const z = poly[(i + 1) % poly.length], e = d(q) * s, f = d(z) * s, out = e >= 0 ? [q] : [];
    if (e > 0 && f < 0 || e < 0 && f > 0) { const t = e / (e - f); out.push([mix(q[0], z[0], t), mix(q[1], z[1], t)]); }
    return out;
  })).filter((q) => q.length > 2);
}
const mitte = (poly) => poly.reduce((m, [x, y]) => [m[0] + x / poly.length, m[1] + y / poly.length], [0, 0]);

export { AUS, E, mix, clamp, el, zug, Figur, requisite, klon, teile, mitte };
