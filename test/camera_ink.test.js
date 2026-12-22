import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/js/camera.js';
import { packStroke, outline, hitStroke, simplify, pointInPoly } from '../public/js/ink.js';

test('toScreen and toWorld are inverse, even very far from the origin', () => {
  for (const cam of [{ x: 0, y: 0, z: 1 }, { x: 1e9, y: -3e9, z: 0.004 }, { x: -12345.678, y: 9876.5, z: 37 }]) {
    const [sx, sy] = C.toScreen(cam, cam.x + 123.25, cam.y - 77.5);
    const [wx, wy] = C.toWorld(cam, sx, sy);
    assert.ok(Math.abs(wx - (cam.x + 123.25)) < 1e-6 * Math.max(1, Math.abs(cam.x)) );
    assert.ok(Math.abs(wy - (cam.y - 77.5)) < 1e-6 * Math.max(1, Math.abs(cam.y)));
  }
});

test('zoomAt keeps the point under the cursor fixed', () => {
  const cam = { x: 500, y: -200, z: 0.8 };
  const before = C.toWorld(cam, 300, 240);
  const next = C.zoomAt(cam, 300, 240, 3.7);
  const after = C.toWorld(next, 300, 240);
  assert.ok(Math.abs(before[0] - after[0]) < 1e-9 && Math.abs(before[1] - after[1]) < 1e-9);
  assert.equal(next.z, 0.8 * 3.7);
});

test('zoom is clamped to the supported range', () => {
  assert.equal(C.zoomAt({ x: 0, y: 0, z: 1 }, 0, 0, 1e9).z, C.MAX_ZOOM);
  assert.equal(C.zoomAt({ x: 0, y: 0, z: 1 }, 0, 0, 1e-9).z, C.MIN_ZOOM);
});

test('fitRect centres the rectangle and respects padding', () => {
  const cam = C.fitRect({ x: 1000, y: 1000, w: 400, h: 200 }, 800, 600, 50, 10);
  const [cx, cy] = C.toScreen(cam, 1200, 1100);
  assert.ok(Math.abs(cx - 400) < 1e-9 && Math.abs(cy - 300) < 1e-9);
  assert.ok(400 * cam.z <= 700 + 1e-9);
});

test('lerpCam starts and ends exactly on the given cameras', () => {
  const a = { x: 0, y: 0, z: 1 }, b = { x: 5000, y: -300, z: 0.05 };
  assert.deepEqual(C.lerpCam(a, b, 0, 800, 600), a);
  const end = C.lerpCam(a, b, 1, 800, 600);
  assert.ok(Math.abs(end.x - b.x) < 1e-6 && Math.abs(end.y - b.y) < 1e-6 && Math.abs(end.z - b.z) < 1e-12);
});

test('grid level gives cells of at least the minimum on-screen size', () => {
  for (const z of [0.001, 0.03, 0.5, 1, 7, 64]) {
    const g = C.gridLevels(z, 20);
    assert.ok(g.step * z >= 20 - 1e-9, `z=${z}`);
    assert.ok(g.step * z < 200 + 1e-9, `z=${z}`);
    assert.ok(g.fade >= 0 && g.fade <= 1);
  }
});

test('zoom labels', () => {
  assert.equal(C.zoomLabel(1), '100%');
  assert.equal(C.zoomLabel(0.025), '2.5%');
  assert.equal(C.zoomLabel(0.001), '0.1%');
});

test('packStroke stores points relative to the stroke origin and keeps bounds', () => {
  const samples = [];
  for (let i = 0; i <= 50; i++) samples.push([1e8 + i * 2, -5e7 + Math.sin(i / 5) * 10, 0.5]);
  const s = packStroke(samples, 4, 'ink');
  assert.equal(s.ox, 1e8);
  assert.equal(s.pts[0], 0);
  assert.ok(s.pts.length / 3 < samples.length, 'simplified');
  assert.ok(s.x <= 1e8 - 4 && s.x + s.w >= 1e8 + 100 + 4 - 1e-6);
  assert.ok(hitStroke(s, 1e8 + 50, -5e7 + Math.sin(25 / 5) * 10, 1));
  assert.ok(!hitStroke(s, 1e8 + 50, -5e7 + 100, 1));
});

test('outline returns a closed polygon, also for a single dot', () => {
  assert.ok(outline([0, 0, 0.5], 6).length >= 24);
  const poly = outline([0, 0, 0.2, 10, 0, 0.6, 20, 5, 1, 30, 10, 0.4], 6, true);
  assert.ok(poly.length > 16 && poly.length % 2 === 0);
  assert.ok(poly.every(Number.isFinite));
});

test('simplify keeps endpoints and corners', () => {
  const pts = [[0, 0, 1], [5, 0.01, 1], [10, 0, 1], [10, 10, 1]];
  const s = simplify(pts, 0.5);
  assert.deepEqual(s.map((p) => p[0] + ',' + p[1]), ['0,0', '10,0', '10,10']);
});

test('pointInPoly', () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.ok(pointInPoly(5, 5, sq));
  assert.ok(!pointInPoly(15, 5, sq));
});
