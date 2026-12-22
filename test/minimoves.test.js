import test from 'node:test';
import assert from 'node:assert/strict';
import { wobble, halves, swirl, standBeside, isSoft, pace, hopOf, LIMIT } from '../public/js/miniMoves.js';

const run = (w, s, x, y, held, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) w.step(dt, x, y, held); return w.pose; };
const fine = (p) => Math.abs(p.angle) <= 35 && p.sx >= .7 && p.sx <= 1.35 && p.sy >= .7 && p.sy <= 1.35 && Number.isFinite(p.angle + p.sx + p.sy);

test('A Mini that is held still comes to rest', () => {
  const w = wobble(); run(w, .1, 0, 0, true); w.step(1 / 60, 300, 0, true);
  const p = run(w, 3, 300, 0, true);
  assert.ok(Math.abs(p.angle) < .5 && Math.abs(p.sx - 1) < .01 && Math.abs(p.sy - 1) < .01, JSON.stringify(p));
});
test('A jerk makes it swing against the movement, and slimes stretch further', () => {
  const peak = (soft, dx, dy) => { const w = wobble(soft); w.step(1 / 60, 0, 0, true); let angle = 0, sy = 1; for (let i = 1; i <= 40; i++) { w.step(1 / 60, dx * Math.min(1, i / 6), dy * Math.min(1, i / 6), true); assert.ok(fine(w.pose)); if (i < 10 && Math.abs(w.pose.angle) > Math.abs(angle)) angle = w.pose.angle; sy = Math.max(sy, w.pose.sy); } return { angle, sy }; };
  const right = peak(false, 400, 0), left = peak(false, -400, 0);
  assert.ok(right.angle > 8 && right.angle <= 35, String(right.angle)); // the feet lag behind: hanging from the hand it turns clockwise
  assert.ok(left.angle < -8); assert.ok(Math.abs(left.angle + right.angle) < .01);
  assert.ok(peak(true, 0, -400).sy > 1.15); assert.ok(peak(false, 0, -400).sy <= 1.12);
});
test('Letting go bounces once and ends at rest, also after the window slept', () => {
  const w = wobble(true); w.step(1 / 60, 0, 0, true); w.step(1 / 60, 90, 60, true); w.step(1 / 60, 90, 60, false);
  let low = 1; for (let i = 0; i < 20; i++) { w.step(1 / 60, 90, 60, false); low = Math.min(low, w.pose.sy); }
  assert.ok(low < .95, String(low));
  w.step(2, 5000, -4000, true); assert.ok(fine(w.pose)); w.step(NaN, 1, 1, true); assert.ok(fine(w.pose));
  const p = run(w, 3, 5000, -4000, false); assert.ok(Math.abs(p.sy - 1) < .01 && Math.abs(p.angle) < .5);
});
test('A cut makes two pieces that are exactly the card', () => {
  const area = (ps) => Math.abs(ps.reduce((s, [x, y], i) => { const [u, v] = ps[(i + 1) % ps.length]; return s + x * v - u * y; }, 0)) / 2;
  for (const a of [0, 30, 45, 90, 135, 179]) { const [l, r] = halves(200, 80, a); assert.ok(l.length > 2 && r.length > 2); assert.ok(Math.abs(area(l) + area(r) - 16000) < 1, a + ''); assert.ok(Math.abs(area(l) - area(r)) < 1); }
});
test('The vortex starts at the card and ends small in the mouth', () => {
  const path = swirl([300, 40], [20, 90]), d = path.map((p) => Math.hypot(p.x - 20, p.y - 90));
  assert.deepEqual([path[0].x, path[0].y, path[0].scale], [300, 40, 1]);
  assert.deepEqual([Math.round(path.at(-1).x), Math.round(path.at(-1).y), path.at(-1).scale], [20, 90, 0]);
  for (let i = 1; i < d.length; i++) assert.ok(d[i] <= d[i - 1] * 1.1 + .01);
  assert.ok(swirl([5, 5], [5, 5]).every((p) => Number.isFinite(p.x + p.y + p.scale + p.turn)));
});
test('A Mini never stands behind a control or outside the view', () => {
  const view = { W: 950, H: 720 }, map = { x: 750, y: 65, w: 180, h: 115 }, hits = ([x, y], b) => x + 40 > b.x && x - 40 < b.x + b.w && y > b.y && y - 80 < b.y + b.h;
  for (let x = -200; x < 1000; x += 70) for (let y = -100; y < 760; y += 60) for (const [w, h] of [[120, 50], [500, 300], [2000, 1500]]) {
    const { at } = standBeside({ x, y, w, h }, view, [map]); assert.ok(at[0] >= 52 && at[0] <= 898 && at[1] >= 96 && at[1] <= 696, [x, y, at].join()); if (w < 900 && x > 60 && x < 700 && y > 100 && y < 400) assert.ok(!hits(at, map), [x, y, w, at].join());
  }
  assert.deepEqual(standBeside({ x: 300, y: 300, w: 120, h: 50 }, view), { at: [476, 359], side: -1 });
  assert.ok(Number.isFinite(standBeside({ x: 0, y: 0, w: 10, h: 10 }, { W: 40, H: 40 }).at[0]));
});
test('Slimes are soft, knights are not', () => {
  assert.ok(isSoft({ gestalt: 'mini113', genes: { body: 'slime' } })); assert.ok(!isSoft({ gestalt: 'mini113', genes: { body: 'knight' } })); assert.equal(LIMIT, 12);
});
test('A walk starts softly, slows down before the goal and always arrives', () => {
  for (const [way, most] of [[30, 90], [200, 110], [900, 420]]) {
    let d = way, v = 0, t = 0, top = 0, jump = 0;
    while (d >= 2 && t < 20) { const was = v; v = pace(v, most, d, 1 / 60); jump = Math.max(jump, Math.abs(v - was)); d -= Math.min(d, v / 60); top = Math.max(top, v); t += 1 / 60; }
    assert.ok(d < 2, 'arrives'); assert.ok(top <= most && t < way / most + 2.2, `${way}: ${t}`); assert.ok(v < 25, 'slow at the end'); assert.ok(jump < most * .2, 'no jerk');
  }
  assert.ok(hopOf(23, 0) === 0 && hopOf(23.56, 200) > 7.9);
});
