// How a Mini takes a card in when it should remember it. Every kind has its own way, see keepOf() in miniKinds.js.
// Pictures only, like miniActs.js: the board has already changed, stop() takes everything away at once.
// Written as tables of moments, so the whole length and the place at the end can be tested without a window.

import { h } from './ui.js';
import { EASE } from './motion.js';
import { actCard, bit, play, swallow } from './miniActs.js';

const { min, max, sin, cos, PI, hypot, sign, round } = Math;
const px = (v) => v.toFixed(1) + 'px';
const at = (x, y, more = '') => `translate(${px(x)}, ${px(y)}) ${more}`;
/** A place on a throw from a to b that rises by `up`. */
const arc = (a, b, t, up) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sin(t * PI) * up];
/** The wavy edge of a bite at share f of the width, from top to bottom. */
export const biteEdge = (f, w, hh, amp) => Array.from({ length: 13 }, (_, i) => [f * w - (f > 0 && f < 1 ? Math.abs(sin(i / 12 * PI * 3)) * amp : 0), i / 12 * hh]);
const polygon = (points) => `polygon(${points.map(([x, y]) => `${px(x)} ${px(y)}`).join(',')})`;

/**
 * Each way: ms for one card, mouth ('chew', 'wide' or '' when it needs none), and draw().
 * draw({ layer, shot, i, start, mouth: [x, y], colour, move(el, frames, ms, delay, opts) }): frames end where the card is gone.
 */
export const WAYS = {
  // Animals eat from the near edge, bite by bite, and lose crumbs.
  nibble: { ms: 1120, mouth: 'chew', nods: [330, 550, 770], draw({ layer, shot, start, mouth: [mx, my], colour, move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, d = sign(cx - mx) || 1, s = min(1, 92 / w, 62 / hh), group = actCard(shot, null), bites = 3;
    const place = (f, lift = 0) => at(mx + d * (6 + s * w * (.5 - f)) - cx, my + lift - cy, `scale(${s.toFixed(3)})`);
    for (let k = 0; k < bites; k++) {
      const [a, b] = d > 0 ? [k / bites, (k + 1) / bites] : [1 - (k + 1) / bites, 1 - k / bites], piece = h('div', { class: 'actPiece', style: { clipPath: polygon([...biteEdge(a, w, hh, 9 / s), ...biteEdge(b, w, hh, 9 / s).reverse()]) } }, k ? shot.el.cloneNode(true) : shot.el), when = 330 + k * 220;
      group.append(piece); move(piece, [{ opacity: 1 }, { opacity: 1, offset: .99 }, { opacity: 0 }], when, start, { fill: 'both' });
      for (let c = 0; c < 5; c++) { const n = bit(c % 2 ? '#f3ead8' : colour, mx + d * 6, my, 4 + c % 3), out = d * (6 + c * 7); n.style.opacity = '0'; layer.append(n); move(n, [{ transform: 'none', opacity: 1 }, { transform: at(out * .6, -10 - c * 2), opacity: 1, offset: .35 }, { transform: at(out, 30), opacity: 0 }], 340, start + when, { easing: 'ease-in' }); }
    }
    layer.append(group);
    move(group, [{ transform: 'none', easing: EASE.move }, { transform: place(0), offset: .27 }, { transform: place(0, 2), offset: .32 }, { transform: place(1 / 3), offset: .42, easing: 'ease-out' }, { transform: place(1 / 3, 2), offset: .53 }, { transform: place(2 / 3), offset: .63, easing: 'ease-out' }, { transform: place(2 / 3, 2), offset: .74 }, { transform: at(mx - cx, my - cy, 'scale(0)') }], 1040, start);
  } },
  // Monsters crumple it into a ball, throw it up and catch it with an open mouth.
  crumple: { ms: 1060, mouth: 'wide', nods: [980], leap: 700, draw({ layer, shot, start, mouth: [mx, my], colour, move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, el = actCard(shot), ball = h('b', { class: 'actBall', style: { left: cx - 13 + 'px', top: cy - 13 + 'px', '--tone': colour } }), a = 26 / w, b = 26 / hh;
    layer.append(el, ball);
    move(el, [[1, 1, 0], [.86, .93, -4], [.9, .7, 5], [.6, .74, -7], [.55, .5, 9]].map(([p, q, r], n) => ({ transform: `rotate(${r}deg) scale(${p}, ${q})`, opacity: 1, offset: n * .17 })).concat({ transform: `rotate(-20deg) scale(${a.toFixed(3)}, ${b.toFixed(3)})`, opacity: 1, offset: .95 }, { transform: `rotate(-20deg) scale(${a.toFixed(3)}, ${b.toFixed(3)})`, opacity: 0 }), 460, start, { easing: 'steps(12)' });
    const up = max(70, cy - my + 90), way = Array.from({ length: 13 }, (_, n) => { const t = n / 12, [bx, by] = arc([cx, cy], [mx, my], t, up); return { transform: at(bx - cx, by - cy, `rotate(${t * 420}deg) scale(${t > .9 ? 1 - (t - .9) * 7 : 1})`), opacity: 1 }; });
    ball.style.opacity = '0'; way[12].transform = at(mx - cx, my - cy, 'scale(0)');
    move(ball, way, 600, start + 440, { fill: 'forwards' });
  } },
  // Knights and weapons fold it twice, as steel is folded, seal it and put it away.
  fold: { ms: 1080, mouth: '', nods: [1000], draw({ layer, shot, start, mouth: [mx, my], colour, move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, s = min(1, 130 / w, 90 / hh), group = actCard(shot, null), W = w / 2, H = hh / 2;
    const half = (clip, el) => h('div', { class: 'actPiece', style: { clipPath: clip } }, el), panel = (l, t, a, b, origin) => h('i', { class: 'actPaper', style: { left: px(l), top: px(t), width: px(a), height: px(b), transformOrigin: origin, '--tone': colour } });
    const stay = half(`inset(0 ${px(W)} 0 0)`, shot.el), flap = half(`inset(0 0 0 ${px(W)})`, shot.el.cloneNode(true)), over = panel(0, 0, W, hh, '100% 50%'), low = panel(0, H, W, H, '50% 0'), top = panel(0, 0, W, H, '50% 100%'), seal = h('i', { class: 'actSeal', style: { left: px(W / 2 - 7 / s), top: px(H / 2 - 7 / s), width: px(14 / s), height: px(14 / s), background: colour } });
    const turn = (axis, from, to) => ({ transform: `perspective(${round(900 / s)}px) rotate${axis}(${from}deg)`, to: `perspective(${round(900 / s)}px) rotate${axis}(${to}deg)` });
    const swing = (el, axis, from, to, when, ms) => { const k = turn(axis, from, to); move(el, [{ transform: k.transform, opacity: 1 }, { transform: k.to, opacity: 1 }], ms, start + when, { fill: 'forwards', easing: from ? 'cubic-bezier(.2,.6,.4,1)' : 'cubic-bezier(.6,0,.9,.6)' }); };
    const gone = (el, when) => move(el, [{ opacity: 1 }, { opacity: 1, offset: .99 }, { opacity: 0 }], when, start, { fill: 'both' });
    for (const el of [over, low, top, seal]) el.style.opacity = '0';
    group.append(stay, flap, low, over, top, seal); layer.append(group);
    swing(flap, 'Y', 0, -90, 170, 100); // the right half comes over the left one, seen from its blank side …
    swing(over, 'Y', 90, 0, 270, 110);
    move(low, [{ opacity: 1 }, { opacity: 1 }], 1, start + 385, { fill: 'forwards' }); gone(stay, 385); move(over, [{ opacity: 0 }, { opacity: 0, offset: .56 }, { opacity: 1, offset: .565 }, { opacity: 1, offset: .99 }, { opacity: 0 }], 480, start, { fill: 'both' });
    swing(low, 'X', 0, 90, 480, 90); // … and the lower half over the upper one
    move(top, [{ opacity: 1 }, { opacity: 1 }], 1, start + 385, { fill: 'forwards' });
    move(seal, [{ transform: 'scale(2.2)', opacity: 0 }, { transform: 'scale(.85)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], 150, start + 610, { fill: 'forwards' });
    for (const [when, fx, fy] of [[380, -W / 2, 0], [570, -W / 2, -H]]) for (let n = 0; n < 5; n++) { const a = -PI * (.15 + n * .175), p = bit(n % 2 ? '#fff6e0' : colour, cx + fx * s, cy + fy * s, 4); p.style.opacity = '0'; layer.append(p); move(p, [{ transform: 'none', opacity: 1 }, { transform: at(cos(a) * 30, sin(a) * 24), opacity: 0 }], 260, start + when, { easing: 'ease-out' }); }
    const S1 = `scale(${s.toFixed(3)})`, e = [mx - cx, my + 12 - cy]; // the packet is the upper left quarter: it moves to the middle, then to the Mini
    move(group, [{ transform: 'none', easing: EASE.out }, { transform: at(0, -8, S1), offset: .15 }, { transform: at(0, -8, S1), offset: .25, easing: EASE.move }, { transform: at(W * s / 2, -8, S1), offset: .36 }, { transform: at(W * s / 2, -8, S1), offset: .45, easing: EASE.move }, { transform: at(W * s / 2, H * s / 2 - 8, S1), offset: .55 }, { transform: at(W * s / 2, H * s / 2 - 8, S1), offset: .71, easing: EASE.in }, { transform: at(...e, 'scale(0)') }], 1080, start);
  } },
  // Things for learning read it: the words leave the paper one after another, the empty sheet closes.
  read: { ms: 1120, mouth: '', nods: [420, 760, 1080], draw({ layer, shot, start, mouth: [mx, my], colour, move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, el = actCard(shot), paper = h('i', { class: 'actPaper blank' }), rows = max(2, min(5, Math.floor(hh / 22)));
    el.append(paper); layer.append(el); paper.style.opacity = '0';
    move(paper, [{ opacity: 0 }, { opacity: 1 }], 520, start + 160, { fill: 'forwards', easing: 'linear' });
    move(el, [{ transform: 'none' }, { transform: 'translateY(-4px)', offset: .15 }, { transform: 'translateY(-4px)', offset: .72, easing: 'ease-in' }, { transform: at(0, 0, 'scale(1, 0)') }], 1000, start);
    for (let n = 0; n < 16; n++) {
      const row = n % rows, wide = min(w * .3, 12 + n * 7 % 20), fx = x + w * (.1 + (n * .37 % 1) * .62), fy = y + hh * (row + .7) / (rows + .4), word = h('i', { class: 'actWord', style: { left: fx + 'px', top: fy + 'px', width: px(wide), background: n % 4 ? '' : colour, opacity: 0 } });
      layer.append(word);
      move(word, Array.from({ length: 9 }, (_, k) => { const t = k / 8, [ax, ay] = arc([0, 0], [mx - fx - wide / 2, my - fy], t * t, 34 + n % 3 * 14); return { transform: at(ax, ay + sin(t * 9 + n) * 5 * (1 - t), `scale(${(1 - t * .75).toFixed(2)}, 1)`), opacity: t < .9 ? 1 : 0 }; }), 480, start + 140 + n * 32);
    }
  } },
  // Creatures of legend turn it into a star that circles around them and settles.
  orbit: { ms: 1360, mouth: '', nods: [1240], draw({ layer, shot, start, mouth: [mx, my], colour, move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, el = actCard(shot), d = sign(cx - mx) || 1, top = my - 4;
    layer.append(el);
    move(el, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(1.03)', opacity: 1, offset: .4, easing: 'ease-in' }, { transform: 'translateY(-14px) rotate(12deg) scale(.04)', opacity: 0 }], 360, start);
    const ring = (t) => { const a = t * PI * 2 * 1.5, r = 50 - 10 * t; return [mx + d * cos(a) * r, top + 6 - t * 26 + sin(a) * 13]; }, from = [cx, cy - 14], way = [];
    for (let n = 0; n <= 5; n++) { const t = n / 6, [ax, ay] = arc(from, ring(0), t, 24); way.push([ax, ay, 1, 1]); }
    for (let n = 0; n <= 20; n++) { const t = n / 20, [ax, ay] = ring(t), behind = sin(t * PI * 3) < -.1 && Math.abs(ax - mx) < 22; way.push([ax, ay, behind ? 0 : 1, sin(t * PI * 3) > 0 ? 1.15 : .8]); }
    way.push([mx, top - 34, 1, 1], [mx, top, 0, 0]);
    for (let n = 0; n < 5; n++) { // the star and what trails behind it
      const star = h('i', { class: n ? 'actDust' : 'actStar', style: { left: cx + 'px', top: cy + 'px', '--tone': n % 2 ? '#fff6cf' : colour, opacity: 0 } });
      layer.append(star); move(star, way.map(([ax, ay, o, z]) => ({ transform: at(ax - cx, ay - cy, `scale(${(z * (1 - n * .16)).toFixed(2)})`), opacity: o * (1 - n * .18) })), 920, start + 320 + n * 28, { easing: 'cubic-bezier(.35,.2,.5,1)' });
    }
  } },
  // The odd ones play with it: twice off the head, then it is gone.
  juggle: { ms: 1140, mouth: 'wide', nods: [370, 720, 1100], draw({ layer, shot, i, start, mouth: [mx, my], move }) {
    const { x, y, w, h: hh } = shot.rect, cx = x + w / 2, cy = y + hh / 2, el = actCard(shot), s = min(1, 54 / max(w, hh)), head = my - 34 - hh * s / 2, spin = i % 2 ? -1 : 1, way = [];
    layer.append(el);
    const throwIt = (a, b, up, t0, t1, s0, s1, r0, r1) => { for (let n = 0; n < 8; n++) { const t = n / 8, [ax, ay] = arc(a, b, t, up); way.push({ transform: at(ax - cx, ay - cy, `rotate(${(r0 + (r1 - r0) * t).toFixed(0)}deg) scale(${(s0 + (s1 - s0) * t).toFixed(3)})`), offset: t0 + (t1 - t0) * t }); } };
    throwIt([cx, cy], [mx, head], 60, 0, .33, 1, s, 0, 180 * spin); throwIt([mx, head], [mx, head], 62, .33, .64, s, s, 180 * spin, 540 * spin); throwIt([mx, head], [mx, my], 46, .64, 1, s, s * .5, 540 * spin, 720 * spin);
    way.push({ transform: at(mx - cx, my - cy, 'scale(0)'), offset: 1 });
    move(el, way, 1140, start);
  } },
};

/**
 * Shows how a Mini takes cards in. how: a key of WAYS or 'suck'. body(frames, opts): moves the Mini itself, returns its animation.
 * The result has `ms`, the whole length, and `from`, when it starts. `mouth`: 'chew', 'wide' or ''.
 */
export function keep(root, shots, mouth, { how = 'suck', wait = 0, colour = '#8a6fd1', body = null } = {}) {
  const way = WAYS[how];
  if (!way) return Object.assign(swallow(root, shots, mouth, { suck: how === 'suck', wait, colour }), { mouth: 'wide' });
  const gap = shots.length > 1 ? min(130, 1000 / (shots.length - 1)) : 0, moved = [];
  const act = play(root, shots.length ? wait + way.ms + gap * (shots.length - 1) : 0, (layer) => {
    const move = (el, frames, ms, delay, opts = {}) => el.animate(frames, { duration: ms, delay, easing: 'linear', fill: opts.fill || 'none', ...opts });
    shots.forEach((shot, i) => {
      const start = wait + i * gap;
      way.draw({ layer, shot, i, start, mouth, colour, move: (el, frames, ms, delay, opts) => move(el, frames, ms, delay, { ...(delay === start && !opts?.fill ? { fill: 'forwards' } : {}), ...opts }) });
      if (!body || i % 2) return;
      if (way.leap) moved.push(body([{ translate: '0 0', scale: '1 1' }, { scale: '1.12 .84', translate: '0 0', offset: .3 }, { scale: '.92 1.12', translate: '0 -16px', offset: .7 }, { translate: '0 0', scale: '1 1' }], { duration: 340, delay: start + way.leap, easing: 'ease-out' }));
      for (const when of way.nods) moved.push(body([{ scale: '1 1' }, { scale: '1.09 .9', offset: .3 }, { scale: '.97 1.04', offset: .65 }, { scale: '1 1' }], { duration: 230, delay: start + when, easing: 'ease-out' }));
    });
  });
  act.done.then(() => { if (act.cut) for (const a of moved) a?.cancel(); });
  const stop = act.stop;
  return Object.assign(act, { from: wait, mouth: way.mouth, stop() { act.cut = true; for (const a of moved) a?.cancel(); stop(); } });
}
