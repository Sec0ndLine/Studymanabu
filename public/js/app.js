import { t as _t, T as _T } from './i18n.js';
import {prepareAlbum,firstStart} from './buddy.js'
import { begin, chooseLanguage } from './start.js';
import {enterStudy,installClock,stopStudy} from './miniTime.js'
import {installPause} from './pauseHelper.js'
import {studio,pages,newJournal,germanWords} from './studio.js';
import { boards } from './boardsPage.js';
import { introduction } from './einfuehrung.js';
// Studymanabu app shell: routing, sidebar, search, settings and wiring of the views.

import * as S from './store.js';
import { inApp, saveFile, onClose } from './net.js';
import * as KB from './kb.js';
import { mountEditor } from './editor.js';
import { mountBoard } from './canvas.js';
import { mountReview } from './review.js';
import { enterView, fadeAway, growRings, rollNumber, unfold } from './motion.js';
import { scopeName } from './homes.js';
import { mountFlashcards, showCards, TABS } from './flashcards.js';
import { openAnkiImport, watchAnkiDrop } from './ankiUI.js';
import { cardDialog, deckDialog, deckColor, deckMenu, privateItem, undoToast } from './cardui.js';
import { migrate } from './decks.js';
import * as AV from './aiview.js';
import { createTutor } from './tutor.js';
import { aiCardsDialog, getConfig, setConfig } from './ai.js';
import { h, $, toast, modal, menu, icons, confirmBox, promptBox, focusMenu } from './ui.js';
import { esc } from './markup.js';
import { t, tn, lang } from './i18n.js';
import { symbol, folderSymbol } from './symbole.js';
import { kana } from './kana.js';
import * as LS from './lernstand.js';
import { resume as resumeAchievements } from './erfolge.js';
import { openSettings as openSettingsSheet, applyAccent, maybeShowWhatsNew } from './settings.js';

const view = $('#view');
let current = null;          // { kind, id, inst }

const app = {
  open(id, opts = {}) {
    const n = S.nodes.get(id);
    if (!n) { toast(_t('Nicht gefunden')); return; }
    if (n.kind === 'folder') { revealFolders(id); drawTree(); return; }
    if (KB.isDeck(S.docOf(id))) { showCards({ deck: S.docOf(id).id, q: n.parent ? (n.text || '').split('\n')[0] : '' }); return; }
    if (opts.asDoc || n.kind !== 'board') {
      // a note inside a board opens on its board unless asked to open it as a document
      if (!opts.asDoc && n.parent) {
        const doc = S.docOf(id);
        if (doc && doc.kind === 'board') { go(`#/board/${doc.id}`, { node: id }); return; }
      }
      go(`#/doc/${id}`, opts.focus ? { focus: opts.focus } : {});
    } else go(`#/board/${id}`, opts.item ? { item: opts.item } : {});
  },
  review(scope) { go(scope ? `#/review/${scope}` : '#/review'); },
  aiCards(src) { aiCardsDialog(app, src); },
  importAnki(file) { openAnkiImport(app, file); },
  settings(tab) { openSettings(tab); },
  context() {
    if (!current) return { kind: null };
    const base = { kind: current.kind, id: current.id, title: current.id ? KB.titleOf(current.id) : current.kind === 'review' ? _t('Lernen') : '' };
    if (current.kind === 'board' && current.inst?.context) base.board = current.inst.context();
    return base;
  },
  placeOnBoard(nodeId) {
    const boards = KB.topLevel().filter(KB.isBoard);
    pickFrom(_t('Auf welches Canvas?'), [
      ...boards.map((b) => ({ id: b.id, label: KB.titleOf(b.id), hint: _t('Canvas') })),
      { id: '__new', label: _t('+ Neues Canvas'), hint: '' },
    ], (bid) => {
      let target = bid;
      if (bid === '__new') { target = S.uid(); S.putNode(target, { parent: null, pos: S.posAfter(null, undefined), text: KB.titleOf(nodeId), kind: 'board', ...KB.keepPrivate(nodeId) }); }
      go(`#/board/${target}`, { place: nodeId });
    });
  },
  pickNode(cb) { openPalette({ pick: cb }); },
  search(q) { openPalette({ query: q }); },
  newDoc(kind) { newDoc(kind); },
  /** Das Menü eines Dokuments oder Canvas wie in der Seitenleiste. */
  itemMenu(id, x, y) {
    const row = document.querySelector(`#tree .tree-item[data-id="${CSS.escape(id)}"]`);
    if (row) row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y }));
    else menu(x, y, [{ label: _t('Öffnen'), run: () => app.open(id) }]);
  },
  /** Neu zeichnen, wenn ein Dialog die offene Übersicht verändert hat. */
  refresh() { drawTree(); if (['home', 'cards', 'boards'].includes(current?.kind)) route(); },
  tutor: null,
};
app.tutor = createTutor(app);
window.studycraft = { app, store: S, kb: KB }; // handy for debugging in the browser console

// ---------- routing ----------
let pendingRouteOpts = {};
let lastRevealed = null;       // document whose folders were last opened in the sidebar
let shownHash = null;
function go(hash, opts = {}) {
  pendingRouteOpts = opts;
  if (location.hash === hash) route(); else location.hash = hash;
}
window.addEventListener('hashchange', route);

function route() {
  stopStudy()
  const opts = pendingRouteOpts; pendingRouteOpts = {};
  let [, kind, id] = location.hash.match(/^#\/(\w+)\/?([\w:-]*)/) || [];
  kind ||= S.settings.startPage; // ohne Ziel beginnt die App dort, wo du es möchtest
  // clear `current` first: destroy() may save settings, and change listeners must not see the old view
  const old = current;
  current = null;
  old?.inst?.destroy();
  view.innerHTML = '';
  view.className = 'view';
  $('#topActions').innerHTML = '';
  $('#app').classList.remove('side-open');
  if (kind === 'doc' && S.nodes.get(id) && !KB.isFolder(S.nodes.get(id)) && !KB.isDeck(S.docOf(id))) {
    const inst = mountEditor(view, id, app);
    current = { kind: 'doc', id, inst };
    inst.draw();
    const file=S.nodes.get(id).attachment; if(/^\/files\/[a-f0-9]{24}\.bin$/.test(file)) $('#topActions').append(h('a',{class:'btn',href:file,download:S.nodes.get(id).filename,title:_t('Datei speichern'),onclick:inApp?async(e)=>{e.preventDefault();toast(t('Gespeichert: {f}',{f:await saveFile(S.nodes.get(id).filename||'datei.bin',await(await fetch(file)).blob())}))}:null},_t('Datei speichern')));
    if (opts.focus) inst.focus(opts.focus);
    else if (!S.childrenOf(id).length && !S.nodes.get(id).text) inst.focusTitle();
    const n = S.nodes.get(id);
    const acts = $('#topActions');
    const act = (icon, label, run, cls = 'btn') => h('button', { class: cls, title: label, html: symbol(icon, 16), onclick: run }, h('span', {}, label));
    if (n.kind === 'board') acts.prepend(act('board', _t('Zum Canvas'), () => go(`#/board/${id}`)));
    else acts.prepend(h('button', { class: 'icon-btn', title: _t('Weitere Aktionen'), 'aria-label': _t('Weitere Aktionen'), 'aria-haspopup': 'menu', html: symbol('dots'), onclick: (e) => docMenu(e, id) }));
    acts.append(act('cards', _t('KI-Karten'), () => app.aiCards({ nodeId: id })), act('play', _t('Lernen'), () => app.review(id), 'btn primary'));
  } else if (kind === 'board' && S.nodes.get(id)?.kind === 'board') {
    const inst = mountBoard(view, id, app);
    current = { kind: 'board', id, inst };
    $('#topActions').append(...inst.actions());
    if (opts.item) inst.focusItem(opts.item);
    if (opts.node) setTimeout(() => inst.focusNode(opts.node), 50);
    if (opts.place) setTimeout(() => inst.placeNode(opts.place), 50);
  } else if (kind === 'review') {
    current = { kind: 'review', id: id || null, inst: mountReview(view, id || null, app) };
  } else if (kind === 'cards') {
    current = { kind: 'cards', id: null, inst: mountFlashcards(view, id || 'home', app), tab: TABS[id] ? id : 'home' };
  } else {
    const page = Object.hasOwn(pages,kind) ? kind : 'home';
    current = {kind:page, id:null, inst:studio(view,page,app)};
  }
  enterStudy(current?.kind,current?.id)
  if (location.hash !== shownHash) enterView(view, old, current); // not when the same page is only drawn again
  shownHash = location.hash;
  if (current?.id && current.kind !== 'review' && !S.nodes.get(current.id)?.parent) S.setSetting('lastOpen', current.id);
  // open the folders around the opened document once; the user can collapse them again
  if (current?.id && current.kind !== 'review') {
    const d = S.docOf(current.id);
    if (d && d.id !== lastRevealed && KB.folderOf(d)) revealFolders(KB.folderOf(d));
    lastRevealed = d?.id;
  }
  $('#app').dataset.kind = current?.kind || '';
  drawSide();
  drawCrumbs();
  drawTree();
  updateNav();
}

function drawCrumbs() {
  const box = $('#crumbs');
  box.innerHTML = '';
  if (!current) return;
  if (Object.hasOwn(pages,current.kind)) {
    // Die Lasche links zeigt die Seite schon an. Der Name erscheint nur, wenn die Leiste verborgen ist.
    box.append(h('span', { class: 'crumb cur page' }, t(pages[current.kind])));
    document.title = t(pages[current.kind])+' · Studymanabu'; return;
  }
  if (current.kind === 'cards') { box.append(h('span', { class: 'crumb cur page' }, t('Karteikarten'))); document.title = _t('Karteikarten · Studymanabu'); return; }
  if (current.kind === 'review') {
    const label = !current.id ? _t('Alle Karten') : current.id === '_new' ? _t('Neue Karten') : current.id === KB.NO_DECK ? _t('Ohne Stapel') : current.id.startsWith('exam:') ? _t('Prüfung') : scopeName(current.id) || KB.titleOf(current.id);
    box.append(h('a', { href: '#/cards', class: 'crumb' }, h('span', { class: 'ic', html: symbol('cards', 15) }), h('span', { class: 't' }, _t('Karteikarten'))), h('span', { class: 'crumb-sep', html: icons.chevron }), h('span', { class: 'crumb cur' }, h('span', { class: 't' }, _T`Üben: ${label}`)));
    document.title = _t('Üben · Studymanabu');
    return;
  }
  const n = S.nodes.get(current.id);
  if (!n) return;
  const sep = () => h('span', { class: 'crumb-sep', html: icons.chevron });
  for (const f of KB.folderPath(S.docOf(n.id)?.id || n.id)) {
    box.append(h('a', { href: 'javascript:void 0', class: 'crumb folder', title: _t('In der Seitenleiste zeigen'), style: { '--ic-folder': folderColorVar(f.color) },
      onclick: (e) => { e.preventDefault(); revealFolders(f.id); showDocs(); drawTree(); document.querySelector(`#tree .tree-item[data-id="${f.id}"]`)?.scrollIntoView({ block: 'nearest' }); } },
    h('span', { class: 'ic ic-folder', html: symbol('folder', 15) }), h('span', { class: 't' }, KB.titleOf(f.id))), sep());
  }
  for (const a of S.ancestors(n.id)) {
    const board = a.kind === 'board';
    box.append(h('a', { class: 'crumb', href: board ? `#/board/${a.id}` : `#/doc/${a.id}` },
      h('span', { class: 'ic ' + (board ? 'ic-board' : 'ic-doc'), html: symbol(board ? 'board' : 'doc', 15) }), h('span', { class: 't' }, KB.titleOf(a.id))), sep());
  }
  const board = current.kind === 'board' || n.kind === 'board';
  box.append(h('span', { class: 'crumb cur' }, h('span', { class: 'ic ' + (board ? 'ic-board' : 'ic-doc'), html: symbol(board ? 'board' : 'doc', 15) }), h('span', { class: 't' }, KB.titleOf(n.id))));
  document.title = `${KB.titleOf(n.id)} · Studymanabu`;
}

function docMenu(e, id) {
  const r = e.currentTarget.getBoundingClientRect();
  const n = S.nodes.get(id);
  menu(r.left - 160, r.bottom + 4, [
    { label: _t('Auf ein Canvas legen …'), icon: symbol('board', 16), run: () => app.placeOnBoard(id) },
    { label: _t('Als Markdown kopieren'), icon: symbol('doc', 16), run: async () => { await navigator.clipboard.writeText(KB.outlineText(id)); toast(_t('Kopiert')); } },
    { label: _t('KI: Zusammenfassen'), icon: symbol('spark', 16), run: () => app.tutor.ask(() => AV.unlessPrivate(id, _t('Fasse dieses Dokument zusammen: die wichtigsten Punkte und Zusammenhänge.'))) },
    privateItem(id, route),
    '-',
    { label: _t('Löschen'), icon: symbol('trash', 16), danger: true, run: () => deleteDoc(id) },
  ]);
}

async function deleteDoc(id) {
  const count = S.descendants(id).length;
  const ok = await confirmBox(_t('Löschen?'), count ? tn('„{x}“ und {n} Unterpunkt löschen? Du kannst das direkt danach rückgängig machen.', '„{x}“ und {n} Unterpunkte löschen? Du kannst das direkt danach rückgängig machen.', count, { x: KB.titleOf(id) }) : t('„{x}“ löschen? Du kannst das direkt danach rückgängig machen.', { x: KB.titleOf(id) }), _t('Löschen'), true);
  if (!ok) return;
  S.deleteNode(id);
  undoToast(_t('Gelöscht'), drawTree);
  go('#/');
}

// ---------- sidebar: folders, documents, boards ----------
// Drag types: documents and boards use the node type (boards accept it for embedding),
// folders their own type so a board never tries to embed a folder.
const DT_NODE = 'application/x-studycraft-node', DT_FOLDER = 'application/x-studycraft-folder';
let renaming = false;          // an inline rename is open: don't redraw the tree under it

const isFolderOpen = (id) => !!(S.settings.folderOpen || {})[id];
function setFolderOpen(id, open) {
  const all = { ...(S.settings.folderOpen || {}) };
  if (open) all[id] = true; else delete all[id];
  S.setSetting('folderOpen', all);
}
const revealFolders = (folderId) => { for (const f of [...KB.folderPath(folderId), S.nodes.get(folderId)]) if (f && !isFolderOpen(f.id)) setFolderOpen(f.id, true); };

// Sidebar order: alphabetical (default) or the user's own drag order
const treeSortAlpha = () => (S.settings.treeSort || 'alpha') === 'alpha';
const collator = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
const byTitle = (a, b) => collator.compare(KB.titleOf(a.id), KB.titleOf(b.id));

let shutInFilter = new Set();   // bei aktivem Filter sind Ordner offen, bis man sie zuklappt

function drawTree() {
  if (renaming) return;
  const tree = $('#tree'), decks = $('#standDecks');
  const focused = document.activeElement?.closest?.('#tree .tree-item, #standDecks .tree-item')?.dataset.id;
  const scroll = [tree.scrollTop, decks.scrollTop];
  const before = new Set([...tree.children].map((r) => r.dataset.id).filter(Boolean));
  tree.innerHTML = '';
  LS.invalidate(); LS.hideTip();
  LS.drawSummary($('#lernstand'), () => go('#/cards'));
  LS.drawFilter($('#standFilter'), drawTree);
  $('#filterBtn').classList.toggle('on', LS.getFilter() !== 'alle');
  LS.drawDecks(decks, (id) => app.open(id), deckColor, deckRowMenu);
  for (const row of decks.querySelectorAll('.tree-item')) row.append(dotsButton(row, KB.titleOf(row.dataset.id)));
  const curDoc = current?.id && current.kind !== 'review' ? S.docOf(current.id) : null;
  const filtered = LS.getFilter() !== 'alle';
  // Das offene Dokument bleibt auch beim Filtern stehen, damit man weiß, wo man ist.
  const around = new Set(curDoc ? KB.folderPath(curDoc.id).map((f) => f.id) : []);
  const walk = (folderId, depth, seen) => {
    const list = KB.sideItems(folderId);
    const folders = list.filter((n) => KB.isFolder(n) && (!filtered || around.has(n.id) || LS.folderFits(n.id)));
    const docs = list.filter((n) => !KB.isFolder(n) && (!filtered || n.id === curDoc?.id || LS.fits(LS.docStat(n.id))));
    if (treeSortAlpha()) { folders.sort(byTitle); docs.sort(byTitle); }
    for (const f of folders) {
      if (seen.has(f.id)) continue;
      const open = filtered ? !shutInFilter.has(f.id) : isFolderOpen(f.id);
      tree.append(folderRow(f, depth, open));
      if (open) {
        walk(f.id, depth + 1, new Set([...seen, f.id]));
        if (!filtered && !KB.sideItems(f.id).length) tree.append(h('div', { class: 'tree-empty', style: { '--d': depth + 1 } }, t('Leer. Rechtsklick legt etwas an.')));
      }
    }
    for (const n of docs) tree.append(docRow(n, depth, curDoc?.id === n.id));
  };
  walk(null, 0, new Set());
  if (!tree.children.length) tree.append(h('p', { class: 'tree-empty' }, filtered ? t('Hier passt gerade nichts zum Filter.') : t('Noch leer. Mit dem Plus oben legst du Notizen, Canvas und Ordner an.')));
  unfold(tree, before);
  growRings($('#lernstand'), 'all'); growRings(tree, 'docs'); growRings(decks, 'decks');
  for (const box of [tree, decks]) (box.querySelector('.tree-item.active') || box.querySelector('.tree-item'))?.setAttribute('tabindex', '0');
  [tree.scrollTop, decks.scrollTop] = scroll;
  if (focused) document.querySelector(`#${tree.hidden ? 'standDecks' : 'tree'} .tree-item[data-id="${focused}"]`)?.focus({ preventScroll: true });
}
/** „⋯“ in der Zeile: dasselbe Menü wie per Rechtsklick. */
function dotsButton(row, name) {
  return h('button', { class: 'rowmenu', tabindex: '-1', title: t('Aktionen'), 'aria-label': t('Aktionen für {x}', { x: name }), 'aria-haspopup': 'menu', html: symbol('dots', 16), draggable: 'false',
    onclick: (e) => { e.stopPropagation(); openRowMenu(row, e.currentTarget); } });
}
function openRowMenu(row, at = row) {
  const r = at.getBoundingClientRect();
  row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at === row ? r.left + 40 : r.right, clientY: r.bottom + 2 }));
  focusMenu(row);
}
function deckRowMenu(id, x, y) { deckMenu(x, y, id, { app, after: app.refresh, show: (d) => showCards({ deck: d }) }); }

// Ordnerfarben: Schlüssel wird am Ordner als `color` gespeichert, '' = Standard (Bernstein)
const FOLDER_COLORS = [['', 'Bernstein (Standard)'], ['red', 'Rot'], ['orange', 'Orange'], ['green', 'Grün'], ['teal', 'Türkis'],
  ['blue', 'Blau'], ['violet', 'Violett'], ['pink', 'Pink'], ['gray', 'Grau']];
const folderColorVar = (c) => (c && FOLDER_COLORS.some(([k]) => k === c) ? `var(--fc-${c})` : null);
function pickFolderColor(id, x, y) {
  const cur = S.nodes.get(id)?.color || '';
  menu(x, y, FOLDER_COLORS.map(([k, de]) => [k, _t(de)]).map(([k, name]) => ({
    label: [h('i', { class: 'fc-dot', style: { '--c': `var(--fc-${k || 'amber'})` } }), name, k === cur ? h('span', { class: 'fc-check' }, '✓') : null],
    run: () => { if (k !== cur) { S.putNode(id, { color: k || null }); drawTree(); } },
  })));
}

function folderRow(f, depth, open) {
  const count = KB.folderContents(f.id).docs.length;
  const st = LS.folderStat(f.id), name = KB.titleOf(f.id);
  const el = h('div', { class: 'tree-item folder' + (open ? ' open' : ''), draggable: 'true', role: 'treeitem', tabindex: '-1', 'aria-expanded': String(open), 'aria-level': depth + 1,
    title: st.total ? null : count === 1 ? t('Ordner mit 1 Dokument') : t('Ordner mit {n} Dokumenten', { n: count }), dataset: { id: f.id }, style: { '--d': depth, '--ic-folder': folderColorVar(f.color) } },
    h('span', { class: 'ic ic-folder', html: folderSymbol(LS.pct(st)) + symbol('chev', 15, 2.2) }),
    h('span', { class: 't' }, name), lockOf(f), open ? null : LS.badge(st));
  el.append(dotsButton(el, name));
  LS.attachTip(el, () => LS.folderStat(f.id), () => KB.titleOf(f.id));
  el.addEventListener('click', () => {
    if (LS.getFilter() !== 'alle') { if (open) shutInFilter.add(f.id); else shutInFilter.delete(f.id); } else setFolderOpen(f.id, !open);
    drawTree();
  });
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY, [
    { label: _t('Neuer Unterordner'), icon: symbol('folderplus', 16), run: () => newFolder(f.id) },
    { label: _t('Neue Notiz hier'), icon: symbol('doc', 16), run: () => newDoc('doc', f.id) },
    { label: _t('Neues Canvas hier'), icon: symbol('board', 16), run: () => newDoc('board', f.id) },
    '-',
    { label: _t('Umbenennen'), icon: symbol('edit', 16), run: () => renameInline(f.id) },
    { label: _t('Farbe …'), icon: symbol('palette', 16), run: () => pickFolderColor(f.id, e.clientX, e.clientY) },
    privateItem(f.id, drawTree),
    { label: _t('Verschieben nach …'), icon: symbol('move', 16), run: () => moveTo(f.id) },
    count ? { icon: symbol('play', 16), label: _T`Ordner lernen (${count} ${count === 1 ? _t('Dokument') : _t('Dokumente')})`, run: () => app.review(f.id) } : null,
    '-',
    { label: _t('Ordner auflösen (Inhalt behalten)'), icon: symbol('folder', 16), run: () => dissolveFolder(f.id) },
    { label: _t('Ordner mit Inhalt löschen'), danger: true, icon: symbol('trash', 16), run: () => deleteFolder(f.id) },
  ]); });
  el.addEventListener('dragstart', (e) => { e.dataTransfer.setData(DT_FOLDER, f.id); e.dataTransfer.effectAllowed = 'move'; });
  // top edge: place the dragged folder before this one; elsewhere: drop into this folder
  const zone = (e) => { const r = el.getBoundingClientRect(); return e.dataTransfer.types.includes(DT_FOLDER) && e.clientY - r.top < r.height * 0.3 ? 'before' : 'in'; };
  el.addEventListener('dragover', (e) => {
    if (!dragKind(e)) return;
    e.preventDefault(); e.stopPropagation();
    const z = zone(e);
    clearTreeMarks(); el.classList.add(z === 'before' ? 'drop-before' : 'drop-in');
  });
  el.addEventListener('dragleave', () => el.classList.remove('drop-before', 'drop-in'));
  el.addEventListener('drop', (e) => {
    const z = zone(e);
    el.classList.remove('drop-before', 'drop-in');
    const src = dragSource(e);
    if (!src) return;
    e.preventDefault(); e.stopPropagation();
    if (z === 'before') moveNode(src, KB.folderOf(f.id), f.id);
    else { moveNode(src, f.id); setFolderOpen(f.id, true); }
    drawTree();
  });
  return el;
}

const lockOf = (n) => (n.private ? h('span', { class: 'k-lock', title: _t('Privat: wird nie an die KI geschickt'), html: symbol('lock', 14) }) : null);
function docRow(n, depth, active) {
  const board = n.kind === 'board';
  const st = LS.docStat(n.id);
  const el = h('div', { class: 'tree-item' + (board ? ' is-canvas' : '') + (active ? ' active' : ''), draggable: 'true', role: 'treeitem', tabindex: '-1', 'aria-level': depth + 1, 'aria-current': active ? 'page' : null,
    title: st.total ? null : board ? t('Canvas. Auf ein anderes Canvas ziehen bettet es ein.') : t('Dokument. Auf ein Canvas ziehen bettet es ein.'), dataset: { id: n.id }, style: { '--d': depth } },
    st.total ? h('span', { class: 'ic ls-ic' + (st.due ? ' hot' : ''), html: LS.ring(LS.pct(st), 16) }) : h('span', { class: 'ic ' + (board ? 'ic-board' : 'ic-doc'), html: symbol(board ? 'board' : 'doc', 17, 1.6) }),
    h('span', { class: 't' }, KB.titleOf(n.id)), lockOf(n), LS.badge(st));
  el.append(dotsButton(el, KB.titleOf(n.id)));
  LS.attachTip(el, () => LS.docStat(n.id), () => KB.titleOf(n.id));
  const here = KB.folderOf(n);
  el.addEventListener('click', () => app.open(n.id));
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); menu(e.clientX, e.clientY, [
    { label: _t('Öffnen'), icon: symbol('doc', 16), run: () => app.open(n.id) },
    board ? { label: _t('Als Gliederung öffnen'), icon: symbol('list', 16), run: () => app.open(n.id, { asDoc: true }) } : { label: _t('Auf ein Canvas legen …'), icon: symbol('board', 16), run: () => app.placeOnBoard(n.id) },
    { label: _t('Lernen'), icon: symbol('play', 16), run: () => app.review(n.id) },
    '-',
    { icon: symbol('folderplus', 16), label: here ? _t('Neuer Ordner in diesem Ordner') : _t('Neuer Ordner'), run: () => newFolder(here) },
    { icon: symbol('doc', 16), label: here ? _t('Neue Notiz in diesem Ordner') : _t('Neue Notiz'), run: () => newDoc('doc', here) },
    { icon: symbol('board', 16), label: here ? _t('Neues Canvas in diesem Ordner') : _t('Neues Canvas'), run: () => newDoc('board', here) },
    '-',
    { label: _t('Umbenennen'), icon: symbol('edit', 16), run: () => renameInline(n.id) },
    { label: _t('Verschieben nach …'), icon: symbol('move', 16), run: () => moveTo(n.id) },
    privateItem(n.id, () => { if (current?.id === n.id && current.kind === 'doc') route(); else drawTree(); }),
    '-', { label: _t('Löschen'), icon: symbol('trash', 16), danger: true, run: () => deleteDoc(n.id) },
  ]); });
  el.addEventListener('dragstart', (e) => { e.dataTransfer.setData(DT_NODE, n.id); e.dataTransfer.effectAllowed = 'copyMove'; });
  // upper half: before this entry – or into the folder right above it; lower half: after this entry
  const target = (e) => {
    const r = el.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) {
      const above = el.previousElementSibling;
      if (above?.classList.contains('folder')) return { into: above.dataset.id, mark: above, cls: 'drop-in' };
      return { folder: here, before: n.id, mark: el, cls: 'drop-before' };
    }
    const list = KB.sideItems(here).filter((x) => !KB.isFolder(x));
    const next = list[list.findIndex((x) => x.id === n.id) + 1];
    return { folder: here, before: next?.id, mark: el, cls: 'drop-after' };
  };
  el.addEventListener('dragover', (e) => {
    if (!dragKind(e)) return;
    e.preventDefault(); e.stopPropagation();
    const t = target(e);
    clearTreeMarks();
    t.mark.classList.add(t.cls);
  });
  el.addEventListener('dragleave', clearTreeMarks);
  el.addEventListener('drop', (e) => {
    const t = target(e);
    clearTreeMarks();
    const src = dragSource(e);
    if (!src || src === n.id) return;
    e.preventDefault(); e.stopPropagation();
    if (t.into) { if (moveNode(src, t.into) !== false) setFolderOpen(t.into, true); }
    else if (t.before !== src) moveNode(src, t.folder, t.before);
    drawTree();
  });
  return el;
}

const clearTreeMarks = () => { for (const x of document.querySelectorAll('#tree .drop-before, #tree .drop-after, #tree .drop-in')) x.classList.remove('drop-before', 'drop-after', 'drop-in'); };
/** Empty space of the sidebar: just below a folder row means "into that folder", elsewhere top level. */
function folderJustAbove(y) {
  let last = null;
  for (const row of document.querySelectorAll('#tree .tree-item')) { if (row.getBoundingClientRect().bottom <= y + 1) last = row; else break; }
  return last && last.classList.contains('folder') && y - last.getBoundingClientRect().bottom < 18 ? last : null;
}

const dragKind = (e) => e.dataTransfer.types.includes(DT_FOLDER) ? 'folder' : e.dataTransfer.types.includes(DT_NODE) ? 'node' : null;
/** The dragged sidebar entry, if it is one (notes dragged out of a document have a parent and are ignored). */
function dragSource(e) {
  const id = e.dataTransfer.getData(DT_FOLDER) || e.dataTransfer.getData(DT_NODE);
  const n = id && S.nodes.get(id);
  return n && !n.parent ? id : null;
}

/** Put a folder, document or board into `folderId` (null = top level), before `beforeId` or at the end. */
function moveNode(id, folderId, beforeId) {
  folderId = folderId || null;
  if (KB.isFolder(S.nodes.get(id)) && folderId && (folderId === id || KB.inFolder(folderId, id))) { toast(_t('Ein Ordner kann nicht in sich selbst liegen')); return false; }
  let pos;
  if (beforeId) {
    const sib = S.childrenOf(null); const i = sib.indexOf(beforeId);
    pos = S.posAfter(null, i > 0 ? sib[i - 1] : null);
  } else pos = S.posAfter(null, undefined);
  S.putNode(id, { folder: folderId, pos });
  return true;
}

function moveTo(id) {
  const self = S.nodes.get(id);
  const options = KB.allFolders().filter(({ node }) => !(KB.isFolder(self) && (node.id === id || KB.inFolder(node.id, id))));
  const here = KB.folderOf(id);
  pickFrom(_T`„${KB.titleOf(id)}" verschieben nach …`, [
    { id: '__top', label: _t('Oberste Ebene'), hint: here ? '' : _t('aktuell') },
    ...options.map(({ node, path }) => ({ id: node.id, label: path, hint: node.id === here ? _t('aktuell') : '' })),
    { id: '__new', label: _t('+ Neuer Ordner …'), hint: '' },
  ], async (target) => {
    if (target === '__new') {
      const name = await promptBox(_t('Neuer Ordner'), '', _t('Name des Ordners'));
      if (name == null) return;
      const fid = createFolder(here, name.trim() || _t('Neuer Ordner'));
      target = fid;
    }
    const folderId = target === '__top' ? null : target;
    if (moveNode(id, folderId)) { if (folderId) revealFolders(folderId); drawTree(); toast(folderId ? _T`Verschoben nach ${KB.titleOf(folderId)}` : _t('Auf die oberste Ebene verschoben')); }
  });
}

function createFolder(parentFolder, name = _t('Neuer Ordner')) {
  const id = S.uid();
  S.putNode(id, { parent: null, pos: S.posAfter(null, undefined), text: name, kind: 'folder', noCards: true, folder: parentFolder || null });
  return id;
}
function newFolder(parentFolder) {
  showDocs();
  LS.setFilter('alle');   // sonst wäre der neue, leere Ordner nicht zu sehen
  const id = createFolder(parentFolder);
  if (parentFolder) revealFolders(parentFolder);
  setFolderOpen(id, true);
  drawTree();
  renameInline(id);
}

/** Rename a sidebar entry in place: Enter saves, Escape cancels. */
function renameInline(id) {
  const el = document.querySelector(`#tree .tree-item[data-id="${id}"]`);
  const n = S.nodes.get(id);
  if (!el || !n) return;
  const first = (n.text || '').split('\n')[0];
  const input = h('input', { class: 'rename', 'aria-label': _t('Name') });
  input.value = first;
  renaming = true;
  el.draggable = false;
  el.querySelector('.t').replaceWith(input);
  input.focus(); input.select();
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true; renaming = false;
    const cur = S.nodes.get(id);
    if (save && cur) {
      const v = input.value.trim();
      if (v !== first) S.putNode(id, { text: [v, ...(cur.text || '').split('\n').slice(1)].join('\n') });
    }
    drawTree(); drawCrumbs();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); finish(e.key === 'Enter'); document.querySelector(`#tree .tree-item[data-id="${id}"]`)?.focus({ preventScroll: true }); }
  });
  input.addEventListener('blur', () => finish(true));
  for (const ev of ['click', 'dblclick', 'pointerdown', 'contextmenu']) input.addEventListener(ev, (e) => e.stopPropagation());
}

/** Remove a folder but keep what is in it: the contents move one level up. */
function dissolveFolder(id) {
  const up = KB.folderOf(id), title = KB.titleOf(id);
  S.tx(() => {
    for (const n of KB.sideItems(id)) S.putNode(n.id, { folder: up, ...(S.nodes.get(id).private ? { private: true } : {}) });
    S.deleteNode(id);
  });
  drawTree();
  undoToast(_T`Ordner „${title}" aufgelöst`, drawTree);
}

async function deleteFolder(id) {
  const { folders, docs } = KB.folderContents(id);
  const title = KB.titleOf(id);
  const what = [docs.length ? tn('{n} Dokument/Canvas', '{n} Dokumente/Canvas', docs.length) : '', folders.length ? (folders.length === 1 ? t('1 Unterordner') : t('{n} Unterordner', { n: folders.length })) : ''].filter(Boolean).join(_t(' und '));
  const ok = await confirmBox(_t('Ordner löschen?'), what ? t('„{x}“ mit {y} löschen? Du kannst das direkt danach rückgängig machen.', { x: title, y: what }) : t('„{x}“ löschen? Du kannst das direkt danach rückgängig machen.', { x: title }), _t('Löschen'), true);
  if (!ok) return;
  const openGone = current?.id && docs.some((d) => d.id === S.docOf(current.id)?.id);
  S.tx(() => {
    for (const d of docs) S.deleteNode(d.id);
    for (const f of folders) S.deleteNode(f.id);
    S.deleteNode(id);
  });
  undoToast(_t('Ordner gelöscht'), drawTree);
  if (openGone) go('#/'); else drawTree();
}

// right click on empty space in the sidebar list, and dropping there moves to the top level
const treeEl = $('#tree');
treeEl.addEventListener('contextmenu', (e) => {
  if (e.target.closest('.tree-item')) return;
  e.preventDefault();
  menu(e.clientX, e.clientY, [
    { label: _t('Neuer Ordner'), icon: symbol('folderplus', 16), run: () => newFolder(null) },
    { label: _t('Neue Notiz'), icon: symbol('doc', 16), run: () => newDoc('doc') },
    { label: _t('Neues Canvas'), icon: symbol('board', 16), run: () => newDoc('board') },
    { section: _t('Sortierung') },
    { label: _t('Alphabetisch (A–Z)'), on: treeSortAlpha(), run: () => { S.setSetting('treeSort', 'alpha'); drawTree(); } },
    { label: _t('Eigene Reihenfolge (ziehen)'), on: !treeSortAlpha(), run: () => { S.setSetting('treeSort', 'manual'); drawTree(); } },
  ]);
});
treeEl.addEventListener('dragover', (e) => {
  if (!dragKind(e) || e.target.closest('.tree-item')) return;
  e.preventDefault();
  clearTreeMarks();
  const f = folderJustAbove(e.clientY);
  if (f) { f.classList.add('drop-in'); treeEl.classList.remove('drop-root'); } else treeEl.classList.add('drop-root');
});
treeEl.addEventListener('dragleave', (e) => { if (e.target === treeEl) { treeEl.classList.remove('drop-root'); clearTreeMarks(); } });
treeEl.addEventListener('drop', (e) => {
  treeEl.classList.remove('drop-root');
  clearTreeMarks();
  if (e.target.closest('.tree-item')) return;
  const src = dragSource(e);
  if (!src) return;
  e.preventDefault();
  const f = folderJustAbove(e.clientY);
  if (f && f.dataset.id !== src) { if (moveNode(src, f.dataset.id) !== false) setFolderOpen(f.dataset.id, true); drawTree(); return; }
  moveNode(src, null);
  drawTree();
});
document.addEventListener('dragend', () => { treeEl.classList.remove('drop-root'); for (const el of treeEl.querySelectorAll('.drop-before, .drop-in')) el.classList.remove('drop-before', 'drop-in'); });

function updateNav() {
  document.querySelectorAll('[data-page]').forEach(a=>a.classList.toggle('active',a.dataset.page===(current?.kind==='board'?'boards':current?.kind)));
  const now = Date.now(), due = KB.studyQueue(now).due.length, fresh = KB.dueCount(now) - due, badge = $('#dueBadge');
  badge.textContent = due ? String(due) : fresh ? '+' + fresh : '';
  badge.classList.toggle('fresh', !due);
  rollNumber(badge, 'nav:due', due || -fresh);
  badge.title = [due ? t('{n} fällig', { n: due }) : '', fresh ? t('{n} neu', { n: fresh }) : ''].filter(Boolean).join(', ');
  $('#kanaCount').textContent = `${kana.filter((_, i) => (S.settings['kana' + i] || 0) >= 2).length} / ${kana.length}`;
  $('#navReview').classList.toggle('active', current?.kind === 'review' || current?.kind === 'cards');
  for (const a of document.querySelectorAll('.nav a.nav-item')) if (a.classList.contains('active')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
}

// ---------- Rahmen der Seitenleiste: Beschriftung, Reiter, „Mehr“, Einklappen ----------
for (const el of document.querySelectorAll('[data-i]')) el.insertAdjacentHTML('afterbegin', symbol(el.dataset.i, { plus: 18, search: 16, filter: 16, chev: 16, side: 17, gear: 17, spark: 17 }[el.dataset.i] || 18, el.dataset.i === 'plus' ? 2 : 1.7));
const narrow = matchMedia('(max-width: 900px)');
const EXTRA = ['kana', 'words', 'inseln'];
function drawSide() {
  document.documentElement.lang = lang();
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-tt]')) { el.title = t(el.dataset.tt); el.setAttribute('aria-label', el.title); }
  $('#searchBtn').title = t('Suchen (Strg+K)');
  $('#tutorBtn').title = t('KI-Tutor (Strg+J)'); $('#tutorBtn').setAttribute('aria-label', t('KI-Tutor'));
  const first = S.settings.startPage === 'boards' ? '#navBoards' : '#navReview'; // was dir wichtig ist, steht gleich unter „Heute“
  if ($('.nav [data-page=home]').nextElementSibling !== $(first)) $('.nav [data-page=home]').after($(first));
  $('.nav-extra [data-page=words]').hidden = !germanWords();
  $('#moreBtn .peek').innerHTML = ['kana', ...(germanWords() ? ['words'] : []), 'album'].map((k) => symbol(k, 15, 1.6)).join('');
  $('#brand').title = 'Studymanabu ' + (S.meta.version || '');
  const here = EXTRA.includes(current?.kind), more = here || !!S.settings.navMore;
  $('#moreNav').hidden = !more; $('#moreBtn').setAttribute('aria-expanded', String(more));
  $('#moreBtn').classList.toggle('open', more); $('#moreBtn').disabled = here;
  $('#moreBtn > span').textContent = more ? t('Weniger') : t('Mehr');
  const decks = S.settings.sideTab === 'decks';
  $('#tabDocs').setAttribute('aria-selected', String(!decks)); $('#tabDecks').setAttribute('aria-selected', String(decks));
  $('#tabDocs').tabIndex = decks ? -1 : 0; $('#tabDecks').tabIndex = decks ? 0 : -1;
  $('#tree').hidden = decks; $('#standDecks').hidden = !decks;
  $('#app').classList.toggle('side-off', !!S.settings.sideOff);
}
function setTab(tab) { if ((S.settings.sideTab || 'docs') !== tab) S.setSetting('sideTab', tab); drawSide(); drawTree(); }
/** Seitenleiste mit den Dokumenten zeigen, auch wenn sie eingeklappt war oder der Reiter „Stapel“ offen ist. */
function showDocs() {
  if (narrow.matches) $('#app').classList.add('side-open'); else if (S.settings.sideOff) S.setSetting('sideOff', false);
  if (S.settings.sideTab === 'decks') S.setSetting('sideTab', 'docs');
  drawSide();
}
function toggleSide() {
  if (narrow.matches) $('#app').classList.toggle('side-open');
  else { S.setSetting('sideOff', !S.settings.sideOff); drawSide(); }
  const open = narrow.matches ? $('#app').classList.contains('side-open') : !S.settings.sideOff;
  (open ? $('#searchBtn') : $('#menuBtn')).focus({ preventScroll: true });
}
/** Menü unter einem Knopf, mit Tastatur bedienbar. */
const dropMenu = (btn, items) => { const r = btn.getBoundingClientRect(); menu(r.left, r.bottom + 6, items, { focus: true }); };
const newMenu = () => [
  { label: t('Notiz'), icon: symbol('doc', 16), run: () => newDoc('doc') },
  { label: t('Canvas'), icon: symbol('board', 16), run: () => newDoc('board') },
  { label: t('Lernjournal'), icon: symbol('journal', 16), run: () => newJournal(app) },
  '-',
  { label: t('Karteikarte'), icon: symbol('cards', 16), run: () => cardDialog({ after: app.refresh }) },
  { label: t('Kartenstapel'), icon: symbol('library', 16), run: () => deckDialog(null, () => { S.setSetting('sideTab', 'decks'); drawSide(); app.refresh(); }) },
  '-',
  { label: t('Ordner'), icon: symbol('folderplus', 16), run: () => newFolder(null) },
];
const filterMenu = () => [
  ...(LS.totalStat().total ? [{ section: t('Zeigen') }, ...Object.entries(LS.FILTERS).map(([k, name]) => ({ label: t(name), on: LS.getFilter() === k, run: () => { shutInFilter = new Set(); LS.setFilter(k); drawTree(); } }))] : []),
  ...(S.settings.sideTab === 'decks' ? [] : [{ section: t('Sortieren') },
    { label: t('Alphabetisch (A–Z)'), on: treeSortAlpha(), run: () => { S.setSetting('treeSort', 'alpha'); drawTree(); } },
    { label: t('Eigene Reihenfolge (ziehen)'), on: !treeSortAlpha(), run: () => { S.setSetting('treeSort', 'manual'); drawTree(); } }]),
];
// Rechtsklick auf einen Bereich der Leiste legt dort gleich etwas an
const afterDeck = () => { S.setSetting('sideTab', 'decks'); drawSide(); app.refresh(); };
const cardsMenu = () => [
  { label: t('Neue Karteikarte'), icon: symbol('cards', 16), run: () => cardDialog({ after: app.refresh }) },
  { label: t('Neuer Stapel'), icon: symbol('library', 16), run: () => deckDialog(null, afterDeck) },
  '-',
  { label: t('Jetzt üben'), icon: symbol('play', 16), run: () => app.review(null) },
  { label: t('Alle Karten ansehen'), run: () => go('#/cards/table') },
  '-',
  { label: t('Aus Anki importieren …'), run: () => app.importAnki() },
];
const boardsMenu = () => [
  { label: t('Neues Canvas'), icon: symbol('board', 16), run: () => newDoc('board') },
  ...(boards().length ? [{ section: t('Zuletzt benutzt') }, ...boards().slice(0, 6).map((n) => ({ label: KB.titleOf(n.id), run: () => app.open(n.id) }))] : []),
];
const filesMenu = () => [
  { label: t('Neue Notiz'), icon: symbol('doc', 16), run: () => newDoc('doc') },
  { label: t('Neues Canvas'), icon: symbol('board', 16), run: () => newDoc('board') },
  { label: t('Neuer Ordner'), icon: symbol('folderplus', 16), run: () => newFolder(null) },
];
for (const [el, items] of [['#navReview', cardsMenu], ['#tabDecks', cardsMenu], ['#navBoards', boardsMenu], ['.nav [data-page=library]', filesMenu], ['#tabDocs', filesMenu]])
  $(el).addEventListener('contextmenu', (e) => { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); menu(e.clientX || r.left + 40, e.clientY || r.bottom, items(), { focus: !e.clientX }); });
$('#standDecks').addEventListener('contextmenu', (e) => { if (e.target.closest('.tree-item')) return; e.preventDefault(); menu(e.clientX, e.clientY, cardsMenu()); });
$('#newBtn').onclick = (e) => dropMenu(e.currentTarget, newMenu());
$('#filterBtn').onclick = (e) => { const items = filterMenu(); if (items.length) dropMenu(e.currentTarget, items); else toast(t('Hier gibt es noch nichts zu filtern.')); };
$('#moreBtn').onclick = () => { S.setSetting('navMore', !S.settings.navMore); drawSide(); };
$('#tabDocs').onclick = () => setTab('docs');
$('#tabDecks').onclick = () => setTab('decks');
$('.k-tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault(); const next = S.settings.sideTab === 'decks' ? 'docs' : 'decks';
  setTab(next); $(next === 'decks' ? '#tabDecks' : '#tabDocs').focus();
});
$('#sideBtn').onclick = toggleSide;
$('#scrim').onclick = () => $('#app').classList.remove('side-open');
// Tastatur im Baum: auf und ab, Ordner mit links und rechts, F2 benennt um, Menütaste öffnet das Menü
for (const box of [$('#tree'), $('#standDecks')]) box.addEventListener('keydown', (e) => {
  const row = e.target; if (!row.classList.contains('tree-item')) return;
  const rows = [...box.querySelectorAll('.tree-item')], i = rows.indexOf(row), open = row.getAttribute('aria-expanded');
  const to = (r) => { if (!r) return; rows.forEach((x) => { x.tabIndex = -1; }); r.tabIndex = 0; r.focus(); };
  const level = (r) => Number(r.getAttribute('aria-level'));
  const act = { ArrowDown: () => to(rows[i + 1]), ArrowUp: () => to(rows[i - 1]), Home: () => to(rows[0]), End: () => to(rows.at(-1)), Enter: () => row.click(), ' ': () => row.click(),
    ArrowRight: () => { if (open === 'false') row.click(); else if (open === 'true' && level(rows[i + 1] || row) > level(row)) to(rows[i + 1]); },
    ArrowLeft: () => { if (open === 'true') row.click(); else to(rows.slice(0, i).reverse().find((r) => level(r) < level(row))); },
    F2: () => { if (box.id === 'tree') renameInline(row.dataset.id); else deckDialog(row.dataset.id, app.refresh); },
    ContextMenu: () => openRowMenu(row) }[e.key === 'F10' && e.shiftKey ? 'ContextMenu' : e.key];
  if (!act || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); e.stopPropagation(); act();
});

/** New document or board, optionally inside a folder. */
function newDoc(kind, folderId = null) {
  const id = S.uid();
  S.putNode(id, { parent: null, pos: S.posAfter(null, undefined), text: kind === 'board' ? _t('Neues Canvas') : '', kind: kind === 'board' ? 'board' : 'text', folder: folderId || null });
  if (folderId) revealFolders(folderId);
  app.open(id);
  if (kind === 'board') setTimeout(() => toast(_t('Doppelklick legt eine Notiz an. Umbenennen: Rechtsklick in der Seitenleiste.')), 300);
}
$('#menuBtn').onclick = toggleSide;
$('#tutorBtn').onclick = () => app.tutor.toggle();
$('#settingsBtn').onclick = () => openSettings();
$('#searchBtn').onclick = () => openPalette();

// ---------- search palette ----------
function openPalette(opts = {}) {
  const back = h('div', { class: 'modal-back' });
  const box = h('div', { class: 'palette' });
  const input = h('input', { placeholder: opts.pick ? _t('Dokument oder Notiz suchen …') : _t('Suchen oder Befehl … (Notizen, Canvas, Texte auf Canvas)') });
  const res = h('div', { class: 'res' });
  box.append(input, res);
  back.append(box);
  document.getElementById('overlay').append(back);
  let rows = [], sel = 0;
  const close = () => { back.className = 'modal-gone'; fadeAway(back); };
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  const commands = opts.pick ? [] : [
    { label: _t('Neuer Ordner'), run: () => newFolder(null) },
    { label: _t('Neue Notiz'), run: () => newDoc('doc') },
    { label: _t('Neues Canvas'), run: () => newDoc('board') },
    { label: _t('Neue Karteikarte'), run: () => cardDialog() },
    { label: _t('Neuer Stapel'), run: () => deckDialog(null, () => go('#/cards/decks')) },
    { label: _t('Karteikarten: Stapel'), run: () => go('#/cards/decks') },
    { label: _t('Karteikarten: Start'), run: () => go('#/cards') },
    { label: _t('Karteikarten: Tabelle'), run: () => go('#/cards/table') },
    { label: _t('Karteikarten: Statistik'), run: () => go('#/cards/stats') },
    { label: _t('Karteikarten: Prüfungen'), run: () => go('#/cards/exams') },
    { label: _t('Aus Anki importieren …'), run: () => app.importAnki() },
    { label: _t('Jetzt üben'), run: () => app.review(null) },
    { label: _t('KI-Tutor öffnen'), run: () => app.tutor.open() },
    { label: _t('Einstellungen'), run: () => openSettings() },
    { label: _t('Einführung starten'), run: startIntro },
  ];
  function paint() {
    const q = input.value.trim();
    rows = [];
    if (!q) {
      for (const n of KB.topLevel().slice(0, 12)) {
        const path = KB.folderPath(n.id).map((f) => KB.titleOf(f.id)).join(' / ');
        rows.push({ label: KB.titleOf(n.id), hint: (path ? path + ' · ' : '') + (n.kind === 'board' ? _t('Canvas') : _t('Dokument')), id: n.id, kind: 'node' });
      }
      for (const c of commands) rows.push({ label: c.label, hint: _t('Befehl'), run: c.run });
    } else {
      for (const c of commands) if (c.label.toLowerCase().includes(q.toLowerCase())) rows.push({ label: c.label, hint: _t('Befehl'), run: c.run });
      for (const r of KB.search(q, 30)) rows.push({ label: r.text.split('\n')[0].slice(0, 120), hint: r.kind === 'item' ? _T`auf ${KB.titleOf(r.doc)}` : r.doc && r.doc !== r.id ? KB.titleOf(r.doc) : ({ board: _t('Canvas'), deck: _t('Stapel') }[S.nodes.get(r.id)?.kind] || _t('Dokument')), id: r.id, kind: r.kind, doc: r.doc });
      if (opts.pick) rows = rows.filter((r) => r.kind === 'node' && !KB.isDeck(S.docOf(r.id)));
    }
    sel = Math.min(sel, Math.max(0, rows.length - 1));
    res.innerHTML = '';
    rows.forEach((r, i) => res.append(h('div', { class: 'r' + (i === sel ? ' on' : ''), onclick: () => choose(i) }, h('span', { class: 'tt', html: highlight(r.label, q) }), h('small', {}, r.hint))));
    if (!rows.length) res.append(h('div', { class: 'r' }, h('span', { class: 'tt' }, _t('Keine Treffer'))));
  }
  function choose(i) {
    const r = rows[i]; if (!r) return;
    close();
    if (r.run) return r.run();
    if (opts.pick) return opts.pick(r.id);
    if (r.kind === 'item') return app.open(r.doc, { item: r.id });
    const n = S.nodes.get(r.id);
    if (n.parent) {
      const doc = S.docOf(r.id);
      if (KB.isDeck(doc)) return app.open(r.id);
      if (doc.kind === 'board') return go(`#/board/${doc.id}`, { node: r.id });
      return app.open(doc.id, { focus: r.id });
    }
    app.open(r.id);
  }
  input.addEventListener('input', () => { sel = 0; paint(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(rows.length - 1, sel + 1); paint(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paint(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(sel); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  if (opts.query) input.value = opts.query;
  paint();
  input.focus();
}
function highlight(text, q) {
  let s = esc(text);
  for (const w of q.split(/\s+/).filter((x) => x.length > 1)) s = s.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>');
  return s;
}
function pickFrom(title, items, cb) {
  const list = h('div', { class: 'res', style: { display: 'flex', flexDirection: 'column', gap: '2px' } });
  const m = modal(title, list, [], { width: '420px' });
  for (const it of items) list.append(h('button', { class: 'btn ghost', style: { justifyContent: 'space-between' }, onclick: () => { m.close(); cb(it.id); } }, it.label, h('small', { style: { color: 'var(--ink-3)' } }, it.hint)));
}

// ---------- settings ----------
function startIntro() { introduction(app, () => { drawSide(); drawTree(); if (current?.kind !== 'review') route(); }); }
function openSettings(tab) {
  return openSettingsSheet(tab, { route, updateNav, applyTheme, exportMarkdown, intro: startIntro, importAnki: () => app.importAnki() });
}

function exportMarkdown() {
  const parts = [...KB.topLevel(), ...KB.decks()].map((n) => KB.outlineText(n.id, 5e6));
  const blob = new Blob([parts.join('\n\n')], { type: 'text/markdown' });
  saveFile(`studymanabu-${new Date().toISOString().slice(0, 10)}.md`, blob).then((place) => { if (place) toast(t('Gespeichert: {f}', { f: place })); }).catch((e) => toast(t(String(e?.message || e)), { error: true }));
}

function applyTheme() {
  const t = S.settings.theme || 'system';
  if (t === 'system') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.dataset.theme = t;
  applyAccent();
}

// ---------- global keys, save state ----------
document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Escape' && $('#app').classList.contains('side-open') && !renaming && !document.querySelector('.menu, .modal-back, .set-back')) { $('#app').classList.remove('side-open'); $('#menuBtn').focus(); }
  else if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); }
  else if (mod && e.key.toLowerCase() === 'j') { e.preventDefault(); app.tutor.toggle(); }
  else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); S.saved().then((ok) => (ok ? toast(_t('Gespeichert')) : toast(t('Noch nicht gespeichert: {f}', { f: S.saveState.error }), { error: true }))); }
});

function updateSaveState() {
  const el = $('#saveState');
  const st = S.saveState.status;
  const word = st === 'saved' ? t('Gespeichert') : st === 'saving' ? t('Speichert …') : t('Nicht gespeichert!');
  if (el.dataset.state !== st + word) {
    el.dataset.state = st + word; el.className = 'save-state ' + st;
    el.replaceChildren(st === 'error' ? word : h('span', { class: 'sr', html: '' }, word), st === 'saved' ? h('i', { html: symbol('check', 15, 2) }) : st === 'saving' ? h('i', { class: 'saving-dot' }) : '');
  }
  el.classList.toggle('error', st === 'error');
  el.title = st === 'error' ? t('Fehler: {e}. Studymanabu versucht es weiter.', { e: S.saveState.error }) : `${word}. ${t('Alles wird automatisch auf diesem Rechner gespeichert.')}`;
}
let treeTimer = 0, lsTimer = 0;
S.onChange((info) => {
  updateSaveState();
  if (info.source === 'save') return;
  if (info.changes.some((c) => c.t === 'n' && (!(c.after || c.before)?.parent || c.after?.parent !== c.before?.parent))) { clearTimeout(treeTimer); treeTimer = setTimeout(() => { drawTree(); drawCrumbs(); }, 150); }
  else if (current && info.changes.some((c) => c.t === 'n' && c.id === current.id)) { clearTimeout(treeTimer); treeTimer = setTimeout(() => { drawTree(); drawCrumbs(); }, 150); }
  if (info.changes.some((c) => c.t === 'c')) updateNav();
  if (info.changes.some((c) => c.t === 'c' || c.t === 'r')) { clearTimeout(lsTimer); lsTimer = setTimeout(drawTree, 400); }
  // the open document or board was deleted (e.g. undo of its creation)
  if (current?.id && current.kind !== 'review' && !S.nodes.get(current.id) && info.source !== 'local' && info.source !== 'settings') go('#/');
});
onClose(async () => { await S.flush(); for (let i = 0; i < 20 && S.hasPendingChanges() && S.saveState.status !== 'error'; i++) await new Promise((r) => setTimeout(r, 50)); if (S.hasPendingChanges()) toast(t('Noch nicht gespeichert: {f}', { f: S.saveState.error }), { error: true }); return !S.hasPendingChanges(); });
window.addEventListener('beforeunload', (e) => { if (S.hasPendingChanges()) { S.flush(); e.preventDefault(); } });
setInterval(updateNav, 60000);

// ---------- start ----------
(async function start() {
  try {
    await S.load();
  } catch (e) {
    // Ohne Daten ist die gewählte Sprache nicht bekannt: dann gilt die des Rechners
    S.settings.lang ??= /^de\b/i.test(navigator.language || '') ? 'de' : 'en';
    view.append(h('div', { class: 'review-done' }, h('h2', {}, _t('Studymanabu-Server nicht erreichbar')), h('p', {}, e.message)));
    return;
  }
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyAccent(); if ((S.settings.theme || 'system') === 'system' && current) route(); });
  const brandNew = begin();
  migrate();
  if(S.settings['inseln:v1'])prepareAlbum();
  installClock();
  installPause();
  updateSaveState();
  route();
  watchAnkiDrop(app);
  setTimeout(() => maybeShowWhatsNew(openSettings), 600);
  if (brandNew) setTimeout(firstStart, 700, (v) => { chooseLanguage(v); route(); }, startIntro);
  resumeAchievements();
})();
