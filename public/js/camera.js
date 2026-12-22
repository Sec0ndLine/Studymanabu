// Camera math for the board. Pure functions: no DOM, usable from Node tests.
//
// World coordinates are plain JS numbers (float64). The camera stores the world point
// shown at the top-left screen corner (x, y) and the zoom factor z (screen px per world unit):
//   screen = (world - cam) * z
// Every item is drawn relative to the camera, never through one giant CSS transform,
// so precision stays exact far away from the origin (float64 has ~15 significant digits).

export const MIN_ZOOM = 0.001;
export const MAX_ZOOM = 64;

export const clampZoom = (z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

export function toScreen(cam, wx, wy) {
  return [(wx - cam.x) * cam.z, (wy - cam.y) * cam.z];
}

export function toWorld(cam, sx, sy) {
  return [cam.x + sx / cam.z, cam.y + sy / cam.z];
}

/** Zoom by `factor` keeping the world point under screen point (sx, sy) fixed. */
export function zoomAt(cam, sx, sy, factor) {
  const z = clampZoom(cam.z * factor);
  const [wx, wy] = toWorld(cam, sx, sy);
  return { x: wx - sx / z, y: wy - sy / z, z };
}

/** Move the view by a screen-space delta. */
export function panBy(cam, dx, dy) {
  return { x: cam.x - dx / cam.z, y: cam.y - dy / cam.z, z: cam.z };
}

/** World rectangle visible in a viewport of w x h screen px, grown by `margin` screen px on every side. */
export function viewRect(cam, w, h, margin = 0) {
  return {
    x: cam.x - margin / cam.z,
    y: cam.y - margin / cam.z,
    w: (w + 2 * margin) / cam.z,
    h: (h + 2 * margin) / cam.z,
  };
}

export function intersects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function contains(outer, inner) {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

/** Bounding box of several rectangles, or null for none. */
export function unionRect(rects) {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  for (const r of rects) {
    if (!r) continue;
    x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y);
    x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h);
  }
  return x1 === Infinity ? null : { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

/** Camera that shows `rect` centred in a w x h viewport with `pad` screen px around it. */
export function fitRect(rect, w, h, pad = 60, maxZoom = 1.5) {
  if (!rect) return { x: -w / 2, y: -h / 2, z: 1 };
  const z = clampZoom(Math.min((w - 2 * pad) / Math.max(rect.w, 1e-9), (h - 2 * pad) / Math.max(rect.h, 1e-9), maxZoom));
  return { x: rect.x + rect.w / 2 - w / 2 / z, y: rect.y + rect.h / 2 - h / 2 / z, z };
}

/**
 * Grid spacing for the background: a power of 10 in world units chosen so cells are
 * at least `minPx` on screen, plus an opacity (0..1) for the next finer level so
 * levels fade in and out smoothly while zooming instead of popping.
 */
export function gridLevels(z, minPx = 12) {
  const raw = minPx / z;
  const step = Math.pow(10, Math.ceil(Math.log10(raw)));
  const fine = step / 10;
  // how far the fine level is from becoming visible: 0 at minPx/10*... -> 1 at step*z = minPx*10
  const finePx = fine * z;
  const fade = Math.min(1, Math.max(0, (finePx - minPx / 10) / (minPx - minPx / 10)));
  return { step, fine, fade };
}

/** Smoothly interpolate between two cameras (t in 0..1) for a w x h viewport: zoom in log space, centre linearly. */
export function lerpCam(a, b, t, w, h) {
  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; // ease in-out cubic
  const z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * e);
  const acx = a.x + w / 2 / a.z, acy = a.y + h / 2 / a.z;
  const bcx = b.x + w / 2 / b.z, bcy = b.y + h / 2 / b.z;
  const cx = acx + (bcx - acx) * e, cy = acy + (bcy - acy) * e;
  return { x: cx - w / 2 / z, y: cy - h / 2 / z, z };
}

/** Human label for the zoom level: "100%", "2.5%", "0.1%". */
export function zoomLabel(z) {
  const p = z * 100;
  if (p >= 10) return `${Math.round(p)}%`;
  if (p >= 1) return `${p.toFixed(1).replace(/\.0$/, '')}%`;
  return `${p.toFixed(2).replace(/0$/, '').replace(/\.0$/, '')}%`;
}
