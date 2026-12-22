// Wie jeder auf seine Art dazwischengeht. Jede Art hat drei Auftritte, einen, bei dem er sitzen bleibt, und das Zurückbringen.
// Alles hier ist Schauspiel mit Abbildern. Die echte Karte wird nur unsichtbar geschaltet, nie verändert.
import { random, WEAPONS } from '../werkstatt/pixel.js';
import { E, mix, clamp, el, zug, requisite, klon, teile, mitte } from './pauseStage.js';
import { t as tx } from './i18n.js';


/** Was eine Szene tun kann. Maße gelten in Punkten der Bühne. */
class Szene {
  constructor(buehne, gilt) { Object.assign(this, { b: buehne, m: buehne.figur, gilt, P: buehne.figur.P }); }
  get K() { const k = this.b.karte; return { x: k.offsetLeft, y: k.offsetTop, w: k.offsetWidth, h: k.offsetHeight, cx: k.offsetLeft + k.offsetWidth / 2, cy: k.offsetTop + k.offsetHeight / 2 }; }
  get knopfOrt() { const a = this.b.aktion, e = a.querySelector('button'); return { el: e, x: a.offsetLeft + e.offsetLeft, y: a.offsetTop + e.offsetTop, w: e.offsetWidth, h: e.offsetHeight }; }
  get W() { return this.b.el.clientWidth; }
  get H() { return this.b.el.clientHeight; }
  get g() { return this.W >= 700 ? 3 : 2; }
  get stange() { const k = this.K; return [k.x + k.w - (this.W >= 700 ? 92 : 62), k.y + 2]; }
  zug(ms, fn) { return zug(ms, fn, this.gilt); }
  warte(ms) { return zug(ms, null, this.gilt); }
  /** Bringt Werte eines Dings in ms zum Ziel; bogen hebt es dabei an. */
  nach(o, ziel, ms, art = E.weich, bogen = 0) {
    const von = {}; for (const k in ziel) von[k] = o[k];
    return this.zug(ms, (t) => { const e = art(t); for (const k in ziel) o[k] = mix(von[k], ziel[k], e); if (bogen) o.hoch = Math.sin(t * Math.PI) * bogen; o.setze?.(); if (t === 1 && bogen) o.hoch = 0; });
  }
  /** Trippeln wie auf dem Canvas: kleine Hüpfer, Nase voran. */
  async lauf(x, y, tempo = 420, mit) {
    const m = this.m, vx = m.x, vy = m.y, d = Math.hypot(x - vx, y - vy); if (d < 2) return;
    m.gaze = [x > vx ? 3 : -3, 0];
    await this.zug(clamp(d / tempo * 1000, 120, 1500), (t) => { m.x = mix(vx, x, t); m.y = mix(vy, y, t); m.hoch = Math.abs(Math.sin(t * d / 15 / (m.gr / 3))) * 3 * m.gr; m.r = Math.sin(t * d / 15) * 4; mit?.(t); });
    m.hoch = 0; m.r = 0; m.gaze = [0, 0];
  }
  async satz(x, y, ms = 380, hoehe = 90, mehr = {}) {
    const m = this.m; m.gaze = [clamp(Math.round((x - m.x) / 40), -3, 3), 1];
    await this.nach(m, { sy: .8, sx: 1.12 }, 130, E.raus);
    this.nach(m, { sy: 1.1, sx: .94 }, 90).catch(() => {});
    await this.nach(m, { x, y, ...mehr }, ms, E.lin, hoehe);
    m.gaze = [0, 0]; await this.platt(.78);
  }
  async platt(sy = .7) { const m = this.m; m.sy = sy; m.sx = 1 + (1 - sy) * .7; await this.zug(260, (t) => { const f = Math.cos(t * Math.PI * 2.5) * (1 - t) * (1 - sy); m.sy = 1 - f; m.sx = 1 + f * .7; }); m.sx = m.sy = 1; }
  async wackle(staerke = 5, ms = 260) { const k = this.b.karte; await this.zug(ms, (t) => { k.style.transform = t < 1 ? `translateX(${(Math.sin(t * Math.PI * 5) * staerke * (1 - t)).toFixed(1)}px)` : ''; }); }
  async beben(staerke = 6, ms = 240) { const s = this.b.el; await this.zug(ms, (t) => { s.style.translate = t < 1 ? `${(Math.sin(t * 30) * staerke * (1 - t)).toFixed(1)}px ${(Math.cos(t * 26) * staerke * .6 * (1 - t)).toFixed(1)}px` : ''; }); }
  lege(e, hinten) { (hinten ? this.b.hinten : this.b.vorn).append(e); return e; }
  verbirg(v = true) { this.b.karte.classList.toggle('weg', v); }
  /** Ein Abbild der Karte als bewegliches Ding. poly: nur dieser Teil. */
  teil(poly, quelle = this.b.karte, k = null) {
    const r = k || { x: quelle.offsetLeft, y: quelle.offsetTop, w: quelle.offsetWidth, h: quelle.offsetHeight }, e = el('teil'), c = klon(quelle);
    c.style.width = r.w + 'px'; c.style.height = r.h + 'px'; e.append(c); e.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
    const o = { el: e, x: 0, y: 0, r: 0, sx: 1, sy: 1, hoch: 0, alpha: 1, rect: r, poly };
    const [ox, oy] = poly ? mitte(poly) : [r.w / 2, r.h / 2]; o.o = [ox, oy]; e.style.transformOrigin = `${ox}px ${oy}px`;
    if (poly) c.style.clipPath = `polygon(${poly.map(([x, y]) => x.toFixed(1) + 'px ' + y.toFixed(1) + 'px').join(',')})`;
    o.setze = () => { e.style.transform = `translate(${o.x.toFixed(1)}px,${(o.y - o.hoch).toFixed(1)}px) rotate(${o.r.toFixed(2)}deg) scale(${o.sx.toFixed(3)},${o.sy.toFixed(3)})`; e.style.opacity = o.alpha; };
    this.lege(e, true); return o;
  }
  polys(schnitte) { const { w, h } = this.K; let p = [[[0, 0], [w, 0], [w, h], [0, h]]]; for (const [x, y, a] of schnitte) p = p.flatMap((q) => teile(q, [x * w, y * h], a)); return p; }
  krumen(x, y, farben, n = 10, weite = 46, hoch = 30) {
    for (let i = 0; i < n; i++) {
      const e = el('krume'), q = this.g * (1 + i % 3 % 2), a = i * 2.4, d = weite * (.5 + i % 4 / 5); e.style.cssText = `left:${x}px;top:${y}px;width:${q}px;height:${q}px;background:${farben[i % farben.length]}`; this.lege(e);
      this.zug(420 + i % 3 * 90, (t) => { e.style.transform = `translate(${Math.round(Math.cos(a) * d * E.raus(t))}px,${Math.round(Math.sin(a) * d * .5 * E.raus(t) - hoch * Math.sin(t * Math.PI * .9) + t * t * 30)}px)`; e.style.opacity = t < .7 ? 1 : (1 - t) / .3; if (t === 1) e.remove(); }).catch(() => e.remove());
    }
  }
  async sag(text, ms = 1500) {
    const e = el('sprech'); e.textContent = text; this.lege(e); const m = this.m;
    const ort = () => { const w = e.offsetWidth, x = clamp(m.x - w / 2, 8, this.W - w - 8); e.style.left = x + 'px'; e.style.top = Math.max(4, m.y - 29 * m.gr - e.offsetHeight) + 'px'; e.style.setProperty('--zipfel', clamp(m.x - x, 14, w - 14) + 'px'); };
    ort(); try { await this.zug(ms, (t) => { ort(); e.style.opacity = t < .9 ? 1 : (1 - t) * 10; }); } finally { e.remove(); }
  }
  knopf(v) { this.b.aktion.classList.toggle('weg', !v); }
  /** Die Karte kommt (wieder) herein, bevor er dazwischengeht. */
  async herein() {
    this.b.leeren(); const k = this.b.karte; Object.assign(this.m, { mood: 0, gape: 0, arms: '', shut: false, talk: false, prop: '', wackel: 0, sx: 1, sy: 1, r: 0, alpha: 1 }); this.m.cv.style.clipPath = ''; this.verbirg(false); this.knopf(true);
    await this.zug(300, (t) => { const e = E.ueber(t); k.style.transform = t < 1 ? `translateY(${((1 - e) * 60).toFixed(1)}px)` : ''; k.style.opacity = t < 1 ? Math.min(1, t * 2.5) : ''; });
  }
  /** Füße auf die Karte, groß und unverrückbar. */
  sitzplatz(f = 2) { const k = this.K, gr = Math.min(this.g * f, (k.h + 60) / 32), m = this.m; return { x: k.cx, y: k.y + Math.min(k.h - 14, k.h / 2 + 13 * gr), gr }; }
  grund() { const m = this.m, [x, y] = this.stange; Object.assign(m, { x, y, gr: this.g, r: 0, w: 0, sx: 1, sy: 1, flip: 1, hoch: 0, alpha: 1, mood: 0, gape: 0, arms: '', shut: false, prop: '', talk: false, wackel: 0, gaze: [0, 0] }); m.cv.style.clipPath = ''; m.el.querySelectorAll('.dran').forEach((e) => e.remove()); }
}

/** Etwas, das an der Figur hängt: Pfote, Leine, Karte im Bauch. x, y in Pixeln der Figur. */
function dran(m, e, x, y) { e.classList.add('dran'); e.style.left = x * m.gr + 'px'; e.style.top = y * m.gr + 'px'; m.el.append(e); return e; }

// ==================== Schwert ====================
const schwert = {
  async hieb(s, von, nach, w0, w1) {
    const m = s.m, dx = nach[0] - von[0], dy = nach[1] - von[1], lang = Math.hypot(dx, dy), e = s.lege(el('hieb')), q = 18 * m.gr;
    e.style.cssText = `left:${von[0]}px;top:${von[1]}px;width:${lang}px;transform:rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg) scaleX(0)`;
    await s.zug(95, (t) => { m.x = mix(von[0], nach[0], t); m.y = mix(von[1], nach[1], t) + q; m.w = mix(w0, w1, t); e.style.transform = e.style.transform.replace(/scaleX\(.*\)/, `scaleX(${t})`); });
    s.zug(300, (t) => { e.style.opacity = 1 - t; e.style.height = 13 * (1 - t) + 'px'; if (t === 1) e.remove(); }).catch(() => e.remove());
  },
  async aushol(s, x, y, w) { // ausholen und innehalten: die Klinge zittert, dann blitzt sie
    const m = s.m, q = 18 * s.g * 1.5;
    const gr = s.g * 1.5; m.gaze = [2, 1]; await s.nach(m, { x, y: y + 18 * gr, w, gr }, 300, E.ueber, 46);
    m.wackel = .8; await s.warte(150); const f = s.lege(el('blitzen')); f.style.left = m.x + 'px'; f.style.top = m.y - q * 2.4 + 'px';
    try { await s.warte(230); } finally { f.remove(); m.wackel = 0; }
  },
  async falle(s, stuecke, richtung, ms = 620) { // erst geschieht nichts, dann rutscht alles auseinander
    await Promise.all(stuecke.map(async (o, i) => { const z = richtung(o, i); await s.warte(z.warte || 0); await s.nach(o, { x: z.x, y: z.y, r: z.r }, ms, E.prall); }));
  },
  async eins(s) {
    const m = s.m, k = s.K, a = Math.atan2(-k.h * .62, k.w + 40) * 180 / Math.PI;
    await this.aushol(s, k.x - 8, k.y + k.h * .84, -150);
    const teile = s.polys([[.5, .5, a]]).map((p) => s.teil(p)); s.verbirg();
    await this.hieb(s, [k.x - 8, k.y + k.h * .84], [k.x + k.w - 10, k.y + k.h * .16], -150, 40);
    await s.nach(m, { w: 0, x: k.x + k.w - 34 }, 160, E.raus); m.mood = 3; await s.warte(420);
    m.gaze = [-3, 1]; m.mood = 0;
    await this.falle(s, teile, (o) => (o.o[1] < k.h / 2 ? { x: -26, y: -6, r: a / 5 - 2 } : { x: 22, y: 30, r: 4.5, warte: 90 }));
    await s.satz(k.x + k.w * .78, k.y + k.h * .8, 300, 50); await s.warte(300); m.mood = 1; await s.warte(900); m.mood = 0;
  },
  async zwei(s) {
    const m = s.m, k = s.K, L = k.x + 10, R = k.x + k.w - 10, o = k.y, h = k.h;
    await this.aushol(s, L, o + h * .9, -140);
    const teile = s.polys([[.5, .5, -18], [.5, .5, 22], [.5, .55, -2]]).map((p) => s.teil(p)); s.verbirg();
    await this.hieb(s, [L, o + h * .8], [R, o + h * .1], -140, 60); await s.warte(60);
    await this.hieb(s, [R, o + h * .9], [L, o + h * .12], 150, -60); await s.warte(60);
    await this.hieb(s, [L, o + h * .55], [R, o + h * .52], -90, 360); m.w = 0; m.shut = true; await s.warte(480); m.shut = false;
    await this.falle(s, teile, (t, i) => { const dx = (t.o[0] - k.w / 2) / k.w, dy = (t.o[1] - h / 2) / h; return { x: dx * 90, y: dy * 50 + 18, r: dx * 26 + (i % 2 ? 5 : -4), warte: i * 45 }; }, 560);
    await s.satz(k.cx, o + h * .62, 320, 80); m.mood = 3; await s.warte(800); m.mood = 0;
  },
  async drei(s) { // Küchenschneider: dreht sich durch, Streifen kippen um wie Dominosteine
    const m = s.m, k = s.K, n = s.W >= 700 ? 9 : 6, teile = [], q = 18 * s.g * 1.5;
    await this.aushol(s, k.x - 6, k.cy, -60);
    const p = s.polys(Array.from({ length: n - 1 }, (_, i) => [(i + 1) / n, .5, 90 + (i % 2 ? 4 : -4)])); for (const x of p) teile.push(s.teil(x)); teile.sort((a, b) => a.o[0] - b.o[0]); s.verbirg();
    let fertig = 0; const x0 = m.x, faelle = [];
    await s.zug(900, (t) => {
      m.x = mix(x0, k.x + k.w + 4, t); m.y = k.cy + q + Math.sin(t * 9) * 8; m.w = -60 + t * 1500;
      while (fertig < n && m.x > k.x + k.w * (fertig + .9) / n) { const o = teile[fertig], i = fertig++; faelle.push(s.nach(o, { y: 14 + i % 3 * 12, x: (i - n / 2) * 5, r: 7 + i % 4 * 4 }, 420, E.prall)); s.krumen(m.x, k.cy + 10, ['#fff', '#dedbd4'], 3, 24, 20); }
    });
    await Promise.all(faelle); await s.nach(m, { w: 1440, x: k.x + k.w - 40 }, 200, E.raus); m.w = 0; m.gaze = [-3, 1]; await s.warte(500);
    await s.satz(k.cx, k.y + k.h * .7, 420, 90); m.mood = 3; await s.warte(700); m.mood = 0;
  },
  async sitzt(s) { // von oben mitten hinein
    const m = s.m, k = s.K, gr = s.g * 2.2;
    await s.nach(m, { sy: .78 }, 160); await s.nach(m, { y: -20, sy: 1.1 }, 260, E.rein); Object.assign(m, { x: k.cx, w: 0, gr, sy: 1 }); if (WEAPONS.has(m.sp.body)) m.cv.style.clipPath = 'inset(0 0 21%)';
    await s.warte(560);
    const ziel = k.y + k.h * .62 + 5 * gr; await s.zug(120, (t) => { m.y = mix(-20, ziel, t); m.sy = 1.15; });
    this.zersplittert(s); s.beben(8).catch(() => {}); s.krumen(k.cx, ziel - 5 * gr, ['#fff', '#dedbd4', '#a58b75'], 14, 90, 50); const e = s.lege(el('schlitz'), true); e.style.cssText = `left:${k.cx - 8 * gr}px;top:${ziel - 5 * gr}px;width:${16 * gr}px;height:${2 * gr}px`;
    m.sy = 1; await s.zug(620, (t) => { m.r = Math.sin(t * 34) * 9 * (1 - t) ** 2; }); m.r = 0; m.gaze = [0, 0]; await s.warte(300);
  },
  zersplittert(s) { const k = s.K; s.verbirg(); for (const p of s.polys([[.5, .62, 12], [.5, .62, -38], [.5, .62, 74]])) { const o = s.teil(p), dx = (o.o[0] - k.w / 2) / k.w, dy = (o.o[1] - k.h * .62) / k.h; o.x = dx * 22; o.y = dy * 16; o.r = dx * 3; o.setze(); } },
  async greif(s) { // zwei Hiebe, dann fällt der Knopf in Stücken herunter
    const m = s.m, r = s.knopfOrt, k = s.K; m.w = 0; m.gaze = [0, 3]; await s.warte(350); await this.aushol(s, r.x - 12, r.y + r.h, -150);
    const st = [[.3, .5, 62], [.68, .5, -58]].reduce((p, [x, y, a]) => p.flatMap((q) => teile(q, [x * r.w, y * r.h], a)), [[[0, 0], [r.w, 0], [r.w, r.h], [0, r.h]]]).map((p) => s.teil(p, r.el, r)); s.knopf(false);
    await this.hieb(s, [r.x - 12, r.y + r.h + 4], [r.x + r.w + 12, r.y - 4], -150, 40); await s.warte(60); await this.hieb(s, [r.x + r.w + 12, r.y + r.h + 4], [r.x - 12, r.y - 4], 150, -40); m.w = 0; m.shut = true; await s.warte(420); m.shut = false;
    s.krumen(r.x + r.w / 2, r.y + r.h / 2, ['#fff', '#dedbd4', '#a58b75'], 8, 70, 30);
    await Promise.all(st.map(async (o, i) => { await s.warte(i * 70); await s.nach(o, { x: (i - 1) * 46, y: s.H - r.y + 40, r: (i - 1) * 60 + 25 }, 520, E.rein); o.el.remove(); }));
    await s.satz(k.cx, k.y + k.h * .7, 420, 90); m.mood = 3; await s.warte(700); m.mood = 0;
  },
  async nein(s) { const m = s.m; m.gaze = [0, 0]; await s.zug(520, (t) => { m.r = Math.sin(t * 28) * 7 * (1 - t); }); m.r = 0; },
  async bring(s) { // klebt sie wieder zusammen
    const m = s.m, k = s.K, st = s.polys([[.5, .5, -14], [.42, .5, 68]]).map((p) => s.teil(p)); s.verbirg();
    st.forEach((o, i) => { o.x = (i % 2 ? 1 : -1) * (30 + i * 12); o.y = 60 + i * 14; o.r = i % 2 ? 14 : -11; o.alpha = 0; o.setze(); });
    await Promise.all(st.map((o) => s.nach(o, { alpha: 1 }, 200)));
    for (const [i, o] of st.entries()) { s.lauf(k.x + k.w * (.25 + i * .18), k.y + 2, 700).catch(() => {}); await s.nach(o, { x: 0, y: 0, r: 0 }, 330, E.ueber); }
    const quer = (x) => .5 - (x - .5) * k.w * Math.tan(14 * Math.PI / 180) / k.h, baender = [[.24, quer(.24), 76], [.76, quer(.76), 76], [.42 - .3 * k.h / Math.tan(68 * Math.PI / 180) / k.w, .2, -22]].map(([x, y, a]) => { const e = s.lege(el('klebe')); e.style.cssText = `left:${k.x + k.w * x}px;top:${k.y + k.h * y}px;rotate:${a}deg`; e.style.scale = 0; return e; });
    for (const [i, e] of baender.entries()) { m.huepf = performance.now(); await s.satz(k.x + k.w * [.24, .76, .42][i], k.y + 2, 200, 40); await s.zug(120, (t) => { e.style.scale = E.ueber(t); }); }
    await s.warte(350); s.verbirg(false); s.b.hinten.replaceChildren(); m.mood = 3; await s.zug(400, (t) => baender.forEach((e) => { e.style.opacity = 1 - t; })); baender.forEach((e) => e.remove());
  }
};

// ==================== Schleim ====================
const schleim = {
  maul: (m) => [m.x, m.y - (m.sp.secret ? 13 : 5) * m.gr],
  /** Die Karte fließt in Streifen in den Mund: was nah ist, zuerst. */
  async saug(s, quellen, ms = 1150) {
    const m = s.m, streifen = [];
    for (const q of quellen) {
      const r = { x: q.offsetLeft, y: q.offsetTop, w: q.offsetWidth, h: q.offsetHeight }, n = Math.max(4, Math.min(26, Math.round(r.h / 9)));
      for (let i = 0; i < n; i++) { const a = r.h * i / n, z = r.h * (i + 1) / n + .7; const o = s.teil([[0, a], [r.w, a], [r.w, z], [0, z]], q, r); o.el.classList.add('streif'); streifen.push({ o, x: r.x + r.w / 2, y: r.y + (a + z) / 2, i: streifen.length }); }
      q.classList.add('weg');
    }
    const [mx, my] = this.maul(m), weit = Math.max(...streifen.map((t) => Math.abs(t.y - my))), P = s.P, bits = [];
    for (let i = 0; i < 22; i++) { const e = el('krume'), q = s.g * (i % 3 ? 1 : 2); e.style.cssText = `left:0;top:0;width:${q}px;height:${q}px;background:${[P[1], P[10], '#fff6e0', P[3]][i % 4]};opacity:0`; s.lege(e); bits.push(e); }
    await s.zug(ms, (t) => {
      for (const p of streifen) {
        const fern = Math.abs(p.y - my) / weit, q = clamp((t - fern * .42) / .55, 0, 1), e = q ** 2.1, dreh = Math.sin(q * Math.PI * 2.4 + fern * 5) * 46 * Math.sin(q * Math.PI) * (1 - fern * .3);
        Object.assign(p.o, { x: (mx - p.x) * e + dreh, y: (my - p.y) * e, sx: Math.max(.02, 1 - e * 1.02), sy: 1 + Math.sin(q * Math.PI) * .25, r: dreh * .12, alpha: q >= 1 ? 0 : 1 }); p.o.setze();
      }
      bits.forEach((e, i) => { const z = (t * 2.3 + i / 22) % 1, a = i * 2.4 + z * 9, d = (1 - z) ** 1.3 * 190; e.style.transform = `translate(${Math.round(mx + Math.cos(a) * d)}px,${Math.round(my + Math.sin(a) * d * .55)}px)`; e.style.opacity = z > .06 && t < .93 ? .9 : 0; });
      m.wackel = 1.2; m.sx = 1 + E.rein(t) * .42; m.sy = 1 + E.rein(t) * .16;
    });
    m.wackel = 0; streifen.forEach((p) => p.o.el.remove()); bits.forEach((e) => e.remove());
  },
  async schluck(s) { const m = s.m; m.gape = 0; await s.zug(420, (t) => { const f = Math.sin(t * Math.PI * 3) * (1 - t) * .16; m.sx = 1.42 - f; m.sy = 1.16 + f; }); },
  async ruelps(s) {
    const m = s.m; m.gaze = [0, 0]; m.shut = true; await s.nach(m, { sy: .98, sx: 1.5 }, 240); m.shut = false; m.gape = .7; m.sy = 1.24; m.sx = 1.3;
    const buch = [...(s.b.karte.querySelector('.fc-front')?.textContent || 'abc').replace(/\s/g, '')].slice(0, 3);
    buch.forEach((c, i) => { const e = s.lege(el('buchstabe')); e.textContent = c; e.style.opacity = 0; const [x, y] = this.maul(m); s.zug(1100, (t) => { e.style.transform = `translate(${x + (i - 1) * 34 * t - 8}px,${y - 26 - E.raus(t) * (60 + i * 14)}px) rotate(${(i - 1) * 30 * t}deg)`; e.style.opacity = 1 - t ** 3; if (t === 1) e.remove(); }).catch(() => e.remove()); });
    await s.warte(300); m.gape = 0; await s.nach(m, { sx: 1.16, sy: 1.02 }, 420, E.ueber);
  },
  async oeffne(s) { const m = s.m; await s.nach(m, { sy: .82, sx: 1.12 }, 200); await s.zug(220, (t) => { m.gape = t; m.sy = mix(.82, 1.1, t); m.sx = 1; }); m.arms = 'up'; },
  async eins(s) {
    const m = s.m, k = s.K, gr = s.g * 1.6; s.knopf(false); await s.satz(k.cx, Math.min(s.H - 4, k.y + k.h + 16 * gr), 480, 70, { gr }); m.gaze = [0, -2]; await s.warte(220);
    await this.oeffne(s); await this.saug(s, [s.b.karte]); m.arms = ''; await this.schluck(s); await s.warte(500); await this.ruelps(s); await s.satz(k.cx, k.y + k.h * .78, 300, 40); s.knopf(true); m.mood = 1; await s.warte(700); m.mood = 0;
  },
  async zwei(s) { // vom Rand aus, diesmal samt Knopf
    const m = s.m, k = s.K; await s.lauf(k.x + 60, k.y + 2); m.gaze = [2, 2]; await s.warte(260); m.gaze = [0, 0]; await s.warte(350);
    await s.satz(k.x + 50, k.y + k.h * .7, 260, 40, { gr: s.g * 1.6 }); await this.oeffne(s); const akt = s.b.aktion.querySelector('button'), r = s.b.aktion;
    await this.saug(s, [s.b.karte, r], 1300); m.arms = ''; await this.schluck(s); await s.warte(260); await this.ruelps(s);
    r.classList.remove('weg'); await s.zug(420, (t) => { akt.style.transform = t < 1 ? `translateY(${-70 * (1 - E.prall(t))}px)` : ''; }); m.gaze = [3, 2]; await s.warte(500); m.gaze = [0, 0];
  },
  async drei(s) { // springt drauf und schlürft den Rest wie eine Nudel
    const m = s.m, k = s.K; m.gaze = [0, 3]; await s.lauf(k.cx, k.y + 2, 300); await s.nach(m, { sy: .7, sx: 1.2 }, 260); m.sy = 1.15; m.sx = .9; m.gape = 1; m.arms = 'up';
    const o = s.teil(null); s.verbirg(); await s.nach(m, { y: k.y + k.h * .78, gr: s.g * 1.7 }, 520, E.rein, 150); m.arms = '';
    s.beben(5).catch(() => {}); m.sy = .6; m.sx = 1.6; await s.nach(o, { sx: .22, sy: .34, y: k.h * .16 }, 110); s.b.vorn.append(m.el); await s.nach(m, { sy: 1.1, sx: 1.4 }, 160, E.ueber); o.el.remove(); m.gape = .3;
    const zipfel = s.teil([[0, k.h * .3], [150, k.h * .3], [150, k.h * .3 + 26], [0, k.h * .3 + 26]]); zipfel.el.style.transformOrigin = `0px ${k.h * .3 + 13}px`; s.b.vorn.append(zipfel.el);
    const [mx, my] = this.maul(m); zipfel.x = mx - k.x; zipfel.y = my - k.y - k.h * .3 - 13; zipfel.r = 70; zipfel.setze(); await s.warte(420); m.gaze = [0, 2];
    await s.zug(620, (t) => { zipfel.sx = 1 - t; zipfel.r = 70 + Math.sin(t * 30) * 12; m.talk = true; zipfel.setze(); }); m.talk = false; zipfel.el.remove(); m.gape = 0; await this.schluck(s); m.shut = true; await s.warte(380); m.shut = false; await s.nach(m, { sx: 1.16, sy: 1.02 }, 300);
  },
  bauch(s) { const m = s.m, k = s.K, c = klon(s.b.karte), e = el('bauch'), b = 9 * m.gr; c.style.width = k.w + 'px'; c.style.height = k.h + 'px'; c.style.transform = `scale(${b / k.w})`; e.style.width = b + 'px'; e.style.height = k.h * b / k.w + 'px'; e.append(c); dran(m, e, 23.5, m.fuss - m.hoehe * .42); },
  async sitzt(s) { // groß und rund, die Karte sieht man noch im Bauch
    const m = s.m, z = s.sitzplatz(3.3); await s.satz(s.K.cx, s.K.y + s.K.h * .8, 320, 60); await this.oeffne(s); await this.saug(s, [s.b.karte], 800); m.arms = ''; m.gape = 0;
    await s.nach(m, { gr: z.gr, sx: 1.12, sy: 1, y: s.K.y + s.K.h - 22 }, 620, E.ueber); this.bauch(s); await s.platt(.86); m.sx = 1.08; m.shut = true; await s.warte(500); m.shut = false;
  },
  async greif(s) { // der Knopf hinterher, als Nachtisch
    const m = s.m, r = s.knopfOrt, k = s.K, gr = s.g * 1.5; m.gaze = [0, 3]; await s.warte(350); await s.satz(clamp(r.x - 13 * gr, 14 * gr, s.W), Math.min(s.H - 4, r.y + r.h + 4 * gr), 420, 60, { gr }); m.gaze = [3, 0]; await s.warte(260); m.gaze = [0, 0];
    await this.oeffne(s); await this.saug(s, [s.b.aktion], 850); m.arms = ''; await this.schluck(s); await s.satz(k.cx, k.y + k.h * .78, 340, 50); await s.nach(m, { sx: 1.16, sy: 1.02 }, 260, E.ueber); m.mood = 1; await s.warte(700); m.mood = 0;
  },
  async nein(s) { const m = s.m; s.krumen(m.x, m.y - 6, [s.P[1], s.P[10]], 6, 80, 20); await s.zug(640, (t) => { const f = Math.sin(t * Math.PI * 4) * (1 - t) * .14; m.sx = 1.08 + f; m.sy = 1 - f; }); },
  async bring(s) {
    const m = s.m, k = s.K, g = s.g; s.verbirg(); Object.assign(m, { x: k.cx, y: k.y + k.h - 8, gr: g * 1.5, sx: 1.3, sy: 1.1 }); m.gaze = [0, -2]; await s.warte(350); m.shut = true; await s.nach(m, { sx: 1.45, sy: .8 }, 320); m.shut = false; m.gape = 1; m.sx = .9; m.sy = 1.25;
    const o = s.teil(null); o.sx = o.sy = .05; const my = this.maul(m)[1] - k.cy; o.y = my; o.setze(); s.b.vorn.append(o.el);
    s.krumen(m.x, m.y - 5 * m.gr, [s.P[1], s.P[10], s.P[3]], 14, 130, 70); s.nach(m, { sx: 1, sy: 1 }, 400, E.ueber).catch(() => {});
    await s.zug(620, (t) => { const e = E.ueber(t); o.sx = o.sy = mix(.05, 1, e); o.r = (1 - t) * -380; o.y = my * (1 - t) - Math.sin(t * Math.PI) * 60; o.setze(); });
    s.verbirg(false); o.el.remove(); m.gape = 0; s.wackle(3).catch(() => {}); const [x, y] = s.stange; await s.nach(m, { x, y, gr: g }, 420, E.lin, 60); await s.platt(); m.mood = 1;
  }
};

// ==================== Katze ====================
const katze = {
  pfote(m, x, y, lang = 13, r = 0) { const e = dran(m, requisite(24, m.P, m.gr, (p, d, b) => { d(4, 9, 3, 3, 1, 2); b(4, 6, lang - 3, 6, 1); b(4, 11, lang - 3, 1, 2); d(lang, 9, 4, 4, 1, 2); b(lang + 2, 7, 3, 1, 3); b(lang + 2, 10, 3, 1, 3); }, 'requisite pfote'), x - 4, y - 9); e.style.transformOrigin = `${4 * m.gr}px ${9 * m.gr}px`; e.style.rotate = r + 'deg'; return e; },
  async putz(s, ms = 1500) { const m = s.m, p = this.pfote(m, 29, 31, 8, -118); m.shut = true; m.gaze = [1, 0]; try { await s.zug(ms, (t) => { const a = Math.sin(t * ms / 110); p.style.transform = `rotate(${(a * 14).toFixed(1)}deg)`; m.r = -4 + a * 1.5; }); } finally { p.remove(); m.shut = false; m.r = 0; m.gaze = [0, 0]; } },
  /** Langsam schieben, Blickkontakt, noch ein Stück, dann schubs. */
  async schieb(s, o, weg, pfote, mit = 1) {
    const m = s.m; let x = 0, y = 0;
    for (const [f, halt] of [[.22, 560], [.5, 680], [.74, 420]]) {
      m.gaze = [weg[0] > 0 ? 2 : 0, 2]; const nx = weg[0] * f, ny = weg[1] * f, dx = nx - x, dy = ny - y; s.nach(m, { x: m.x + dx * mit, y: m.y + dy * mit }, 260).catch(() => {});
      await Promise.all([s.nach(o, { x: nx, y: ny }, 260), s.zug(260, (t) => { pfote.style.translate = `${Math.sin(t * Math.PI) * 4 * m.gr * (weg[0] > 0 ? 1 : 0)}px ${Math.sin(t * Math.PI) * 3 * m.gr * (weg[1] > 0 ? 1 : 0)}px`; })]); x = nx; y = ny;
      m.gaze = [0, 0]; await s.warte(halt);
    }
    await s.zug(90, (t) => { pfote.style.translate = `${weg[0] > 0 ? t * 6 * m.gr : 0}px ${weg[1] > 0 ? t * 6 * m.gr : 0}px`; });
  },
  async eins(s) {
    const m = s.m, k = s.K, z = s.sitzplatz(1.8); await s.lauf(k.x + k.w * .62, k.y + 2, 240); m.gaze = [0, 3]; await s.warte(420); s.wackle(4, 420).catch(() => {});
    await s.satz(k.cx, z.y, 420, 70, { gr: z.gr }); m.gaze = [-2, 0]; await s.warte(500); m.gaze = [2, 0]; await s.warte(500); m.gaze = [0, 0]; m.shut = true; await s.warte(420); m.shut = false; await s.warte(500); await this.putz(s);
  },
  async stoss(s) { // der Knopf muss weg
    const m = s.m, r = s.knopfOrt, g = s.g * 1.25; m.gr = g;
    await s.satz(r.x - 18 * g, Math.min(s.H - 4, r.y + r.h), 420, 90); await s.warte(300); const o = s.teil(null, r.el, r); s.knopf(false); const p = this.pfote(m, 28, 31);
    await this.schieb(s, o, [r.w * .9, 0], p); m.gaze = [3, 1];
    s.nach(o, { x: r.w * 1.5 }, 620, E.raus).catch(() => {}); s.nach(o, { r: 150 }, 620, E.lin).catch(() => {}); p.remove(); await s.zug(620, (t) => { o.y = t * t * (s.H - r.y + 60) - Math.sin(Math.min(1, t * 2) * Math.PI) * 12; });
    o.el.remove(); m.gaze = [3, 3]; await s.warte(700); m.gaze = [0, 0]; await s.warte(800);
  },
  async zwei(s) { await this.stoss(s); s.knopf(true); const m = s.m, z = s.sitzplatz(1.8); await s.satz(z.x, z.y, 380, 70, { gr: z.gr }); },
  async greif(s) { await this.stoss(s); const z = s.sitzplatz(1.8); await s.satz(z.x, z.y, 380, 70, { gr: z.gr }); await this.putz(s, 1100); },
  async drei(s) { // die ganze Karte wandert über die Tischkante
    const m = s.m, k = s.K, g = s.g * 1.4; await s.satz(k.x + k.w * .5, k.y + 3, 320, 40, { gr: g }); await s.warte(350); const o = s.teil(null); s.verbirg(); s.b.hinten.append(o.el); const p = this.pfote(m, 27, 36, 10, 80);
    const tief = s.H - k.y - 40; s.zug(1900, (t) => { if (t > .2) s.b.aktion.style.transform = t < 1 ? `translateY(${Math.max(0, o.y - 14)}px)` : s.b.aktion.style.transform; }).catch(() => {});
    await this.schieb(s, o, [0, Math.min(tief, k.h * .7)], p, .92); s.knopf(false); s.b.aktion.style.transform = '';
    s.nach(o, { r: 13 }, 420, E.rein).catch(() => {}); await s.nach(o, { y: s.H - k.y + 60 }, 460, E.rein); o.el.remove(); p.remove(); m.gaze = [0, 3]; await s.warte(800); m.gaze = [0, 0]; m.shut = true; await s.warte(450); m.shut = false; await s.satz(k.cx, k.y + k.h * .8, 320, 40); s.knopf(true); await this.putz(s, 1100);
  },
  async sitzt(s) { const m = s.m, z = s.sitzplatz(2.7); await s.satz(z.x, z.y, 480, 110, { gr: z.gr }); s.beben(5).catch(() => {}); await s.warte(350); m.gaze = [0, 0]; m.shut = true; await s.warte(500); m.shut = false; await this.putz(s, 1300); },
  async nein(s) { const m = s.m, r = s.b.aktion.querySelector('button'); m.gaze = [0, 3]; const p = this.pfote(m, 27, 36, 9, 78); try { await s.zug(420, (t) => { p.style.translate = `0 ${Math.abs(Math.sin(t * Math.PI * 2)) * 4 * m.gr}px`; r.style.transform = t < 1 ? `translateY(${Math.abs(Math.sin(t * Math.PI * 2)) * 5}px) rotate(${Math.sin(t * 12) * 2}deg)` : ''; }); } finally { p.remove(); r.style.transform = ''; m.gaze = [0, 0]; } },
  async bring(s) { // zieht sie von unten wieder auf den Tisch
    const m = s.m, k = s.K, o = s.teil(null); s.verbirg(); s.knopf(false); o.y = s.H - k.y + 20; o.r = -6; o.setze(); Object.assign(m, { x: k.cx, y: k.y + 3, gr: s.g * 1.3 }); m.gaze = [0, 3]; await s.warte(500); const p = this.pfote(m, 27, 36, 10, 80);
    for (const f of [.62, .3, 0]) { await Promise.all([s.nach(o, { y: (s.H - k.y) * f, r: -6 * f }, 340, E.raus), s.zug(340, (t) => { p.style.translate = `0 ${(1 - t) * 5 * m.gr}px`; m.sy = 1 - Math.sin(t * Math.PI) * .1; })]); await s.warte(170); }
    p.remove(); s.verbirg(false); o.el.remove(); s.knopf(true); m.gaze = [0, 0]; const [x, y] = s.stange; await s.nach(m, { gr: s.g }, 200); await s.lauf(x, y, 300); m.shut = true; await s.warte(350); m.shut = false; m.mood = 1;
  }
};

// ==================== Hund ====================
const ROT = (P) => { const Q = P.slice(); Q[1] = '#d24a54'; Q[2] = '#b23644'; Q[3] = '#7c2233'; Q[12] = '#d7dde6'; Q[13] = '#9aa4b4'; return Q; };
const hund = {
  leine(m) { return dran(m, requisite(34, ROT(m.P), m.gr, (p, d, b) => { for (let i = 0; i < 10; i++) b(2 + i, 8 + Math.round(Math.sin(i / 9 * 2.2) * 6), 1, 2, i % 3 === 2 ? 2 : 1); for (let a = 0; a < 6.28; a += .05) p(19 + Math.cos(a) * 7, 13 + Math.sin(a) * 6, Math.sin(a) > .2 ? 2 : 1); b(0, 7, 3, 2, 13); p(0, 7, 12); }, 'requisite leine'), 22, 20); },
  async freu(s, ms = 900) { const m = s.m; m.mood = 1; await s.zug(ms, (t) => { m.r = Math.sin(t * ms / 45) * 4; }); m.r = 0; m.mood = 0; },
  async lauer(s) { const m = s.m; await s.nach(m, { sy: .74, sx: 1.12 }, 240); await s.zug(520, (t) => { m.r = Math.sin(t * 34) * 4; }); m.r = 0; },
  /** Trägt die Karte am Maul. o hängt schief hinterher. */
  haelt(s, o, seite) { const m = s.m, k = s.K, mx = m.x + 4 * seite * m.gr, my = m.y - m.hoch - 14 * m.gr; o.x = mx - k.x - (seite > 0 ? 0 : k.w); o.y = my - k.y - k.h * .12; },
  async eins(s) {
    const m = s.m, k = s.K, gr = s.g * 1.6; await s.satz(k.x + k.w - 10, k.y + k.h + 20, 400, 60, { gr }); m.flip = -1; m.gaze = [-3, 0]; await this.lauer(s); m.gape = .6; await s.satz(k.x + k.w - 14, k.y + k.h * .6, 200, 24); const o = s.teil(null); s.verbirg(); o.el.style.transformOrigin = `${k.w}px ${k.h * .4}px`;
    for (const r of [3, -2, 5]) { await s.nach(o, { r, x: 8 }, 110); await s.nach(o, { x: 0 }, 90); } await s.warte(120); m.flip = 1;
    const x0 = m.x; await s.lauf(s.W + k.w + 60, k.y + k.h * .7, 1150, (t) => { o.x = m.x - x0; o.y = -m.hoch * .4; o.r = 9 + Math.sin(t * 40) * 4; o.setze(); }); o.el.remove(); m.gape = 0; await s.warte(650);
    m.x = s.W + 60; m.flip = -1; await s.lauf(k.cx, k.y + k.h * .74, 620); m.flip = 1; await s.platt(.8); await this.freu(s, 1300);
  },
  async zwei(s) { // Tauziehen, bis ein Stück fehlt
    const m = s.m, k = s.K; m.flip = 1; await s.satz(k.x + k.w * .72, k.y + k.h + 24, 380, 60, { gr: s.g * 1.6 }); m.gape = .6; m.gaze = [0, -2]; await s.nach(m, { y: k.y + k.h + 10 }, 100); const o = s.teil(null); s.verbirg(); o.el.style.transformOrigin = `${k.w * .3}px 0px`;
    for (const [r, y, x] of [[2.5, 8, 18], [-1.5, 3, -16], [4, 14, 24], [-2, 4, -18], [5.5, 20, 30]]) { const dx = x - (m.zx || 0); m.zx = x; await Promise.all([s.nach(o, { r, y }, 150, E.raus), s.nach(m, { x: m.x + dx, r: x / 2.2 }, 150, E.raus)]); await s.warte(70); } m.zx = 0;
    // Das Loch hat Stufen wie seine Zähne.
    const q = s.g * 4, bx = Math.round(k.w * .72 / q) * q, w = 5, poly = [[0, 0], [k.w, 0], [k.w, k.h]]; for (const [i, j] of [[w, 0], [w, 2], [w - 1, 2], [w - 1, 4], [2, 4], [2, 5], [-2, 5], [-2, 4], [1 - w, 4], [1 - w, 2], [-w, 2], [-w, 0]]) poly.push([bx + i * q, k.h - j * q]); poly.push([0, k.h]);
    const ganz = o.el; const rest = s.teil(poly); rest.el.style.transformOrigin = `${k.w * .3}px 0px`; Object.assign(rest, { r: o.r, y: o.y }); rest.setze(); ganz.remove(); s.krumen(m.x, k.y + k.h, ['#fff', '#dedbd4', s.P[1]], 10, 70, 40);
    s.zug(900, (t) => { rest.r = 5.5 * Math.cos(t * 11) * (1 - t) + 2.5 * t; rest.y = 20 * (1 - t) + 6; rest.setze(); }).catch(() => {}); m.gaze = [0, 0]; await s.nach(m, { x: m.x + 60 * (s.W >= 700 ? 1 : .3), y: Math.min(s.H - 4, m.y + 20), r: 360 }, 480, E.raus, 40); m.r = 0; m.gape = 0; await s.platt(); m.talk = true; await s.warte(1000); m.talk = false; await s.satz(k.cx, k.y + k.h * .74, 340, 60); await this.freu(s, 700);
  },
  async drei(s) { // weg ist sie, und von der anderen Seite kommt er mit der Leine
    const m = s.m, k = s.K; m.flip = 1; await s.satz(k.x - 6, k.y + k.h * .7, 320, 50, { gr: s.g * 1.6 }); m.gape = .6; await s.warte(160); const o = s.teil(null); s.verbirg(); o.el.style.transformOrigin = `0px ${k.h * .5}px`; const x0 = m.x;
    await s.nach(o, { r: -7 }, 120); m.flip = -1; await s.lauf(-k.w - 120, k.y + k.h * .7, 1150, (t) => { o.x = m.x - x0; o.r = -9 + Math.sin(t * 40) * 4; o.setze(); }); o.el.remove(); m.gape = 0; await s.warte(700);
    m.x = s.W + 70; const l = this.leine(m); await s.lauf(k.cx, k.y + k.h * .74, 560); m.flip = 1; await s.platt(.8); m.arms = ''; s.sag(tx('Raus?'), 1500).catch(() => {}); for (let i = 0; i < 3; i++) { await s.nach(m, {}, 260, E.lin, 26); await s.warte(60); } await this.freu(s, 800); l.remove();
  },
  async sitzt(s) { const m = s.m, z = s.sitzplatz(2.5); await s.satz(z.x, z.y, 460, 100, { gr: z.gr }); s.beben(5).catch(() => {}); this.leine(m); await this.freu(s, 900); },
  async greif(s) { // und der Knopf kommt in dasselbe Versteck
    const m = s.m, r = s.knopfOrt, k = s.K; m.flip = 1; m.gaze = [0, 3]; await s.warte(300); await s.satz(r.x + r.w + 4, Math.min(s.H - 4, r.y + r.h + 10), 380, 50, { gr: s.g * 1.3 }); m.flip = -1; await this.lauer(s); m.gape = .6; const o = s.teil(null, r.el, r); s.knopf(false); o.el.style.transformOrigin = `${r.w}px ${r.h / 2}px`;
    for (const d of [6, -5, 8]) await s.nach(o, { r: d }, 90); m.flip = 1; const x0 = m.x;
    await s.lauf(s.W + r.w + 60, m.y, 1050, (t) => { o.x = m.x - x0; o.y = -m.hoch * .4; o.r = 8 + Math.sin(t * 40) * 7; o.setze(); }); o.el.remove(); m.gape = 0; await s.warte(500);
    m.gr = s.g * 1.6; m.x = s.W + 60; m.flip = -1; await s.lauf(k.cx, k.y + k.h * .74, 620); m.flip = 1; await s.platt(.8); await this.freu(s, 900);
  },
  async nein(s) { const m = s.m; m.gaze = [0, -1]; await s.nach(m, {}, 260, E.lin, 14); await s.zug(420, (t) => { m.r = Math.sin(t * 22) * 6 * (1 - t); }); m.r = 0; m.gaze = [0, 0]; },
  async bring(s) {
    const m = s.m, k = s.K, o = s.teil(null); s.verbirg(); o.el.style.transformOrigin = `0px ${k.h * .4}px`; Object.assign(m, { x: s.W + 30, y: k.y + k.h * .7, flip: -1, gape: .6, gr: s.g * 1.6 }); const ziel = k.x + 6; o.x = s.W; o.setze();
    s.b.vorn.append(o.el, m.el); await s.lauf(ziel, k.y + k.h * .7, 820, (t) => { o.x = m.x - ziel; o.y = -m.hoch * .5; o.r = (1 - t) * 7 + Math.sin(t * 30) * 2; o.setze(); }); await s.nach(o, { x: 0, y: 0, r: 0 }, 160); m.gape = 0; s.verbirg(false); o.el.remove(); s.b.vorn.append(m.el); await s.wackle(3, 160); m.flip = 1; const [x, y] = s.stange; await s.satz(x, y, 460, 80, { gr: s.g }); await this.freu(s, 700); m.mood = 1;
  }
};

/** Bretter in Pixeln: Maserung, Astlöcher, Nägel. */
function holz(g) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), W = 96, H = 72, f = getComputedStyle(document.documentElement), [a, b, d, n] = ['--holz', '--holz-2', '--holz-3', '--kante'].map((v) => f.getPropertyValue(v).trim()), r = random(7), k = (u, v, w, h, z) => { x.fillStyle = z; x.fillRect(u * g, v * g, w * g, h * g); };
  c.width = W * g; c.height = H * g; k(0, 0, W, H, a);
  for (let i = 0; i < 4; i++) { const y = i * 18; for (let j = 0; j < 7; j++) k(Math.floor(r() * 80), y + 3 + Math.floor(r() * 13), 8 + Math.floor(r() * 22), 1, b); const u = [60, 18, 78, 36][i]; if (i % 2) { k(u + 6, y + 7, 6, 4, b); k(u + 7, y + 8, 4, 2, d); } k(0, y, W, 1, d); k(0, y + 1, W, 1, b); const s = [30, 74, 12, 54][i]; k(s, y, 1, 18, d); for (const z of [s - 3, s + 3]) { k(z, y + 4, 1, 1, n); k(z, y + 14, 1, 1, n); } }
  return c.toDataURL();
}

// ==================== Yeti mit der großen Hand ====================
const yeti = {
  /** Große Pranke von rechts. finger: wie weit sich jeder Finger streckt. */
  hand(s, finger = [0, 0, 0, 0], spiegel = 1, senkrecht = false) {
    const g = s.g * 1.5, e = el('hand'), arm = (b, p, von, bis) => { // Fell: ruhiger Rand, alle paar Pixel eine Zotte
      for (let x = von; x < bis; x++) { const u = x % 40, a = 21 - [0, 1, 1, 0, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0][u % 20], z = 42 + [0, 0, 1, 2, 3, 1, 0, 0, 0, 0, 1, 2, 1, 0, 0, 0, 0, 1, 1, 0][u % 20]; b(x, a, 1, z - a, 1); b(x, 37 + (u % 10 < 5 ? 1 : 0), 1, z - 37 - (u % 10 < 5 ? 1 : 0), 2); b(x, z - 1, 1, 1, 3); }
      for (let x = von; x < bis; x++) { const u = x % 40; for (const [c, y] of [[5, 26], [14, 32], [25, 27], [33, 34]]) { if (u >= c && u < c + 3) p(x, y, 2); if (u === c + 3) p(x, y + 1, 2); } }
    }, ganze = requisite(64, s.P, g, (p, d, b) => {
      arm(b, p, 34, 64);
      d(24, 46, 5, 3, 10, 11); d(19, 48, 4, 3, 10, 11); b(15, 47, 2, 2, 24); // Daumen
      for (let i = 0; i < 4; i++) { const y = 19 + Math.round(i * 7.2), l = 5 - finger[i] + [3, 0, 0, 2][i]; b(l + 2, y - 3, 24 - l, 6, 10); b(l, y - 2, 3, 4, 10); b(l + 2, y + 1, 24 - l, 2, 11); b(l + 1, y + 2, 2, 1, 11); b(l - 1, y - 1, 3, 2, 24); b(l - 1, y, 2, 1, 25); b(l + 9, y - 2, 1, 3, 11); if (i < 3) b(l + 3, y + 3, 20 - l, 1, 4); }
      d(32, 31, 13, 14, 1, 2); for (const [x, y] of [[18, 21], [17, 27], [17, 34], [19, 40]]) d(x + 2, y, 3, 3, 1, 2); // zottiger Handrücken
      for (const [x, y] of [[26, 24], [33, 29], [25, 33], [34, 37], [38, 25]]) { b(x, y, 3, 1, 2); p(x + 3, y + 1, 2); }
    }); ganze.style.clipPath = 'inset(0 6% 0 0)'; e.append(ganze);
    // Der Unterarm geht als Kachel weiter, so weit das Fenster reicht.
    const ganz = requisite(64, s.P, g, (p, d, b) => arm(b, p, 0, 64)), q = ganz.width / 64, k = document.createElement('canvas'), weiter = el('arm'); k.width = 40 * q; k.height = 64 * q; k.getContext('2d').drawImage(ganz, -12 * q, 0);
    weiter.style.cssText = `left:${60 * g}px;width:${s.W + s.H}px;height:${64 * g}px;background:url(${k.toDataURL()}) ${-8 * g}px 0/${40 * g}px ${64 * g}px repeat-x`; e.prepend(weiter);
    const o = { el: e, x: 0, y: 0, r: 0, n: 64 * g, g }; o.setze = () => { e.style.transform = `translate(${(o.x - 6 * g).toFixed(1)}px,${(o.y - 31 * g).toFixed(1)}px) ${senkrecht ? 'rotate(90deg)' : ''} scaleX(${spiegel}) rotate(${o.r.toFixed(1)}deg)`; };
    e.style.transformOrigin = `${6 * g}px ${31 * g}px`; s.lege(e); return o;
  },
  tuer(s, art = '') { const e = el('tuer ' + art); if (art !== 'rollo') e.style.backgroundImage = `url(${holz(s.g)})`; s.lege(e); return e; },
  async raus(s) { const m = s.m, k = s.K; if (m.alpha && m.x < s.W) { m.mood = 3; await s.warte(350); m.mood = 0; await s.nach(m, { gr: s.g }, 120); await s.lauf(s.W + 70, k.y + 2, 900); } m.x = s.W + 400; },
  async trommel(s, h) { for (let i = 0; i < 2; i++) { await s.nach(h, { r: 9 }, 90, E.raus); await s.nach(h, { r: 0 }, 70, E.rein); s.wackle(2, 120).catch(() => {}); await s.warte(80); } },
  async eins(s) { // zieht eine Schiebetür davor
    const k = s.K; await this.raus(s); await s.warte(350); const h = this.hand(s, [2, 3, 3, 1]); h.y = k.cy; h.x = s.W + 10; h.setze(); await s.nach(h, { x: Math.min(s.W - 60, k.x + k.w - 20) }, 420, E.ueber); await this.trommel(s, h); await s.nach(h, { x: s.W + 20 }, 260, E.rein); h.el.remove(); await s.warte(300);
    const t = this.tuer(s), g = this.hand(s), ziel = Math.max(-2, k.x - 18), tz = { x: s.W + 20, setze() { t.style.transform = `translateX(${this.x}px)`; g.x = this.x; g.setze(); } }; g.y = k.cy; tz.setze();
    await s.nach(tz, { x: k.x + k.w * .45 }, 420, E.raus); await s.warte(420); await s.nach(tz, { x: k.x + k.w * .52 }, 200); await s.nach(tz, { x: ziel }, 170, E.rein); s.beben(7).catch(() => {}); await s.warte(500); await s.nach(g, { r: 8 }, 110); await s.nach(g, { r: 0 }, 80); s.beben(2, 120).catch(() => {}); await s.warte(300);
  },
  async zwei(s) { // diesmal von oben, wie ein Rollo, das einmal zurückschnellt
    const k = s.K; await this.raus(s); await s.warte(250); const t = this.tuer(s, 'rollo'), g = this.hand(s, [0, 0, 0, 0], -1, true), ziel = s.b.aktion.offsetTop + s.b.aktion.offsetHeight + 8; t.style.left = Math.max(0, k.x - 18) + 'px'; t.style.width = Math.min(s.W, k.w + 36) + 'px';
    const tz = { y: -20, setze() { t.style.transform = `translateY(${this.y - s.H}px)`; g.x = k.x + k.w * .82; g.y = this.y - 4; g.setze(); } }; tz.setze();
    await s.nach(tz, { y: k.y + k.h * .7 }, 420, E.raus); await s.warte(260); await s.nach(tz, { y: k.y - 30 }, 170, E.raus); await s.warte(520); await s.nach(tz, { y: k.y + 10 }, 240); await s.warte(160); await s.nach(tz, { y: ziel }, 190, E.rein); s.beben(6).catch(() => {}); await s.warte(700);
  },
  async drei(s) { // beide Hände, dazwischen schaut er hindurch
    const m = s.m, k = s.K; await this.raus(s); Object.assign(m, { x: k.cx, y: k.y + k.h - 10, gr: Math.min(s.g * 1.8, k.h / 28), alpha: 0 }); const a = this.tuer(s, 'links'), b = this.tuer(s), h1 = this.hand(s, [0, 1, 1, 0], -1), h2 = this.hand(s, [0, 1, 1, 0]); s.b.vorn.prepend(m.el);
    const z = { o: s.W / 2 + 30, setze() { const l = k.cx - this.o, r = k.cx + this.o; a.style.transform = `translateX(${l - s.W}px)`; b.style.transform = `translateX(${r}px)`; h1.x = l; h2.x = r; h1.y = h2.y = k.cy + 6; h1.setze(); h2.setze(); } }; z.setze();
    await s.nach(z, { o: k.w * .3 }, 480, E.raus); s.verbirg(); m.alpha = 1; await s.warte(180); await s.nach(z, { o: 15 * m.gr }, 300); m.gaze = [-3, 0]; await s.warte(420); m.gaze = [3, 0]; await s.warte(420); m.gaze = [0, 0]; m.shut = true; await s.warte(260); m.shut = false; await s.warte(260); await s.nach(z, { o: 0 }, 130, E.rein); m.alpha = 0; s.beben(8).catch(() => {}); await s.warte(700); m.x = s.W + 400; m.alpha = 1; s.b.vorn.append(m.el);
  },
  async sitzt(s) { // zu, und er lehnt davor
    const m = s.m, k = s.K, t = this.tuer(s); if (m.x < s.W) await this.raus(s); t.style.transform = `translateX(${s.W}px)`; const g = this.hand(s), tz = { x: s.W, setze() { t.style.transform = `translateX(${this.x}px)`; g.x = this.x; g.y = k.cy; g.setze(); } }; await s.nach(tz, { x: Math.max(-2, k.x - 18) }, 240, E.rein); s.beben(8).catch(() => {}); await s.warte(300); await s.nach(g, { x: s.W + 40 }, 360, E.rein); g.el.remove();
    const z = s.sitzplatz(2); Object.assign(m, { x: s.W + 60, y: z.y, gr: z.gr, alpha: 1 }); s.b.vorn.append(m.el); await s.lauf(z.x, z.y, 620); await s.platt(.84); s.beben(3, 160).catch(() => {}); m.gaze = [0, 0]; await s.warte(400);
  },
  async greif(s) { // die Pranke pflückt den Knopf ab
    const r = s.knopfOrt, h = this.hand(s, [2, 3, 3, 1]); h.y = Math.min(s.H - 10, r.y + r.h / 2); h.x = s.W + 10; h.setze(); await s.warte(300); await s.nach(h, { x: r.x + r.w + 18 }, 520, E.ueber); await s.warte(160);
    for (let i = 0; i < 2; i++) { await s.nach(h, { r: 7 }, 90, E.raus); await s.nach(h, { r: 0 }, 70, E.rein); await s.warte(80); } h.el.remove();
    const g = this.hand(s), o = s.teil(null, r.el, r); s.b.vorn.insertBefore(o.el, g.el); s.knopf(false); g.y = h.y; g.x = r.x + r.w - 26; g.setze(); s.beben(3, 160).catch(() => {}); await s.warte(220);
    const x0 = g.x; await s.nach(g, { x: x0 - 10 }, 160); await s.zug(460, (t) => { const e = E.rein(t); g.x = mix(x0 - 10, s.W + r.w + 60, e); o.x = g.x - x0; o.r = Math.sin(t * 9) * 5; g.setze(); o.setze(); }); g.el.remove(); o.el.remove(); await s.warte(300);
  },
  async nein(s) { const k = s.K, h = this.hand(s, [-8, -9, -8, 2]), y = Math.min(s.H - 6 * h.g, k.cy + 20); h.y = y; h.r = 58; h.x = s.W + 10; try { await s.nach(h, { x: s.W - Math.min(s.W * .3, 150) }, 240, E.raus); await s.zug(620, (t) => { h.r = 58 + Math.sin(t * Math.PI * 5) * 13; h.setze(); }); await s.nach(h, { x: s.W + 60 }, 240, E.rein); } finally { h.el.remove(); } },
  async bring(s) { // schiebt die Tür wieder auf
    const m = s.m, k = s.K, t = this.tuer(s), g = this.hand(s), tz = { x: Math.max(-2, k.x - 18), setze() { t.style.transform = `translateX(${this.x}px)`; g.x = this.x; g.y = k.cy; g.setze(); } }; m.x = s.W + 400; tz.setze(); await s.warte(420); await s.nach(g, { r: -6 }, 160); await s.nach(g, { r: 0 }, 80); await s.nach(tz, { x: k.x + k.w * .25 }, 360); await s.warte(220); await s.nach(tz, { x: s.W + 40 }, 620, E.weich); t.remove(); g.el.remove();
    const [x, y] = s.stange; Object.assign(m, { x: s.W + 60, y, gr: s.g, alpha: 1 }); await s.lauf(x, y, 560); m.mood = 1; m.springe();
  }
};

// ---------- Stupsen, für alle gleich lieb ----------
const stupse = [
  async (s) => { const m = s.m; m.mood = 2; await s.nach(m, { sy: 1.08 }, 400); m.gape = .7; m.shut = true; await s.warte(800); m.gape = 0; m.shut = false; await s.nach(m, { sy: 1 }, 240); m.mood = 0; },
  async (s) => { const m = s.m, k = s.K; m.gaze = [0, 3]; await s.warte(350); for (let i = 0; i < 2; i++) { await s.nach(m, { sy: .82, sx: 1.1 }, 110); s.wackle(3, 200).catch(() => {}); await s.nach(m, { sy: 1, sx: 1 }, 150, E.ueber); await s.warte(120); } m.gaze = [0, 0]; await s.warte(900); },
  async (s) => { const m = s.m, k = s.K, x = m.x; await s.lauf(k.x + (s.W >= 700 ? 70 : 50), k.y + 2, 300); const c = s.b.karte; c.style.transformOrigin = '100% 100%'; m.gaze = [0, 2]; for (let i = 0; i < 2; i++) { await s.zug(260, (t) => { const f = Math.sin(t * Math.PI); c.style.transform = t < 1 ? `rotate(${f * -.9}deg)` : ''; m.hoch = -f * 4; }); } m.hoch = 0; c.style.transformOrigin = ''; m.gaze = [0, 0]; await s.warte(500); await s.lauf(x, k.y + 2, 300); },
  async (s) => { s.m.springe(); await s.warte(900); }
];

const arten = { schwert, schleim, katze, hund, yeti };
export { Szene, stupse, arten };
