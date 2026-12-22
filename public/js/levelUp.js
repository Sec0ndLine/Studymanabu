// What your Mini earns while you study: a small bar that comes, fills and goes again, and a scene for a new level.
// Both only lie over the page: they take no room, no clicks and no keys.
import { h } from './ui.js';
import { t, T } from './i18n.js';
import { still } from './motion.js';
import { counter } from '../werkstatt/counter.js';
import { painter } from '../werkstatt/crowd.js';

const STAY = 2600, SCENE = 2500, SIZE = 192;
export const levelAt = (points) => 1 + Math.floor(points / 100);

/** view: the scrolling page. Returns { gain(pet, from, to), stop() }. */
export function studyReward(view) {
  let pop = null, timer = 0, raf = 0, scene = null;
  function seat() {
    const pet = view.querySelector('.fxStudy'), r = pet?.getBoundingClientRect(), v = view.getBoundingClientRect(), w = 176;
    const seen = r?.width && r.bottom > v.top + 20;
    pop.el.style.left = Math.round(Math.max(v.left + 8, Math.min(v.right - w - 12, seen ? r.left + r.width / 2 - w / 2 : v.right - w - 20))) + 'px';
    pop.el.style.top = Math.round(seen ? r.bottom + 4 : v.top + 12) + 'px';
  }
  function hide() {
    clearTimeout(timer);
    if (!pop) return;
    const { el, meter } = pop; pop = null; meter.stop();
    if (still()) { el.remove(); return; }
    el.classList.add('gone'); setTimeout(() => el.remove(), 260);
  }
  function gain(pet, from, to) {
    if (!(to > from)) return;
    if (pop?.seed !== pet.seed) { hide(); const meter = counter(from); pop = { seed: pet.seed, meter, el: h('div', { class: 'epPop' }, h('b', { translate: 'no' }, pet.name), meter.el) }; document.body.append(pop.el); }
    seat(); pop.meter.to(to, 120);
    clearTimeout(timer); timer = setTimeout(hide, STAY);
    if (levelAt(to) > levelAt(from)) levelUp(pet, levelAt(to)); else endScene(); // the next answer never waits for the picture
  }
  function levelUp(pet, level) {
    endScene();
    const calm = still(), art = painter(pet, SIZE, calm), v = view.getBoundingClientRect();
    const sparks = calm ? [] : Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2 + i % 3 * .2, d = 120 + i * 37 % 90; return h('i', { class: 'lvSpark', style: { '--x': Math.round(Math.cos(a) * d) + 'px', '--y': Math.round(Math.sin(a) * d * .8) + 'px', '--w': 500 + i * 53 % 420 + 'ms' } }); });
    const el = h('div', { class: 'lvUp' + (calm ? ' calm' : ''), style: { left: v.left + 'px', top: v.top + 'px', width: v.width + 'px', height: v.height + 'px' } },
      h('div', { class: 'lvStage' }, h('i', { class: 'lvRays' }), h('i', { class: 'lvWave' }), h('i', { class: 'lvWave b' }), ...sparks, h('div', { class: 'lvArt' }, art.canvas),
        h('div', { class: 'lvText', role: 'status' }, h('small', {}, t('Level geschafft!')), h('b', {}, T`Level ${level}`), h('span', {}, T`${pet.name} macht einen Luftsprung`))));
    document.body.append(el);
    const start = performance.now(), mine = scene = { el };
    const frame = (now) => {
      if (scene !== mine) return;
      const p = now - start;
      // It ducks, jumps three times and stays with its arms up.
      art.paint(now, { mood: 1, arms: 'up', only: 'free', jump: p < 420 ? -1e9 : start + 420 + Math.floor((p - 420) / 640) * 640 });
      raf = requestAnimationFrame(frame);
    };
    if (calm) art.paint(0, { mood: 1, arms: 'up', only: 'free' }); else raf = requestAnimationFrame(frame);
    mine.timer = setTimeout(() => { if (scene === mine) { el.classList.add('gone'); mine.timer = setTimeout(endScene, 320); } }, SCENE);
  }
  function endScene() { if (!scene) return; clearTimeout(scene.timer); cancelAnimationFrame(raf); scene.el.remove(); scene = null; }
  return { gain, levelUp, stop() { hide(); document.querySelectorAll('.epPop').forEach((x) => x.remove()); endScene(); } };
}
