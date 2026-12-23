// The page behind "Canvas" in the sidebar: every board as a small picture, the last one used first.
import * as S from './store.js';
import * as KB from './kb.js';
import { h } from './ui.js';
import { t, tn, loc } from './i18n.js';
import { symbol } from './symbole.js';

/** All boards at the top level, newest first. */
export const boards = () => KB.topLevel().filter(KB.isBoard).sort((a, b) => (b.updated || 0) - (a.updated || 0));

/** A board drawn small: areas, connections and notes, without text. Tiny things far away do not shrink the rest. */
function sketch(canvas, id) {
  const W = 300, H = 168, d = Math.min(2, devicePixelRatio || 1), c = canvas.getContext('2d');
  canvas.width = W * d; canvas.height = H * d;
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
  const items = S.itemsOf(id).filter((it) => it.w > 0 && it.h > 0 && it.type !== 'arrow' && !it.eaten).slice(0, 400);
  if (!items.length) return;
  const mid = (list) => list.sort((a, b) => a - b)[list.length >> 1], mx = mid(items.map((i) => i.x)), my = mid(items.map((i) => i.y));
  const near = items.filter((i) => Math.abs(i.x - mx) < 2600 && Math.abs(i.y - my) < 1900), list = near.length ? near : items;
  const x0 = Math.min(...list.map((i) => i.x)), y0 = Math.min(...list.map((i) => i.y)), w = Math.max(...list.map((i) => i.x + i.w)) - x0, hh = Math.max(...list.map((i) => i.y + i.h)) - y0;
  const z = Math.min((W - 24) / w, (H - 24) / hh, .5), at = (i) => [(W - w * z) / 2 + (i.x - x0) * z, (H - hh * z) / 2 + (i.y - y0) * z, Math.max(3, i.w * z), Math.max(3, i.h * z)];
  c.scale(d, d); c.lineWidth = 1;
  const shown = new Map(list.map((i) => [i.id, i]));
  for (const i of list) if (i.type === 'frame') { c.beginPath(); c.roundRect(...at(i), 4); c.globalAlpha = .1; c.fillStyle = v('--comp') || v('--accent'); c.fill(); c.globalAlpha = 1; c.strokeStyle = v('--line-2'); c.stroke(); }
  c.strokeStyle = v('--comp') || v('--accent');
  const join = (p, q) => { const a = at(p), b = at(q); c.beginPath(); c.moveTo(a[0] + a[2] / 2, a[1] + a[3] / 2); c.lineTo(b[0] + b[2] / 2, b[1] + b[3] / 2); c.stroke(); };
  for (const a of S.itemsOf(id)) if (a.type === 'arrow' && shown.has(a.from) && shown.has(a.to)) join(shown.get(a.from), shown.get(a.to));
  for (const i of list) if (i.branchOf && shown.has(i.branchOf)) join(shown.get(i.branchOf), i);
  for (const i of list) {
    if (i.type === 'frame') continue;
    const r = at(i);
    c.beginPath(); c.roundRect(...r, 2.5); c.fillStyle = i.type === 'sticky' ? i.color || '#fff3a3' : i.type === 'ink' ? v('--ink-3') : v('--card'); c.globalAlpha = i.type === 'ink' ? .3 : 1; c.fill();
    if (i.type !== 'ink') { c.strokeStyle = v('--line-2'); c.stroke(); c.globalAlpha = .5; c.fillStyle = v('--ink-3'); if (r[3] > 8) c.fillRect(r[0] + 4, r[1] + r[3] / 2 - 1, r[2] * .55, 1.6); }
    c.globalAlpha = 1;
  }
}

/** open(id), create(), menu(id, x, y): what the page can do with a board. */
export function boardsPage(root, { open, create, menu }) {
  const all = boards(), notes = (id) => S.itemsOf(id).filter((it) => ['note', 'sticky', 'text'].includes(it.type)).length;
  const tile = (n) => {
    const pic = h('canvas', { 'aria-hidden': 'true' });
    requestAnimationFrame(() => { if (pic.isConnected) sketch(pic, n.id); });
    return h('li', {}, h('button', { class: 'boardTile', dataset: { id: n.id }, onclick: () => open(n.id), oncontextmenu: (e) => { e.preventDefault(); menu(n.id, e.clientX, e.clientY); } }, h('span', { class: 'boardPic' }, pic),
      h('b', {}, KB.titleOf(n.id)), h('small', {}, [tn('{n} Notiz', '{n} Notizen', notes(n.id)), n.updated ? new Date(n.updated).toLocaleDateString(loc(), { day: 'numeric', month: 'long' }) : ''].filter(Boolean).join(' · '))));
  };
  root.append(h('header', { class: 'ph' }, h('h1', {}, t('Canvas')), h('p', {}, t('Hier liegen deine Canvas. Ein Klick öffnet eins, ein Rechtsklick zeigt mehr.'))),
    h('ul', { class: 'boardTiles' }, h('li', {}, h('button', { class: 'boardTile new', onclick: create }, h('span', { class: 'boardPic', html: symbol('plus', 30, 1.8) }), h('b', {}, t('Neues Canvas')), h('small', {}, t('Leere Fläche zum Losdenken')))), all.map(tile)));
}
