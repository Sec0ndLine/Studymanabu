// Freehand ink: turns pointer samples into a filled, pressure-sensitive outline.
// Pure functions: no DOM, usable from Node tests. Own implementation of the usual
// approach (smooth the input, vary the width with pressure/speed, outline both sides).
//
// A stroke is stored as { x, y, pts: [dx, dy, p, dx, dy, p, ...], size, color }:
// points are relative to the stroke's own origin (x, y) so they stay precise
// anywhere on the endless board, and rounded to 0.01 to keep the data small.

/** Simplify + store raw samples [[x, y, pressure], ...] (absolute world coords). */
export function packStroke(samples, size, color, opts = {}) {
  const pts = simplify(samples, opts.tolerance ?? size * 0.08);
  const ox = pts[0][0], oy = pts[0][1];
  const flat = [];
  for (const [x, y, p] of pts) flat.push(round2(x - ox), round2(y - oy), round2(p ?? 0.5));
  const b = bounds(flat);
  return { x: ox + b.x - size, y: oy + b.y - size, w: b.w + 2 * size, h: b.h + 2 * size, ox, oy, pts: flat, size, color, pressure: !!opts.pressure };
}

const round2 = (v) => Math.round(v * 100) / 100;

function bounds(flat) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (let i = 0; i < flat.length; i += 3) {
    x1 = Math.min(x1, flat[i]); y1 = Math.min(y1, flat[i + 1]);
    x2 = Math.max(x2, flat[i]); y2 = Math.max(y2, flat[i + 1]);
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Ramer–Douglas–Peucker on [x, y, p] samples; always keeps first and last point. */
export function simplify(pts, tol) {
  if (pts.length < 3 || tol <= 0) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = segDist2(pts[i], pts[a], pts[b]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > t2 && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function segDist2(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
  return x * x + y * y;
}

/**
 * Outline polygon of a stroke, in stroke-local coordinates: [x0, y0, x1, y1, ...].
 * Width per point = size * f(pressure); without a real pen, speed thins the line slightly.
 * Ends are rounded with a few cap points.
 */
export function outline(flat, size, usePressure = true) {
  const n = flat.length / 3;
  if (n === 0) return [];
  // 1. smooth positions (Chaikin-like moving average keeps the stroke on the pen path)
  const P = [];
  for (let i = 0; i < n; i++) {
    const j0 = Math.max(0, i - 1), j1 = Math.min(n - 1, i + 1);
    const x = (flat[j0 * 3] + 2 * flat[i * 3] + flat[j1 * 3]) / 4;
    const y = (flat[j0 * 3 + 1] + 2 * flat[i * 3 + 1] + flat[j1 * 3 + 1]) / 4;
    P.push([i === 0 || i === n - 1 ? flat[i * 3] : x, i === 0 || i === n - 1 ? flat[i * 3 + 1] : y, flat[i * 3 + 2]]);
  }
  // 2. radius per point
  const R = P.map(([x, y, p], i) => {
    let f;
    if (usePressure) f = 0.25 + 0.95 * Math.min(1, Math.max(0, p));
    else {
      const q = P[Math.max(0, i - 1)];
      const speed = Math.hypot(x - q[0], y - q[1]) / size;
      f = 1 - Math.min(0.35, speed * 0.06);
    }
    // taper the very ends a little
    const end = Math.min(i, n - 1 - i);
    if (n > 6 && end < 3) f *= 0.65 + 0.12 * end;
    return (size / 2) * f;
  });
  if (n === 1 || totalLength(P) < 0.5) return circle(P[0][0], P[0][1], Math.max(R[0], size * 0.35));

  // 3. offset both sides along the averaged normal
  const left = [], right = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const nx = -dy * R[i], ny = dx * R[i];
    left.push(P[i][0] + nx, P[i][1] + ny);
    right.push(P[i][0] - nx, P[i][1] - ny);
  }
  const out = left.slice();
  out.push(...cap(P[n - 1], P[n - 2], R[n - 1]));
  for (let i = right.length - 2; i >= 0; i -= 2) out.push(right[i], right[i + 1]);
  out.push(...cap(P[0], P[1], R[0]));
  return out;
}

function totalLength(P) {
  let l = 0;
  for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return l;
}

/** Half circle around `p`, facing away from `prev`. */
function cap(p, prev, r) {
  const ang = Math.atan2(p[1] - prev[1], p[0] - prev[0]);
  const out = [];
  for (let k = 1; k < 6; k++) {
    const a = ang + Math.PI / 2 - (Math.PI * k) / 6;
    out.push(p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r);
  }
  return out;
}

function circle(x, y, r) {
  const out = [];
  for (let k = 0; k < 12; k++) out.push(x + Math.cos((k / 12) * 2 * Math.PI) * r, y + Math.sin((k / 12) * 2 * Math.PI) * r);
  return out;
}

/** Is world point (px, py) within `tol` of the stroke's centre line? Used by the eraser and clicks. */
export function hitStroke(item, px, py, tol) {
  const f = item.pts, lx = px - item.ox, ly = py - item.oy;
  const r = item.size / 2 + tol;
  if (f.length === 3) return Math.hypot(lx - f[0], ly - f[1]) <= r;
  for (let i = 3; i < f.length; i += 3) {
    if (segDist2([lx, ly], [f[i - 3], f[i - 2]], [f[i], f[i + 1]]) <= r * r) return true;
  }
  return false;
}

/** Point-in-polygon (even–odd) for the lasso; poly is [[x, y], ...]. */
export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
