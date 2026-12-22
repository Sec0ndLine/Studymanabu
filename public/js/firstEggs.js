// The first three Minis hatch from three eggs. They all look the same, so nothing tells what is inside.
// What hatches is saved before its picture starts: closing the app never gives a second try.

import { h } from './ui.js';
import { t } from './i18n.js';
import { EGGS, openEgg } from '../werkstatt/colony.js';
import { imprint } from '../werkstatt/edition.js';
import { hatch } from '../werkstatt/hatch.js';
import { painter } from '../werkstatt/crowd.js';
import { SELTEN_NAME } from '../werkstatt/life.js';

const W = 34, HIGH = 44, SIZE = 144;
const SPOTS = [[11, 14, 3], [22, 10, 2], [24, 22, 4], [10, 27, 3], [18, 33, 3], [17, 21, 2]];
/** One egg in pixels, on its bit of straw. */
function eggPicture() {
  const c = h('canvas', { width: W, height: HIGH, 'aria-hidden': 'true' }), x = c.getContext('2d'), put = (a, b, col, w = 1, hh = 1) => { x.fillStyle = col; x.fillRect(a, b, w, hh); };
  const half = (y) => { const v = (y - 22) / (y < 22 ? 19 : 15); return Math.abs(v) > 1 ? -1 : 14 * Math.sqrt(1 - v * v) * (y < 22 ? 1 - .12 * -v : 1); };
  for (let y = 3; y < 38; y++) {
    const w = half(y); if (w < 0) continue;
    for (let i = Math.round(17 - w); i < Math.round(17 + w); i++) {
      const dx = (i + .5 - 17) / Math.max(1, w), light = dx * .75 + (y - 22) / 26, edge = half(y - 1) < Math.abs(i + .5 - 17) || half(y + 1) < Math.abs(i + .5 - 17) || Math.abs(dx) > 1 - 1 / Math.max(1, w);
      const spot = SPOTS.some(([a, b, r]) => Math.hypot(i - a, y - b) < r);
      put(i, y, edge ? '#6b4a3a' : spot ? (light > .45 ? '#8f4a55' : '#b4606a') : light > .75 ? '#c9ab86' : light > .42 ? '#e2c9a3' : light > -.35 ? '#f5e5c6' : '#fff6e2');
    }
  }
  put(11, 10, '#ffffff', 2, 4); put(12, 8, '#ffffff', 2, 2);
  for (let i = 0; i < 46; i++) { const a = (i * 37 % 32) + 1, b = 35 + i * 13 % 8; put(a, b, ['#8a6336', '#c79a52', '#e6c377', '#a97c41'][i % 4], 2 + i % 4, 1); }
  return c;
}

/** state, save: the collection. done(): all have hatched and one was chosen. later(): not now; leave it out where there is no other place to go. */
export function nest(state, save, { done, later = null }) {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, start = state.eggs, row = h('div', { class: 'eggRow' }), title = h('h2', {}), text = h('p', {}), foot = h('div', { class: 'eggFoot' });
  const el = h('section', { class: 'eggs' }, title, text, row, foot), arts = [];
  let raf = 0, busy = false, scene = null, stopped = false;
  const ready = () => state.forge.roster.slice(0, EGGS).reverse(); // in the order in which they hatched
  function words() {
    const n = state.eggs;
    title.textContent = n === start && n === EGGS ? t('Drei Eier warten auf dich') : n ? t(n === 1 ? 'Noch ein Ei' : 'Noch zwei Eier') : t('Wer soll dich zuerst begleiten?');
    text.textContent = n ? t('Tippe ein Ei an. Was schlüpft, entscheidet allein das Glück: vielleicht ganz gewöhnlich, vielleicht etwas sehr Seltenes.') : t('Dieses Mini wächst mit dir, wenn du lernst. Du kannst später jederzeit wechseln.');
    foot.replaceChildren(...(n && later ? [h('button', { type: 'button', class: 'btn ghost', onclick: later }, t('Später'))] : []));
  }
  function mini(k) {
    const art = painter(k, SIZE, still), b = h('button', { type: 'button', class: 'eggMini', disabled: state.eggs > 0, onclick: () => { state.forge.active = k.seed; save(); stop(); done(); } }, art.canvas, h('b', { translate: 'no' }, k.name), h('span', {}, SELTEN_NAME[k.seltenheit]));
    arts.push({ art, born: performance.now() }); return b;
  }
  function egg(i) { return h('button', { type: 'button', class: 'egg', style: { '--i': i }, 'aria-label': t('Ei {n} öffnen', { n: i + 1 }), onclick: (e) => open(e.currentTarget) }, eggPicture(), h('b', {}, '?'), h('span', {}, ' ')); }
  function open(button) {
    if (busy || stopped) return;
    const k = openEgg(state);
    if (!k) return;
    busy = true; imprint(k); save();
    scene = hatch(k, { state, next: t('Weiter'), onclose() {
      scene = null; busy = false;
      if (stopped) return;
      button.replaceWith(mini(k)); words();
      if (!state.eggs) for (const b of row.querySelectorAll('.eggMini')) b.disabled = false;
      row.querySelector(state.eggs ? '.egg' : '.eggMini')?.focus();
    } });
  }
  function tick(now) { if (stopped) return; raf = requestAnimationFrame(tick); if (!busy) for (const a of arts) a.art.paint(now, { jump: a.born, mood: 1 }); }
  function stop() { if (stopped) return; stopped = true; cancelAnimationFrame(raf); if (scene?.open) { scene.onclose = null; scene.close(); scene.remove(); } }
  row.append(...ready().slice(0, EGGS - start).map(mini), ...Array.from({ length: start }, (_, i) => egg(EGGS - start + i)));
  words(); raf = requestAnimationFrame(tick);
  return { el, stop };
}
