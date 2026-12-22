// How Minis and cards move: hanging from the mouse, cards cut in two, cards drawn into a mouth. Numbers only, no DOM.

import { figure } from '../werkstatt/life.js';

/** At most this many cards are animated at once. */
export const LIMIT = 12;
const SOFT = new Set(['slime', 'jelly', 'drop', 'ball']);
/** Soft Minis stretch when they are carried and suck cards in. */
export const isSoft = (k) => SOFT.has(figure(k).body);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** A Mini on a string: step() with the place of the hand, then read `pose` { angle, sx, sy }. */
export function wobble(soft = false) {
  let last = null, angle = 0, turn = 0, stretch = 0, pull = 0, vx = 0, vy = 0, was = false;
  const most = soft ? .35 : .12, pose = { angle: 0, sx: 1, sy: 1 };
  function step(dt, x, y, held) {
    if (!(dt > 0) || !Number.isFinite(x + y)) return;
    const slept = dt > .25;
    dt = Math.min(dt, .05);
    const nx = last && held && !slept ? clamp((x - last[0]) / dt, -3000, 3000) : 0, ny = last && held && !slept ? clamp((y - last[1]) / dt, -3000, 3000) : 0;
    last = [x, y];
    if (was && !held) pull -= soft ? 9 : 5; // landing squashes
    was = held;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const d = Math.min(left, 1 / 120);
      vx += (nx - vx) * Math.min(1, d * 18); vy += (ny - vy) * Math.min(1, d * 18);
      turn += ((held ? clamp(vx * .022, -30, 30) : 0) - angle) * 190 * d - turn * 9 * d; angle += turn * d;
      pull += ((held ? clamp(Math.abs(vy) * (soft ? .00022 : .00007) + Math.abs(vx) * (soft ? .00006 : 0), 0, most) : 0) - stretch) * 320 * d - pull * 13 * d; stretch += pull * d;
    }
    if (Math.abs(angle) > 35) { angle = clamp(angle, -35, 35); turn = 0; }
    if (stretch > most || stretch < -.25) { stretch = clamp(stretch, -.25, most); pull = 0; }
    pose.angle = angle; pose.sy = 1 + stretch; pose.sx = 1 / Math.sqrt(1 + stretch);
  }
  return { step, pose, get calm() { return Math.abs(angle) + Math.abs(turn) < .05 && Math.abs(stretch) + Math.abs(pull) < .002; } };
}

/**
 * Where a Mini stands beside `box`: its feet, in sight and not behind a control. Right, left, below or above, else in the middle.
 * `bars`: rects of controls. `side`: where it looks, -1 left, 1 right.
 */
export function standBeside(box, { W, H }, bars = [], size = 96) {
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2, low = Math.min(cy + 34, H - 30);
  const open = ([x, y]) => x >= 52 && x <= W - 52 && y >= size && y <= H - 24 && !bars.some((b) => x + 42 > b.x && x - 42 < b.x + b.w && y + 8 > b.y && y - size + 14 < b.y + b.h);
  const spots = [[[box.x + box.w + 56, low], -1], [[box.x - 56, low], 1], [[cx, box.y + box.h + 92], -1], [[cx, box.y - 8], -1], [[cx, cy + 34], -1]];
  const [at, side] = spots.find(([p]) => open(p)) || [[clamp(cx, 52, Math.max(52, W - 52)), clamp(cy + 34, size, Math.max(size, H - 24))], -1];
  return { at, side };
}

/** Speed of a walk after dt seconds: picks up at once but not suddenly, and slows down before it is there. d: way still to go. */
export function pace(v, most, d, dt) {
  return Math.min(14 + d * 3.2, v + (most - v) * (1 - Math.exp(-dt * 7)));
}
/** How high a step hops, in pixels: slow steps stay low, so nothing drops when it stops. */
export const hopOf = (step, v) => Math.abs(Math.sin(step / 15)) * 8 * Math.min(1, v / 70);

/** The two pieces of a w x h card after a cut through its middle. `angle` in degrees, 0 is level. */
export function halves(w, h, angle) {
  const a = angle * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a), side = ([x, y]) => (x - w / 2) * nx + (y - h / 2) * ny, box = [[0, 0], [w, 0], [w, h], [0, h]];
  return [1, -1].map((s) => box.flatMap((p, i) => {
    const q = box[(i + 1) % 4], d = side(p) * s, e = side(q) * s, out = d >= 0 ? [p] : [];
    if (d > 0 && e < 0 || d < 0 && e > 0) { const t = d / (d - e); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    return out;
  }));
}

/** The way of a card into a mouth: one and a half turns that get narrower. */
export function swirl(from, to, steps = 24) {
  const dx = from[0] - to[0], dy = from[1] - to[1], d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    if (!i) return { x: from[0], y: from[1], scale: 1, turn: 0 };
    const r = d * (1 - t) ** 1.4, b = a + t * t * Math.PI * 3;
    return { x: to[0] + Math.cos(b) * r, y: to[1] + Math.sin(b) * r * (1 - .35 * t), scale: (1 - t) ** 1.2, turn: t * t * 540 };
  });
}

/** Whether a stroke from a to b touches a rectangle. A click is a stroke without length. */
export function crosses(r, a, b) {
  let from = 0, to = 1;
  for (const [p, d, lo, hi] of [[a[0], b[0] - a[0], r.x, r.x + r.w], [a[1], b[1] - a[1], r.y, r.y + r.h]]) {
    if (!d) { if (p < lo || p > hi) return false; continue; }
    const t = [(lo - p) / d, (hi - p) / d].sort((x, y) => x - y);
    from = Math.max(from, t[0]); to = Math.min(to, t[1]);
  }
  return from <= to;
}

/** How far a mouth is open (0 to 1, in quarters) while open = { from, to } lasts. With `chew` (ms per bite) it opens and shuts. */
export const gapeAt = (open, now) => (open?.chew && now > open.from && now < open.to ? Math.round((.5 - .5 * Math.cos((now - open.from) / open.chew * Math.PI * 2)) * 4) / 4 : open && now > open.from ? Math.round(clamp(Math.min((now - open.from) / 220, (open.to - now) / 120), 0, 1) * 4) / 4 : 0);
