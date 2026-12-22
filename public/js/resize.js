// Größe ändern auf dem Board: Griffe an Ecken und Kanten, neue Rechtecke beim Ziehen und
// das Skalieren einzelner Elemente, wenn eine ganze Auswahl größer oder kleiner gezogen wird.
// Reine Funktionen: kein DOM, in Node testbar.

/** Griffe: Ecken zuerst (sie gewinnen, wo sich Ecke und Kante überlappen). */
export const HANDLES = ['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'];

export const CURSOR = { nw: 'nwse', se: 'nwse', ne: 'nesw', sw: 'nesw', n: 'ns', s: 'ns', e: 'ew', w: 'ew' };

/** Mittelpunkt jedes Griffs eines Rechtecks { x, y, w, h }. */
export function handlePoints(r) {
  const x1 = r.x, y1 = r.y, x2 = r.x + r.w, y2 = r.y + r.h, cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { nw: [x1, y1], ne: [x2, y1], se: [x2, y2], sw: [x1, y2], n: [cx, y1], e: [x2, cy], s: [cx, y2], w: [x1, cy] };
}

/**
 * Welcher Griff liegt unter dem Punkt p? Ecken im Umkreis tol, Kanten auf ihrer ganzen Länge (±tol).
 * opts.only: erlaubte Griffe (z. B. nur Ecken bei sehr kleinen Elementen).
 */
export function hitHandle(r, p, tol, opts = {}) {
  const only = opts.only ? new Set(opts.only) : null;
  const pts = handlePoints(r);
  const [px, py] = p;
  for (const k of ['nw', 'ne', 'se', 'sw']) {
    if (only && !only.has(k)) continue;
    if (Math.hypot(pts[k][0] - px, pts[k][1] - py) <= tol) return k;
  }
  const x1 = r.x, y1 = r.y, x2 = r.x + r.w, y2 = r.y + r.h;
  const inX = px >= x1 && px <= x2, inY = py >= y1 && py <= y2;
  const edges = [['n', inX && Math.abs(py - y1) <= tol], ['s', inX && Math.abs(py - y2) <= tol], ['w', inY && Math.abs(px - x1) <= tol], ['e', inY && Math.abs(px - x2) <= tol]];
  for (const [k, hit] of edges) if (hit && (!only || only.has(k))) return k;
  return null;
}

/**
 * Neues Rechteck, wenn Griff `handle` um (dx, dy) gezogen wird. Die gegenüberliegende Seite bleibt stehen.
 * opts: { minW, minH, keepAspect } – das Rechteck klappt nie um, es stoppt an der Mindestgröße.
 */
export function resizeRect(r, handle, dx, dy, opts = {}) {
  const minW = Math.max(1, opts.minW ?? 1), minH = Math.max(1, opts.minH ?? 1);
  const L = handle.includes('w'), R = handle.includes('e'), T = handle.includes('n'), B = handle.includes('s');
  let w = r.w + (R ? dx : L ? -dx : 0);
  let hh = r.h + (B ? dy : T ? -dy : 0);
  if (opts.keepAspect && r.w > 0 && r.h > 0) {
    const sx = w / r.w, sy = hh / r.h;
    let s = (L || R) && (T || B) ? (Math.abs(sx - 1) >= Math.abs(sy - 1) ? sx : sy) : (L || R) ? sx : sy;
    s = Math.max(s, minW / r.w, minH / r.h);
    w = r.w * s; hh = r.h * s;
  } else {
    w = Math.max(minW, w); hh = Math.max(minH, hh);
  }
  const x = L ? r.x + r.w - w : r.x;
  const y = T ? r.y + r.h - hh : r.y;
  return { x, y, w, h: hh };
}

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * Ein Element so verändern, wie das Auswahl-Rechteck `from` zu `to` wird (Position und Größe im selben Verhältnis).
 * Gibt den Patch für das Element zurück. Notizen und Text behalten ihre automatische Höhe (der Text bricht neu um).
 */
export function scaleItem(o, from, to) {
  const fx = from.w > 0 ? to.w / from.w : 1, fy = from.h > 0 ? to.h / from.h : 1;
  const X = (x) => to.x + (x - from.x) * fx, Y = (y) => to.y + (y - from.y) * fy;
  if (o.type === 'arrow') {
    const p = {};
    if (!o.from && o.x1 != null) { p.x1 = X(o.x1); p.y1 = Y(o.y1); }
    if (!o.to && o.x2 != null) { p.x2 = X(o.x2); p.y2 = Y(o.y2); }
    return p;
  }
  if (o.type === 'ink') {
    const s = o.size || 0;
    const pts = o.pts.slice();
    for (let i = 0; i < pts.length; i += 3) { pts[i] = round2(pts[i] * fx); pts[i + 1] = round2(pts[i + 1] * fy); }
    return {
      ox: X(o.ox), oy: Y(o.oy), pts,
      x: X(o.x + s) - s, y: Y(o.y + s) - s,
      w: Math.max(0, o.w - 2 * s) * fx + 2 * s, h: Math.max(0, o.h - 2 * s) * fy + 2 * s,
    };
  }
  const w = (o.w || 1) * fx;
  const p = { x: X(o.x), y: Y(o.y), w };
  if (o.type === 'note' || o.type === 'text') {
    if (o.minH) p.minH = o.minH * fy;
  } else if (o.type === 'image') {
    p.h = o.w ? w * ((o.h || o.w) / o.w) : (o.h || 1) * fy;   // Bilder werden nie verzerrt
  } else {
    p.h = (o.h || 1) * fy;
  }
  return p;
}
