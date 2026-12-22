import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, G } from '../public/werkstatt/pixel.js';
import { easeGaze, smooth } from '../public/werkstatt/crowd.js';
import { figure, COMMON } from '../public/werkstatt/life.js';

const INK = 5, EYES = [6, 7], looks = [];
for (const x of [-3, -2, 0, 2, 3]) for (const y of [-2, 0, 2]) looks.push([x, y]);
const all = Array.from({ length: COMMON }, (_, i) => ({ seed: 1000 + i * 7919, gestalt: 'mini' + i, record: {} }));
const each = (fn) => { for (const k of all) { const sp = figure(k); if (!sp.secret) for (const stage of [1, 2, 3]) fn(k, sp, stage); } };

test('Eyes on a dark screen never leave it, wherever the Mini looks', () => {
  const bad = new Set(); let seen = 0;
  each((k, sp, stage) => {
    if (!sp.parts.some((p) => p === 'screen' || p === 'visor')) return;
    seen++;
    for (const gaze of looks) for (const u of [0, .25, .6]) {
      const B = draw(k, stage, sp, { u, gaze }), closed = draw(k, stage, sp, { u, gaze, shut: true }); // closed eyes show the screen behind them
      for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) if (EYES.includes(B[y * G + x])) {
        let dark = false; for (let j = -7; j <= 7; j++) if (closed[(y + j) * G + x] === INK) dark = true;
        if (!dark) bad.add(`${k.gestalt}/${stage} ${gaze}`);
      }
    }
  });
  assert.ok(seen > 0); assert.deepEqual([...bad], []);
});
test('Looking around moves the face, but never past the edge of the body', () => {
  const bad = new Set(); let moved = 0;
  each((k, sp, stage) => {
    const rest = draw(k, stage, sp, { u: 0 });
    for (const gaze of looks) {
      const B = draw(k, stage, sp, { u: 0, gaze }); if (B.some((v, i) => v !== rest[i])) moved++;
      // What is an eye now must have been part of the Mini before, not empty background.
      B.forEach((v, i) => { if (EYES.includes(v) && !rest[i]) bad.add(`${k.gestalt}/${stage} ${gaze}`); });
    }
  });
  assert.ok(moved > all.length * 20); assert.deepEqual([...bad], []);
});
test('The large Mini moves smoothly: no picture differs much from the one before', () => {
  const worst = (steps) => {
    let max = 0;
    for (const k of all.slice(0, 40)) {
      const sp = figure(k); if (sp.secret) continue;
      let prev = draw(k, 2, sp, { u: 0 });
      for (let f = 1; f < steps; f++) {
        const B = draw(k, 2, sp, { u: f / steps }); let changed = 0, filled = 0;
        B.forEach((v, i) => { if (v || prev[i]) filled++; if (v !== prev[i]) changed++; });
        max += changed / filled; prev = B;
      }
    }
    return max / 40 / steps;
  };
  assert.ok(smooth >= 96); assert.ok(worst(smooth) < worst(16) / 2.5, `${worst(smooth)} ${worst(16)}`);
});
test('The large Mini turns its eyes step by step, not in one jump', () => {
  let g = [3, -2]; const way = []; for (let i = 0; i < 4; i++) way.push((g = easeGaze(g, [-3, 2])).join());
  assert.deepEqual(way, ['2,-1', '1,0', '0,1', '-1,2']);
  assert.deepEqual(easeGaze([1, 1], [1, 1]), [1, 1]);
});
