// Little things a Mini does on its own: stretching, dancing, looking around, waving to a friend. And how it feels your hand.
// The movements only use translate, rotate and scale of the picture, so they add up with walking and carrying.
import { h } from './ui.js';
import { hand, zones } from '../werkstatt/touch.js';
import { figure } from '../werkstatt/life.js';
import { form } from '../werkstatt/progress.js';
import { feed } from '../werkstatt/food.js';

const o = 'ease-in-out';
/** name: { ms, frames, face }. face: what painter() shows meanwhile. */
export const ACTS = {
  stretch: { ms: 1500, face: { arms: 'up' }, frames: [{ scale: '1 1' }, { scale: '1.1 .86', offset: .25 }, { scale: '.9 1.16', offset: .55 }, { scale: '.92 1.13', offset: .75 }, { scale: '1 1' }] },
  dance: { ms: 2600, face: { mood: 1, arms: 'up' }, frames: [0, -9, 9, -9, 9, -9, 9, 0].map((a, i) => ({ rotate: a + 'deg', translate: `${a / 2}px ${i % 2 ? -5 : 0}px`, scale: i % 2 ? '1.03 .97' : '.98 1.03' })) },
  twirl: { ms: 900, face: { mood: 1 }, frames: [{ scale: '1 1', translate: '0 0' }, { scale: '-1 1', translate: '0 -10px' }, { scale: '1 1', translate: '0 -12px' }, { scale: '-1 1', translate: '0 -6px' }, { scale: '1 1', translate: '0 0' }] },
  roll: { ms: 1100, face: { mood: 1 }, frames: [{ rotate: '0deg', translate: '0 0' }, { rotate: '180deg', translate: '14px -16px' }, { rotate: '360deg', translate: '0 0' }] },
  wave: { ms: 1500, face: { mood: 1, arms: 'up' }, frames: [0, 7, -4, 7, -4, 0].map((a) => ({ rotate: a + 'deg' })) },
  sneeze: { ms: 1300, face: { gape: .75 }, emote: 'puff', frames: [{ rotate: '0deg', scale: '1 1' }, { rotate: '-9deg', scale: '.95 1.07', offset: .55 }, { rotate: '10deg', scale: '1.12 .84', offset: .68 }, { rotate: '0deg', scale: '1 1' }] },
  wonder: { ms: 1900, face: { gaze: [3, -1] }, emote: 'ask', frames: [{ rotate: '0deg' }, { rotate: '8deg', offset: .2 }, { rotate: '8deg', offset: .8 }, { rotate: '0deg' }] },
  sing: { ms: 2600, face: { mood: 1, talk: true }, emote: 'note', frames: [0, -5, 5, -5, 5, 0].map((a) => ({ rotate: a + 'deg' })) },
  shiver: { ms: 800, face: { arms: 'flail', gape: .5 }, frames: [0, -3, 3, -3, 3, -2, 2, 0].map((x) => ({ translate: x + 'px 0' })) },
};
export const OWN = ['stretch', 'dance', 'twirl', 'roll', 'wave', 'sneeze', 'wonder', 'sing']; // shiver only answers a poke
const GRID = {
  heart: ['.#.#.', '#####', '#####', '.###.', '..#..'], note: ['..###', '..#.#', '..#..', '###..', '###..'], ask: ['.###.', '...#.', '..#..', '.....', '..#..'],
  puff: ['.#.#.', '#.#.#', '.###.', '#.#.#', '.#.#.'], star: ['..#..', '.###.', '#####', '.###.', '.#.#.'], zzz: ['####.', '..#..', '.#...', '####.', '.....'],
};
const TONE = { heart: '#e8596f', note: '#5b8fd8', ask: '#d9962a', puff: '#a9b9c4', star: '#ffc928', zzz: '#8a93b8' };
/** A tiny sign that floats up from the head. */
export function emote(host, kind) {
  const rows = GRID[kind], path = rows.flatMap((r, y) => [...r].map((c, x) => (c === '#' ? `M${x + 1} ${y + 1}h1v1h-1z` : ''))).join('');
  const el = h('span', { class: 'emote', 'aria-hidden': 'true', html: `<svg viewBox="0 0 7 7" width="28" height="28" shape-rendering="crispEdges"><path d="${path}" fill="none" stroke="#2a1b20" stroke-width="1.6"/><path d="${path}" fill="${TONE[kind]}"/></svg>` });
  host.append(el);
  const side = Math.random() < .5 ? -1 : 1;
  el.animate([{ translate: `${side * 6}px 14px`, scale: .3, opacity: 0 }, { translate: `${side * 16}px -4px`, scale: 1, opacity: 1, offset: .25 }, { translate: `${side * 22}px -18px`, opacity: 1, offset: .75 }, { translate: `${side * 18}px -30px`, opacity: 0 }], { duration: 1500, easing: 'ease-out', fill: 'both' });
  setTimeout(() => el.remove(), 1500);
}

/** One Mini's own life. calm(): reduced motion. dress() first, then idle() and face() in every picture, stroke() for each movement of the hand. */
export function ownLife(host, calm) {
  let act = null, until = 0, anim = null, next = performance.now() + 5000 + Math.random() * 9000, last = '', feel = hand(), pet = null, zone = null, had = null, heart = 0, canvas = null;
  const api = {
    /** The picture changed: another Mini, or it grew. */
    dress(k, art) { canvas = art.canvas; pet = k; zone = null; },
    play(name, now = performance.now()) {
      if (calm() || !canvas || document.hidden) return false;
      const a = ACTS[name];
      anim?.cancel(); act = a.face; until = now + a.ms; last = name; next = until + 7000 + Math.random() * 14000;
      anim = canvas.animate(a.frames, { duration: a.ms, easing: o });
      if (a.emote) setTimeout(() => host.isConnected && !host.hidden && emote(host, a.emote), a.ms * .5);
      return true;
    },
    stop() { anim?.cancel(); anim = null; until = 0; },
    busy: (now) => now < until,
    /** Now and then something of its own. Never the same twice in a row. */
    idle(now) { if (now < next || calm()) return; const list = OWN.filter((x) => x !== last); api.play(list[Math.floor(Math.random() * list.length)], now); },
    later(ms) { next = Math.max(next, performance.now() + ms); },
    at(e) { const r = canvas?.getBoundingClientRect(); return r?.width ? [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] : null; },
    where(e) { const p = api.at(e); if (!p || !pet) return ''; zone ||= zones(pet, form(pet), feed(figure(pet), pet.food)); return zone(...p); },
    /** The hand passes over it: strokes on the head, tickles on the belly. */
    stroke(e, now = performance.now()) { const p = api.at(e), z = api.where(e); if (p && had) feel.move(z, Math.hypot(p[0] - had[0], p[1] - had[1]), now); had = p; },
    leave() { had = null; },
    poke(e, now = performance.now()) { const z = api.where(e); feel.tap(z, now); return z; },
    /** What painter() should show on top of everything else. */
    face(now) {
      const kind = feel.at(now);
      if (kind) { next = Math.max(next, now + 6000); if (now > heart && !calm()) { heart = now + 900; emote(host, kind === 'stroke' ? 'heart' : 'note'); } return kind === 'stroke' ? { bliss: true } : { mood: 1, gape: Math.floor(now / 120) % 2 ? .25 : 0 }; }
      return now < until ? act : null;
    },
  };
  return api;
}
