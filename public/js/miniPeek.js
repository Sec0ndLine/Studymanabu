// A small preview beside a Mini on a board: who it is, what it keeps and what you can do with it.

import * as S from './store.js';
import * as H from './homes.js';
import { h } from './ui.js';
import { t, tn } from './i18n.js';
import { SELTEN_NAME } from '../werkstatt/life.js';

/** The kept cards as a tiny picture of the board. */
function picture(items, links, W = 232, HH = 104) {
  const dpr = Math.min(2, devicePixelRatio || 1), canvas = h('canvas', { width: W * dpr, height: HH * dpr, style: { width: W + 'px', height: HH + 'px' }, 'aria-hidden': 'true' }), c = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim(), r = new Map(items.map((it) => [it.id, { x: it.x || 0, y: it.y || 0, w: it.w || 240, h: it.h || 64 }])), all = [...r.values()];
  const x0 = Math.min(...all.map((q) => q.x)), y0 = Math.min(...all.map((q) => q.y)), w = Math.max(...all.map((q) => q.x + q.w)) - x0, hh = Math.max(...all.map((q) => q.y + q.h)) - y0, z = Math.min((W - 16) / Math.max(1, w), (HH - 16) / Math.max(1, hh), .5);
  c.scale(dpr, dpr); c.translate((W - w * z) / 2, (HH - hh * z) / 2); c.lineWidth = 1;
  const at = (id) => { const q = r.get(id); return [(q.x - x0) * z, (q.y - y0) * z, Math.max(3, q.w * z), Math.max(3, q.h * z)]; };
  const join = (a, b) => { const p = at(a), q = at(b); c.beginPath(); c.moveTo(p[0] + p[2] / 2, p[1] + p[3] / 2); c.lineTo(q[0] + q[2] / 2, q[1] + q[3] / 2); c.stroke(); };
  for (const it of items) if (it.type === 'frame') { c.strokeStyle = v('--line-2') || v('--line'); c.strokeRect(...at(it.id)); }
  c.strokeStyle = v('--accent'); for (const a of links) join(a.from, a.to);
  for (const it of items) if (it.branchOf && r.has(it.branchOf)) join(it.branchOf, it.id);
  for (const it of items) {
    if (it.type === 'frame') continue;
    const b = at(it.id); c.fillStyle = it.type === 'sticky' ? it.color || '#fff3a3' : it.type === 'ink' ? v('--ink-3') : v('--panel'); c.globalAlpha = it.type === 'ink' ? .35 : 1; c.fillRect(...b);
    c.strokeStyle = v('--line-2') || v('--line'); if (it.type !== 'ink') c.strokeRect(...b);
    c.fillStyle = v('--ink-3'); c.globalAlpha = .55; if (it.type !== 'ink' && it.type !== 'image') for (let y = 3; y < b[3] - 2 && y < 16; y += 4) c.fillRect(b[0] + 3, b[1] + y, Math.max(0, (b[2] - 6) * (y > 6 ? .6 : .9)), 1.2);
    c.globalAlpha = 1;
  }
  return canvas;
}

/**
 * act(r): { open, spread(), collect(), know(), ask(), take(area), home(), sword } · area(r): an area it could take in, or null
 * Returns { near(r), away(), hide(), pin(r), tick(view), get who() }.
 */
export function peek(root, boardId, act) {
  const el = h('div', { class: 'miniPeek', role: 'group', hidden: true }); root.append(el);
  let who = null, timer = 0, at = '';
  const btn = (label, run, cls = '') => h('button', { type: 'button', class: 'btn ' + cls, onclick: () => { hide(); run(); } }, t(label));
  function hide() { clearTimeout(timer); who = null; el.hidden = true; }
  const away = () => { clearTimeout(timer); timer = setTimeout(hide, 280); };
  function show(r) {
    const k = r.k, know = H.knowledge(boardId, r.home.id), cards = know.items.filter((it) => it.type !== 'frame' && it.type !== 'ink').length, a = act(r), percent = Math.round(know.p * 100);
    who = r;
    el.setAttribute('aria-label', k.name);
    el.replaceChildren(...[
      h('div', { class: 'peekHead' }, h('b', { translate: 'no' }, k.name), k.seltenheit ? h('span', {}, SELTEN_NAME[k.seltenheit]) : null),
      know.items.length ? h('div', { class: 'peekMap' }, picture(know.items, know.links)) : h('p', {}, t(a.area ? 'Ich bin noch leer. Soll ich mir diesen Bereich merken?' : 'Ich bin noch leer. Zieh mich auf einen Bereich, dann merke ich mir alles darin.')),
      know.items.length ? h('p', {}, [tn('{n} Karte', '{n} Karten', cards), tn('{n} Verbindung', '{n} Verbindungen', know.links.length), know.due ? t('{n} fällig', { n: know.due }) : ''].filter(Boolean).join(' · ')) : null,
      know.total ? h('div', { class: 'knowBar', role: 'meter', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': t('Wie gut es sitzt') }, h('i', { style: { width: percent + '%' } })) : null,
      h('div', { class: 'peekActs' }, ...[know.items.length ? (a.open ? btn('Wieder einsammeln', a.collect, 'primary') : btn('Alles ausspucken', a.spread, 'primary')) : null,
        a.area ? btn('Bereich aufnehmen', () => a.take(a.area), know.items.length ? '' : 'primary') : null,
        know.items.length ? btn('Was weißt du?', a.know) : null, know.items.length ? btn('Frag mich', a.ask) : null, btn('Nach Hause', a.home, 'peekHome')].filter(Boolean)),
      a.sword ? h('small', {}, t('E nimmt es als Mauszeiger in die Hand')) : null].filter(Boolean));
    el.hidden = false; at = '';
  }
  el.addEventListener('pointerenter', () => clearTimeout(timer)); el.addEventListener('pointerleave', away);
  el.addEventListener('mousedown', (e) => e.preventDefault());
  const off = S.onChange((info) => { if (who && info.source !== 'save' && info.source !== 'settings') hide(); });
  return {
    hide, away, get who() { return who; },
    near(r) { clearTimeout(timer); if (who !== r) timer = setTimeout(() => show(r), who ? 90 : 340); },
    pin(r) { clearTimeout(timer); show(r); },
    tick({ W, H: HH }) {
      if (!who) return;
      if (who.el.hidden || !who.el.isConnected) { hide(); return; }
      const [x, y] = who.screen, w = el.offsetWidth, hh = el.offsetHeight, right = x + 44 + w < W - 8, left = x - 44 - w > 8;
      const px = right ? x + 44 : left ? x - 44 - w : Math.max(8, Math.min(W - w - 8, x - w / 2)), py = right || left ? Math.max(8, Math.min(HH - hh - 78, y - 40 - hh / 2)) : y - 84 - hh > 8 ? y - 84 - hh : Math.max(8, Math.min(HH - hh - 8, y + 10));
      const now = `translate(${Math.round(px)}px,${Math.round(py)}px)`; if (now !== at) el.style.transform = at = now;
    },
    destroy() { clearTimeout(timer); off(); el.remove(); },
  };
}
