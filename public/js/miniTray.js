// The Minis in the toolbar of a board: pull one out and drop it where it should live.

import * as S from './store.js';
import { h, menu, toast } from './ui.js';
import { t } from './i18n.js';
import { painter } from '../werkstatt/crowd.js';
import { SELTEN_NAME } from '../werkstatt/life.js';
import { carry } from './miniActs.js';
import { isSoft } from './miniMoves.js';

const SIZE = 96, MANY = 12;
const FACE = '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V11a7 7 0 0 1 14 0v9l-2.4-1.8L14.3 20 12 18.2 9.7 20l-2.3-1.8zM9.5 10.5v1.5M14.5 10.5v1.5"/></svg>';

/** board: { lives(seed), place(mini, clientX, clientY), centre(mini), show(seed), home(seed), over(x, y), close() } */
export function miniTray(root, toolbar, board) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const strip = h('div', { class: 'trayStrip' }), find = h('input', { type: 'search', placeholder: t('Mini suchen …'), 'aria-label': t('Mini suchen …') });
  const el = h('div', { class: 'miniTray', role: 'group', 'aria-label': t('Minis auf das Canvas setzen'), hidden: true }, h('div', { class: 'trayHead' }, h('b', {}, t('Deine Minis')), h('span', {}, t('Zieh eins auf das Canvas')), find), strip);
  const btn = h('button', { type: 'button', class: 'icon-btn', title: t('Minis'), 'aria-label': t('Minis'), 'aria-expanded': 'false', html: FACE, onclick: () => (el.hidden ? open() : close()) });
  toolbar.append(h('span', { class: 'sep-v' }), h('div', { class: 'tool-pair' }, btn)); root.append(el);
  let drag = null, tiles = [], skip = false, eye = null;
  const roster = () => S.settings['inseln:v1']?.forge?.roster || [];

  function open() {
    board.close();
    const active = S.settings['inseln:v1']?.forge?.active, all = [...roster()].sort((a, b) => (b.seed === active) - (a.seed === active));
    if (!all.length) { toast(t('Dafür brauchst du ein Mini. Im Sammelbuch kannst du eins bekommen.'), { action: { label: t('Sammelbuch'), run: () => { location.hash = '#/inseln'; } } }); return; }
    eye?.disconnect();
    tiles = all.map((k) => {
      const tile = h('button', { type: 'button', title: k.name + ' · ' + SELTEN_NAME[k.seltenheit] }, h('span', { class: 'trayArt' }), h('b', { translate: 'no' }, k.name));
      tile.addEventListener('pointerdown', (e) => { if (e.button === 0 && !board.lives(k.seed)) { drag = { k, tile, id: e.pointerId, x: e.clientX, y: e.clientY, type: e.pointerType }; } });
      tile.addEventListener('dragstart', (e) => e.preventDefault());
      tile.addEventListener('click', () => { if (skip) return; if (board.lives(k.seed)) board.show(k.seed); else board.centre(k); mark(); });
      tile.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); if (board.lives(k.seed)) menu(e.clientX, e.clientY, [{ label: t('Zeigen'), run: () => board.show(k.seed) }, { label: t('Nach Hause schicken'), run: () => { board.home(k.seed); mark(); } }]); });
      return { k, tile };
    });
    strip.replaceChildren(...tiles.map((x) => x.tile)); find.hidden = all.length <= MANY; find.value = '';
    eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting) { eye.unobserve(e.target); const { k } = tiles.find((x) => x.tile === e.target), art = painter(k, SIZE, true); art.paint(0); e.target.firstChild.append(art.canvas); } }, { root: strip, rootMargin: '120px' });
    for (const x of tiles) eye.observe(x.tile);
    el.hidden = false; btn.setAttribute('aria-expanded', 'true'); btn.parentNode.classList.add('active'); mark(); seat();
  }
  function close() { if (el.hidden) return; el.hidden = true; eye?.disconnect(); btn.setAttribute('aria-expanded', 'false'); btn.parentNode.classList.remove('active'); }
  /** Those who already live here can be found, not placed twice. */
  function mark() { for (const { k, tile } of tiles) { const here = board.lives(k.seed); tile.classList.toggle('here', here); tile.setAttribute('aria-label', here ? t('{x} wohnt schon hier. Zeigen', { x: k.name }) : t('{x} auf das Canvas setzen', { x: k.name })); } }
  function seat() {
    const b = toolbar.getBoundingClientRect(), r = root.getBoundingClientRect(), side = root.dataset.dock, s = el.style;
    s.left = s.right = s.top = s.bottom = ''; el.classList.toggle('tall', side === 'left' || side === 'right');
    if (side === 'left') { s.left = b.right - r.left + 10 + 'px'; s.top = '50%'; } else if (side === 'right') { s.right = r.right - b.left + 10 + 'px'; s.top = '50%'; }
    else if (side === 'top') s.top = b.bottom - r.top + 10 + 'px'; else s.bottom = r.bottom - b.top + 10 + 'px';
  }
  find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); for (const { k, tile } of tiles) tile.hidden = !!q && !k.name.toLowerCase().includes(q); });
  strip.addEventListener('wheel', (e) => { if (!el.classList.contains('tall') && !e.deltaX && strip.scrollWidth > strip.clientWidth) { strip.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

  // ---------- pulling one out ----------
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, along = el.classList.contains('tall') ? Math.abs(dy) : Math.abs(dx), out = el.classList.contains('tall') ? Math.abs(dx) : Math.abs(dy);
      if (Math.hypot(dx, dy) < 7 || drag.type === 'touch' && along > out) return; // a finger along the row scrolls it
      const art = painter(drag.k, SIZE, reduced.matches), ghost = h('div', { class: 'trayGhost', 'aria-hidden': 'true' }, art.canvas);
      Object.assign(drag, { on: true, art, ghost, sway: carry(art.canvas, isSoft(drag.k)), then: performance.now() });
      document.body.append(ghost); document.documentElement.classList.add('trayDrag'); el.classList.add('aside'); drag.raf = requestAnimationFrame(tick);
    }
    drag.x = e.clientX; drag.y = e.clientY; e.preventDefault();
  };
  function tick(now) {
    if (!drag?.on) return;
    const dt = Math.min(.05, (now - drag.then) / 1000); drag.then = now;
    drag.ghost.style.transform = `translate(${Math.round(drag.x - SIZE / 2)}px,${Math.round(drag.y - 20)}px)`;
    drag.ghost.classList.toggle('no', !board.over(drag.x, drag.y));
    if (!reduced.matches) drag.sway(dt, drag.x, drag.y, true);
    drag.art.paint(now, { arms: 'flail', jump: -1e9 });
    drag.raf = requestAnimationFrame(tick);
  }
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) return;
    drop(d); skip = true; setTimeout(() => { skip = false; });
    if (e.type === 'pointerup' && board.over(e.clientX, e.clientY)) { board.place(d.k, e.clientX, e.clientY); mark(); }
  };
  function drop(d) { cancelAnimationFrame(d.raf); d.ghost?.remove(); document.documentElement.classList.remove('trayDrag'); el.classList.remove('aside'); }
  const key = (e) => {
    if (e.key !== 'Escape' || el.hidden) return;
    e.stopPropagation(); e.preventDefault();
    if (drag) { drop(drag); drag = null; } else { close(); btn.focus(); }
  };
  const fit = new ResizeObserver(() => { if (!el.hidden) seat(); });
  fit.observe(root); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true); addEventListener('keydown', key, true);
  return { close, mark, get open() { return !el.hidden; },
    destroy() { if (drag) drop(drag); drag = null; eye?.disconnect(); fit.disconnect(); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('keydown', key, true); } };
}
