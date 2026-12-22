// What a Mini on a board knows: its cards as a small map, how they are connected, open questions and how well they sit.

import * as S from './store.js';
import * as H from './homes.js';
import * as KB from './kb.js';
import { h, modal, toast, promptBox } from './ui.js';
import { t, tn } from './i18n.js';
import { render } from './markup.js';
import { clean, short } from './petSpeech.js';
import { painter, feeling } from '../werkstatt/crowd.js';

const KIND = { ink: 'Zeichnung', note: 'Notiz', sticky: 'Haftnotiz', text: 'Text', shape: 'Form', image: 'Bild', frame: 'Bereich' };
const NS = 'http://www.w3.org/2000/svg';
export const nameOf = (it) => short(clean(H.textOf(it)) || it.alt || t(KIND[it.type] || 'Karte'), 48);

/** opts: { item, giveBack(ids), suggest(homeId), spread() } */
export function openKnowledge(app, boardId, homeId, { item = null, giveBack, suggest, spread = null }) {
  const home = H.homeOf(boardId, homeId);
  if (!home || !H.cardsIn(boardId, homeId).length) return null;
  const k = { ...H.lookOf(home, S.settings['inseln:v1']?.forge?.roster || []), food: H.foodOf(boardId, homeId) };
  const map = h('div', { class: 'knowMap', role: 'group', 'aria-label': t('Gemerkte Karten') }), detail = h('div', { class: 'knowDetail', 'aria-live': 'polite' }), side = h('div', { class: 'knowSide' });
  const art = painter(k, 144, true); art.paint(0, { mood: feeling(k.record) });
  let chosen = item, raf = 0;
  const m = modal(t('Das weiß {x}', { x: k.name }), h('div', { class: 'know' }, h('div', { class: 'knowMain' }, map, detail), side), [
    { label: t('Alles zurückholen'), class: 'ghost', run: (c) => { c(); giveBack(H.cardsIn(boardId, homeId).map((it) => it.id)); } },
    { label: t('Als Lern-Map speichern …'), run: () => save() },
    spread ? { label: t('Alles ausspucken'), run: (c) => { c(); spread(); } } : null,
    { label: t('Abfragen'), class: 'primary knowAsk', run: (c) => { c(); app.review(H.scopeOf(boardId, homeId)); } },
  ].filter(Boolean), { width: 'min(980px, calc(100vw - 24px))', onClose: () => { off(); cancelAnimationFrame(raf); fit.disconnect(); } });
  m.el.classList.add('knowBox');

  async function save() {
    const name = await promptBox(t('Als Lern-Map speichern'), `${k.name}: ${KB.titleOf(boardId)}`);
    if (!name?.trim() || !H.cardsIn(boardId, homeId).length) return;
    const id = H.saveMap(boardId, homeId, name.trim());
    toast(t('„{x}“ ist gespeichert', { x: name.trim() }), { ms: 8000, action: { label: t('Öffnen'), run: () => { m.close(); app.open(id); } } });
  }
  const line = (a, b, name) => { const el = document.createElementNS(NS, 'line'); el.setAttribute('x1', a.x + a.w / 2); el.setAttribute('y1', a.y + a.h / 2); el.setAttribute('x2', b.x + b.w / 2); el.setAttribute('y2', b.y + b.h / 2); if (name) el.setAttribute('class', name); return el; };

  function drawMap(know) {
    const rects = new Map(know.items.map((it) => [it.id, { x: it.x || 0, y: it.y || 0, w: it.w || 240, h: it.h || 64 }])), all = [...rects.values()];
    const x0 = Math.min(...all.map((r) => r.x)) - 20, y0 = Math.min(...all.map((r) => r.y)) - 34, w = Math.max(...all.map((r) => r.x + r.w)) - x0 + 20, hh = Math.max(...all.map((r) => r.y + r.h)) - y0 + 20;
    const room = Math.max(200, map.clientWidth - 2), high = Math.max(160, map.clientHeight - 2), z = Math.min(1, Math.max(.6, Math.min(room / w, high / hh)));
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', w); svg.setAttribute('height', hh);
    for (const r of all) { r.x -= x0; r.y -= y0; }
    for (const a of know.links) svg.append(line(rects.get(a.from), rects.get(a.to), a.from === chosen || a.to === chosen ? 'on' : ''));
    for (const it of know.items) if (it.branchOf && rects.has(it.branchOf) && !know.links.some((a) => a.from === it.branchOf && a.to === it.id)) svg.append(line(rects.get(it.branchOf), rects.get(it.id), ''));
    const cards = [...know.items].sort((a, b) => (a.type === 'frame' ? 0 : 1) - (b.type === 'frame' ? 0 : 1)).map((it) => {
      const r = rects.get(it.id), el = h('button', { type: 'button', class: `knowCard k-${it.type}${it.id === chosen ? ' on' : ''}`, 'aria-pressed': String(it.id === chosen), 'aria-label': nameOf(it), style: { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }, onclick: () => { chosen = it.id; draw(); } },
        it.type === 'image' ? h('img', { src: it.src, alt: it.alt || '', draggable: 'false' }) : [short(clean(H.textOf(it)), 260), ...(it.type === 'note' ? S.childrenOf(it.node).slice(0, 8).map((x) => '• ' + short(clean(S.nodes.get(x)?.text || ''), 120)).filter((x) => x.length > 2) : [])].map((x) => h('span', { translate: 'no' }, x)));
      if (it.type === 'sticky' && it.color) el.style.background = it.color;
      return el;
    });
    const sheet = h('div', { class: 'knowSheet', style: { width: w + 'px', height: hh + 'px', transform: `scale(${z})` } }, svg, ...cards);
    map.replaceChildren(h('div', { class: 'knowSpace', style: { width: Math.floor(w * z) + 'px', height: Math.floor(hh * z) + 'px' } }, sheet));
  }
  function drawDetail(know) {
    const it = know.items.find((x) => x.id === chosen);
    if (!it) { detail.replaceChildren(h('p', { class: 'knowHint' }, t('Klick eine Karte an, dann siehst du sie ganz.'))); return; }
    const opts = { resolve: KB.resolveTitle, blocks: true }, kids = it.type === 'note' ? S.childrenOf(it.node).map((x) => S.nodes.get(x)).filter(Boolean) : [];
    const near = [...know.links, ...know.outside].filter((a) => a.from === it.id || a.to === it.id).map((a) => S.items.get(a.from === it.id ? a.to : a.from)).filter(Boolean);
    detail.replaceChildren(...[
      h('div', { class: 'knowText', translate: 'no' }, it.type === 'image' ? h('img', { src: it.src, alt: it.alt || '' }) : h('div', { html: render(H.textOf(it), opts) || '' }), kids.length ? h('ul', {}, kids.map((n) => h('li', { html: render(n.text || '', opts) }))) : null),
      near.length ? h('p', { class: 'knowNear' }, t('Verbunden mit') + ' ', [...new Set(near)].map((x) => (know.items.includes(x) ? h('button', { type: 'button', class: 'chip', translate: 'no', onclick: () => { chosen = x.id; draw(); } }, nameOf(x)) : h('span', { class: 'chip', translate: 'no', title: t('Liegt auf dem Canvas') }, nameOf(x) + ' ↗')))) : null,
      h('div', { class: 'knowActs' }, h('button', { type: 'button', class: 'btn', onclick: () => giveBack([it.id]) }, t('Karte zurückholen')))].filter(Boolean));
  }
  function drawSide(know) {
    const open = know.items.filter(H.needsQuestion).length, percent = Math.round(know.p * 100), cards = know.items.filter((it) => it.type !== 'frame' && it.type !== 'ink').length;
    side.replaceChildren(...[h('div', { class: 'knowWho' }, art.canvas, h('div', {}, h('b', { translate: 'no' }, k.name), h('span', {}, tn('{n} Karte gemerkt', '{n} Karten gemerkt', cards)), h('span', {}, tn('{n} Verbindung', '{n} Verbindungen', know.links.length)))),
      h('h4', {}, t('Wie gut es sitzt')),
      know.total ? h('div', {}, h('div', { class: 'knowBar', role: 'meter', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': t('Wie gut es sitzt') }, h('i', { style: { width: percent + '%' } })), h('p', {}, tn('{n} Frage', '{n} Fragen', know.total) + ' · ' + t('{n} % sitzen', { n: percent }) + (know.due ? ' · ' + t('{n} fällig', { n: know.due }) : ''))) : h('p', {}, t('Noch keine Fragen. Ohne Fragen kann ich dich nicht abfragen.')),
      open ? h('button', { type: 'button', class: 'btn', onclick: () => { m.close(); suggest(homeId); } }, t('Fragen vorschlagen')) : null,
      know.questions.length ? h('h4', {}, t('Offene Fragen')) : null,
      know.questions.length ? h('ul', { class: 'knowOpen', translate: 'no' }, know.questions.slice(0, 8).map((q) => h('li', {}, q))) : null].filter(Boolean));
    const ask = m.el.querySelector('.knowAsk'); ask.disabled = !know.total; ask.title = know.total ? '' : t('Noch keine Fragen. Ohne Fragen kann ich dich nicht abfragen.');
  }
  function draw() {
    const know = H.knowledge(boardId, homeId);
    if (!know.items.length) { m.close(); return; }
    const [x, y] = [map.scrollLeft, map.scrollTop];
    drawMap(know); drawDetail(know); drawSide(know); map.scrollTo(x, y);
  }
  const later = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  const off = S.onChange((info) => { if (info.source !== 'save' && info.source !== 'settings') later(); });
  const fit = new ResizeObserver(later); fit.observe(map);
  draw(); (map.querySelector('.knowCard.on') || map.querySelector('.knowCard:not(.k-frame)'))?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return m;
}
