// What Minis do with cards, as pictures over the board: cutting them in two and swallowing them.
// Only copies move. The board has already changed when a picture starts, so stopping one loses nothing.

import { h } from './ui.js';
import { LIMIT, halves, standBeside, swirl, wobble } from './miniMoves.js';

/** Copies of cards on screen. entries: [{ el, rect, zoom }], rect in points of the board view. */
export function snapshot(entries) {
  return entries.slice(0, LIMIT).map(({ el, rect, zoom }) => {
    const copy = el.cloneNode(true);
    copy.removeAttribute('data-id'); copy.classList.remove('sel', 'editing');
    copy.style.transform = `scale(${zoom})`; copy.style.transformOrigin = '0 0'; copy.style.zIndex = '';
    return { el: copy, rect };
  });
}
export function union(shots) {
  if (!shots.length) return null;
  const x = Math.min(...shots.map((s) => s.rect.x)), y = Math.min(...shots.map((s) => s.rect.y));
  return { x, y, w: Math.max(...shots.map((s) => s.rect.x + s.rect.w)) - x, h: Math.max(...shots.map((s) => s.rect.y + s.rect.h)) - y };
}

/** Shows pictures in a layer of their own for `ms`. stop() takes them away at once. */
export function play(root, ms, build) {
  let end, timer;
  const done = new Promise((resolve) => { end = resolve; }), el = h('div', { class: 'miniActs', 'aria-hidden': 'true' });
  const stop = () => { clearTimeout(timer); el.remove(); end(); };
  if (!ms) { end(); return { done, stop, ms }; }
  root.append(el); build(el); timer = setTimeout(stop, ms);
  return { done, stop, ms };
}
export const actCard = (shot, el = shot.el) => h('div', { class: 'actCard', style: { left: shot.rect.x + 'px', top: shot.rect.y + 'px', width: shot.rect.w + 'px', height: shot.rect.h + 'px' } }, el);
export const bit = (colour, x, y, size) => h('i', { style: { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px', height: size + 'px', background: colour } });

const ANGLE = -24;
/** One slash through all cards, then each falls apart along it. */
export function cut(root, shots, colour) {
  return play(root, shots.length ? 520 : 0, (layer) => {
    const b = union(shots), long = Math.min(Math.hypot(b.w, b.h) + 80, 1600), a = ANGLE * Math.PI / 180, nx = -Math.sin(a), ny = Math.cos(a);
    for (const shot of shots) halves(shot.rect.w, shot.rect.h, ANGLE).forEach((points, i) => {
      const s = i ? -1 : 1, piece = actCard(shot, i ? shot.el.cloneNode(true) : shot.el);
      piece.style.clipPath = `polygon(${points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
      piece.animate([{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .24, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: `translate(${(nx * 26 * s).toFixed(1)}px, ${(ny * 26 * s + 10).toFixed(1)}px) rotate(${5 * s}deg)`, opacity: 0 }], { duration: 510, fill: 'both' });
      layer.append(piece);
    });
    const slash = h('div', { class: 'actSlash', style: { left: b.x + b.w / 2 - long / 2 + 'px', top: b.y + b.h / 2 - 3 + 'px', width: long + 'px', background: colour } });
    slash.animate([{ transform: `rotate(${ANGLE}deg) scale(0, 1)`, opacity: 1 }, { transform: `rotate(${ANGLE}deg) scale(1, 1)`, opacity: 1, offset: .4 }, { transform: `rotate(${ANGLE}deg) scale(1, 0)`, opacity: 0 }], { duration: 300, fill: 'both', easing: 'ease-out' });
    layer.append(slash);
  });
}

/**
 * Cards shake and disappear in a mouth. `suck`: in a vortex, otherwise with a hop. `wait`: time before the first one moves.
 * The result has `ms`, the whole length, and `from`, when the mouth should open.
 */
export function swallow(root, shots, [mx, my], { suck = false, wait = 0, colour = '#8a6fd1' } = {}) {
  const shake = suck ? 500 : 260, fly = suck ? 720 : 420, gap = 80;
  const act = play(root, shots.length ? wait + shake + fly + gap * (shots.length - 1) : 0, (layer) => {
    if (suck) for (let i = 0; i < 18; i++) { // the vortex itself
      const a = i * 2.4, way = swirl([mx + Math.cos(a) * (70 + i % 4 * 22), my + Math.sin(a) * (50 + i % 3 * 18)], [mx, my], 12), dot = bit(i % 3 ? colour : '#fff6e0', 0, 0, i % 2 ? 4 : 6);
      dot.animate(way.map((p) => ({ transform: `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`, opacity: p.scale ? .9 : 0 })), { duration: 620, delay: wait + shake * .6 + i * 45 % 400, iterations: 2, fill: 'backwards' });
      dot.style.opacity = '0'; layer.append(dot);
    }
    shots.forEach((shot, i) => {
      const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, el = actCard(shot), start = wait + i * gap;
      el.animate([0, -3, 3, -4, 4, -5, 5, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: shake, delay: start, easing: 'linear' });
      const way = suck ? swirl([cx, cy], [mx, my]) : Array.from({ length: 13 }, (_, n) => { const t = n / 12; return { x: cx + (mx - cx) * t, y: cy + (my - cy) * t - Math.sin(t * Math.PI) * 60, scale: 1 - t, turn: t * 40 }; });
      el.animate(way.map((p) => ({ transform: `translate(${(p.x - cx).toFixed(1)}px, ${(p.y - cy).toFixed(1)}px) rotate(${p.turn.toFixed(0)}deg) scale(${p.scale.toFixed(3)})` })), { duration: fly, delay: start + shake, fill: 'forwards', easing: suck ? 'ease-in' : 'linear' });
      layer.append(el);
    });
  });
  return Object.assign(act, { from: wait });
}

/** The controls that cover the board. Nothing should happen behind them. */
export const barsOf = (root) => [...root.querySelectorAll('.minimap, .zoombar, .navpanel, .toolbar')].filter((b) => !b.hidden && b.offsetWidth).map((b) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }));

/** A small cloud where a Mini disappears or appears. */
export function puff(root, [x, y], colour) {
  return play(root, 380, (layer) => {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, d = 22 + i % 3 * 9, dot = bit(i % 3 ? '#f3ead8' : colour, x, y - 34, 6 + i % 3 * 4);
      dot.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d).toFixed(1)}px) scale(.2)`, opacity: 0 }], { duration: 360, fill: 'both', easing: 'cubic-bezier(.1,.7,.3,1)' });
      layer.append(dot);
    }
  });
}

/** Cards rise, sparkle and are gone, as if by magic. */
export function vanish(root, shots, colour) {
  const gap = 60;
  return play(root, shots.length ? 620 + gap * (shots.length - 1) : 0, (layer) => shots.forEach((shot, i) => {
    const { x, y, w, h: hh } = shot.rect, el = actCard(shot), delay = i * gap;
    el.animate([{ transform: 'none', opacity: 1, filter: 'brightness(1)' }, { transform: 'translateY(-10px) rotate(-2deg) scale(1.03)', opacity: 1, filter: 'brightness(1.5)', offset: .4 }, { transform: 'translateY(-26px) rotate(5deg) scale(.1)', opacity: 0, filter: 'brightness(2.4)' }], { duration: 460, delay, easing: 'ease-in', fill: 'both' });
    layer.append(el);
    for (let n = 0; n < 12; n++) {
      const a = n * 2.4 + i, size = 4 + n % 3 * 3, star = bit(n % 3 ? colour : '#fff6cf', x + w / 2 + Math.cos(a) * w * .42, y + hh / 2 + Math.sin(a) * hh * .42, size);
      star.style.opacity = '0';
      star.animate([{ transform: 'scale(0) rotate(0)', opacity: 0 }, { transform: 'scale(1.2) rotate(45deg)', opacity: 1, offset: .45 }, { transform: `translate(${(Math.cos(a) * 26).toFixed(0)}px, ${(-18 - n % 4 * 9)}px) scale(0) rotate(90deg)`, opacity: 0 }], { duration: 420, delay: delay + 60 + n * 18 });
      layer.append(star);
    }
  }));
}

/**
 * A Mini appears beside the cards, makes them disappear in its own way and is back where it was.
 * who: { at: its feet on screen, colour, visit(point or null, side, open) }; open: { from, to } while its mouth is open.
 * how: 'cut', 'suck', 'snap' or 'magic', see miniKinds.js
 */
export function strike(root, shots, who, view, how = 'cut') {
  const { at: spot, side } = standBeside(union(shots), view, barsOf(root)), now = performance.now();
  puff(root, who.at, who.colour); puff(root, spot, who.colour);
  const act = how === 'cut' ? cut(root, shots, who.colour) : how === 'magic' ? vanish(root, shots, who.colour) : swallow(root, shots, [spot[0], spot[1] - 32], { suck: how === 'suck', wait: 120, colour: who.colour });
  who.visit(spot, side, how === 'suck' || how === 'snap' ? { from: now + 60, to: now + act.ms } : null);
  let over = false;
  const back = () => { if (over) return; over = true; clearTimeout(timer); puff(root, spot, who.colour); who.visit(null); }, timer = setTimeout(back, Math.max(820, act.ms + 200));
  return { done: act.done, stop() { act.stop(); back(); } };
}

/** Lets the picture of a Mini dangle while it is carried. Returns step(dt, x, y, held). */
export function carry(canvas, soft) {
  const w = wobble(soft);
  let grip = 0, at = '';
  return (dt, x, y, held) => {
    w.step(dt, x, y, held);
    grip = held ? 1 : Math.max(0, grip - dt * 5); // it hangs from its head and lands on its feet
    const p = w.pose, now = w.calm && !held ? '' : `rotate(${p.angle.toFixed(1)}deg) scale(${p.sx.toFixed(3)}, ${p.sy.toFixed(3)})`;
    if (now === at && !now) return;
    at = canvas.style.transform = now; canvas.style.transformOrigin = `50% ${Math.round(82 - 68 * grip)}%`;
  };
}
