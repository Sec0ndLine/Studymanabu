import { t as _t, T as _T } from './i18n.js';
import { h, icons, closeMenu } from './ui.js';

const paths = {
  select: 'M5 3l15 10-7 1-4 7z', hand: 'M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 3l-3-5q0-3 3-1l2 2',
  note: 'M5 3h14v13l-5 5H5z M14 21v-5h5M8 8h8M8 12h5',
  sticky: 'M4 4h16v10l-6 6H4zM14 20v-6h6',
  text: 'M4 7V4h16v3M12 4v16M8 20h8', heading: 'M5 4v16M19 4v16M5 12h14',
  bullet: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
  pen: 'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4',
  marker: 'm4 15 11-12 6 6-12 11zM5 16l-3 4h7M12 7l5 5',
  eraser: 'M3 14 14 3l7 7-10 11H9zM8 9l7 7M11 21h10',
  rect: 'M4 4h16v16H4z', ellipse: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  triangle: 'M12 3 22 20H2z', diamond: 'M12 2 22 12 12 22 2 12z',
  arrow: 'M4 20 20 4M9 4h11v11', curve: 'M3 19C18 19 6 5 21 5M16 1l5 4-5 5',
  elbow: 'M3 19h8V5h10M16 1l5 4-5 5',
  frame: 'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 12h8',
  mind: 'M2 9h6v6H2zM16 3h6v6h-6zM16 15h6v6h-6zM8 12h4V6h4m-4 6v6h4',
  cover: 'M3 5h18v14H3zM4 12l6-6m-5 12L17 6m-5 12 8-8',
  heat: 'M3 18h4v3H3zM10 11h4v10h-4zM17 4h4v17h-4z',
  plus: 'M12 4v16M4 12h16', more: 'M4 12h1m6.5 0h1m6.5 0h1',
  ai: 'M10 3q0 8 8 8-8 0-8 9 0-9-8-9 8 0 8-8ZM19 2v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
  play: 'M7 4v16l13-8z', close: 'M6 6l12 12M18 6 6 18',
  group: 'M3 3h11v11H3zM10 14v7h11V10h-7',
  align: 'M3 4v16M7 6h13v4H7zM7 14h9v4H7z',
  paint: 'm4 13 9-9 7 7-9 9H9zM7 3l8 8M4 13h14M19 16q-4 5 0 5t0-5',
  fold: 'M4 6l8 8 8-8M4 19h16', unfold: 'M4 14l8-8 8 8M4 19h16',
  undo: 'M3 11l5-5m-5 5 5 5M4 11h10q6 0 6 7',
  redo: 'M21 11l-5-5m5 5-5 5M20 11H10q-6 0-6 7',
};
export function glyph(key) {
  return paths[key] ? '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + paths[key] + '"/></svg>' : icons[key];
}
export function button(key, title, run, label = '') {
  return h('button', { type: 'button', class: label ? 'btn board-label' : 'icon-btn', title, 'aria-label': title, html: glyph(key), onclick: run }, label);
}

const groups = [
  ['Auswahl', ['select', 'lasso']],
  ['Hand', ['hand']],
  ['Einfügen', ['note', 'sticky', 'mind', 'cover', 'image', 'doc', 'deck']],
  ['Text', ['text', 'heading', 'bullet']],
  ['Zeichnen', ['pen', 'marker', 'eraser']],
  ['Formen', ['rect', 'ellipse', 'triangle', 'diamond', 'frame']],
  ['Verbinden', ['arrow', 'curve', 'elbow']],
  ['KI', ['ai', 'cards', 'explain']],
];
const labels = {
  select: 'Auswählen', hand: 'Verschieben', lasso: 'Lasso', note: 'Notiz', sticky: 'Haftnotiz',
  mind: 'Mindmap', cover: 'Abdeckung', image: 'Bild', doc: 'Dokument', deck: 'Karteikarte',
  text: 'Text', heading: 'Überschrift', bullet: 'Aufzählung', pen: 'Stift', marker: 'Textmarker',
  eraser: 'Radierer', rect: 'Rechteck', ellipse: 'Ellipse', triangle: 'Dreieck', diamond: 'Raute',
  frame: 'Bereich', arrow: 'Gerade', curve: 'Kurve', elbow: 'Rechtwinklig',
  ai: 'KI-Tutor öffnen', cards: 'KI-Karten erstellen', explain: 'Auswahl erklären',
};
export const keys = { v: 'select', h: 'hand', n: 'note', s: 'sticky', t: 'text', p: 'pen', m: 'marker', e: 'eraser', l: 'lasso', r: 'rect', o: 'ellipse', a: 'arrow', f: 'frame' };
const shortcuts = Object.fromEntries(Object.entries(keys).map(([k, v]) => [v, k.toUpperCase()]));
const symbol = id => ({ cards: 'deck', explain: 'spark' })[id] || id;

export function makeDock(root, toolbar, { choose, styles, action, saved, remember }) {
  const panel = h('div', { class: 'board-pop', hidden: true });
  const wheel = h('div', { class: 'board-wheel', hidden: true });
  root.append(panel, wheel);
  const variants = { ...saved };
  const buttons = [];
  let active, openIndex = -1;
  function close() {
    panel.hidden = wheel.hidden = true;
    openIndex = -1;
    for (const { toggle } of buttons) toggle?.setAttribute('aria-expanded', 'false');
  }
  function activate(id, point) {
    close();
    if (['ai', 'cards', 'explain', 'image', 'doc', 'deck'].includes(id)) action(id, point);
    else choose(id);
  }
  function show(index) {
    if (openIndex === index) { close(); return; }
    close();
    const [label, ids] = groups[index];
    const { wrap, toggle } = buttons[index];
    openIndex = index;
    toggle?.setAttribute('aria-expanded', 'true');
    const chosen = variants[label] || ids[0];
    const items = ids.map(id => h('button', {
      class: 'board-option' + (id === chosen && index !== 7 ? ' current' : ''),
      onclick: () => activate(id),
    }, h('span', { html: glyph(symbol(id)) }), _t(labels[id]), shortcuts[id] && h('kbd', {}, shortcuts[id])));
    panel.replaceChildren(h('strong', {}, _t(label)), ...items);
    const settings = styles(chosen, activate);
    if (settings) panel.append(settings);
    panel.hidden = false;
    const rect = wrap.getBoundingClientRect(), outer = root.getBoundingClientRect();
    const dock = root.dataset.dock;
    const w = panel.offsetWidth, ht = panel.offsetHeight;
    let x = rect.left - outer.left + (rect.width - w) / 2;
    let y = rect.top - outer.top + (rect.height - ht) / 2;
    if (dock === 'bottom') y = rect.top - outer.top - ht - 18;
    if (dock === 'top') y = rect.bottom - outer.top + 18;
    if (dock === 'left') x = rect.right - outer.left + 18;
    if (dock === 'right') x = rect.left - outer.left - w - 18;
    panel.style.left = Math.max(6, Math.min(root.clientWidth - w - 6, x)) + 'px';
    panel.style.top = Math.max(6, Math.min(root.clientHeight - ht - 6, y)) + 'px';
  }
  groups.forEach(([label, ids], index) => {
    if (!ids.includes(variants[label])) delete variants[label];
    if ([2, 4, 7].includes(index)) toolbar.append(h('span', { class: 'sep-v' }));
    const wrap = h('div', { class: 'tool-pair' });
    const main = button(ids[0], _t(label), () => {
      const current = variants[label];
      if (index === 7 || (!current && index === 2) || (current === active && ids.length > 1)) show(index);
      else activate(current || ids[0]);
    });
    wrap.append(main);
    let toggle;
    if (ids.length > 1 && index !== 7) {
      toggle = h('button', { class: 'tool-more', title: _t(label) + _t(' · Optionen'), 'aria-label': _t(label) + _t(' · Optionen'),
        'aria-expanded': 'false', onclick: () => show(index), html: icons.chevron });
      wrap.append(toggle);
    }
    buttons.push({ wrap, main, toggle });
    toolbar.append(wrap);
  });
  function sync(id, rememberTool = true) {
    active = id;
    groups.forEach(([label, ids], i) => {
      const { main, wrap } = buttons[i];
      const on = ids.includes(id);
      if (on && rememberTool && variants[label] !== id) {
        variants[label] = id;
        if (ids.length > 1) remember({ ...variants });
      }
      const variant = variants[label] || ids[0];
      main.innerHTML = glyph(i === 2 && !variants[label] ? 'plus' : variant);
      main.title = i === 7 || (i === 2 && !variants[label]) ? _t(label) :
        _t(labels[variant]) + (shortcuts[variant] ? ' (' + shortcuts[variant] + ')' : '');
      main.setAttribute('aria-label', main.title);
      main.setAttribute('aria-pressed', String(on));
      wrap.classList.toggle('active', on);
    });
  }
  function radial(point) {
    closeMenu();
    close();
    const ids = ['note', 'mind', 'pen', 'cover', 'sticky', 'text'];
    wheel.replaceChildren(...ids.map((id, i) => {
      const b = button(id, _t(labels[id]), () => activate(id, point));
      const angle = Math.PI * 2 * i / ids.length - Math.PI / 2;
      b.style.left = 66 + 61 * Math.cos(angle) + 'px';
      b.style.top = 66 + 61 * Math.sin(angle) + 'px';
      return b;
    }), button('close', _t('Schließen'), close));
    wheel.style.left = Math.max(5, Math.min(root.clientWidth - 183, point[0] - 89)) + 'px';
    wheel.style.top = Math.max(5, Math.min(root.clientHeight - 183, point[1] - 89)) + 'px';
    wheel.hidden = false;
  }
  function outside(e) {
    if (!toolbar.contains(e.target) && !panel.contains(e.target) && !wheel.contains(e.target)) close();
  }
  document.addEventListener('pointerdown', outside, true);
  return { sync, close, radial, get open() { return !panel.hidden || !wheel.hidden; },
    destroy() { document.removeEventListener('pointerdown', outside, true); } };
}
