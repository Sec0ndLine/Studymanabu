// Outline editor for documents (and any note zoomed into as a document).
// Each bullet is a plaintext contenteditable that shows rendered markup while not focused.
// Extras: floating format bar on selected text / right-click, bottom tool bar, block kinds
// (heading 1–3, task, quote, code, divider, image, table), drag handles and block selection
// (rubber band on empty space, or drag from one bullet's text into another).

import { pick, t as _t, T as _T, tn } from './i18n.js';
import { api, openOutside, inApp } from './net.js';
import * as S from './store.js';
import * as KB from './kb.js';
import * as AV from './aiview.js';
import { render as renderMarkup, renderLive, dropEmptyPairs } from './markup.js';
import { noteCardItems, moveCards, undoToast } from './cardui.js';
import { makeCard, restoreCards } from './decks.js';
import { h, menu, closeMenu, icons, modal, toast, promptBox } from './ui.js';
import { ti, COLORS, getRange, setRange, wordNear, toggleWrap, setColor, clearFormat, pointAt, visibleAround, marksOf, visibleSelection } from './doctools.js';

const PLAIN = (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; })();
// Bullets dragged inside a document use their own type, so the sidebar never turns them into files.
const DT_NODE = 'application/x-studycraft-bullet', DT_NODES = 'application/x-studycraft-nodes';

/** Kinds without an editable text line. */
const NONTEXT = new Set(['board', 'divider', 'table']);
/** Block types offered in the "turn into" menus. */
const KINDS = [['text', 'Einfacher Text', ti.text],
  ['h1', 'Überschrift 1', ti.h1], ['h2', 'Überschrift 2', ti.h2], ['h3', 'Überschrift 3', ti.h3],
  ['h4', 'Überschrift 4', ti.h4], ['h5', 'Überschrift 5', ti.h5], ['h6', 'Überschrift 6', ti.h6],
  ['num', 'Nummerierte Liste', ti.numList], ['todo', 'To-do-Liste', ti.task],
  ['quote', 'Zitat', ti.quote], ['code', 'Codeblock', ti.codeBlock]];
const KIND_SECTIONS = { text: 'Text', h1: 'Überschriften', num: 'Listen', quote: 'Blöcke' };
/** Kinds that become plain text again on Backspace at the start / Enter on an empty line. */
const SPECIAL = ['todo', 'quote', 'heading', 'code', 'num'];
/** Bullet characters offered instead of the dot ('•' = default dot). */
const MARKERS = ['•', '–', '→', '★', '✓', '✗', '▪', '◦', '»', '+', '!', '?'];
const kindKey = (n) => (n?.kind === 'heading' ? 'h' + (n.level || 2) : ['todo', 'quote', 'code', 'num'].includes(n?.kind) ? n.kind : 'text');
const kindPatch = (k) => (/^h[1-6]$/.test(k) ? { kind: 'heading', level: Number(k[1]) } : { kind: k });
const tableText = (rows) => rows.map((r) => r.join(' | ')).join('\n');

/** Caret offset (in characters of textContent) inside a contenteditable, or -1. */
export function getCaret(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !el.contains(sel.anchorNode)) return -1;
  const r = sel.getRangeAt(0).cloneRange();
  r.selectNodeContents(el);
  r.setEnd(sel.focusNode, sel.focusOffset);
  return r.toString().length;
}
export function setCaret(el, offset) {
  el.focus();
  const sel = getSelection();
  const r = document.createRange();
  r.setStart(...pointAt(el, offset));
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
}
// raw text copied from inside a line: pasted back in Studymanabu with its formatting, elsewhere as plain text
let textClip = null;
/** Text offset of a DOM point inside el (hidden format characters count, like in the stored text). */
function rawOffset(el, node, off) {
  if (!el.contains(node)) return node.compareDocumentPosition?.(el) & Node.DOCUMENT_POSITION_FOLLOWING ? 0 : el.textContent.length;
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(node, off);
  return r.toString().length;
}
/** Delete the visible characters in s..e; hidden format characters in between stay (their pair is cleaned up later). */
function removeVisible(t, s, e, marks) {
  let out = t.slice(0, s);
  for (let i = s; i < e; i++) if (marks.some((m) => i >= m.s && i < m.e)) out += t[i];
  return out + t.slice(e);
}
/** Raw text of s..e including the formatting that surrounds it (so a copied red word stays red). */
function rawWithFormat(t, s, e, marks) {
  const pairs = {};
  for (const m of marks) (pairs[m.pair] ||= {})[m.role] = m;
  const pre = [], post = [];
  for (const { o, c } of Object.values(pairs)) {
    if (!o || !c) continue;
    const opensBefore = o.e <= s, closesAfter = c.s >= e;
    const opensInside = o.s >= s && o.e <= e, closesInside = c.s >= s && c.e <= e;
    if (opensBefore && closesAfter) { pre.push(o); post.push(c); }
    else if (opensInside && closesAfter) post.push(c);
    else if (opensBefore && closesInside && c.s >= s) pre.push(o);
  }
  pre.sort((a, b) => a.s - b.s);
  post.sort((a, b) => b.s - a.s);
  return pre.map((m) => m.str).join('') + t.slice(s, e) + post.map((m) => m.str).join('');
}
const textOf = (el) => el.textContent.replace(/ /g, ' ');

// ---------- clipboard: blocks keep their structure when copied inside Studymanabu ----------
let clip = null; // { text, tree } of the last copied blocks
const COPY_SKIP = new Set(['id', 'parent', 'pos', 'created', 'updated', 'folder']);
function snapshot(id, top = false) {
  const n = S.nodes.get(id);
  if (!n) return null;
  const o = {};
  for (const [k, v] of Object.entries(JSON.parse(JSON.stringify(n)))) if (!COPY_SKIP.has(k)) o[k] = v;
  if (o.kind === 'board') { o.kind = 'text'; o.text = KB.titleOf(id); } // a canvas is never duplicated, only its name
  o.children = S.childrenOf(id).map((k) => snapshot(k)).filter(Boolean);
  Object.assign(o, { _id: id, _cards: S.cardsOf(id) });
  return top ? { ...o, ...KB.keepPrivate(id) } : o;
}
/** Insert a snapshot tree under `parent` after `afterId` (undefined = end, null = start). Returns the new top ids. */
function insertTree(nodes, parent, afterId) {
  const ids = [];
  let after = afterId;
  for (const t of nodes) {
    const { children, _id, _cards, ...props } = t;
    const back = _id && !S.nodes.has(_id), nid = back ? _id : S.uid(); // cut out before: it comes back with what was learned
    S.putNode(nid, { text: '', ...props, parent, pos: S.posAfter(parent, after) });
    if (back) restoreCards(_cards);
    ids.push(nid);
    after = nid;
    if (children?.length) insertTree(children, nid, undefined);
  }
  return ids;
}
/** Plain / Markdown text → tree: indentation, "- ", "1. ", "[ ] ", "# ", "> " are understood. */
function parseOutline(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const top = { children: [] };
  const stack = [{ depth: -1, node: top }];
  for (const l of lines) {
    const m = /^(\s*)(.*)$/.exec(l);
    const depth = Math.floor(m[1].replace(/\t/g, '  ').length / 2);
    let t = m[2], props = {}, mm;
    if ((mm = /^(#{1,6})\s+(.*)$/.exec(t))) { props = { kind: 'heading', level: mm[1].length }; t = mm[2]; }
    else if ((mm = /^(?:[-*•]\s+)?\[( |x)\]\s+(.*)$/i.exec(t))) { props = { kind: 'todo', done: mm[1].toLowerCase() === 'x' }; t = mm[2]; }
    else if ((mm = /^\d+[.)]\s+(.*)$/.exec(t))) { props = { kind: 'num' }; t = mm[1]; }
    else if ((mm = /^[-*•]\s+(.*)$/.exec(t))) { props = { marker: '•' }; t = mm[1]; }
    else if ((mm = /^>\s+(.*)$/.exec(t))) { props = { kind: 'quote' }; t = mm[1]; }
    const node = { text: t, ...props, children: [] };
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    stack[stack.length - 1].node.children.push(node);
    stack.push({ depth, node });
  }
  return top.children;
}
/** Does pasting `text` mean the copied blocks and not only their words? A single line counts when more than its words would get lost. */
function isBlocks(text, emptyLine) {
  if (!clip || clip.text !== text) return false;
  const [first, more] = clip.tree;
  return !!more || !!first?.children.length || (!!first?.kind && first.kind !== 'text') || !!first?.private || (emptyLine && !!first && !S.nodes.has(first._id));
}
const treeFor = (text) => (clip && clip.text === text ? JSON.parse(JSON.stringify(clip.tree)) : parseOutline(text));

async function uploadImage(file) {
  const res = await api('/api/files', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()).url;
}

export function mountEditor(view, docId, app) {
  const root = h('div', { class: 'doc', tabindex: '-1' });
  view.append(root);
  let collapsed = new Set(S.settings['collapsed:' + docId] || []);
  let focused = null;          // node id of the bullet being edited
  let popup = null;            // [[ / slash suggestion popup
  let destroyed = false;
  let selected = new Set();    // block selection
  let lastCtx = null;          // last text position, for the bars when focus is elsewhere

  const saveCollapsed = () => S.setSetting('collapsed:' + docId, [...collapsed]);

  function draw(focusTarget) {
    if (destroyed) return;
    const doc = S.nodes.get(docId);
    root.innerHTML = '';
    if (!doc) { root.append(h('p', { class: 'doc-hint' }, _t('Dieses Dokument wurde gelöscht.'))); return; }
    const title = h('div', { class: 'doc-title', contenteditable: PLAIN, spellcheck: 'true', 'data-placeholder': KB.isDoc(doc) ? _t('Unbenanntes Dokument') : _t('Leere Notiz'), dataset: { id: docId } });
    title.textContent = doc.text || '';
    title.addEventListener('input', () => S.putNode(docId, { text: textOf(title) }, { coalesce: 'type:' + docId }));
    title.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const first = S.childrenOf(docId)[0];
        if (first && !NONTEXT.has(S.nodes.get(first)?.kind)) focusNode(first, 0);
        else { const id = S.uid(); S.putNode(id, { parent: docId, pos: S.posAfter(docId, null), text: '' }); draw({ id, offset: 0 }); }
      } else if (e.key === 'ArrowDown') { const next = nextText(docId); if (next) { e.preventDefault(); focusNode(next, 0); } }
      else handleUndoKeys(e);
    });
    root.append(title);
    const list = h('ul', { class: 'bullets' });
    appendBullets(list, S.childrenOf(docId));
    root.append(list);
    if (!S.childrenOf(docId).length) {
      root.append(h('div', { class: 'doc-hint', html:
        _t('Klicke hier oder drücke <b>Enter</b> im Titel, um zu schreiben.<br>') +
        _t('Karteikarten: <code>Frage &gt;&gt; Antwort</code>, <code>Begriff :: Definition</code>, <code>Der {{Lückentext}}</code><br>') +
        _t('Verweise: <code>[[Titel]]</code> · Befehle: <code>/</code> am Zeilenanfang · Einrücken: <b>Tab</b><br>') +
        _t('Schnell: <code>* </code> Aufzählung · <code># </code> Überschrift · <code>[] </code> Aufgabe · <code>&gt; </code> Zitat · <code>---</code> Trennlinie') }));
      root.lastChild.addEventListener('click', () => { const id = S.uid(); S.putNode(id, { parent: docId, pos: 1, text: '' }); draw({ id, offset: 0 }); });
    } else {
      // click below the last bullet: continue writing there
      root.append(h('div', { class: 'doc-tail', title: _t('Klicken, um weiterzuschreiben'), onclick: () => {
        const last = S.childrenOf(docId).at(-1);
        const ln = S.nodes.get(last);
        if (ln && !NONTEXT.has(ln.kind) && !(ln.text || '').trim() && !S.childrenOf(last).length) { focusNode(last, 0); return; }
        const id = S.uid(); S.putNode(id, { parent: docId, pos: S.posAfter(docId, undefined), text: '' }); draw({ id, offset: 0 });
      } }));
    }
    drawBacklinks();
    if (focusTarget) {
      if (focusTarget.id === docId) setCaret(title, focusTarget.offset ?? textOf(title).length);
      else if (focusTarget.cell) focusCell(focusTarget.id, focusTarget.cell[0], focusTarget.cell[1]);
      else focusNode(focusTarget.id, focusTarget.offset, focusTarget.end);
    }
  }

  function drawBacklinks() {
    const links = KB.backlinks(docId);
    if (!links.length) return;
    const box = h('div', { class: 'backlinks' }, h('h3', {}, _T`Verweise hierher (${links.length})`));
    for (const l of links.slice(0, 50)) {
      box.append(h('a', { class: 'backlink', onclick: () => app.open(l.doc, l.kind === 'item' ? { item: l.id } : { focus: l.id }) },
        l.text.slice(0, 160), h('small', {}, KB.titleOf(l.doc))));
    }
    root.append(box);
  }

  /** Draw sibling bullets; consecutive numbered items count 1, 2, 3 … */
  function appendBullets(ul, ids) {
    let num = 0;
    for (const k of ids) {
      num = S.nodes.get(k)?.kind === 'num' ? num + 1 : 0;
      ul.append(drawBullet(k, num));
    }
  }

  function drawBullet(id, num = 0) {
    const n = S.nodes.get(id);
    const li = h('li', { dataset: { id }, class: selected.has(id) ? 'b-sel' : null });
    if (!n) return li;
    const kids = S.childrenOf(id);
    const isCollapsed = kids.length && collapsed.has(id);
    const handle = h('button', { class: 'b-handle', title: _t('Ziehen zum Verschieben · Klick für Optionen'), draggable: 'true', tabindex: '-1', html: ti.grip });
    handle.addEventListener('click', (e) => { if (selected.size > 1 && selected.has(id)) blockMenu(e.clientX, e.clientY); else bulletMenu(e, id); });
    handle.addEventListener('dragstart', (e) => startDrag(e, id));
    // the bullet itself never opens anything: with sub-points it folds them, otherwise it just puts the caret in the text
    // lines have no bullet until one is assigned: marker '•' = dot, any other character is shown as is
    const plainLine = n.kind !== 'num' && (!n.marker || n.marker === 'none');
    const marker = n.kind !== 'num' && !plainLine && n.marker !== '•' ? n.marker : null;
    const dot = h('button', { class: 'b-dot' + (isCollapsed ? ' collapsed' : '') + (n.kind === 'num' ? ' num' : marker ? ' mark' : plainLine ? ' plain' : ''),
      title: (kids.length ? (isCollapsed ? _t('Ausklappen') : _t('Einklappen')) + ' · ' : '') + _t('Rechtsklick: Aufzählungszeichen'), draggable: 'true', tabindex: '-1' },
    n.kind === 'num' ? `${num || 1}.` : marker);
    dot.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation();
      const ids = selected.size > 1 && selected.has(id) ? topSelected() : [id];
      menu(e.clientX, e.clientY, markerItems(ids));
    });
    dot.addEventListener('click', () => {
      if (kids.length) { toggleCollapse(id); return; }
      if (!NONTEXT.has(n.kind)) focusNode(id);
    });
    dot.addEventListener('dragstart', (e) => startDrag(e, id));
    const fold = kids.length
      ? h('button', { class: 'b-fold' + (isCollapsed ? ' closed' : ''), title: isCollapsed ? _T`Ausklappen (${kids.length})` : _t('Einklappen'), tabindex: '-1', html: ti.fold, onclick: () => toggleCollapse(id) })
      : h('span', { class: 'b-fold none' });
    const more = h('button', { class: 'b-menu', title: _t('Optionen'), tabindex: '-1', onclick: (e) => bulletMenu(e, id) }, '⋯');
    let row;
    if (n.kind === 'board') {
      row = h('div', { class: 'b-row' }, handle, fold, dot,
        h('a', { class: 'b-text ref', onclick: () => app.open(id), html: icons.board + ' ' + renderMarkup(KB.titleOf(id), { cards: false }) }));
    } else if (n.kind === 'divider') {
      row = h('div', { class: 'b-row' }, handle, fold, h('span', { class: 'b-dot-gap' }), h('div', { class: 'b-divider' }), more);
    } else if (n.kind === 'table') {
      row = h('div', { class: 'b-row' }, handle, fold, dot, drawTable(id, n), more);
    } else {
      const cls = ['b-text'];
      if (n.kind === 'heading') cls.push('heading', 'h' + (n.level || 2));
      if (n.kind === 'code' || n.kind === 'quote' || n.kind === 'todo' || n.kind === 'num') cls.push(n.kind);
      if (n.kind === 'todo' && n.done) cls.push('done');
      if (n.private) cls.push('private');
      const txt = h('div', { class: cls.join(' '), contenteditable: 'true', spellcheck: 'true', 'data-placeholder': n.kind === 'image' ? _t('Bildunterschrift …') : '', dataset: { id } });
      showRendered(txt, n);
      wireText(txt, id);
      const parts = [handle, fold, dot];
      if (n.kind === 'todo') {
        parts.push(h('button', { class: 'b-check' + (n.done ? ' on' : ''), tabindex: '-1', title: n.done ? _t('Wieder offen') : _t('Erledigt'), html: n.done ? ti.check : '',
          onclick: () => { S.putNode(id, { done: !n.done }); draw(); } }));
      }
      const body = n.kind === 'image'
        ? h('div', { class: 'b-media' }, h('img', { src: n.src, alt: n.text || '', loading: 'lazy', draggable: 'false', title: _t('Doppelklick: Bild in voller Größe öffnen'), ondblclick: () => (inApp ? modal(n.text || _t('Bild'), h('img', { src: n.src, alt: '', style: { maxWidth: '100%' } }), [], { width: '92vw' }) : window.open(n.src, '_blank', 'noopener')) }), txt)
        : txt;
      const hidden = isCollapsed ? h('button', { class: 'b-hidden', tabindex: '-1', title: _t('Ausklappen'), onclick: () => toggleCollapse(id) }, `${S.descendants(id).length} ausgeblendet`) : null;
      row = h('div', { class: 'b-row' }, ...parts, body, hidden, drawFlags(id), more);
    }
    wireDrop(row, id);
    li.append(row);
    if (kids.length && !isCollapsed) {
      const ul = h('ul', { class: 'bullets' });
      appendBullets(ul, kids);
      li.append(ul);
    }
    return li;
  }

  function drawFlags(id) {
    const box = h('span', { class: 'b-flags', dataset: { flags: id } });
    fillFlags(box, id);
    return box;
  }
  function fillFlags(box, id) {
    box.innerHTML = '';
    const n = S.nodes.get(id);
    const cs = S.cardsOf(id);
    if (n?.private) box.append(h('span', { class: 'flag lock', title: _t('Privat: wird nie an die KI geschickt') }, _t('privat')));
    if (cs.length) {
      const now = Date.now();
      const due = cs.filter((c) => c.state !== 'new' && c.due <= now).length;
      const fresh = cs.filter((c) => c.state === 'new').length;
      box.append(h('span', { class: 'flag' + (due ? ' due' : ''), title: tn('{n} Karteikarte: {due} fällig, {fresh} neu', '{n} Karteikarten: {due} fällig, {fresh} neu', cs.length, { due, fresh }) }, due ? _T`${due} fällig` : fresh === cs.length ? _t('{n} neu', { n: cs.length }) : tn('{n} Karte', '{n} Karten', cs.length)));
    }
  }
  const refreshFlags = (id) => { const box = root.querySelector(`[data-flags="${id}"]`); if (box) fillFlags(box, id); };

  /** While editing: formatted text with hidden format characters (no code visible). */
  function setLive(el, text) {
    const n = S.nodes.get(el.dataset.id);
    el.innerHTML = renderLive(text || '', { code: n?.kind === 'code' });
    el.dataset.mode = 'live';
  }
  function showRendered(el, n) {
    if (focused === n.id) { setLive(el, n.text || ''); return; }
    el.innerHTML = renderMarkup(n.text || '', { resolve: KB.resolveTitle });
    el.dataset.mode = 'view';
  }

  function wireText(el, id) {
    let downAt = null;
    el.addEventListener('pointerdown', (e) => {
      const a = e.target.closest('a, .tag');
      if (a && focused !== id && e.button === 0) {
        e.preventDefault();
        if (a.classList.contains('tag')) app.search('#' + a.dataset.tag);
        else if (a.classList.contains('ref')) {
          const target = a.dataset.ref;
          if (target) app.open(target, { asDoc: !!S.nodes.get(target)?.parent });
          else createFromTitle(a.dataset.title);
        } else openOutside(a.href);
        return;
      }
      if (focused !== id) downAt = [e.clientX, e.clientY];
    });
    el.addEventListener('focus', () => {
      focused = id;
      clearSelection();
      const n = S.nodes.get(id);
      if (el.dataset.mode !== 'live') {
        setLive(el, n?.text || '');
        if (!downAt) setCaret(el, (n?.text || '').length);
        else if (document.caretPositionFromPoint) {
          const p = document.caretPositionFromPoint(downAt[0], downAt[1]);
          if (p && el.contains(p.offsetNode)) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); }
          else setCaret(el, el.textContent.length);
        } else if (downAt && document.caretRangeFromPoint) {
          const r = document.caretRangeFromPoint(downAt[0], downAt[1]);
          if (r && el.contains(r.startContainer)) { getSelection().removeAllRanges(); getSelection().addRange(r); } else setCaret(el, el.textContent.length);
        }
      }
      downAt = null;
    });
    el.addEventListener('blur', () => {
      if (focused === id) focused = null;
      closePopup();
      const n = S.nodes.get(id);
      if (n) showRendered(el, n);
      setTimeout(syncBar, 0);
    });
    const commit = (t, caret, live = true) => {
      if (markdownShortcut(id, t)) return;
      S.putNode(id, { text: t }, { coalesce: 'type:' + id });
      refreshFlags(id);
      // re-format what was typed (keeps the caret)
      if (live) { setLive(el, t); setCaret(el, caret); }
      updatePopup(el, id);
    };
    // Deleting and replacing is done here, on the text: only visible characters are removed, never hidden format characters
    el.addEventListener('beforeinput', (e) => {
      const type = e.inputType || '';
      if (type === 'insertCompositionText') return;
      if (type.startsWith('format') || type.startsWith('history')) { e.preventDefault(); return; }
      if (type === 'insertText' && getSelection().isCollapsed) return; // plain typing: the browser keeps the formatting
      if (!(type.startsWith('delete') || type === 'insertText' || type === 'insertReplacementText')) return;
      const t = S.nodes.get(id)?.text || '';
      const tr = e.getTargetRanges?.()[0];
      let s, en;
      if (tr) { s = rawOffset(el, tr.startContainer, tr.startOffset); en = rawOffset(el, tr.endContainer, tr.endOffset); }
      else { const r = getRange(el); if (!r) return; s = r.start; en = r.end; }
      if (s > en) [s, en] = [en, s];
      e.preventDefault();
      const ins = type === 'insertText' ? (e.data || '') : type === 'insertReplacementText' ? (e.dataTransfer?.getData('text/plain') ?? e.data ?? '') : '';
      const rest = removeVisible(t, s, en, marksOf(el));
      const r = dropEmptyPairs(rest.slice(0, s) + ins + rest.slice(s), s + ins.length);
      commit(r.text, r.caret);
    });
    el.addEventListener('input', (e) => commit(textOf(el), getCaret(el), !e.isComposing));
    el.addEventListener('compositionend', () => { const c = getCaret(el); setLive(el, textOf(el)); setCaret(el, c); });
    const onTextCopy = (e, cut) => {
      const r = getRange(el);
      if (!r || r.start === r.end) return;
      const t = S.nodes.get(id)?.text || '';
      const marks = marksOf(el);
      const raw = rawWithFormat(t, r.start, r.end, marks), plain = visibleSelection(el);
      e.preventDefault();
      e.clipboardData.setData('text/plain', plain);
      textClip = { plain, raw };
      if (cut) { const d = dropEmptyPairs(removeVisible(t, r.start, r.end, marks), r.start); applyEdit({ el, id }, { text: d.text, s: d.caret, e: d.caret }); }
    };
    el.addEventListener('copy', (e) => onTextCopy(e, false));
    el.addEventListener('cut', (e) => onTextCopy(e, true));
    el.addEventListener('drop', (e) => {
      // text dropped from outside: insert as plain text (never foreign HTML)
      if (e.dataTransfer.types.includes(DT_NODE) || !e.dataTransfer.types.includes('text/plain')) return;
      e.preventDefault();
      const text = e.dataTransfer.getData('text/plain').replace(/\r?\n/g, ' ');
      const pos = document.caretRangeFromPoint?.(e.clientX, e.clientY);
      if (pos && el.contains(pos.startContainer)) { getSelection().removeAllRanges(); getSelection().addRange(pos); }
      const c = Math.max(0, getCaret(el));
      const t = S.nodes.get(id)?.text || '';
      applyEdit({ el, id }, { text: t.slice(0, c) + text + t.slice(c), s: c + text.length, e: c + text.length });
    });
    el.addEventListener('keydown', (e) => onKey(e, el, id));
    el.addEventListener('paste', (e) => {
      const img = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
      if (img) { e.preventDefault(); insertImage(img, { el, id, start: getCaret(el), end: getCaret(el) }); return; }
      const text = e.clipboardData.getData('text/plain');
      const own = isBlocks(text, !S.nodes.get(id)?.text);
      e.preventDefault();
      const r = getRange(el) || { start: getCaret(el), end: getCaret(el) };
      if (!text.includes('\n') && !own) {
        // one line replaces the selection; text copied inside Studymanabu keeps its formatting
        const ins = textClip && textClip.plain === text ? textClip.raw : text;
        const t = S.nodes.get(id)?.text || '';
        applyEdit({ el, id }, { text: t.slice(0, r.start) + ins + t.slice(r.end), s: r.start + ins.length, e: r.start + ins.length });
        return;
      }
      // several lines (or copied blocks): the selection is replaced, one bullet per line, structure kept
      pasteTree(id, r.start, r.end, treeFor(text));
    });
    el.addEventListener('contextmenu', (e) => {
      if (e.shiftKey) return; // Shift+Rechtsklick: Menü des Systems (z. B. Rechtschreibung)
      e.preventDefault();
      if (selected.size > 1 && selected.has(id)) { blockMenu(e.clientX, e.clientY); return; }
      if (document.activeElement !== el) { downAt = [e.clientX, e.clientY]; el.focus(); }
      const t = S.nodes.get(id)?.text || '';
      const r = getRange(el);
      if (!r || r.start === r.end) {
        const [s, en] = wordNear(t, r ? r.start : t.length);
        if (en > s) setRange(el, s, en);
      }
      showBar({ pinned: true, x: e.clientX, y: e.clientY });
    });
  }

  /** "# ", "[] ", "> ", "---" at the start of a plain bullet turn it into another block type. */
  function markdownShortcut(id, t) {
    const n = S.nodes.get(id);
    if (!n || (n.kind && n.kind !== 'text')) return false;
    let m, patch = null, cut = 0;
    if ((m = /^(#{1,6}) /.exec(t))) { patch = { kind: 'heading', level: m[1].length }; cut = m[0].length; }
    else if ((m = /^1[.)] /.exec(t))) { patch = { kind: 'num' }; cut = m[0].length; }
    else if ((m = /^([-+*•]) /.exec(t))) { patch = { marker: m[1] === '-' ? '–' : m[1] === '+' ? '+' : '•' }; cut = 2; }
    else if ((m = /^\[( ?|x)\] /i.exec(t))) { patch = { kind: 'todo', done: m[1].toLowerCase() === 'x' }; cut = m[0].length; }
    else if (/^> /.test(t)) { patch = { kind: 'quote' }; cut = 2; }
    else if (t === '---' && !S.childrenOf(id).length) {
      const nid = S.uid();
      S.tx(() => { S.putNode(id, { kind: 'divider', text: '' }); S.putNode(nid, { parent: n.parent, pos: S.posAfter(n.parent, id), text: '' }); });
      draw({ id: nid, offset: 0 });
      return true;
    }
    if (!patch) return false;
    S.putNode(id, { ...patch, text: t.slice(cut) });
    draw({ id, offset: 0 });
    return true;
  }

  /** Replace text start..end of bullet `id` with a tree: the first line joins the bullet, the rest follow as bullets. */
  function pasteTree(id, start, end, tree) {
    const n = S.nodes.get(id);
    if (!n || !tree.length) return;
    const cur = n.text || '';
    const before = cur.slice(0, start), after = cur.slice(end);
    let lastId = id, lastLen = 0;
    S.tx(() => {
      const [first, ...rest] = tree;
      const { children, text: ft = '', _id, _cards, ...props } = first;
      const patch = { text: before + ft, ...(props.private ? { private: true } : {}) };
      // an empty line takes over the type of the first pasted block (heading, to-do, …)
      const whole = !before && !after && (!n.kind || n.kind === 'text') && !NONTEXT.has(props.kind);
      if (whole) Object.assign(patch, props);
      S.putNode(id, patch);
      if (whole && _id && !S.nodes.has(_id)) restoreCards(_cards.map((c) => ({ ...c, id: id + c.id.slice(c.node.length), node: id })));
      if (children?.length) insertTree(children, id, null);
      const ids = rest.length ? insertTree(rest, n.parent, id) : [];
      const last = [...ids].reverse().find((x) => !NONTEXT.has(S.nodes.get(x)?.kind));
      lastId = ids.length && last ? last : id;
      lastLen = (S.nodes.get(lastId).text || '').length;
      if (after) S.putNode(lastId, { text: (S.nodes.get(lastId).text || '') + after });
    });
    draw({ id: lastId, offset: lastLen });
  }

  function createFromTitle(title) {
    const id = S.uid();
    S.putNode(id, { parent: null, pos: S.posAfter(null, undefined), text: title });
    toast(_T`Dokument „${title}" angelegt`);
    app.open(id);
  }

  // ---------- keyboard ----------
  function onKey(e, el, id) {
    if (popup && popup.onKey(e)) return;
    const n = S.nodes.get(id);
    if (!n) return;
    const caret = getCaret(el);
    const text = textOf(el);
    const mod = e.ctrlKey || e.metaKey;

    if (e.key === 'Escape') { e.preventDefault(); hideBar(); el.blur(); selectIds([id]); root.focus({ preventScroll: true }); return; }
    if (e.key === 'Enter' && !e.shiftKey && !mod) {
      e.preventDefault();
      // Enter on an empty list line (2× Enter): leave the list – the line stays, without bullet or number
      if (!text && !S.childrenOf(id).length && n.kind !== 'code' && (SPECIAL.includes(n.kind) || (n.marker && n.marker !== 'none'))) {
        S.putNode(id, { kind: 'text', marker: null });
        draw({ id, offset: 0 });
        return;
      }
      // split between visible characters; formatting around the split is closed and reopened on both halves
      const vis = visibleAround(el);
      const atStart = vis.before === 0;
      let p = vis.after === 0 ? text.length : caret;
      const marks = marksOf(el);
      for (let g = 0; g < 30; g++) {
        const c = marks.find((m) => m.role === 'c' && m.s === p);
        if (c) { p = c.e; continue; }
        const o = marks.find((m) => m.role === 'o' && m.e === p);
        if (o) { p = o.s; continue; }
        break;
      }
      const spanning = marks.filter((m) => m.role === 'o' && m.e <= p && marks.some((c) => c.role === 'c' && c.pair === m.pair && c.s >= p));
      const closeOf = (o) => marks.find((c) => c.role === 'c' && c.pair === o.pair).str;
      const before = text.slice(0, p) + [...spanning].reverse().map(closeOf).join('');
      const after = p >= text.length ? '' : spanning.map((o) => o.str).join('') + text.slice(p);
      const kids = S.childrenOf(id);
      const nid = S.uid();
      const nextKind = ['code', 'todo', 'num'].includes(n.kind) ? n.kind : 'text';
      S.tx(() => {
        if (atStart && text.length) {
          // Enter at the start: new empty bullet above
          S.putNode(nid, { parent: n.parent, pos: S.posAfter(n.parent, prevSibling(id)), text: '', kind: nextKind, ...(n.marker && nextKind === 'text' ? { marker: n.marker } : {}) });
          return;
        }
        S.putNode(id, { text: before });
        if (kids.length && !collapsed.has(id) && !after) S.putNode(nid, { parent: id, pos: S.posAfter(id, null), text: '' });
        else S.putNode(nid, { parent: n.parent, pos: S.posAfter(n.parent, id), text: after, kind: nextKind, ...(after && n.private ? { private: true } : {}), ...(n.marker && nextKind === 'text' ? { marker: n.marker } : {}) });
      });
      draw(atStart && text.length ? { id, offset: 0 } : { id: nid, offset: 0 });
      return;
    }
    if (e.key === 'Enter' && e.shiftKey && !mod) {
      // line break inside the bullet
      e.preventDefault();
      const r = getRange(el) || { start: caret, end: caret };
      applyEdit({ el, id }, { text: text.slice(0, r.start) + '\n' + text.slice(r.end), s: r.start + 1, e: r.start + 1 });
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) outdent(id); else indent(id);
      draw({ id, offset: caret });
      return;
    }
    if (e.key === 'Backspace' && getSelection().isCollapsed && visibleAround(el).before === 0) {
      // a special block loses its type first (like in other editors)
      if (SPECIAL.includes(n.kind)) { e.preventDefault(); S.putNode(id, { kind: 'text' }); draw({ id, offset: 0 }); return; }
      const prev = prevVisible(id);
      const pk = S.nodes.get(prev)?.kind;
      if (prev && prev !== docId && pk === 'divider') { e.preventDefault(); S.deleteNode(prev); draw({ id, offset: 0 }); return; }
      if (!text && !S.childrenOf(id).length) {
        e.preventDefault();
        S.deleteNode(id);
        const pt = prevText(id) || prev;
        if (pt && pt !== docId && !NONTEXT.has(S.nodes.get(pt)?.kind)) draw({ id: pt, offset: (S.nodes.get(pt)?.text || '').length });
        else draw({ id: docId });
        return;
      }
      if (prev && prev !== docId && !NONTEXT.has(pk)) {
        e.preventDefault();
        const pt = S.nodes.get(prev).text || '';
        S.tx(() => {
          S.putNode(prev, { text: pt + text, ...(n.private ? { private: true } : {}) });
          let after = S.childrenOf(prev).at(-1);
          for (const k of S.childrenOf(id)) { S.putNode(k, { parent: prev, pos: S.posAfter(prev, after ?? undefined) }); after = k; }
          S.deleteNode(id);
        });
        draw({ id: prev, offset: pt.length });
        return;
      }
    }
    if (e.key === 'ArrowUp' && !mod && !e.shiftKey && !e.altKey && onFirstLine(el)) {
      const prev = prevText(id);
      if (prev) { e.preventDefault(); prev === docId ? draw({ id: docId }) : focusNode(prev, Math.min(caret, (S.nodes.get(prev)?.text || '').length)); }
      return;
    }
    if (e.key === 'ArrowDown' && !mod && !e.shiftKey && !e.altKey && onLastLine(el)) {
      const next = nextText(id);
      if (next) { e.preventDefault(); focusNode(next, Math.min(caret, (S.nodes.get(next)?.text || '').length)); }
      return;
    }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && (e.altKey || (mod && e.shiftKey))) {
      e.preventDefault();
      moveAmongSiblings(id, e.key === 'ArrowUp' ? -1 : 1);
      draw({ id, offset: caret });
      return;
    }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && mod && !e.shiftKey) {
      e.preventDefault();
      if (S.childrenOf(id).length) { if ((e.key === 'ArrowUp') !== collapsed.has(id)) toggleCollapse(id, { id, offset: caret }); }
      return;
    }
    if (mod && !e.altKey) {
      const k = e.key.toLowerCase();
      const wrap = !e.shiftKey ? { b: ['**'], i: ['*'], u: ['__'], e: ['`'] }[k] : { h: ['=='], x: ['~~'], m: ['$'] }[k];
      if (wrap) { e.preventDefault(); wrapAction(...wrap); return; }
    }
    if (mod && e.key === 'Enter' && S.childrenOf(id).length) { e.preventDefault(); toggleCollapse(id, { id, offset: caret }); return; }
    handleUndoKeys(e, { id, offset: caret });
  }

  function handleUndoKeys(e, focusTarget) {
    const mod = e.ctrlKey || e.metaKey;
    if (!mod) return;
    const k = e.key.toLowerCase();
    if (k === 'z' || k === 'y') {
      e.preventDefault();
      const ok = (k === 'z' && !e.shiftKey) ? S.undo() : S.redo();
      if (ok) draw(focusTarget && S.nodes.get(focusTarget.id) ? focusTarget : null);
    }
  }

  // ---------- text editing helpers (used by both bars) ----------
  /** Where the user is writing: { el, id, start, end } — live while a bullet has focus, else the last known spot. */
  function ctx() {
    const el = document.activeElement;
    if (el && root.contains(el) && el.classList.contains('b-text') && el.dataset.id) {
      const r = getRange(el) || { start: Math.max(0, getCaret(el)), end: Math.max(0, getCaret(el)) };
      lastCtx = { el, id: el.dataset.id, start: r.start, end: r.end };
      return lastCtx;
    }
    if (lastCtx && S.nodes.get(lastCtx.id) && !NONTEXT.has(S.nodes.get(lastCtx.id).kind)) return lastCtx;
    return null;
  }
  /** Like ctx(), but creates an empty bullet at the end when nothing is being edited. */
  function ensureCtx() {
    const c = ctx();
    if (c) return c;
    const id = S.uid();
    S.putNode(id, { parent: docId, pos: S.posAfter(docId, undefined), text: '' });
    draw({ id, offset: 0 });
    return ctx() || { id, start: 0, end: 0 };
  }
  const textEl = (id) => root.querySelector(`.b-text[data-id="${id}"]`);
  function applyEdit(c, res) {
    const el = c.el?.isConnected ? c.el : textEl(c.id);
    if (!el) return;
    focused = c.id;
    S.putNode(c.id, { text: res.text });
    setLive(el, res.text);
    setRange(el, res.s, res.e);
    refreshFlags(c.id);
    lastCtx = { el, id: c.id, start: res.s, end: res.e };
    requestAnimationFrame(syncBar);
  }
  /** Selected text, or the word at the caret when nothing is selected. */
  function span(c) {
    const t = S.nodes.get(c.id)?.text || '';
    let { start, end } = c;
    if (start === end) [start, end] = wordNear(t, start);
    return { t, start, end };
  }
  function wrapAction(open, close = open) {
    const c = ctx(); if (!c) return;
    const { t, start, end } = span(c);
    applyEdit(c, toggleWrap(t, start, end, open, close));
  }
  function colorAction(type, key) {
    const c = ctx(); if (!c) return;
    const { t, start, end } = span(c);
    if (start === end) return;
    if (type === 'none') { let r = setColor(t, start, end, 'text', null); r = setColor(r.text, r.s, r.e, 'mark', null); applyEdit(c, r); return; }
    applyEdit(c, setColor(t, start, end, type, key));
  }
  function insertAt(c, str, back = 0) {
    const t = S.nodes.get(c.id)?.text || '';
    const s = Math.min(c.start, t.length), e = Math.min(c.end, t.length);
    const nt = t.slice(0, s) + str + t.slice(e);
    const p = s + str.length - back;
    applyEdit(c, { text: nt, s: p, e: p });
  }
  async function linkAction() {
    const c = ctx(); if (!c) return;
    const { t, start, end } = span(c);
    hideBar();
    const url = await promptBox(_t('Link einfügen'), 'https://', 'https://…');
    if (!url || !/^https?:\/\/\S+$/.test(url.trim())) { if (url) toast(_t('Bitte eine Adresse mit https:// angeben')); draw({ id: c.id, offset: c.end }); return; }
    const label = t.slice(start, end) || url.trim();
    const ins = `[${label}](${url.trim()})`;
    applyEdit({ id: c.id }, { text: t.slice(0, start) + ins + t.slice(end), s: start, e: start + ins.length });
  }
  function setKinds(ids, key, focusTarget) {
    S.tx(() => { for (const i of ids) { const n = S.nodes.get(i); if (n && !NONTEXT.has(n.kind)) S.putNode(i, kindPatch(key)); } });
    draw(focusTarget || null);
  }
  /** Run a text change that also makes the bullet a flashcard: these commands are the user asking for one. */
  function asCard(id, change) {
    const had = S.cardsOf(id).length;
    const now = S.tx(() => { change(); return makeCard(id); });
    refreshFlags(id);
    if (!had && now) toast(_t('Dieser Punkt ist jetzt eine Karteikarte'), { ms: 5000, action: { label: _t('In Stapel …'), run: () => moveCards([id], () => refreshFlags(id)) } });
  }
  /** Card separator: the selected text becomes the answer; without selection the separator goes to the caret / end. */
  function cardAction(sep) {
    const c = ensureCtx();
    const t = S.nodes.get(c.id)?.text || '';
    const has = /(^|\s)(>>>|>>|<<|<>|::|;;)(?=\s|$)/.exec(t);
    if (has) {
      const at = has.index + has[1].length;
      const nt = t.slice(0, at) + sep + t.slice(at + has[2].length);
      asCard(c.id, () => applyEdit(c, { text: nt, s: nt.length, e: nt.length }));
      return;
    }
    const pos = c.start !== c.end ? c.start : Math.min(c.start, t.length) || t.length;
    const left = t.slice(0, pos).replace(/\s+$/, ''), right = t.slice(pos).replace(/^\s+/, '');
    const nt = `${left} ${sep} ${right}`.replace(/^ /, '');
    const p = nt.length - right.length;
    asCard(c.id, () => applyEdit(c, { text: nt, s: right ? p : nt.length, e: nt.length }));
  }
  /** Hide the selected text: the bullet becomes a fill-in-the-blank card. */
  function clozeAction() { const c = ctx(); if (c) asCard(c.id, () => wrapAction('{{', '}}')); }

  // ---------- inserting blocks ----------
  /** Put a new block after the bullet in `c` (or turn that bullet into it when it is empty). */
  function insertBlock(c, patch) {
    const n = c && S.nodes.get(c.id);
    let id;
    S.tx(() => {
      if (n && !(n.text || '').trim() && (!n.kind || n.kind === 'text') && !S.childrenOf(n.id).length) { id = n.id; S.putNode(id, patch); }
      else {
        id = S.uid();
        const parent = n ? n.parent : docId;
        S.putNode(id, { parent, pos: S.posAfter(parent, n ? n.id : undefined), text: '', ...patch });
      }
    });
    return id;
  }
  async function insertImage(file, c) {
    try {
      const url = await uploadImage(file);
      const id = insertBlock(c, { kind: 'image', src: url, text: '', noCards: true });
      draw({ id, offset: 0 });
    } catch (err) { toast(_t('Bild konnte nicht gespeichert werden: ') + err.message, { error: true }); }
  }
  function pickImage(c) {
    const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp,image/svg+xml', style: { display: 'none' } });
    input.addEventListener('change', () => { if (input.files[0]) insertImage(input.files[0], c); input.remove(); });
    document.body.append(input);
    input.click();
  }
  function insertTable(c, rowsN, colsN) {
    const rows = Array.from({ length: rowsN }, () => Array.from({ length: colsN }, () => ''));
    const id = insertBlock(c, { kind: 'table', rows, text: '', noCards: true });
    draw({ id, cell: [0, 0] });
  }
  function insertDivider(c) {
    const id = insertBlock(c, { kind: 'divider', text: '' });
    const n = S.nodes.get(id);
    const nid = S.uid();
    S.putNode(nid, { parent: n.parent, pos: S.posAfter(n.parent, id), text: '' });
    draw({ id: nid, offset: 0 });
  }

  // ---------- tables ----------
  function drawTable(id, n) {
    const rows = n.rows?.length ? n.rows : [['', ''], ['', '']];
    const tbl = h('table', { class: 'b-table' });
    rows.forEach((r, ri) => {
      const tr = h('tr');
      r.forEach((v, ci) => {
        const cell = h(ri === 0 ? 'th' : 'td', { contenteditable: PLAIN, spellcheck: 'true', dataset: { r: ri, c: ci } });
        cell.textContent = v;
        cell.addEventListener('input', () => {
          const cur = (S.nodes.get(id)?.rows || rows).map((x) => [...x]);
          if (!cur[ri]) return;
          cur[ri][ci] = textOf(cell);
          S.putNode(id, { rows: cur, text: tableText(cur) }, { coalesce: 'type:' + id });
        });
        cell.addEventListener('keydown', (e) => cellKey(e, id, ri, ci));
        cell.addEventListener('contextmenu', (e) => { if (e.shiftKey) return; e.preventDefault(); e.stopPropagation(); tableMenu(e, id, ri, ci); });
        cell.addEventListener('focus', () => clearSelection());
        tr.append(cell);
      });
      tbl.append(tr);
    });
    return h('div', { class: 'b-table-wrap' }, tbl,
      h('button', { class: 'tb-add col', title: _t('Spalte anfügen'), tabindex: '-1', html: ti.plus, onclick: () => tableOp(id, 'colEnd', 0, rows[0].length - 1) }),
      h('button', { class: 'tb-add row', title: _t('Zeile anfügen'), tabindex: '-1', html: ti.plus, onclick: () => tableOp(id, 'rowEnd', rows.length - 1, 0) }));
  }
  function focusCell(id, r, c) {
    const cell = root.querySelector(`li[data-id="${id}"] > .b-row .b-table [data-r="${r}"][data-c="${c}"]`);
    if (cell) setCaret(cell, cell.textContent.length);
  }
  function cellKey(e, id, r, c) {
    const rows = S.nodes.get(id)?.rows || [];
    const R = rows.length, C = rows[0]?.length || 0;
    if (e.key === 'Tab') {
      e.preventDefault();
      let nr = r, nc = c + (e.shiftKey ? -1 : 1);
      if (nc >= C) { nc = 0; nr++; } else if (nc < 0) { nc = C - 1; nr--; }
      if (nr < 0) return;
      if (nr >= R) { tableOp(id, 'rowEnd', R - 1, 0); return; }
      focusCell(id, nr, nc);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (r + 1 >= R) tableOp(id, 'rowEnd', r, c); else focusCell(id, r + 1, c);
    } else if (e.key === 'Escape') {
      e.preventDefault(); e.target.blur(); selectIds([id]); root.focus({ preventScroll: true });
    } else handleUndoKeys(e, { id, cell: [r, c] });
  }
  function tableOp(id, op, r, c) {
    const n = S.nodes.get(id);
    if (!n) return;
    const rows = (n.rows || []).map((x) => [...x]);
    const C = rows[0]?.length || 1;
    const empty = () => Array.from({ length: C }, () => '');
    let fr = r, fc = c;
    if (op === 'rowAbove') rows.splice(r, 0, empty());
    else if (op === 'rowBelow' || op === 'rowEnd') { rows.splice(r + 1, 0, empty()); fr = r + 1; fc = op === 'rowEnd' ? 0 : c; }
    else if (op === 'colLeft') rows.forEach((x) => x.splice(c, 0, ''));
    else if (op === 'colRight' || op === 'colEnd') { rows.forEach((x) => x.splice(c + 1, 0, '')); fc = c + 1; }
    else if (op === 'delRow') { rows.splice(r, 1); fr = Math.min(r, rows.length - 1); }
    else if (op === 'delCol') { rows.forEach((x) => x.splice(c, 1)); fc = Math.min(c, C - 2); }
    if (!rows.length || !rows[0].length) { S.deleteNode(id); draw(); return; }
    S.putNode(id, { rows, text: tableText(rows) });
    draw({ id, cell: [Math.max(0, fr), Math.max(0, fc)] });
  }
  function tableMenu(e, id, r, c) {
    menu(e.clientX, e.clientY, [
      { label: _t('Zeile darüber einfügen'), icon: ti.plus, run: () => tableOp(id, 'rowAbove', r, c) },
      { label: _t('Zeile darunter einfügen'), icon: ti.plus, run: () => tableOp(id, 'rowBelow', r, c) },
      { label: _t('Spalte links einfügen'), icon: ti.plus, run: () => tableOp(id, 'colLeft', r, c) },
      { label: _t('Spalte rechts einfügen'), icon: ti.plus, run: () => tableOp(id, 'colRight', r, c) },
      '-',
      { label: _t('Zeile löschen'), icon: ti.trash, run: () => tableOp(id, 'delRow', r, c) },
      { label: _t('Spalte löschen'), icon: ti.trash, run: () => tableOp(id, 'delCol', r, c) },
      { label: _t('Tabelle löschen'), icon: ti.trash, danger: true, run: () => { S.deleteNode(id); draw(); undoToast(_t('Tabelle gelöscht'), draw); } },
    ]);
  }

  // ---------- structure ----------
  function prevSibling(id) { const n = S.nodes.get(id); const sib = S.childrenOf(n.parent); const i = sib.indexOf(id); return i > 0 ? sib[i - 1] : null; }
  function indent(id) {
    const prev = prevSibling(id);
    if (!prev || ['board', 'divider'].includes(S.nodes.get(prev)?.kind)) return;
    collapsed.delete(prev);
    S.putNode(id, { parent: prev, pos: S.posAfter(prev, undefined) });
  }
  function outdent(id) {
    const n = S.nodes.get(id);
    if (!n.parent || n.parent === docId) return;
    const parent = S.nodes.get(n.parent);
    S.tx(() => {
      // following siblings become children of the outdented bullet (keeps reading order)
      const sib = S.childrenOf(n.parent);
      const after = sib.slice(sib.indexOf(id) + 1);
      let last = S.childrenOf(id).at(-1);
      for (const s of after) { S.putNode(s, { parent: id, pos: S.posAfter(id, last ?? undefined) }); last = s; }
      S.putNode(id, { parent: parent.parent, pos: S.posAfter(parent.parent, parent.id), ...(parent.private ? { private: true } : {}) });
    });
  }
  function moveAmongSiblings(id, dir) {
    const n = S.nodes.get(id);
    const sib = S.childrenOf(n.parent);
    const i = sib.indexOf(id), j = i + dir;
    if (j < 0 || j >= sib.length) return;
    const other = S.nodes.get(sib[j]);
    S.tx(() => { const p = other.pos; S.putNode(other.id, { pos: n.pos }); S.putNode(id, { pos: p }); });
  }
  function toggleCollapse(id, focusTarget) {
    if (collapsed.has(id)) collapsed.delete(id); else collapsed.add(id);
    saveCollapsed();
    draw(focusTarget || null);
  }
  function visibleOrder() {
    const out = [docId];
    const walk = (pid) => { for (const k of S.childrenOf(pid)) { out.push(k); if (!collapsed.has(k)) walk(k); } };
    walk(docId);
    return out;
  }
  function prevVisible(id) { const o = visibleOrder(); const i = o.indexOf(id); return i > 0 ? o[i - 1] : null; }
  const hasText = (x) => x === docId || !NONTEXT.has(S.nodes.get(x)?.kind);
  function prevText(id) { const o = visibleOrder(); for (let i = o.indexOf(id) - 1; i >= 0; i--) if (hasText(o[i])) return o[i]; return null; }
  function nextText(id) { const o = visibleOrder(); const i0 = o.indexOf(id); if (i0 < 0) return null; for (let i = i0 + 1; i < o.length; i++) if (hasText(o[i])) return o[i]; return null; }
  function onFirstLine(el) {
    const sel = getSelection(); if (!sel.rangeCount) return true;
    const r = sel.getRangeAt(0).getClientRects()[0]; if (!r) return true;
    return r.top - el.getBoundingClientRect().top < 18;
  }
  function onLastLine(el) {
    const sel = getSelection(); if (!sel.rangeCount) return true;
    const r = sel.getRangeAt(0).getClientRects()[0]; if (!r) return true;
    return el.getBoundingClientRect().bottom - r.bottom < 18;
  }
  function focusNode(id, offset, end) {
    const el = textEl(id);
    if (!el) return;
    focused = id;
    const n = S.nodes.get(id);
    setLive(el, n?.text || '');
    if (end != null) setRange(el, offset, end); else setCaret(el, offset ?? el.textContent.length);
    el.scrollIntoView({ block: 'nearest' });
  }

  // ---------- drag & drop ----------
  function startDrag(e, id) {
    const ids = selected.has(id) ? topSelected() : [id];
    e.dataTransfer.setData(DT_NODE, id);
    e.dataTransfer.setData(DT_NODES, JSON.stringify(ids));
    e.dataTransfer.setData('text/plain', ids.map((i) => S.nodes.get(i)?.text || '').join('\n'));
    e.dataTransfer.effectAllowed = 'copyMove';
    const row = e.currentTarget.closest('.b-row');
    if (row) e.dataTransfer.setDragImage(row, 20, 14);
    root.classList.add('dragging');
  }
  function wireDrop(row, id) {
    const zone = (e) => {
      const r = row.getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) return 'before';
      return e.clientX > r.left + 70 && !NONTEXT.has(S.nodes.get(id)?.kind) ? 'inside' : 'after';
    };
    const clear = () => row.classList.remove('drop-inside', 'drop-before', 'drop-after');
    row.addEventListener('dragover', (e) => {
      if (!e.dataTransfer.types.includes(DT_NODE)) return;
      e.preventDefault();
      const z = zone(e);
      clear();
      row.classList.add('drop-' + z);
    });
    row.addEventListener('dragleave', clear);
    row.addEventListener('drop', (e) => {
      const z = zone(e);
      clear();
      root.classList.remove('dragging');
      let list;
      try { list = JSON.parse(e.dataTransfer.getData(DT_NODES) || 'null'); } catch { list = null; }
      if (!Array.isArray(list)) list = [e.dataTransfer.getData(DT_NODE)];
      const srcs = list.filter((s) => s && S.nodes.get(s) && s !== id && !KB.isUnder(id, s) && !KB.isFolder(S.nodes.get(s)));
      if (!srcs.length) return;
      e.preventDefault();
      moveBlocks(srcs, id, z);
    });
  }
  /** Move bullets `srcs` (reading order) before / after / into bullet `id`. */
  function moveBlocks(srcs, id, z) {
    const target = S.nodes.get(id);
    if (!target) return;
    S.tx(() => {
      if (z === 'inside') for (const s of srcs) S.putNode(s, { parent: id, pos: S.posAfter(id, undefined) });
      else if (z === 'before') for (const s of srcs) S.putNode(s, { parent: target.parent, pos: S.posAfter(target.parent, prevSibling(id)) });
      else { let after = id; for (const s of srcs) { S.putNode(s, { parent: target.parent, pos: S.posAfter(target.parent, after) }); after = s; } }
    });
    if (z === 'inside' && collapsed.delete(id)) saveCollapsed();
    draw();
    paintSelection();
  }
  const onDragEnd = () => root.classList.remove('dragging');
  document.addEventListener('dragend', onDragEnd);

  // ---------- block selection ----------
  function paintSelection() { for (const li of root.querySelectorAll('li[data-id]')) li.classList.toggle('b-sel', selected.has(li.dataset.id)); }
  function selectIds(ids) { selected = new Set(ids); paintSelection(); }
  function clearSelection() { if (!selected.size) return; selected = new Set(); paintSelection(); }
  /** Selected bullets in reading order, without those inside another selected bullet. */
  function topSelected() {
    return visibleOrder().filter((x) => selected.has(x) && !S.ancestors(x).some((a) => selected.has(a.id)));
  }
  function rangeBetween(a, b) {
    const o = visibleOrder().filter((x) => x !== docId);
    const i = o.indexOf(a), j = o.indexOf(b);
    if (i < 0 || j < 0) return [b];
    return o.slice(Math.min(i, j), Math.max(i, j) + 1);
  }
  function outline(ids) {
    const lines = [];
    const walk = (id, d) => {
      const n = S.nodes.get(id);
      if (!n) return;
      const pre = n.kind === 'heading' ? '#'.repeat(n.level || 2) + ' ' : n.kind === 'num' ? '1. ' : n.kind === 'todo' ? (n.done ? '- [x] ' : '- [ ] ') : n.kind === 'quote' ? '> '
        : !n.marker || n.marker === 'none' ? '' : '- ';
      lines.push('  '.repeat(d) + pre + (n.kind === 'board' ? KB.titleOf(id) : (n.text || '')).replace(/\n/g, ' '));
      for (const k of S.childrenOf(id)) walk(k, d + 1);
    };
    for (const id of ids) walk(id, 0);
    return lines.join('\n');
  }
  function remember(ids) { const text = outline(ids); clip = { text, tree: ids.map((id) => snapshot(id, true)).filter(Boolean) }; return text; }
  async function copyBlocks(ids, cut) {
    try { await navigator.clipboard.writeText(remember(ids)); } catch { toast(_t('Kopieren nicht möglich'), { error: true }); return; }
    if (cut) deleteBlocks(ids, _t('Ausgeschnitten'));
    else toast(ids.length > 1 ? _T`${ids.length} Punkte kopiert` : _t('Kopiert'));
  }
  function deleteBlocks(ids, label = _t('Gelöscht')) {
    if (!ids.length) return;
    S.tx(() => { for (const id of ids) if (S.nodes.get(id)) S.deleteNode(id); });
    selected = new Set();
    draw();
    undoToast(ids.length > 1 ? _T`${label}: ${ids.length} Punkte` : label, draw);
  }
  /** Replace the selected blocks with a pasted tree. */
  function replaceBlocks(tree) {
    const ids = topSelected();
    if (!ids.length || !tree.length) return;
    const first = S.nodes.get(ids[0]);
    let fresh = [];
    S.tx(() => {
      fresh = insertTree(tree, first.parent, prevSibling(ids[0]));
      for (const i of ids) if (S.nodes.get(i)) S.deleteNode(i);
    });
    selected = new Set(fresh);
    draw();
    root.focus({ preventScroll: true });
    undoToast(tn('{n} Punkt ersetzt', '{n} Punkte ersetzt', ids.length), draw);
  }
  async function readClipboard() {
    try { return await navigator.clipboard.readText(); } catch { toast(_t('Zugriff auf die Zwischenablage nicht erlaubt – bitte Strg+V verwenden')); return null; }
  }
  /** "Einfügen" from a menu: replaces the selected text (or the selected blocks). */
  async function pasteFromMenu(blocks) {
    const c = blocks ? null : ctx();
    const text = await readClipboard();
    if (!text) return;
    if (blocks) { replaceBlocks(treeFor(text)); return; }
    if (!c) return;
    const own = isBlocks(text, !S.nodes.get(c.id)?.text);
    if (!text.includes('\n') && !own) insertAt(c, text);
    else pasteTree(c.id, c.start, c.end, treeFor(text));
  }
  function moveBlocksTo(ids) {
    app.pickNode((target) => {
      if (!target || ids.some((s) => s === target || KB.isUnder(target, s))) { toast(_t('Ein Punkt kann nicht in sich selbst verschoben werden')); return; }
      S.tx(() => { for (const s of ids) S.putNode(s, { parent: target, pos: S.posAfter(target, undefined), folder: null }); });
      selected = new Set();
      draw();
      toast(_T`Verschoben nach „${KB.titleOf(target)}"`, { action: { label: _t('Öffnen'), run: () => app.open(S.docOf(target).id, { focus: target }) } });
    });
  }
  function blockMenu(x, y) {
    const ids = topSelected();
    if (!ids.length) return;
    menu(x, y, [
      { section: tn('{n} Punkt ausgewählt', '{n} Punkte ausgewählt', ids.length) },
      { label: _t('Kopieren'), icon: ti.copy, kbd: _t('Strg C'), run: () => copyBlocks(ids) },
      { label: _t('Ausschneiden'), icon: ti.copy, kbd: _t('Strg X'), run: () => copyBlocks(ids, true) },
      { label: _t('Einfügen (ersetzt Auswahl)'), icon: ti.copy, kbd: _t('Strg V'), run: () => pasteFromMenu(true) },
      { label: _t('Verschieben nach …'), icon: ti.move, run: () => moveBlocksTo(ids) },
      { label: _t('Einrücken'), icon: ti.indent, kbd: 'Tab', run: () => { S.tx(() => ids.forEach(indent)); draw(); paintSelection(); } },
      { label: _t('Ausrücken'), icon: ti.outdent, kbd: '⇧ Tab', run: () => { S.tx(() => [...ids].reverse().forEach(outdent)); draw(); paintSelection(); } },
      { section: _t('Umwandeln in') },
      ...KINDS.map(([k, label, icon]) => ({ label: _t(label), icon, run: () => { setKinds(ids, k); paintSelection(); } })),
      ...markerItems(ids),
      { label: _t('Einklappen'), icon: ti.fold, run: () => { for (const i of ids) if (S.childrenOf(i).length) collapsed.add(i); saveCollapsed(); draw(); paintSelection(); } },
      { label: _t('Ausklappen'), icon: ti.fold, run: () => { for (const i of ids) collapsed.delete(i); saveCollapsed(); draw(); paintSelection(); } },
      '-',
      { label: _t('Löschen'), icon: ti.trash, danger: true, kbd: _t('Entf'), run: () => deleteBlocks(ids) },
    ]);
  }
  root.addEventListener('keydown', (e) => {
    if (e.target !== root || !selected.size) return;
    const mod = e.ctrlKey || e.metaKey;
    const ids = topSelected();
    const k = e.key.toLowerCase();
    if (e.key === 'Escape') { e.preventDefault(); clearSelection(); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); deleteBlocks(ids); }
    else if (mod && k === 'a') { e.preventDefault(); selectIds(visibleOrder().filter((x) => x !== docId)); }
    else if (e.key === 'Tab') { e.preventDefault(); S.tx(() => (e.shiftKey ? [...ids].reverse().forEach(outdent) : ids.forEach(indent))); draw(); paintSelection(); }
    else if (e.key === 'Enter') { e.preventDefault(); const first = ids.find(hasText); clearSelection(); if (first) focusNode(first); }
    else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && (e.altKey || (mod && e.shiftKey))) {
      e.preventDefault();
      const dir = e.key === 'ArrowUp' ? -1 : 1;
      S.tx(() => (dir < 0 ? ids : [...ids].reverse()).forEach((id) => moveAmongSiblings(id, dir)));
      draw(); paintSelection();
    } else handleUndoKeys(e);
  });
  const blocksActive = () => !destroyed && selected.size && document.activeElement === root;
  const onCopyEvt = (e) => {
    if (!blocksActive()) return;
    const ids = topSelected();
    e.preventDefault();
    e.clipboardData.setData('text/plain', remember(ids));
    if (e.type === 'cut') deleteBlocks(ids, _t('Ausgeschnitten'));
    else toast(ids.length > 1 ? _T`${ids.length} Punkte kopiert` : _t('Kopiert'));
  };
  const onPasteEvt = (e) => {
    if (!blocksActive()) return;
    const text = e.clipboardData.getData('text/plain');
    if (!text.trim()) return;
    e.preventDefault();
    replaceBlocks(treeFor(text));
  };
  document.addEventListener('copy', onCopyEvt);
  document.addEventListener('cut', onCopyEvt);
  document.addEventListener('paste', onPasteEvt);
  root.addEventListener('contextmenu', (e) => {
    const li = e.target.closest('li[data-id]');
    if (e.target.closest('.b-text, td, th') || !li || !selected.has(li.dataset.id)) return;
    e.preventDefault();
    blockMenu(e.clientX, e.clientY);
  });

  // Rubber band on empty space; dragging from one bullet's text into another switches to block selection.
  let band = null, press = null, grab = null;
  const inSelection = (li) => { for (let x = li; x && root.contains(x); x = x.parentElement?.closest('li[data-id]')) if (selected.has(x.dataset.id)) return true; return false; };
  const onViewDown = (e) => {
    if (e.button !== 0 || !view.contains(e.target)) return;
    const t = e.target;
    const li = t.closest('li[data-id]');
    if (t.closest('.b-handle') && li && selected.has(li.dataset.id)) return; // dragging the selection
    // press on a selected block: hold and drag moves the whole selection; a plain click edits the text again
    if (li && selected.size && inSelection(li) && !e.shiftKey && !t.closest('button, a, input, .b-check')) {
      e.preventDefault();
      grab = { x: e.clientX, y: e.clientY, ids: topSelected(), text: t.closest('.b-text'), moving: false, ghost: null, row: null, zone: null };
      return;
    }
    if (e.shiftKey && li && selected.size && !t.closest('.b-text')) { e.preventDefault(); selectIds(rangeBetween(topSelected()[0], li.dataset.id)); return; }
    if (t.closest('.b-text, .doc-title, td, th, button, a, input, img, .doc-hint, .doc-tail, .backlinks, .b-media')) {
      press = { from: t.closest('.b-text')?.dataset.id || null, block: false };
      if (!t.closest('.b-handle')) clearSelection();
      return;
    }
    clearSelection();
    hideBar();
    e.preventDefault();
    if (document.activeElement && root.contains(document.activeElement)) document.activeElement.blur();
    band = { x: e.clientX, y: e.clientY + view.scrollTop, el: null };
  };
  const clearDropMarks = () => { for (const r of root.querySelectorAll('.drop-before, .drop-after, .drop-inside')) r.classList.remove('drop-before', 'drop-after', 'drop-inside'); };
  /** Row under the pointer that the selection may be dropped on, with zone. */
  function dropTarget(x, y) {
    let row = document.elementFromPoint(x, y)?.closest?.('.b-row');
    if (!row || !root.contains(row)) {
      // between or beside rows: take the nearest row by height
      let best = null, dist = Infinity;
      for (const r of root.querySelectorAll('li[data-id] > .b-row')) {
        const b = r.getBoundingClientRect();
        const d = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0;
        if (d < dist) { dist = d; best = r; }
      }
      row = best;
    }
    const li = row?.parentElement;
    if (!li?.dataset.id || inSelection(li)) return null;
    const b = row.getBoundingClientRect();
    const id = li.dataset.id;
    const zone = y < b.top + b.height / 2 ? 'before' : x > b.left + 70 && !NONTEXT.has(S.nodes.get(id)?.kind) && y <= b.bottom ? 'inside' : 'after';
    return { row, id, zone };
  }
  const onMove = (e) => {
    if (grab) {
      if (!grab.moving) {
        if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 5) return;
        grab.moving = true;
        const first = (S.nodes.get(grab.ids[0])?.text || KB.titleOf(grab.ids[0]) || '').replace(/\s+/g, ' ').slice(0, 60);
        grab.ghost = h('div', { class: 'drag-ghost' }, h('span', { class: 'n' }, String(grab.ids.length)), first || (grab.ids.length === 1 ? _t('Punkt') : _t('mehrere Punkte')));
        document.body.append(grab.ghost);
        document.body.classList.add('moving-blocks');
        hideBar();
      }
      grab.ghost.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 10}px)`;
      clearDropMarks();
      const tgt = dropTarget(e.clientX, e.clientY);
      grab.target = tgt;
      if (tgt) tgt.row.classList.add('drop-' + tgt.zone);
      const vr = view.getBoundingClientRect();
      if (e.clientY > vr.bottom - 40) view.scrollTop += 14; else if (e.clientY < vr.top + 40) view.scrollTop -= 14;
      return;
    }
    if (band) {
      const sy = band.y - view.scrollTop;
      if (!band.el) {
        if (Math.hypot(e.clientX - band.x, e.clientY - sy) < 5) return;
        band.el = h('div', { class: 'marquee' });
        document.body.append(band.el);
      }
      const x1 = Math.min(band.x, e.clientX), x2 = Math.max(band.x, e.clientX), y1 = Math.min(sy, e.clientY), y2 = Math.max(sy, e.clientY);
      Object.assign(band.el.style, { left: x1 + 'px', top: y1 + 'px', width: (x2 - x1) + 'px', height: (y2 - y1) + 'px' });
      const ids = [];
      for (const row of root.querySelectorAll('li[data-id] > .b-row')) {
        const r = row.getBoundingClientRect();
        if (r.right > x1 && r.left < x2 && r.bottom > y1 && r.top < y2) ids.push(row.parentElement.dataset.id);
      }
      selectIds(ids);
      const vr = view.getBoundingClientRect();
      if (e.clientY > vr.bottom - 40) view.scrollTop += 14; else if (e.clientY < vr.top + 40) view.scrollTop -= 14;
    } else if (press && press.from && e.buttons === 1) {
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('li[data-id]');
      if (!over || !root.contains(over)) return;
      const oid = over.dataset.id;
      if (oid !== press.from) press.block = true;
      if (press.block) {
        getSelection().removeAllRanges();
        if (document.activeElement && root.contains(document.activeElement) && document.activeElement !== root) document.activeElement.blur();
        hideBar();
        selectIds(rangeBetween(press.from, oid));
      }
    }
  };
  function endGrab(drop) {
    const g = grab;
    grab = null;
    clearDropMarks();
    g.ghost?.remove();
    document.body.classList.remove('moving-blocks');
    if (!g.moving) {
      // just a click: leave block selection and put the caret where the user clicked
      clearSelection();
      if (g.text) {
        g.text.focus();
        const p = document.caretPositionFromPoint?.(g.x, g.y);
        const r = p ? (() => { const x = document.createRange(); x.setStart(p.offsetNode, p.offset); return x; })() : document.caretRangeFromPoint?.(g.x, g.y);
        if (r && g.text.contains(r.startContainer)) { r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); }
      }
      return;
    }
    if (drop && g.target) {
      const srcs = g.ids.filter((s) => s !== g.target.id && !KB.isUnder(g.target.id, s));
      if (srcs.length) { moveBlocks(srcs, g.target.id, g.target.zone); selectIds(srcs); }
    }
    root.focus({ preventScroll: true });
  }
  const onGrabKey = (e) => { if (grab && e.key === 'Escape') { e.preventDefault(); endGrab(false); } };
  document.addEventListener('keydown', onGrabKey, true);
  const onUp = () => {
    if (grab) { endGrab(true); return; }
    if (band) { band.el?.remove(); if (selected.size) root.focus({ preventScroll: true }); band = null; }
    if (press?.block) root.focus({ preventScroll: true });
    press = null;
  };
  view.addEventListener('pointerdown', onViewDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);

  // ---------- menus ----------
  function setMarker(ids, m, focusTarget) {
    S.tx(() => {
      for (const i of ids) {
        const n = S.nodes.get(i);
        if (!n || NONTEXT.has(n.kind)) continue;
        S.putNode(i, { marker: m === 'none' ? null : m, ...(n.kind === 'num' || n.kind === 'todo' ? { kind: 'text' } : {}) });
      }
    });
    draw(focusTarget || null);
    paintSelection();
  }
  /** Grid of bullet characters plus "own character". */
  function markerItems(ids, focusTarget) {
    const cm = S.nodes.get(ids[0])?.marker;
    const cur = cm && cm !== 'none' ? cm : 'none';
    const plain = { label: _t('Ohne Zeichen (nur Text)'), icon: ti.text, on: ids.length === 1 && cur === 'none', run: () => setMarker(ids, 'none', focusTarget) };
    const grid = h('div', { class: 'mgrid' }, ...MARKERS.map((m) => {
      const b = h('button', { class: 'mg' + (ids.length === 1 && m === cur ? ' on' : ''), title: m === '•' ? _t('Punkt (Standard)') : m }, m);
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => { closeMenu(); setMarker(ids, m, focusTarget); });
      return b;
    }));
    return [{ section: _t('Aufzählungszeichen') }, { el: grid }, plain,
      { label: _t('Eigenes Zeichen …'), icon: ti.text, run: async () => {
        const v = await promptBox(_t('Eigenes Aufzählungszeichen'), MARKERS.includes(cur) || cur === 'none' ? '' : cur, _t('z. B. ✱, ➜, 🔹 oder a)'));
        if (v && v.trim()) setMarker(ids, [...v.trim()].slice(0, 3).join(''), focusTarget);
        else if (focusTarget) draw(focusTarget);
      } }];
  }
  function kindItems(ids, focusTarget, only) {
    const cur = kindKey(S.nodes.get(ids[0]));
    const out = [];
    for (const [k, label, icon] of KINDS.map(([k, de, icon]) => [k, _t(de), icon])) {
      if (only && !only.includes(k)) continue;
      if (KIND_SECTIONS[k] && !only) out.push({ section: _t(KIND_SECTIONS[k]) });
      if (k === 'num' && !only) {
        const bn = S.nodes.get(ids[0]);
        out.push({ label: _t('Aufzählung'), icon: ti.bulletList, kbd: '*', on: ids.length === 1 && cur === 'text' && bn?.marker && bn.marker !== 'none', run: () => setMarker(ids, '•', focusTarget) });
      }
      out.push({ label, icon, on: ids.length === 1 && k === cur, run: () => setKinds(ids, k, focusTarget) });
      if (k === 'todo' && !only) out.push(...markerItems(ids, focusTarget));
    }
    const id = ids[0];
    if (!only && ids.length === 1 && S.childrenOf(id).length) {
      out.push('-', { label: collapsed.has(id) ? _t('Ausklappen') : _t('Einklappen'), icon: ti.fold, kbd: _t('Strg ↵'), run: () => toggleCollapse(id, focusTarget) });
    }
    return out;
  }
  function cardItems() {
    const c = ctx();
    const n = c && S.nodes.get(c.id);
    return [
      { section: _t('Karteikarte aus diesem Punkt') },
      { label: _t('Vorwärts'), icon: ti.card, kbd: '>>', run: () => cardAction('>>') },
      { label: _t('Rückwärts'), icon: ti.card, kbd: '<<', run: () => cardAction('<<') },
      { label: _t('Beidseitig'), icon: ti.card, kbd: '<>', run: () => cardAction('<>') },
      { label: _t('Begriff & Definition'), icon: ti.card, kbd: '::', run: () => cardAction('::') },
      { label: _t('Lückentext aus Auswahl'), icon: ti.cloze, kbd: '{{ }}', run: clozeAction },
      '-',
      { label: _t('KI: Karteikarten erzeugen'), icon: ti.aiCards, run: () => app.aiCards({ nodeId: c?.id || docId }) },
      ...(n ? noteCardItems(n.id, () => refreshFlags(n.id), ti.card) : []),
    ];
  }
  function colorGrid() {
    const grid = (type) => h('div', { class: 'cgrid' }, ...COLORS.map(([k, de]) => [k, _t(de)]).map(([k, name]) => {
      const b = h('button', { class: 'cg ' + (type === 'mark' ? 'hl-' : 'tcs-') + k, title: name }, type === 'mark' ? '' : 'A');
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('click', () => { closeMenu(); colorAction(type, k); });
      return b;
    }));
    return [{ section: _t('Textfarbe') }, { el: grid('text') }, { section: _t('Hervorhebung') }, { el: grid('mark') }, '-',
      { label: _t('Farbe entfernen'), icon: ti.clear, run: () => colorAction('none') }];
  }
  function selectionText() { const c = ctx(); if (!c) return ''; const t = S.nodes.get(c.id)?.text || ''; return t.slice(c.start, c.end); }
  function moreItems() {
    const c = ctx();
    const id = c?.id;
    return [
      { section: _t('Bearbeiten') },
      { label: _t('Ausschneiden'), icon: ti.cut, kbd: _t('Strg X'), run: () => document.execCommand('cut') },
      { label: _t('Kopieren'), icon: ti.copy, kbd: _t('Strg C'), run: () => document.execCommand('copy') },
      { label: _t('Einfügen'), icon: ti.paste, kbd: _t('Strg V'), run: () => pasteFromMenu(false) },
      { section: _t('Ausgewählten Text umwandeln') },
      { label: _t('Hochgestellt'), icon: ti.sup, kbd: '^^', run: () => wrapAction('^^') },
      { label: _t('Tiefgestellt'), icon: ti.sub, kbd: ',,', run: () => wrapAction(',,') },
      { label: _t('Durchgestrichen'), icon: ti.strike, kbd: _t('Strg ⇧ X'), run: () => wrapAction('~~') },
      { label: _t('Referenz'), icon: ti.ref, kbd: '[[', run: () => {
        const cc = ctx(); if (!cc) return;
        if (cc.start === cc.end) { insertAt(cc, '[['); updatePopup(textEl(cc.id), cc.id); } else wrapAction('[[', ']]');
      } },
      { label: _t('Tag'), icon: ti.tag, kbd: '#', run: () => {
        const cc = ctx(); if (!cc) return;
        const { t, start, end } = span(cc);
        const word = t.slice(start, end).trim().replace(/\s+/g, '-');
        const ins = '#' + word;
        applyEdit(cc, { text: t.slice(0, start) + ins + t.slice(end), s: start + ins.length, e: start + ins.length });
      } },
      { label: _t('Formatierung entfernen'), icon: ti.clear, run: () => { const cc = ctx(); if (!cc) return; const { t, start, end } = span(cc); applyEdit(cc, clearFormat(t, start, end)); } },
      { section: _t('Andere Optionen') },
      { label: _t('Suchen'), icon: ti.search, run: () => { const q = selectionText() || S.nodes.get(id)?.text || ''; hideBar(); app.search(q.trim()); } },
      { label: _t('KI: Umschreiben'), icon: ti.sparkle, run: () => {
        const sel = selectionText();
        hideBar();
        app.tutor.ask(() => { const text = sel ? AV.passage(id, sel) : AV.noteText(id); return text && (sel ? `${pick('Formuliere diesen Textausschnitt klarer und verständlicher um (gleiche Sprache, gleiche Bedeutung):', 'Rewrite this passage so it is clearer and easier to understand (same language, same meaning):')}\n\n${text}` : `${pick('Formuliere diese Notiz klarer und verständlicher um:', 'Rewrite this note so it is clearer and easier to understand:')}\n\n${text}`); });
      } },
      { label: _t('Punkt kopieren'), icon: ti.copy, run: () => copyBlocks([id]) },
      { label: _t('Punkt verschieben …'), icon: ti.move, run: () => moveBlocksTo([id]) },
      { label: _t('Punkt löschen'), icon: ti.trash, danger: true, run: () => { hideBar(); deleteBlocks([id]); } },
    ];
  }
  function bulletMenu(e, id) {
    const n = S.nodes.get(id);
    const r = e.currentTarget.getBoundingClientRect();
    const textual = !NONTEXT.has(n.kind);
    menu(r.left, r.bottom + 4, [
      textual ? { label: _t('Umwandeln in …'), icon: ti.text, run: () => menu(r.left, r.bottom + 4, kindItems([id], { id })) } : null,
      S.childrenOf(id).length ? { label: collapsed.has(id) ? _t('Ausklappen') : _t('Einklappen'), icon: ti.fold, kbd: _t('Strg ↵'), run: () => toggleCollapse(id) } : null,
      { label: _t('Kopieren'), icon: ti.copy, run: () => copyBlocks([id]) },
      { label: _t('Verschieben nach …'), icon: ti.move, run: () => moveBlocksTo([id]) },
      '-',
      { label: _t('Auf ein Canvas legen …'), icon: ti.canvas, run: () => app.placeOnBoard(id) },
      { label: _t('KI: Karteikarten erzeugen'), icon: ti.aiCards, run: () => app.aiCards({ nodeId: id }) },
      { label: _t('KI: Erklären'), icon: ti.sparkle, run: () => app.tutor.ask(() => { const text = AV.noteText(id); return text && `${pick('Erkläre mir diese Notiz verständlich, mit Beispiel:', 'Explain this note to me in simple words, with an example:')}\n\n${text}`; }) },
      { label: n.private ? _t('Privat aufheben') : _t('Privat (nie an KI senden)'), icon: ti.lock, run: () => { S.putNode(id, { private: !n.private }); draw(); } },
      ...(textual ? noteCardItems(id, () => refreshFlags(id), ti.card) : []),
      '-',
      { label: _t('Löschen'), icon: ti.trash, danger: true, run: () => deleteBlocks([id]) },
    ]);
  }
  /** Open a menu right below (or above) a bar button, keeping the text selection. */
  function dropdown(btn, items, above = false) {
    const r = btn.getBoundingClientRect();
    const m = menu(r.left, r.bottom + 6, items, { keepFocus: true });
    if (above) m.style.top = Math.max(8, r.top - m.offsetHeight - 6) + 'px';
    return m;
  }

  // ---------- floating format bar ----------
  const fbar = h('div', { class: 'fbar', hidden: true, role: 'toolbar', 'aria-label': _t('Textformat') });
  let barPinned = false;
  const fbtn = (html, title, run, cls = '') => {
    const b = h('button', { class: 'fb-btn ' + cls, title, html });
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => run(b, e));
    return b;
  };
  const fsep = () => h('span', { class: 'fb-sep' });
  const kindBtn = fbtn('', _t('Blocktyp ändern'), (b) => { const c = ctx(); if (c) dropdown(b, kindItems([c.id], { id: c.id, offset: c.start, end: c.end })); }, 'kind');
  fbar.append(
    kindBtn, fsep(),
    fbtn(ti.aiCards + _t('<span>KI-Karten</span>'), _t('Karteikarten mit KI aus diesem Punkt'), () => { const c = ctx(); hideBar(); app.aiCards({ nodeId: c?.id || docId }); }, 'wide'),
    fsep(),
    fbtn(ti.link, _t('Link einfügen'), () => linkAction()),
    fbtn(ti.cloze, _t('Lückentext {{ }}'), clozeAction),
    fsep(),
    fbtn(ti.bold, _t('Fett (Strg+B)'), () => wrapAction('**')),
    fbtn(ti.italic, _t('Kursiv (Strg+I)'), () => wrapAction('*')),
    fbtn(ti.underline, _t('Unterstrichen (Strg+U)'), () => wrapAction('__')),
    fbtn(ti.code, _t('Code (Strg+E)'), () => wrapAction('`')),
    fbtn(ti.math, _t('Formel $…$ (Strg+⇧+M)'), () => wrapAction('$')),
    fbtn(ti.color + ti.chev, _t('Farbe'), (b) => dropdown(b, colorGrid()), 'drop'),
    fsep(),
    fbtn(ti.card + ti.chev, _t('Karteikarte'), (b) => dropdown(b, cardItems()), 'drop'),
    fbtn(ti.more, _t('Mehr'), (b) => dropdown(b, moreItems())),
  );
  document.body.append(fbar);

  function hideBar() { fbar.hidden = true; barPinned = false; }
  function showBar(opts = {}) {
    const c = ctx();
    if (!c) return;
    if (opts.pinned) barPinned = true;
    const n = S.nodes.get(c.id);
    const k = (KINDS.find(([key]) => key === kindKey(n)) || KINDS[0]).map((x, i) => (i === 1 ? _t(x) : x));
    kindBtn.innerHTML = `<span>${k[1]}</span>${ti.chev}`;
    fbar.hidden = false;
    const sel = getSelection();
    let rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    if (!rect || (!rect.width && !rect.height)) rect = c.el.getBoundingClientRect();
    const bw = fbar.offsetWidth, bh = fbar.offsetHeight;
    const cx = opts.x ?? rect.left + rect.width / 2;
    let top = rect.top - bh - 10;
    if (top < 56) top = rect.bottom + 10;
    fbar.style.left = Math.max(8, Math.min(innerWidth - bw - 8, cx - bw / 2)) + 'px';
    fbar.style.top = top + 'px';
  }
  function syncBar() {
    if (destroyed) return;
    const el = document.activeElement;
    const inText = el && root.contains(el) && el.classList.contains('b-text');
    if (!inText) { if (!document.querySelector('.menu') || !barPinned) hideBar(); return; }
    const sel = getSelection();
    if ((!sel.rangeCount || sel.isCollapsed) && !barPinned) { hideBar(); return; }
    showBar();
  }
  let mouseDown = false;
  const onDocDown = (e) => {
    mouseDown = true;
    if (!fbar.contains(e.target) && !e.target.closest?.('.menu')) barPinned = false;
  };
  const onDocUp = () => { mouseDown = false; setTimeout(syncBar, 0); };
  const onSelChange = () => { if (!mouseDown) requestAnimationFrame(syncBar); };
  const onScroll = () => { if (!fbar.hidden) syncBar(); };
  document.addEventListener('pointerdown', onDocDown, true);
  document.addEventListener('pointerup', onDocUp, true);
  document.addEventListener('selectionchange', onSelChange);
  view.addEventListener('scroll', onScroll);

  // ---------- bottom tool bar ----------
  const host = view.parentElement || view;
  const dbar = h('div', { class: 'docbar' + (S.settings.docbarHidden ? ' min' : ''), role: 'toolbar', 'aria-label': _t('Einfügen') });
  const dbtn = (icon, label, run, drop = false) => {
    const b = h('button', { class: 'db-btn', title: label }, h('span', { class: 'db-ic', html: icon + (drop ? ti.chev : '') }), h('span', { class: 'db-l' }, label));
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => run(b));
    return b;
  };
  const toggleDock = () => { const v = !S.settings.docbarHidden; S.setSetting('docbarHidden', v); dbar.classList.toggle('min', v); };
  dbar.append(
    h('div', { class: 'db-main' },
      dbtn(ti.card, _t('Karteikarte'), (b) => { ensureCtx(); dropdown(b, cardItems(), true); }, true),
      dbtn(ti.heading, _t('Überschrift'), (b) => { const c = ensureCtx(); dropdown(b, kindItems([c.id], { id: c.id, offset: c.start }, ['text', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']), true); }, true),
      dbtn(ti.task, 'To-do', () => { const c = ensureCtx(); const n = S.nodes.get(c.id); setKinds([c.id], n?.kind === 'todo' ? 'text' : 'todo', { id: c.id, offset: c.start }); }),
      dbtn(ti.image, _t('Bild'), () => pickImage(ctx())),
      dbtn(ti.table, _t('Tabelle'), (b) => dropdown(b, [
        { section: _t('Tabelle einfügen') },
        ...[[2, 2], [3, 3], [4, 3], [5, 4]].map(([c, r]) => ({ label: `${c} × ${r}`, icon: ti.table, run: () => insertTable(ctx(), r, c) })),
      ], true), true),
      dbtn(ti.plus, _t('Mehr'), (b) => dropdown(b, [
        { section: _t('Einfügen') },
        { label: _t('Aufzählung'), icon: ti.bulletList, kbd: '*', run: () => { const c = ensureCtx(); setMarker([c.id], '•', { id: c.id, offset: c.start }); } },
        { label: _t('Nummerierte Liste'), icon: ti.numList, kbd: '1.', run: () => { const c = ensureCtx(); setKinds([c.id], 'num', { id: c.id, offset: c.start }); } },
        { label: _t('Codeblock'), icon: ti.codeBlock, run: () => { const c = ensureCtx(); setKinds([c.id], 'code', { id: c.id, offset: c.start }); } },
        { label: _t('Zitat'), icon: ti.quote, run: () => { const c = ensureCtx(); setKinds([c.id], 'quote', { id: c.id, offset: c.start }); } },
        { label: _t('Trennlinie'), icon: ti.divider, run: () => insertDivider(ctx()) },
        { label: _t('Verweis auf Notiz'), icon: ti.ref, kbd: '[[', run: () => { const c = ensureCtx(); insertAt(c, '[['); updatePopup(textEl(c.id), c.id); } },
        { label: _t('Formel'), icon: ti.math, kbd: '$', run: () => { const c = ensureCtx(); if (c.start !== c.end) wrapAction('$'); else insertAt(c, '$$', 1); } },
        { label: _t('Lückentext'), icon: ti.cloze, kbd: '{{ }}', run: () => { const c = ensureCtx(); if (c.start !== c.end) clozeAction(); else asCard(c.id, () => insertAt(c, '{{}}', 2)); } },
        { section: _t('Gliederung') },
        { label: _t('Einrücken'), icon: ti.indent, kbd: 'Tab', run: () => { const c = ctx(); if (c) { indent(c.id); draw({ id: c.id, offset: c.start }); } } },
        { label: _t('Ausrücken'), icon: ti.outdent, kbd: '⇧ Tab', run: () => { const c = ctx(); if (c) { outdent(c.id); draw({ id: c.id, offset: c.start }); } } },
        { section: _t('Weitere') },
        { label: _t('Auf ein Canvas legen …'), icon: ti.canvas, run: () => app.placeOnBoard(ctx()?.id || docId) },
        { label: _t('KI: Karteikarten aus Dokument'), icon: ti.aiCards, run: () => app.aiCards({ nodeId: docId }) },
      ], true)),
      dbtn(ti.undo, _t('Rückgängig'), () => { const c = ctx(); if (S.undo()) draw(c && S.nodes.get(c.id) ? { id: c.id, offset: c.start } : null); }),
    ),
    (() => { const b = h('button', { class: 'db-toggle', title: _t('Leiste ein-/ausblenden'), html: ti.keyboard }); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', toggleDock); return b; })(),
  );
  host.append(dbar);

  // ---------- [[ link and / command popup ----------
  function closePopup() { popup?.el.remove(); popup = null; }
  function updatePopup(el, id) {
    if (!el) return;
    const caret = getCaret(el);
    const before = textOf(el).slice(0, caret);
    const link = /\[\[([^\]\n]*)$/.exec(before);
    const slash = /^\/([\wäöü]*)$/i.exec(before);
    if (link) showPopup(el, id, linkItems(link[1], id), link[0].length, 'link');
    else if (slash) showPopup(el, id, slashItems(slash[1]), slash[0].length, 'slash');
    else closePopup();
  }
  function linkItems(q, selfId) {
    const res = q ? KB.search(q, 12).filter((r) => r.kind === 'node' && r.id !== selfId && !r.text.includes('[[')).slice(0, 8) : KB.topLevel().slice(0, 8).map((n) => ({ id: n.id, text: KB.titleOf(n.id) }));
    const items = res.map((r) => ({ label: r.text.split('\n')[0].slice(0, 80), hint: r.doc && r.doc !== r.id ? KB.titleOf(r.doc) : '', insert: `[[${r.text.split('\n')[0].slice(0, 120)}]]` }));
    if (q && !items.some((i) => i.label.toLowerCase() === q.toLowerCase())) items.push({ label: _T`„${q}" verlinken (neu)`, hint: '', insert: `[[${q}]]` });
    return items;
  }
  function slashItems(q) {
    const all = [
      { label: _t('Überschrift 1'), key: 'h1', act: (id) => S.putNode(id, { kind: 'heading', level: 1 }) },
      { label: _t('Überschrift 2'), key: 'h2', act: (id) => S.putNode(id, { kind: 'heading', level: 2 }) },
      { label: _t('Überschrift 3'), key: 'h3', act: (id) => S.putNode(id, { kind: 'heading', level: 3 }) },
      { label: _t('Überschrift 4'), key: 'h4', act: (id) => S.putNode(id, { kind: 'heading', level: 4 }) },
      { label: _t('Überschrift 5'), key: 'h5', act: (id) => S.putNode(id, { kind: 'heading', level: 5 }) },
      { label: _t('Überschrift 6'), key: 'h6', act: (id) => S.putNode(id, { kind: 'heading', level: 6 }) },
      { label: _t('Nummerierte Liste'), key: 'nummer', act: (id) => S.putNode(id, { kind: 'num' }) },
      { label: _t('To-do-Liste'), key: 'todo', act: (id) => S.putNode(id, { kind: 'todo' }) },
      { label: _t('Zitat'), key: 'zitat', act: (id) => S.putNode(id, { kind: 'quote' }) },
      { label: _t('Codeblock'), key: 'code', act: (id) => S.putNode(id, { kind: 'code' }) },
      { label: _t('Trennlinie'), key: 'trenn', act: (id) => insertDivider({ id }), redraw: false },
      { label: _t('Tabelle'), key: 'tabelle', act: (id) => insertTable({ id }, 3, 3), redraw: false },
      { label: _t('Bild'), key: 'bild', act: (id) => pickImage({ id }), redraw: false },
      { label: _t('Karteikarte  Frage >> Antwort'), key: 'karte', insert: ' >> ', card: true },
      { label: _t('Begriff  Begriff :: Definition'), key: 'begriff', insert: ' :: ', card: true },
      { label: _t('Lückentext  {{ … }}'), key: 'luecke', insert: '{{}}', back: 2, card: true },
      { label: _t('Formel  $ … $'), key: 'formel', insert: '$$', back: 1 },
      { label: _t('Neues Canvas hier'), key: 'board', act: (id) => { S.putNode(id, { kind: 'board', text: S.nodes.get(id).text || _t('Canvas') }); } },
      { label: _t('KI: Karteikarten aus diesem Dokument'), key: 'ki', act: () => app.aiCards({ nodeId: docId }) },
      { label: _t('Privat (nie an KI senden)'), key: 'privat', act: (id) => S.putNode(id, { private: true }) },
    ];
    const ql = q.toLowerCase();
    return all.filter((i) => !ql || i.key.startsWith(ql) || i.label.toLowerCase().includes(ql));
  }
  function showPopup(el, id, items, replaceLen, mode) {
    if (!items.length) { closePopup(); return; }
    closePopup();
    let sel = 0;
    const box = h('div', { class: 'menu' });
    const choose = (i) => {
      const it = items[i];
      const caret = getCaret(el), t = textOf(el);
      let nt = t.slice(0, caret - replaceLen) + (it.insert || '') + t.slice(caret);
      let pos = caret - replaceLen + (it.insert || '').length - (it.back || 0);
      const write = () => S.putNode(id, { text: nt });
      if (it.card) asCard(id, write); else write();
      setLive(el, nt);
      closePopup();
      if (it.act) { it.act(id); if (it.redraw !== false) draw({ id, offset: pos }); } else setCaret(el, pos);
    };
    const paint = () => {
      box.innerHTML = '';
      items.forEach((it, i) => box.append(h('button', { style: i === sel ? { background: 'var(--accent-2)' } : null, onpointerdown: (e) => { e.preventDefault(); choose(i); } },
        it.label, it.hint ? h('kbd', {}, it.hint.slice(0, 24)) : null)));
      box.children[sel]?.scrollIntoView({ block: 'nearest' });
    };
    paint();
    document.body.append(box);
    const r = getSelection().getRangeAt(0).getBoundingClientRect();
    const er = el.getBoundingClientRect();
    box.style.left = Math.min((r.left || er.left), innerWidth - 300) + 'px';
    // below the line, or above it when there is more room: the menu never leaves the window and stays above the format bar
    const under = (r.bottom || er.bottom) + 6, over = (r.top || er.top) - 6, end = Math.min(innerHeight, dbar.isConnected && dbar.offsetHeight ? dbar.getBoundingClientRect().top : innerHeight) - 8;
    const up = box.offsetHeight > end - under && over - 8 > end - under;
    box.style.maxHeight = Math.max(120, up ? over - 8 : end - under) + 'px'; box.style.overflowY = 'auto';
    box.style.top = (up ? Math.max(8, over - box.offsetHeight) : under) + 'px';
    popup = {
      el: box, mode,
      onKey(e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % items.length; paint(); return true; }
        if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; paint(); return true; }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(sel); return true; }
        if (e.key === 'Escape') { e.preventDefault(); closePopup(); return true; }
        return false;
      },
    };
  }

  // ---------- external changes ----------
  const off = S.onChange((info) => {
    if (destroyed) return;
    if (info.source === 'save') return;
    const relevant = info.source === 'settings' ? false : info.changes.some((c) => c.t === 'n' || c.t === 'c');
    if (!relevant) return;
    if (info.source === 'local') {
      // typing only changes the text of an existing note: the DOM already shows it, refresh card flags only
      const typingOnly = info.changes.every((c) => c.t === 'c' || c.t === 'i' || (c.t === 'n' && c.before && c.after
        && c.before.parent === c.after.parent && c.before.pos === c.after.pos && c.before.kind === c.after.kind && c.before.private === c.after.private
        && c.before.level === c.after.level && c.before.done === c.after.done));
      if (typingOnly) {
        for (const c of info.changes) if (c.t === 'c') { const box = root.querySelector(`[data-flags="${c.after?.node || c.before?.node}"]`); if (box) fillFlags(box, c.after?.node || c.before?.node); }
        // text changed elsewhere (board, tutor) for a bullet that is not being edited here
        for (const c of info.changes) {
          if (c.t !== 'n' || c.id === focused) continue;
          const el = textEl(c.id);
          if (el && document.activeElement !== el) showRendered(el, c.after);
        }
        return;
      }
    }
    // undo/redo, another tab, the board or the tutor changed something: redraw, keep caret
    const active = document.activeElement;
    let target = null;
    if (active && root.contains(active) && active.dataset.id) target = { id: active.dataset.id, offset: getCaret(active) };
    else if (active && root.contains(active) && active.dataset.r != null) { const li = active.closest('li[data-id]'); if (li) target = { id: li.dataset.id, cell: [Number(active.dataset.r), Number(active.dataset.c)] }; }
    draw(target);
  });

  return {
    draw,
    focus(id) {
      // reveal a note deep in the tree: expand its ancestors
      let changed = false;
      for (const a of S.ancestors(id)) if (collapsed.delete(a.id)) changed = true;
      if (changed) saveCollapsed();
      draw();
      const el = root.querySelector(`[data-id="${id}"]`);
      if (el) { el.scrollIntoView({ block: 'center' }); const t = el.matches('.b-text') ? el : el.querySelector('.b-text'); if (t) focusNode(id); }
    },
    focusTitle() { draw({ id: docId }); },
    destroy() {
      destroyed = true; off(); closePopup(); root.remove(); fbar.remove(); dbar.remove(); band?.el?.remove();
      view.removeEventListener('pointerdown', onViewDown);
      view.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointerdown', onDocDown, true);
      document.removeEventListener('pointerup', onDocUp, true);
      document.removeEventListener('selectionchange', onSelChange);
      document.removeEventListener('dragend', onDragEnd);
      document.removeEventListener('keydown', onGrabKey, true);
      document.removeEventListener('copy', onCopyEvt);
      document.removeEventListener('cut', onCopyEvt);
      document.removeEventListener('paste', onPasteEvt);
      if (grab) { grab.ghost?.remove(); document.body.classList.remove('moving-blocks'); }
    },
  };
}
