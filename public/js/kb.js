// Queries over the knowledge base: titles, links, search, backlinks, due cards.

import { t as _t, T as _T } from './i18n.js';
import * as S from './store.js';
import { plain } from './markup.js';
import { noteText } from './cards.js';

const norm = (s) => plain(s).trim().toLowerCase();

let titleIndex = null;
S.onChange((info) => { if (info.changes.some((c) => c.t === 'n')) titleIndex = null; });

/** Node id for a [[Title]]: prefers documents/boards (top level), then any note with that exact text. */
export function resolveTitle(title) {
  if (!titleIndex) {
    titleIndex = new Map();
    const all = [...S.nodes.values()].sort((a, b) => (a.parent ? 1 : 0) - (b.parent ? 1 : 0));
    for (const n of all) {
      if (n.kind === 'folder' || n.kind === 'deck') continue;
      const k = norm(n.text || '');
      if (k && !titleIndex.has(k)) titleIndex.set(k, n.id);
    }
  }
  return titleIndex.get(norm(title)) || null;
}

export const isDoc = (n) => n && !n.parent && n.kind !== 'folder' && n.kind !== 'deck';
export const isBoard = (n) => n && n.kind === 'board';
export const isFolder = (n) => n && n.kind === 'folder';
export const isDeck = (n) => n && n.kind === 'deck';

/** All documents and boards (no folders, no decks), in their saved order. */
export function topLevel() {
  return S.childrenOf(null).map((id) => S.nodes.get(id)).filter(isDoc);
}

// ---- decks ----
// Decks are top-level nodes with kind 'deck'. Cards written into a deck are its child notes; a card
// that belongs to a note in a document or on a board points to its deck with the note's `deck` field.

const byName = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
/** All decks, sorted by name. */
export function decks() {
  return S.childrenOf(null).map((id) => S.nodes.get(id)).filter(isDeck).sort((a, b) => byName.compare(titleOf(a.id), titleOf(b.id)));
}

/** The deck a card's note was written into, or null when the note lives in a document or on a board. */
export function homeDeck(nodeId) {
  const top = S.docOf(nodeId);
  return isDeck(top) && top.id !== nodeId ? top.id : null;
}

/** The deck of a note's cards, or null ("Ohne Stapel"). */
export function deckOf(nodeId) {
  const d = S.nodes.get(nodeId)?.deck;
  return d && isDeck(S.nodes.get(d)) ? d : homeDeck(nodeId);
}

/** Study scope for cards without a deck. */
export const NO_DECK = '_nodeck';

// ---- folders ----
// Folders are top-level nodes with kind 'folder'. Documents, boards and folders point to the
// folder that holds them with their `folder` field; the outline tree (`parent`) stays untouched.

/** The folder that holds node `n` (a node or an id), or null when it sits at the top or its folder is gone. */
export function folderOf(n) {
  if (typeof n === 'string') n = S.nodes.get(n);
  return n && n.folder && S.nodes.get(n.folder)?.kind === 'folder' ? n.folder : null;
}

/** Folders, documents and boards directly inside `folderId` (null = top level), in saved order. */
export function sideItems(folderId = null) {
  return S.childrenOf(null).map((id) => S.nodes.get(id)).filter((n) => n && !isDeck(n) && folderOf(n) === (folderId || null));
}

/** The chain of folders around `id`, outermost first (without `id` itself). */
export function folderPath(id) {
  const out = [];
  const seen = new Set([id]);
  let f = folderOf(id);
  while (f && !seen.has(f)) { seen.add(f); out.unshift(S.nodes.get(f)); f = folderOf(f); }
  return out;
}

/** Is `id` (a folder, document or board) somewhere inside folder `folderId`? */
export function inFolder(id, folderId) {
  return folderPath(id).some((f) => f.id === folderId);
}

/** Everything inside a folder, at any depth: { folders: [...], docs: [...] } (nodes). */
export function folderContents(folderId) {
  const folders = [], docs = [];
  const walk = (fid) => {
    for (const n of sideItems(fid)) {
      if (n.kind === 'folder') { if (!folders.includes(n)) { folders.push(n); walk(n.id); } } else docs.push(n);
    }
  };
  walk(folderId);
  return { folders, docs };
}

/** All folders, each with its path as text ("Schule / Bio"), sorted by that path. */
export function allFolders() {
  return S.childrenOf(null).map((id) => S.nodes.get(id)).filter(isFolder)
    .map((f) => ({ node: f, path: [...folderPath(f.id), f].map((x) => titleOf(x.id)).join(' / ') }))
    .sort((a, b) => a.path.localeCompare(b.path, 'de'));
}

export function titleOf(id) {
  const n = S.nodes.get(id);
  if (!n) return _t('Gelöscht');
  return plain(n.text || '').split('\n')[0].trim() || (isFolder(n) ? _t('Unbenannter Ordner') : isDeck(n) ? _t('Unbenannter Stapel') : isBoard(n) ? _t('Unbenanntes Canvas') : n.parent ? _t('Leere Notiz') : _t('Unbenanntes Dokument'));
}

/** Is this node, or anything that holds it (parent, folder, deck), marked private (hidden from AI)? */
export function isPrivate(id) {
  const seen = new Set(), todo = [id];
  while (todo.length) {
    const k = todo.pop();
    const n = k && !seen.has(k) ? S.nodes.get(k) : null;
    if (!n) continue;
    if (n.private) return true;
    seen.add(k);
    todo.push(n.parent, n.folder, n.deck);
  }
  return false;
}

/** When a note leaves the place that made it private without anybody choosing that (copied, split, folder dissolved), the mark goes along. */
export const keepPrivate = (id) => (isPrivate(id) ? { private: true } : {});

/** Full-text search over notes and canvas texts. Returns [{ id, kind: 'node'|'item', text, doc, score }]. */
export function search(query, limit = 40) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/).filter(Boolean);
  const out = [];
  const score = (text) => {
    const t = text.toLowerCase();
    let s = 0;
    for (const w of words) { const i = t.indexOf(w); if (i < 0) return 0; s += i === 0 ? 3 : 1; }
    if (t.startsWith(q)) s += 4;
    return s - Math.min(2, t.length / 400);
  };
  for (const n of S.nodes.values()) {
    if (n.kind === 'folder') continue;
    const text = plain(noteText(n));
    const s = score(text);
    if (s > 0) out.push({ id: n.id, kind: 'node', text, doc: S.docOf(n.id)?.id, score: s + (n.parent ? 0 : 2) });
  }
  for (const it of S.items.values()) {
    const text = it.text || it.title || '';
    if (!text) continue;
    const s = score(text);
    if (s > 0) out.push({ id: it.id, kind: 'item', text, doc: it.board, score: s });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Notes that link to `id` with [[...]] or embed it on a board. */
export function backlinks(id) {
  const title = norm(S.nodes.get(id)?.text || '');
  const out = [];
  if (title) {
    for (const n of S.nodes.values()) {
      if (n.id === id || !n.text || !n.text.includes('[[')) continue;
      for (const m of n.text.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
        if (norm(m[1]) === title) { out.push({ kind: 'node', id: n.id, text: plain(n.text), doc: S.docOf(n.id)?.id }); break; }
      }
    }
  }
  for (const it of S.items.values()) {
    if (it.type === 'note' && it.node === id && S.nodes.get(it.board) && !isUnder(id, it.board)) out.push({ kind: 'item', id: it.id, text: _t('Auf Canvas'), doc: it.board });
  }
  return out;
}

export function isUnder(id, ancestorId) {
  let n = S.nodes.get(id), guard = 0;
  while (n && n.parent && guard++ < 500) { if (n.parent === ancestorId) return true; n = S.nodes.get(n.parent); }
  return false;
}

/** Is the document or the deck of this note paused (no cards of it are practised)? */
export function isPausedDoc(nodeId) {
  return S.docOf(nodeId)?.priority === 'paused' || S.nodes.get(deckOf(nodeId))?.priority === 'paused';
}

/** Note ids that belong to a study scope: a document, a board (with notes placed on it), a deck, a folder, "exam:<id>" or NO_DECK. */
export function scopeSet(scope) {
  const set = new Set();
  if (scope === NO_DECK) { for (const c of S.cards.values()) if (!deckOf(c.node)) set.add(c.node); return set; }
  if (typeof scope === 'string' && scope.startsWith('mini:')) { // what a Mini on a board keeps, and its own deck
    const [, board, home] = scope.split(':'), list = (S.settings.miniHomes || {})[board], deck = Array.isArray(list) && list.find((x) => x?.id === home)?.deck;
    for (const it of S.itemsOf(board)) if (it.eaten === home && it.type === 'note') { set.add(it.node); for (const d of S.descendants(it.node)) set.add(d); }
    if (isDeck(S.nodes.get(deck))) { for (const c of S.cards.values()) if (deckOf(c.node) === deck) set.add(c.node); for (const d of S.descendants(deck)) set.add(d); }
    return set;
  }
  let roots;
  if (typeof scope === 'string' && scope.startsWith('exam:')) {
    const e = (S.settings.exams || []).find((x) => x && x.id === scope.slice(5));
    roots = e ? e.docs || [] : [];
  } else roots = isFolder(S.nodes.get(scope)) ? folderContents(scope).docs.map((n) => n.id) : [scope];
  for (const r of roots) {
    set.add(r);
    if (isDeck(S.nodes.get(r))) for (const c of S.cards.values()) if (deckOf(c.node) === r) set.add(c.node);
    for (const d of S.descendants(r)) set.add(d);
    // a board's scope also includes notes placed on it from elsewhere
    for (const it of S.itemsOf(r)) if (it.type === 'note' && it.node) { set.add(it.node); for (const d of S.descendants(it.node)) set.add(d); }
  }
  return set;
}

/** All cards of a scope. Asks for the scope once, not once per card: that took seconds with thousands of cards. */
export function cardsIn(scope) { const set = scopeSet(scope); return set.size ? [...S.cards.values()].filter((c) => set.has(c.node)) : []; }

/** Cards that can be studied: { due: [...], fresh: [...] }, optionally only within `scope` (document, board, deck or folder). */
export function studyQueue(now = Date.now(), scope = null) {
  const inScope = scope ? scopeSet(scope) : null;
  const due = [], fresh = [];
  for (const c of S.cards.values()) {
    if (inScope && !inScope.has(c.node)) continue;
    const n = S.nodes.get(c.node);
    if (!n || c.suspended || isPausedDoc(c.node)) continue;
    if (c.state === 'new') fresh.push(c);
    else if (c.due <= now) due.push(c);
  }
  due.sort((a, b) => a.due - b.due);
  fresh.sort((a, b) => (a.created || 0) - (b.created || 0));
  return { due, fresh };
}

/** How many new cards were introduced today (first review today). */
export function newIntroducedToday(now = Date.now()) {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const seenBefore = new Set(), today = new Set();
  for (const [card, ts] of S.reviews) {
    if (S.cards.get(card)?.known) continue; // imported with its learning progress: not new, though there is no history here
    if (ts < start.getTime()) seenBefore.add(card);
    else if (!seenBefore.has(card)) today.add(card);
  }
  return today.size;
}

export function dueCount(now = Date.now()) {
  const { due, fresh } = studyQueue(now);
  const limit = Number(S.settings.newPerDay ?? 20);
  return due.length + Math.max(0, Math.min(fresh.length, limit - newIntroducedToday(now)));
}

/** For the AI: a link to a private note must not give away its title. */
export const maskLinks = (text) => (text || '').replace(/\[\[([^\]\n]+)\]\]/g, (link, title) => (isPrivate(resolveTitle(title)) ? '[privat]' : link));

/** Plain-text export of a node subtree as an indented outline. For AI prompts: `skipPrivate`, and `seen(id)` hears what is in it. */
export function outlineText(id, maxChars = 60000, opts = {}) {
  const lines = [], say = opts.skipPrivate ? maskLinks : (t) => t;
  let size = 0;
  const walk = (nid, depth) => {
    if (size > maxChars) return;
    const n = S.nodes.get(nid);
    if (!n) return;
    if (opts.skipPrivate && isPrivate(nid)) { lines.push('  '.repeat(depth) + '- [privat]'); return; }
    opts.seen?.(nid);
    const t = say(noteText(n)).replace(/\n/g, ' ');
    const line = '  '.repeat(depth) + (depth < 0 ? '' : '- ') + t;
    lines.push(line); size += line.length;
    for (const c of S.childrenOf(nid)) walk(c, depth + 1);
  };
  const root = S.nodes.get(id);
  if (!root) return '';
  if (opts.skipPrivate && isPrivate(id)) return '[privat]';
  opts.seen?.(id);
  lines.push('# ' + say(root.text));
  for (const c of S.childrenOf(id)) walk(c, 0);
  return lines.join('\n').slice(0, maxChars);
}
