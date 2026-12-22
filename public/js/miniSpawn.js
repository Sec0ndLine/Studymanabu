// How a Mini appears on a board: in a pillar of fire, out of a splash, from a book … Painted pixel by pixel,
// twelve pictures a second. Only a picture: the Mini already lives there when it starts.

import { h } from './ui.js';

export const W = 72, HIGH = 88, SCALE = 3, FLOOR = 78; // the floor is where its feet will be
const TONES = {
  fire: ['#7a1f2b', '#d8422f', '#ff8a2b', '#ffd25e', '#fff6cf'], water: ['#1f4f86', '#3d8fc9', '#7fd3ec', '#d3f6fb', '#ffffff'], frost: ['#4f7fb5', '#8cc4ea', '#c5e8f7', '#eefaff', '#ffffff'],
  leaves: ['#3f6b3a', '#6f9f48', '#a9d06a', '#ffd37a', '#ff9ec0'], steel: ['#3c4254', '#7d879c', '#c2cada', '#ffffff', '#ffd25e'], stars: ['#3a3f7d', '#7f8cff', '#bfd0ff', '#ffe07a', '#ffffff'],
  pages: ['#7a3f52', '#c9a36b', '#efe3cb', '#fffaf0', '#5b6aa0'], petals: ['#b5455f', '#e87f9c', '#ffb7cc', '#ffe1e9', '#ffe0a0'], pop: ['#8d8274', '#d8cbb4', '#f3ead8', '#ffffff', '#ffd25e'],
};
/** Length in ms and when the Mini itself becomes visible. */
export const TIMES = { fire: [1250, 520], water: [1100, 420], frost: [1150, 560], leaves: [1200, 560], steel: [950, 260], stars: [1250, 480], pages: [1200, 560], petals: [1200, 520], pop: [560, 140] };
const { sin, cos, PI, floor, round, abs, max, min, hypot } = Math;
const chance = (i, k = 1) => { const x = sin(i * 127.1 + k * 311.7) * 43758.5453; return x - floor(x); };
const span = (t, a, b) => min(1, max(0, (t - a) / (b - a)));

/** One picture. put(x, y, tone) sets a pixel, t runs from 0 to 1, f is the number of the picture. */
export function scene(kind, t, f, put) {
  const M = W / 2, box = (x, y, w, hh, c) => { for (let i = 0; i < w; i++) for (let j = 0; j < hh; j++) put(round(x) + i, round(y) + j, c); };
  const shadow = (r, c = 0) => { for (let x = -r; x <= r; x++) if (abs(x) < r * .7 || (x + f) % 2) put(M + x, FLOOR + 1, c); };
  /** Pieces that fly out of the middle and fall. */
  const burst = (n, at, power, size, draw) => { for (let i = 0; i < n; i++) { const q = span(t, at, 1), a = PI * (1.08 + chance(i, 3) * .84), v = power * (.55 + chance(i, 5) * .6); if (q > 0 && q < .95 - chance(i, 9) * .3) draw(M + cos(a) * v * q, FLOOR - 4 + sin(a) * v * q * 1.5 + 70 * q * q, i, q, size); } };
  if (kind === 'fire') {
    const up = span(t, .06, .3), down = 1 - span(t, .62, .95), tall = 70 * up * (down > .5 ? 1 : down * 2), wide = 15 * min(1, up * 1.6) * down;
    shadow(round(6 + 16 * up * down));
    for (let y = 0; y < tall; y++) { // tongues of fire: narrower at the top, never the same twice
      const q = y / 70, w = wide * (1.15 - q * .75) + sin(y * .45 - f * 1.9) * 2.2 + (chance(y + f * 13) - .5) * 4 * q, cx = M + sin(y * .16 - f * .9) * 2.5 * q;
      for (let x = -floor(w); x <= w; x++) { const e = abs(x) / max(1, w) + q * .42 + (chance(x + y * 7, f) - .5) * .22; if (e < 1.12) put(round(cx + x), FLOOR - y, e < .34 ? 4 : e < .58 ? 3 : e < .82 ? 2 : 1); }
    }
    for (let i = 0; i < 22; i++) { const q = (t * 1.7 + chance(i)) % 1; if (t > .12 && t < .92) box(M + (chance(i, 2) - .5) * 46 * (.5 + q), FLOOR - q * 76, 1 + i % 2, 1 + i % 2, i % 3 ? 2 : 3); }
  } else if (kind === 'water') {
    const up = sin(PI * span(t, .04, .6));
    shadow(round(20 * span(t, 0, .3) * (1 - span(t, .8, 1))), 1);
    // a round column with streaks, a head of foam that tips over, and drops to both sides
    const tall = 46 * up, w = 9 + 3 * up;
    for (let y = 0; y < tall; y++) { const q = y / max(1, tall), half = w * (q < .18 ? 1.5 - q * 2.8 : 1 + max(0, q - .72) * 1.5) + sin(y * .5 + f * 1.3) * .8; for (let x = -floor(half); x <= half; x++) { const e = abs(x) / half; put(M + x, FLOOR - y, e > .84 ? 0 : (x * 5 + 40) % 9 < 2 && (y + f * 5 + x * 3) % 13 < 9 ? 3 : e > .5 ? 1 : 2); } }
    if (tall > 8) for (let i = 0; i < 13; i++) { const x = (i - 6) * 3.1, y = tall + 3 - abs(i - 6) * 1.1 + sin(i * 2 + f) * 2, s = 5 + i % 3; box(M + x - s / 2, FLOOR - y - s / 2, s, s, i % 3 ? 4 : 3); }
    for (let i = 0; i < 28; i++) { const q = span(t, .16 + chance(i, 8) * .3, .62 + chance(i, 8) * .36), dir = i % 2 ? 1 : -1; if (q > 0 && q < 1) box(M + dir * (8 + (8 + chance(i) * 20) * q), FLOOR - (46 - chance(i, 2) * 16) * (1 - q * q) - sin(q * PI) * 12, 2, 2 + i % 2, 1 + i % 3); }
  } else if (kind === 'frost') {
    const grow = span(t, .05, .4), gone = span(t, .5, .56);
    shadow(round(20 * grow * (1 - span(t, .85, 1))), 2);
    if (!gone) for (const [dx, tall, w] of [[0, 62, 9], [-11, 42, 6], [11, 46, 6], [-19, 24, 4], [19, 27, 4]]) for (let y = 0; y < tall * grow; y++) { const r = w * (1 - y / (tall * grow + 1)); for (let x = -floor(r); x <= r; x++) put(M + dx + x + round(dx * y / 160), FLOOR - y, abs(x) > r - 1.4 ? 0 : x < -r * .2 ? 3 : x < r * .35 ? 2 : 1); }
    burst(30, .48, 40, 3, (x, y, i) => { const s = 1 + i % 3; for (let j = 0; j < s; j++) box(x + j, y - j, 1, s, 1 + i % 4); });
  } else if (kind === 'leaves' || kind === 'petals' || kind === 'pages') {
    const n = kind === 'pages' ? 17 : 34, open = 1 - span(t, .5, 1), q = span(t, 0, .5);
    shadow(round(16 * q * (1 - span(t, .85, 1))));
    for (let i = 0; i < n; i++) { // a whirl that closes around the spot and flies apart
      const own = chance(i), a = own * PI * 2 + t * 13, r = t < .5 ? 34 - 22 * q + own * 5 : 12 + (1 - open) * 34 * (.6 + own), y = FLOOR - 6 - chance(i, 4) * 60 * (.35 + .65 * q) + (1 - open) * 18, x = M + cos(a) * r;
      if (t < own * .16 || open < own * .25) continue;
      const back = sin(a) < 0;
      if (kind === 'pages') { const w = 2 + round(abs(cos(a + i)) * 5); box(x - w / 2, y - 4, w, 8, back ? 1 : 2); if (!back && w > 3) { box(x - w / 2 + 1, y - 2, w - 2, 1, 4); box(x - w / 2 + 1, y + 1, w - 2, 1, 4); } box(x - w / 2, y + 3, w, 1, 1); }
      else { // a leaf with a vein, or a petal, that turns as it flies
        const c = kind === 'leaves' ? (i % 7 ? i % 3 : 3 + i % 2) : back ? 0 : 1 + i % 3, turn = (f + i * 3) % 6, big = back ? 0 : 1;
        if (turn < 2) { box(x - 3 - big, y, 6 + big * 2, 1, c); box(x - 2 - big, y - 1, 4 + big * 2, 3, c); } else if (turn < 4) { box(x - 2, y - 2, 3, 3, c); box(x - 1, y - 1, 3, 3, c); } else { box(x, y - 3 - big, 1, 6 + big * 2, c); box(x - 1, y - 2 - big, 3, 4 + big * 2, c); }
        if (!back) box(x - 1, y, turn < 2 ? 3 : 1, turn < 2 ? 1 : 3, c === 3 ? 4 : 3);
      }
    }
  } else if (kind === 'steel') {
    const fall = span(t, 0, .26);
    if (fall < 1) { // a streak of light comes down
      const tip = -12 + fall * (FLOOR + 12);
      for (let i = 0; i < 46; i++) { const w = i < 5 ? i / 2 : 3.5 * (1 - (i - 5) / 44); for (let x = -floor(w); x <= w; x++) if (tip - i >= 0 && (i < 18 || (i + x + f) % 3)) put(M + x, tip - i, abs(x) < w * .45 ? 3 : 2); }
      shadow(round(16 * fall));
    } else {
      const q = span(t, .26, .7), r = round(34 * (1 - (1 - q) ** 2)), flash = span(t, .26, .4);
      if (flash < 1) for (let x = -34; x <= 34; x++) for (let y = 0; y < 44; y++) { const d = hypot(x, y * 1.1); if (d < 30 * (1 - flash) && (d < 14 * (1 - flash) || (x + y + f) % 2)) put(M + x, FLOOR - y, d < 14 * (1 - flash) ? 3 : 4); }
      for (let x = -r; x <= r; x++) { const e = abs(x) / max(1, r); if (q < 1 && e > .45) for (let y = 0; y < (e - .4) * 15 * (1 - q) + 1; y++) if ((x + y + f) % 3) put(M + x, FLOOR - y, e > .8 ? 2 : 1); }
      if (q < .8) for (const a of [-2.75, -2.2, -1.57, -.95, -.4]) for (let i = 10 + 26 * q; i < 16 + 34 * q; i++) box(M + cos(a) * i, FLOOR - 6 + sin(a) * i, 2, 2, 4);
      for (const d of [-1, 1]) for (let i = 0; i < 20 * min(1, q * 3); i++) if (t < .9) put(M + d * i, FLOOR + 1 + round(chance(i, d) * 2), 0); // cracks in the ground
      burst(26, .28, 36, 2, (x, y, i) => box(x, y, 2 + i % 2, 2, i % 4 ? 1 : 4));
    }
  } else if (kind === 'stars') {
    const open = span(t, .04, .28), shut = 1 - span(t, .62, .9), w = 13 * open * shut;
    shadow(round(5 + 14 * open * shut), 1);
    for (let x = -floor(w); x <= w && w > .6; x++) for (let y = 0; y < FLOOR; y++) { const e = abs(x) / w; if (e < .3 || e < .62 && (x + y + f) % 2 === 0 || e >= .62 && (x * 2 + y + f) % 5 === 0) put(M + x, FLOOR - y, e < .3 ? 4 : e < .62 ? 2 : 1); }
    for (let i = 0; i < 15; i++) { const q = (t * 1.4 + chance(i)) % 1, x = round(M + (chance(i, 2) - .5) * 58), y = round(FLOOR - 4 - q * 66), r = sin(q * PI) * t < .12 ? 0 : 1 + i % 2; if (t > .1 && t < .94) { put(x, y, 4); for (let j = 1; j <= r; j++) { put(x + j, y, 3); put(x - j, y, 3); put(x, y + j, 3); put(x, y - j, 3); } } }
  } else {
    const r = 6 + 24 * span(t, 0, .8), thick = 5 * (1 - t);
    for (let x = -32; x <= 32; x++) for (let y = -32; y <= 32; y++) if (abs(hypot(x, y) - r) < thick && (t < .5 || (x + y + f) % 2)) put(M + x, FLOOR - 24 + y, hypot(x, y) < r ? 3 : 2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2 + .3, d = 12 + 24 * t; box(M + cos(a) * d - 1, FLOOR - 24 + sin(a) * d - 1, t < .6 ? 3 : 1, t < .6 ? 3 : 1, 4); }
  }
}

/** Plays it with the floor at [x, y] of the board view. scale: smaller when the board is far away. at(): the place now, the view may move. */
export function appear(root, at, kind, scale = 1) {
  const [ms] = TIMES[kind], canvas = h('canvas', { class: 'miniSpawn', width: W, height: HIGH, 'aria-hidden': 'true' }), c = canvas.getContext('2d'), tones = TONES[kind], begin = performance.now();
  canvas.style.width = W * SCALE + 'px'; canvas.style.height = HIGH * SCALE + 'px'; canvas.style.transformOrigin = `50% ${FLOOR * SCALE}px`;
  let raf = 0, last = -1, end;
  const done = new Promise((resolve) => { end = resolve; });
  const stop = () => { cancelAnimationFrame(raf); canvas.remove(); end(); };
  const step = (now) => {
    const t = (now - begin) / ms, f = floor((now - begin) / 70), [x, y] = at();
    if (t >= 1) { stop(); return; }
    canvas.style.transform = `translate(${round(x - W * SCALE / 2)}px,${round(y - FLOOR * SCALE)}px) scale(${scale})`;
    if (f !== last) { last = f; c.clearRect(0, 0, W, HIGH); scene(kind, max(0, t), f, (px, py, tone) => { c.fillStyle = tones[tone]; c.fillRect(round(px), round(py), 1, 1); }); }
    raf = requestAnimationFrame(step);
  };
  root.append(canvas); step(begin);
  return { done, stop, ms };
}
