// The dialogue box of the Mini: text appears letter by letter like in an old game.
// The whole text is in the page from the start, so the box keeps its size and screen readers get it at once.

import { h } from './ui.js';
import { t } from './i18n.js';

const SPEED = 24, PAUSE = { '.': 260, '!': 260, '?': 260, ',': 120, ':': 160, '…': 260 };

export function dialogue({ still, quiet, seat }) {
  const name = h('b', { class: 'petName', translate: 'no' }), lead = h('p', { class: 'petLead' }), text = h('p', { class: 'petText', translate: 'no' });
  const more = h('div', { class: 'petMore' }), letters = h('p', { class: 'petLetters', translate: 'no', hidden: true }), tiles = h('div', { class: 'petTiles', hidden: true });
  const result = h('p', { class: 'petResult', role: 'status', hidden: true }), note = h('small', { hidden: true }), foot = h('div', { class: 'petFoot' });
  const tools = h('span', { class: 'petTools' },
    seat ? h('button', { type: 'button', title: t('Auf seinen Platz schicken'), onclick: seat }, t('Platz!')) : null,
    h('button', { type: 'button', title: t('Ruhe'), 'aria-label': t('Ruhe'), onclick: quiet }, '✕'));
  const el = h('div', { class: 'petSay', role: 'group', 'aria-label': t('Sprechblase'), hidden: true }, name, tools, lead, text, more, letters, tiles, result, note, foot);
  let queue = [], at = 0, next = 0, waiting = null;

  /** Splits every text inside an element into a shown and a hidden half. */
  function load(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
    while (walk.nextNode()) if (walk.currentNode.data.trim()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const on = document.createTextNode(''), off = h('span', { class: 'petOff' }, n.data);
      n.replaceWith(on, off); queue.push({ on, off, text: n.data });
    }
  }
  function finish() {
    for (const q of queue) { q.on.data = q.text; q.off.remove(); }
    queue = []; at = 0; el.classList.remove('petTypes');
    const run = waiting; waiting = null; run?.();
  }
  el.addEventListener('click', (e) => { if (queue.length && !e.target.closest('button, input')) finish(); });
  // Keys typed in here are answers, not shortcuts of the board.
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') quiet(); e.stopPropagation(); });

  return {
    el,
    say({ name: who = '', lead: head = '', text: line = '', parts = null, below = null, note: small = '', foot: buttons = [], think = false }) {
      queue = []; at = 0; waiting = null;
      name.textContent = who; lead.textContent = head; lead.hidden = !head;
      text.replaceChildren(...(think ? [h('span', { class: 'petThink', 'aria-label': t('denkt nach') }, h('i'), h('i'), h('i'))] : parts || [line]));
      text.hidden = !think && !parts && !line;
      more.replaceChildren(...(below ? [below] : []));
      letters.hidden = tiles.hidden = result.hidden = true; tiles.replaceChildren();
      note.textContent = small; note.hidden = !small;
      foot.replaceChildren(...buttons.filter(Boolean));
      el.hidden = false;
      load(lead); if (!think) load(text);
      if (still()) finish(); else { el.classList.add('petTypes'); next = 0; }
    },
    clear() { queue = []; waiting = null; el.hidden = true; el.classList.remove('petTypes'); text.replaceChildren(); more.replaceChildren(); tiles.replaceChildren(); foot.replaceChildren(); },
    tick(now) {
      if (!queue.length || el.hidden) return;
      if (!next) next = now;
      while (queue.length && now >= next) {
        const q = queue[0], c = q.text[at++];
        q.on.data = q.text.slice(0, at); q.off.textContent = q.text.slice(at);
        next += PAUSE[c] && /\s|^$/.test(q.text[at] || '') ? PAUSE[c] : SPEED;
        if (at >= q.text.length) { q.off.remove(); queue.shift(); at = 0; }
      }
      if (!queue.length) finish();
    },
    talking: () => queue.length > 0 && !el.hidden,
    /** Runs as soon as everything is written. */
    ready(run) { if (queue.length) waiting = run; else run(); },
    hint(line) { letters.textContent = line; letters.hidden = !line; },
    tiles(list) { tiles.replaceChildren(...list); tiles.hidden = !list.length; },
    foot(buttons) { foot.replaceChildren(...buttons.filter(Boolean)); },
    result(line, kind) { if (queue.length) finish(); result.textContent = line; result.className = 'petResult ' + kind; result.hidden = !line; },
    shake() { if (!still()) el.animate([{ translate: '0' }, { translate: '-5px' }, { translate: '5px' }, { translate: '-3px' }, { translate: '0' }], { duration: 240, easing: 'steps(5)' }); },
  };
}
