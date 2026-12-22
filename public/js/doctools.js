// Bausteine für den Notiz-Editor: Symbole der Format- und der unteren Leiste, Farben,
// und reine Textfunktionen (Markierung lesen/setzen, Formatierung an-/abschalten).

const svg = (d, size = 16) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const ti = {
  bold: svg('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7.5a3.5 3.5 0 0 1 0 7H7z"/>'),
  italic: svg('<path d="M10 5h8M6 19h8M14.5 5l-5 14"/>'),
  underline: svg('<path d="M7 4v7a5 5 0 0 0 10 0V4M5 20h14"/>'),
  strike: svg('<path d="M16.5 7.5c-.6-1.9-2.4-3-4.6-3-2.6 0-4.4 1.4-4.4 3.4 0 1.4.9 2.4 2.7 3M4 12h16M8 16.5c.6 1.9 2.4 3 4.5 3 2.6 0 4.5-1.4 4.5-3.5 0-.8-.2-1.4-.7-2"/>'),
  code: svg('<path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/>'),
  math: svg('<path d="M18 5H6.5l6 7-6 7H18"/>'),
  color: svg('<path d="m6.5 15 5.5-11 5.5 11M8.6 11h6.8"/><path d="M4 20h16" stroke-width="3" stroke="var(--fb-color, currentColor)"/>'),
  link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  cloze: svg('<path d="M8 5H5v14h3M16 5h3v14h-3M9 12h6"/>'),
  card: svg('<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 3.5h11.5a2 2 0 0 1 2 2V16"/>'),
  aiCards: svg('<rect x="3" y="7" width="13" height="13" rx="2"/><path d="M7 3.5h11.5a2 2 0 0 1 2 2V14M9.5 10.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>'),
  sparkle: svg('<path d="M12 3l1.8 4.6L18.5 9l-4.7 1.6L12 15.5l-1.8-4.9L5.5 9l4.7-1.4zM18 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  more: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  chev: '<svg class="chev-d" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  sup: svg('<path d="m4 9 8 10M12 9l-8 10"/><path d="M15.5 5.2a1.9 1.9 0 1 1 3.3 1.3L15.5 10H20" stroke-width="1.5"/>'),
  sub: svg('<path d="m4 5 8 10M12 5l-8 10"/><path d="M15.5 15.2a1.9 1.9 0 1 1 3.3 1.3L15.5 20H20" stroke-width="1.5"/>'),
  ref: svg('<path d="M7 4H4v16h3M10.5 4h-1v16h1M17 4h3v16h-3M13.5 4h1v16h-1"/>'),
  tag: svg('<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8a1.4 1.4 0 0 1 0 2l-7 7a1.4 1.4 0 0 1-2 0z"/><circle cx="8" cy="8" r="1.4"/>'),
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  cut: svg('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M8.2 15 18 4M15.8 15 6 4"/>'),
  paste: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 4h6v2H9z"/><path d="M9 11h6M9 15h4"/>'),
  move: svg('<path d="M4 18v-2a6 6 0 0 1 6-6h10M15 5l5 5-5 5"/>'),
  trash: svg('<path d="M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3"/>'),
  heading: svg('<path d="M4 5v14M12 5v14M4 12h8M16 10.5l3-2V19"/>'),
  text: svg('<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>'),
  h1: svg('<path d="M4 6v12M11 6v12M4 12h7M16 9l3-2v11"/>'),
  h2: svg('<path d="M4 6v12M11 6v12M4 12h7M15.5 9.5a2.3 2.3 0 1 1 4 1.6L15.5 18H20"/>'),
  h3: svg('<path d="M4 6v12M11 6v12M4 12h7M15.5 8h4l-2.5 3.2a2.6 2.6 0 1 1-1.8 4.6"/>'),
  h4: svg('<path d="M4 6v12M11 6v12M4 12h7"/><text x="14.5" y="18" font-size="11" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">4</text>'),
  h5: svg('<path d="M4 6v12M11 6v12M4 12h7"/><text x="14.5" y="18" font-size="11" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">5</text>'),
  h6: svg('<path d="M4 6v12M11 6v12M4 12h7"/><text x="14.5" y="18" font-size="11" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">6</text>'),
  numList: svg('<path d="M10 6h10M10 12h10M10 18h10"/><text x="2.5" y="8.5" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">1</text><text x="2.5" y="14.5" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">2</text><text x="2.5" y="20.5" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui,sans-serif">3</text>'),
  bulletList: svg('<path d="M10 6h10M10 12h10M10 18h10"/><circle cx="5" cy="6" r="1.3" fill="currentColor"/><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="5" cy="18" r="1.3" fill="currentColor"/>'),
  fold: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
  task: svg('<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="m8.5 12 2.5 2.5 5-5"/>'),
  quote: svg('<path d="M5 5v14M9.5 8h9.5M9.5 12h9.5M9.5 16h6"/>'),
  codeBlock: svg('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m9 10-2 2 2 2M15 10l2 2-2 2"/>'),
  divider: svg('<path d="M3 12h18"/><path d="M8 7h8M8 17h8" opacity=".45"/>'),
  image: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="8.5" cy="10" r="1.7"/><path d="m21 16-5-5-9 8"/>'),
  table: svg('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18M3 14.5h18M9.5 5v14M15 5v14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  undo: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  keyboard: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8"/>'),
  indent: svg('<path d="M4 5h16M11 10h9M11 14h9M4 19h16M4 9.5l3 2.5-3 2.5"/>'),
  outdent: svg('<path d="M4 5h16M11 10h9M11 14h9M4 19h16M7 9.5 4 12l3 2.5"/>'),
  canvas: svg('<rect x="3" y="3.5" width="18" height="17" rx="2.5"/><rect x="6.5" y="7" width="5" height="4.5" rx="1"/><circle cx="16.3" cy="15.6" r="2"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  clear: svg('<path d="M5 6.5V5h13v1.5M11.5 5 9 19M14 14l6 6M20 14l-6 6"/>'),
  open: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>'),
  grip: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
};

/** Farben für Text und Hervorhebung: Schlüssel steht im Markup, z. B. %%{red}…%% und =={red}…== */
export const COLORS = [['red', 'Rot'], ['orange', 'Orange'], ['yellow', 'Gelb'], ['green', 'Grün'], ['blue', 'Blau'], ['purple', 'Lila'], ['pink', 'Pink'], ['gray', 'Grau']];

/** Markierung in einem contenteditable als Zeichen-Offsets { start, end }, oder null. */
export function getRange(el) {
  const sel = getSelection();
  if (!sel.rangeCount) return null;
  const r = sel.getRangeAt(0);
  if (!el.contains(r.startContainer) || !el.contains(r.endContainer)) return null;
  const pre = document.createRange();
  pre.selectNodeContents(el);
  pre.setEnd(r.startContainer, r.startOffset);
  const start = pre.toString().length;
  return { start, end: start + r.toString().length };
}

/** DOM point for a text offset. Hidden format characters (.mk) are skipped: the caret always lands in visible text. */
export function pointAt(el, offset) {
  let left = Math.max(0, offset);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node, last = null;
  while ((node = walker.nextNode())) {
    if (node.parentElement?.closest('.mk')) { left = left < node.length ? 0 : left - node.length; continue; }
    if (left <= node.length) return [node, left];
    left -= node.length;
    last = node;
  }
  return last ? [last, last.length] : [el, el.childNodes.length];
}

/** Visible characters before / after the selection (hidden format characters do not count). */
export function visibleAround(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return { before: 0, after: 0 };
  const r = sel.getRangeAt(0);
  const count = (range) => { const f = range.cloneContents(); f.querySelectorAll('.mk').forEach((x) => x.remove()); return f.textContent.length; };
  const pre = document.createRange(); pre.selectNodeContents(el); pre.setEnd(r.startContainer, r.startOffset);
  const post = document.createRange(); post.selectNodeContents(el); post.setStart(r.endContainer, r.endOffset);
  return { before: count(pre), after: count(post) };
}

/** Hidden format marks of a live-rendered element with their text offsets: [{ s, e, role: 'o'|'c', pair, str }]. */
export function marksOf(el) {
  const out = [];
  let off = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const mk = node.parentElement?.closest('.mk');
    if (mk) out.push({ s: off, e: off + node.length, role: mk.dataset.r, pair: mk.dataset.p, str: node.data });
    off += node.length;
  }
  return out;
}

/** Visible text of the current selection inside el (without hidden format characters). */
export function visibleSelection(el) {
  const sel = getSelection();
  if (!sel.rangeCount) return '';
  const f = sel.getRangeAt(0).cloneContents();
  f.querySelectorAll('.mk').forEach((x) => x.remove());
  return f.textContent;
}

/** Zeichen start..end markieren (setzt den Fokus). */
export function setRange(el, start, end = start) {
  el.focus({ preventScroll: true });
  const r = document.createRange();
  r.setStart(...pointAt(el, start));
  r.setEnd(...pointAt(el, end));
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

/** Grenzen des Worts an Position i. */
export function wordAt(t, i) {
  const w = /[\p{L}\p{N}_\-']/u;
  let s = i, e = i;
  while (s > 0 && w.test(t[s - 1])) s--;
  while (e < t.length && w.test(t[e])) e++;
  return [s, e];
}

/** Markierung s..e mit open/close umschließen – oder die Formatierung entfernen, wenn sie schon da ist. */
export function toggleWrap(t, s, e, open, close = open) {
  const sel = t.slice(s, e);
  const single = open === '*';
  const outer = s >= open.length && t.slice(s - open.length, s) === open && t.slice(e, e + close.length) === close
    && !(single && (t[s - 2] === '*' || t[e + 1] === '*'));
  if (outer) return { text: t.slice(0, s - open.length) + sel + t.slice(e + close.length), s: s - open.length, e: e - open.length };
  if (sel.length >= open.length + close.length && sel.startsWith(open) && sel.endsWith(close) && !(single && sel.startsWith('**'))) {
    const inner = sel.slice(open.length, sel.length - close.length);
    return { text: t.slice(0, s) + inner + t.slice(e), s, e: s + inner.length };
  }
  // the same format inside the selection merges into one span instead of nesting (**a **b** c** → **a b c**)
  const inner = open.length > 1 ? sel.split(open).join('').split(close).join('') : sel;
  return { text: t.slice(0, s) + open + inner + close + t.slice(e), s: s + open.length, e: e + open.length + inner.length - sel.length };
}

/** Wort an Position i – steht der Cursor auf Formatzeichen (**, ~~, ==…), das nächste Wort daneben. */
export function wordNear(t, i) {
  let [s, e] = wordAt(t, i);
  for (let d = 1; s === e && d <= 10 && i + d <= t.length; d++) [s, e] = wordAt(t, i + d);
  for (let d = 1; s === e && d <= 10 && i - d >= 0; d++) [s, e] = wordAt(t, i - d);
  return [s, e];
}

/** Text- (type 'text') oder Hervorhebungsfarbe (type 'mark') setzen; key null entfernt sie. */
export function setColor(t, s, e, type, key) {
  const end = type === 'mark' ? '==' : '%%';
  const openRe = type === 'mark' ? /==(\{\w+\})?$/ : /%%\{\w+\}$/;
  const anyRe = type === 'mark' ? /==(\{\w+\})?/g : /%%(\{\w+\})?/g;
  let pre = t.slice(0, s), sel = t.slice(s, e), post = t.slice(e);
  const m = openRe.exec(pre);
  if (m && post.startsWith(end)) { pre = pre.slice(0, m.index); post = post.slice(end.length); }
  sel = sel.replace(anyRe, '');
  if (!key) return { text: pre + sel + post, s: pre.length, e: pre.length + sel.length };
  const open = type === 'mark' ? (key === 'yellow' ? '==' : `=={${key}}`) : `%%{${key}}`;
  return { text: pre + open + sel + end + post, s: pre.length + open.length, e: pre.length + open.length + sel.length };
}

const WRAPS = [['**', '**'], ['__', '__'], ['~~', '~~'], ['^^', '^^'], [',,', ',,'], ['`', '`'], ['$', '$'], ['{{', '}}'], ['*', '*']];

/** Alle Formatierung in und um die Markierung entfernen. */
export function clearFormat(t, s, e) {
  let r = { text: t, s, e };
  for (const type of ['text', 'mark']) r = setColor(r.text, r.s, r.e, type, null);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [o, c] of WRAPS) {
      const x = r.text;
      if (r.s >= o.length && x.slice(r.s - o.length, r.s) === o && x.slice(r.e, r.e + c.length) === c) {
        r = { text: x.slice(0, r.s - o.length) + x.slice(r.s, r.e) + x.slice(r.e + c.length), s: r.s - o.length, e: r.e - o.length };
        changed = true;
      }
    }
  }
  const inner = r.text.slice(r.s, r.e).replace(/\*\*|__|~~|\^\^|,,|`|\{\{|\}\}/g, '').replace(/(^|[^*])\*(?!\*)/g, '$1');
  return { text: r.text.slice(0, r.s) + inner + r.text.slice(r.e), s: r.s, e: r.s + inner.length };
}

/** Zeilenformate auf dem Board: Überschriften und Listen als Zeilenanfang im Text. */
export const LINE_PREFIX = /^(#{1,3} |[-•] |\d{1,3}[.)] )/;
const PREFIX = { h1: '# ', h2: '## ', h3: '### ', ul: '- ', ol: null };
const kindOfLine = (line) => {
  const m = LINE_PREFIX.exec(line);
  if (!m) return null;
  const p = m[1];
  return p[0] === '#' ? 'h' + (p.length - 1) : /^\d/.test(p) ? 'ol' : 'ul';
};

/**
 * Alle Zeilen, die die Markierung s..e berührt, zu Überschrift (h1–h3) oder Liste (ul, ol) machen –
 * oder das Format entfernen, wenn alle Zeilen es schon haben. Gibt { text, s, e } zurück.
 */
export function toggleLines(t, s, e, kind) {
  const ls = t.lastIndexOf('\n', s - 1) + 1;
  const endAt = e > s && t[e - 1] === '\n' ? e - 1 : e;
  let le = t.indexOf('\n', endAt);
  if (le < 0) le = t.length;
  const lines = t.slice(ls, le).split('\n');
  const off = lines.every((l) => kindOfLine(l) === kind);
  let n = 0;
  const deltas = [];
  const out = lines.map((l) => {
    const old = LINE_PREFIX.exec(l)?.[1] || '';
    const body = l.slice(old.length);
    const pre = off ? '' : kind === 'ol' ? `${++n}. ` : PREFIX[kind];
    deltas.push(pre.length - old.length);
    return pre + body;
  });
  const text = t.slice(0, ls) + out.join('\n') + t.slice(le);
  const firstPre = out[0].length - (lines[0].length - (LINE_PREFIX.exec(lines[0])?.[1] || '').length);   // neue Präfixlänge der ersten Zeile
  const total = deltas.reduce((a, b) => a + b, 0);
  const ns = Math.max(ls + firstPre, s + deltas[0]);
  return { text, s: ns, e: Math.max(ns, e + total) };
}

/**
 * Enter in einer Listenzeile: nächster Punkt mit gleichem Zeichen (Nummer + 1).
 * In einem leeren Listenpunkt endet die Liste (das Zeichen wird entfernt). null = keine Liste, normal weiter.
 */
export function continueList(t, caret) {
  const ls = t.lastIndexOf('\n', caret - 1) + 1;
  const line = t.slice(ls, caret);
  const m = /^([-•] |(\d{1,3})([.)]) )/.exec(line);
  if (!m) return null;
  const rest = t.slice(caret);
  const restLine = rest.split('\n')[0];
  if (line.length === m[1].length && !restLine.trim()) {
    return { text: t.slice(0, ls) + t.slice(caret), caret: ls };
  }
  const next = m[2] ? `${Number(m[2]) + 1}${m[3]} ` : m[1];
  return { text: t.slice(0, caret) + '\n' + next + rest, caret: caret + 1 + next.length };
}

/** Symbole für Textausrichtung (Board). */
export const alignIcons = {
  left: svg('<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
  center: svg('<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
  right: svg('<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
  top: svg('<path d="M4 4h16M12 8v12M8 12l4-4 4 4"/>'),
  middle: svg('<path d="M4 12h16M12 3v5M9.5 6 12 8.5 14.5 6M12 21v-5M9.5 18l2.5-2.5 2.5 2.5"/>'),
  bottom: svg('<path d="M4 20h16M12 4v12M8 12l4 4 4-4"/>'),
};
