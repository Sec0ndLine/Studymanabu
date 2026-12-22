import { t as _t, T as _T } from './i18n.js';
// Small shared UI helpers: element builder, toasts, menus, modals.
import { fadeAway } from './motion.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function toast(text, opts = {}) {
  const el = h('div', { class: 'toast' + (opts.error ? ' error' : '') }, text);
  if (opts.action) el.append(h('button', { onclick: () => { opts.action.run(); el.remove(); } }, opts.action.label));
  document.getElementById('toasts').append(el);
  setTimeout(() => fadeAway(el), opts.ms || (opts.error ? 6000 : 3000));
  return el;
}

let openMenuEl = null;
export function closeMenu() {
  const el = openMenuEl; openMenuEl = null;
  if (!el) return;
  const inside = el.contains(document.activeElement);
  el.remove();
  if (inside && el.opener?.isConnected) el.opener.focus({ preventScroll: true });
}
/** Ersten Eintrag des offenen Menüs anwählen (Öffnen per Tastatur). Pfeile wandern, Esc schließt. */
export function focusMenu(opener = document.activeElement) {
  const el = openMenuEl; if (!el) return;
  el.opener = opener;
  el.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
// Auch mit der Maus geöffnete Menüs (ohne Fokus darin) schließen mit Esc und beim Seitenwechsel
globalThis.addEventListener?.('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
globalThis.addEventListener?.('hashchange', () => closeMenu());
function menuKeys(e) {
  const list = [...e.currentTarget.querySelectorAll('button:not(:disabled)')], i = list.indexOf(document.activeElement);
  const to = { ArrowDown: (i + 1) % list.length, ArrowUp: (i - 1 + list.length) % list.length, Home: 0, End: list.length - 1 }[e.key];
  if (to != null) list[to].focus(); else if (e.key === 'Escape' || e.key === 'Tab') closeMenu(); else return;
  e.preventDefault(); e.stopPropagation();
}

/**
 * items: [{ label, run, danger?, kbd?, icon?, on? } | { section } | { el } | '-']
 * opts.focus: move the keyboard focus into the menu and back to the button afterwards.
 * opts.keepFocus: clicking an entry does not move focus (keeps the text selection in an editor).
 */
export function menu(x, y, items, opts = {}) {
  closeMenu();
  const el = h('div', { class: 'menu', role: 'menu', onkeydown: menuKeys });
  const icons = items.some((it) => it?.icon);   // hat ein Eintrag ein Symbol, stehen alle Texte auf einer Linie
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { el.append(h('hr')); continue; }
    if (it.section) { el.append(h('div', { class: 'menu-sec' }, it.section)); continue; }
    if (it.el) { el.append(it.el); continue; }
    const b = h('button', { role: it.on == null ? 'menuitem' : 'menuitemradio', 'aria-checked': it.on == null ? null : String(!!it.on), class: (it.danger ? 'danger' : '') + (it.on ? ' on' : ''), onclick: () => { closeMenu(); it.run(); } },
      icons ? h('span', { class: 'mi', html: it.icon || '' }) : null, it.label, it.kbd ? h('kbd', {}, it.kbd) : null);
    if (opts.keepFocus) b.addEventListener('mousedown', (e) => e.preventDefault());
    el.append(b);
  }
  if (opts.keepFocus) el.addEventListener('mousedown', (e) => e.preventDefault());
  document.body.append(el);
  const r = el.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  el.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  openMenuEl = el;
  if (opts.focus) focusMenu();
  setTimeout(() => {
    // only the menu that is still open may close itself (a menu opened from a menu would otherwise be closed by the old one)
    const off = (e) => {
      if (openMenuEl !== el) { document.removeEventListener('pointerdown', off, true); return; }
      if (!el.contains(e.target)) { closeMenu(); document.removeEventListener('pointerdown', off, true); }
    };
    document.addEventListener('pointerdown', off, true);
  });
  return el;
}

/** Simple modal. Returns { el, body, close }. `onClose` runs once. */
export function modal(title, body, buttons = [], opts = {}) {
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'modal', role: 'dialog', 'aria-label': title, style: opts.width ? { width: opts.width } : null });
  const close = () => { back.className = 'modal-gone'; fadeAway(back); document.removeEventListener('keydown', onKey, true); opts.onClose?.(); };
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  const foot = h('div', { class: 'modal-f' }, buttons.map((b) => h('button', { class: 'btn ' + (b.class || ''), onclick: () => b.run(close) }, b.label)));
  box.append(h('div', { class: 'modal-h' }, title, h('button', { class: 'icon-btn', title: _t('Schließen'), onclick: close }, '✕')), h('div', { class: 'modal-b' }, body));
  if (buttons.length) box.append(foot);
  back.append(box);
  document.getElementById('overlay').append(back);
  return { el: box, close };
}

export function confirmBox(title, text, okLabel = 'OK', danger = false) {
  return new Promise((resolve) => {
    let done = false;
    const m = modal(title, h('p', { style: { margin: 0 } }, text), [
      { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() },
      { label: okLabel, class: danger ? 'primary danger' : 'primary', run: (c) => { done = true; c(); } },
    ], { onClose: () => resolve(done) });
    m.el.querySelector('.btn.primary')?.focus();
  });
}

/** Ask for one line of text. Resolves to the text, or null when cancelled. */
export function promptBox(title, value = '', placeholder = '') {
  return new Promise((resolve) => {
    let result = null;
    const input = h('input', { value, placeholder, style: { width: '100%' } });
    const ok = (c) => { result = input.value; c(); };
    const m = modal(title, h('div', { class: 'field' }, input), [
      { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() },
      { label: 'OK', class: 'primary', run: ok },
    ], { onClose: () => resolve(result), width: '420px' });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); result = input.value; m.close(); } });
    setTimeout(() => { input.focus(); input.select(); });
  });
}

/** Debounce helper. */
export function debounce(fn, ms) {
  let t;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.flush = (...a) => { clearTimeout(t); fn(...a); };
  return d;
}

export const icons = {
  select: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 3l14 7.5-6.3 1.6L16.8 19l-2.6 1.4-4.1-7-5 4.6L5 3Z" fill="currentColor"/></svg>',
  hand: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 3a1.5 1.5 0 0 1 1.5 1.5V11h1V3.5a1.5 1.5 0 0 1 3 0V11h1V5.5a1.5 1.5 0 0 1 3 0v8.8c0 4.2-3 7.7-7.2 7.7-2.5 0-4.4-1-5.8-3l-3.4-5a1.6 1.6 0 0 1 2.5-2L7.5 14V4.5A1.5 1.5 0 0 1 9 3Z" fill="currentColor"/></svg>',
  note: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v12h14V6H5Zm2 2h10v2H7V8Zm0 4h7v2H7v-2Z" fill="currentColor"/></svg>',
  sticky: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 3h16a1 1 0 0 1 1 1v10l-7 7H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm1 2v14h8v-6h6V5H5Zm10 10v3.2l3.2-3.2H15Z" fill="currentColor"/></svg>',
  text: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 4h16v4h-2V6h-5v12h2v2H9v-2h2V6H6v2H4V4Z" fill="currentColor"/></svg>',
  pen: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M16.3 3.3a2.4 2.4 0 0 1 3.4 3.4L8.4 18 3 21l3-5.4L16.3 3.3Zm-9 13.4-.9 1.6 1.6-.9 9.6-9.6-.7-.7-9.6 9.6Z" fill="currentColor"/></svg>',
  marker: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M15.6 2.6l5.8 5.8-9.2 9.2-2.3.2-1 1L5 15l1-1 .2-2.3 9.4-9.1ZM4 17l3 3-1 1H2v-2l2-2Z" fill="currentColor"/></svg>',
  eraser: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M14.1 3.5a2 2 0 0 1 2.8 0l4.6 4.6a2 2 0 0 1 0 2.8L12.4 20H20v2H8.6l-5.1-5.1a2 2 0 0 1 0-2.8L14.1 3.5ZM9.4 9.4l-4.5 4.5 4.6 4.6h1.4l3.1-3.1-4.6-6Z" fill="currentColor"/></svg>',
  rect: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 5h18v14H3V5Zm2 2v10h14V7H5Z" fill="currentColor"/></svg>',
  ellipse: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 5c5 0 9 3.1 9 7s-4 7-9 7-9-3.1-9-7 4-7 9-7Zm0 2c-4 0-7 2.3-7 5s3 5 7 5 7-2.3 7-5-3-5-7-5Z" fill="currentColor"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4.4 18.2 16.6 6H11V4h9v9h-2V7.4L5.8 19.6 4.4 18.2Z" fill="currentColor"/></svg>',
  frame: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M7 2h2v3h6V2h2v3h3v2h-3v10h3v2h-3v3h-2v-3H9v3H7v-3H4v-2h3V7H4V5h3V2Zm2 5v10h6V7H9Z" fill="currentColor"/></svg>',
  lasso: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 3c5 0 9 2.7 9 6.5S17 16 12 16c-.9 0-1.8-.1-2.6-.3.1.4.1.8.1 1.3 0 2.2-1.6 4-3.5 4S3 19.5 3 17.6c0-1.2.7-2.3 1.8-3C3.7 13.4 3 11.5 3 9.5 3 5.7 7 3 12 3Zm0 2C8 5 5 7.1 5 9.5c0 1.6 1.3 3.1 3.4 3.9.3-.1.6-.1.9-.1l.6.1c.7.2 1.4.4 2.1.4 4 0 7-2.1 7-4.5S16 5 12 5ZM6 15.5c-.6 0-1 .9-1 2s.4 1.5 1 1.5 1.5-.9 1.5-2-.9-1.5-1.5-1.5Z" fill="currentColor"/></svg>',
  image: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 4h18v16H3V4Zm2 2v9.6l3.5-3.5 3 3L15 11.6l4 4V6H5Zm3 1.5A1.5 1.5 0 1 1 8 10.5a1.5 1.5 0 0 1 0-3Z" fill="currentColor"/></svg>',
  undo: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5 3 10l5 5v-4h6a4 4 0 0 1 0 8h-3v2h3a6 6 0 0 0 0-12H8V5Z" fill="currentColor"/></svg>',
  redo: '<svg viewBox="0 0 24 24" width="18" height="18"><path d="m16 5 5 5-5 5v-4h-6a4 4 0 0 0 0 8h3v2h-3a6 6 0 0 1 0-12h6V5Z" fill="currentColor"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z" fill="currentColor"/></svg>',
  minus: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 11h14v2H5z" fill="currentColor"/></svg>',
  fit: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 4h6v2H6v4H4V4Zm10 0h6v6h-2V6h-4V4ZM4 14h2v4h4v2H4v-6Zm14 0h2v6h-6v-2h4v-4Z" fill="currentColor"/></svg>',
  map: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm1 2.4 4 1.3v10L10 16.4V6.4ZM5 7.4l3-1v10l-3 1v-10Zm11 .3 3-1v10l-3 1v-10Z" fill="currentColor"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M4 6h2v2H4V6Zm4 0h12v2H8V6Zm-4 5h2v2H4v-2Zm4 0h12v2H8v-2Zm-4 5h2v2H4v-2Zm4 0h12v2H8v-2Z" fill="currentColor"/></svg>',
  open: '<svg viewBox="0 0 24 24" width="14" height="14"><path d="M14 3h7v7h-2V6.4l-8.3 8.3-1.4-1.4L17.6 5H14V3ZM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" fill="currentColor"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M9 3h6l1 2h4v2H4V5h4l1-2ZM6 8h12l-1 13H7L6 8Zm3 2v9h2v-9H9Zm4 0v9h2v-9h-2Z" fill="currentColor"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 3h11a2 2 0 0 1 2 2v11h-2V5H8V3ZM5 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Zm0 2v10h10V9H5Z" fill="currentColor"/></svg>',
  front: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M8 8h13v13H8V8Zm-5-5h13v3H6v10H3V3Z" fill="currentColor"/></svg>',
  spark: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 2l1.9 4.6L18.5 8l-4.6 1.9L12 14.5l-1.9-4.6L5.5 8l4.6-1.4L12 2Zm6 11 1 2.5 2.5 1-2.5 1L18 20l-1-2.5-2.5-1 2.5-1L18 13Z" fill="currentColor"/></svg>',
  doc: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3h7.2L19 8.3V19a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="currentColor" fill-opacity=".16"/><path d="M13.5 3v3.8a1.5 1.5 0 0 0 1.5 1.5h4"/><path d="M8 12.5h7.5M8 16h5"/></svg>',
  board: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="18" height="17" rx="2.5" fill="currentColor" fill-opacity=".16"/><rect x="6.2" y="6.7" width="5" height="4.6" rx="1" fill="currentColor" stroke="none"/><circle cx="16.3" cy="15.6" r="2.2" fill="currentColor" stroke="none"/><path d="M11.2 9h1.6a3.5 3.5 0 0 1 3.5 3.5v.9" stroke-width="1.4"/><path d="M6.6 16.9c1-1.6 2-1.6 2.6-.6s1.4 1 2.4-.4"/></svg>',
  deck: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><rect x="3" y="8" width="14" height="12.5" rx="2" fill="currentColor" fill-opacity=".16"/><path d="M6.5 5.5H18A1.8 1.8 0 0 1 19.8 7.300V17M10 3h10.500A1.500 1.500 0 0 1 22 4.500V14"/></svg>',
  folder: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.4a2 2 0 0 1 1.4.6L12 6.3h6.5A2.5 2.5 0 0 1 21 8.8V10H3V6.5Z" fill="currentColor" fill-opacity=".6"/><path d="M3 9.2h18v8.3a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5V9.2Z" fill="currentColor"/></svg>',
  folderOpen: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M3 17.5v-11A2.5 2.5 0 0 1 5.5 4h3.4a2 2 0 0 1 1.4.6L12 6.3h5.5A2.5 2.5 0 0 1 20 8.8v1.4H3" fill="currentColor" fill-opacity=".6"/><path d="M6.4 10.4h14.8a1 1 0 0 1 .96 1.28l-1.9 6.6A2.4 2.4 0 0 1 17.95 20H4a1 1 0 0 1-.96-1.28l2.4-7.6a1 1 0 0 1 .96-.72Z" fill="currentColor"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="12" height="12"><path d="m9 5 7 7-7 7-1.4-1.4 5.6-5.6-5.6-5.6L9 5Z" fill="currentColor"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M10.6 13.4a1 1 0 0 1 0-1.4l3.5-3.5a3 3 0 1 1 4.2 4.2l-2.1 2.1-1.4-1.4 2.1-2.1a1 1 0 1 0-1.4-1.4L12 13.4a1 1 0 0 1-1.4 0ZM13.4 10.6a1 1 0 0 1 0 1.4l-3.5 3.5a3 3 0 1 1-4.2-4.2l2.1-2.1 1.4 1.4-2.1 2.1a1 1 0 1 0 1.4 1.4L12 10.6a1 1 0 0 1 1.4 0Z" fill="currentColor"/></svg>',
};
