// Everything the AI may see of the knowledge base goes through this file.
// Private notes, and everything inside private documents, boards, folders or decks, are left out here.

import { pick } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import { cardFaces, noteText as fullText } from './cards.js';
import { plain } from './markup.js';

export const HIDDEN = '[privat]';

// ---- what was given out ----
let listener = null; // hears every id whose text or title leaves this file
const tell = (id) => { listener?.(id); return true; };
/** May the AI see this note? If so, it is written down as given out. */
const shown = (id) => !KB.isPrivate(id) && tell(id);
const outline = (id, max) => KB.outlineText(id, max, { skipPrivate: true, seen: tell });

/**
 * Remembers what one conversation has shown the AI, because every message sends all earlier ones again.
 * `stale()` is true once any of it is private, even if it was deleted right after.
 */
export function record() {
  const seen = new Set();
  let gone = false;
  const check = () => { for (const id of seen) if (S.items.has(id) ? itemHidden(S.items.get(id)) : KB.isPrivate(id)) { gone = true; return; } };
  const MARKS = ['private', 'parent', 'folder', 'deck', 'board', 'node'];
  S.onChange(({ changes }) => { if (!gone && seen.size && changes.some((c) => c.after && MARKS.some((k) => c.before?.[k] !== c.after[k]))) check(); });
  return {
    /** Runs `fn` and notes everything it reads. `fn` must not wait for anything. */
    run(fn) { const old = listener; listener = (id) => seen.add(id); try { return fn(); } finally { listener = old; } },
    stale() { if (!gone) check(); return gone; },
    reset() { seen.clear(); gone = false; },
  };
}

/** Title for the AI: the title of a private note is private too. */
export const title = (id) => (shown(id) ? plain(KB.maskLinks(S.nodes.get(id)?.text)).split('\n')[0].trim() || KB.titleOf(id) : HIDDEN);
export const itemHidden = (it) => KB.isPrivate(it.board) || (it.type === 'note' && KB.isPrivate(it.node));

/** One note with everything below it, or null when it is private. */
export const noteText = (id, max = 4000) => (KB.isPrivate(id) ? null : outline(id, max));
/** A passage somebody selected inside a note, or null when the note is private. */
export const passage = (id, text) => (shown(id) ? KB.maskLinks(text) : null);
/** `value` when the note, document or board is not private, else null. */
export const unlessPrivate = (id, value) => (id && KB.isPrivate(id) ? null : value);
/** Question and answer of a card, or null when its note is private. `partial`: a private sub-item is missing in the answer. */
export function cardText(cardId) {
  const card = S.cards.get(cardId), node = card && S.nodes.get(card.node);
  if (!node || !shown(node.id)) return null;
  const kids = S.childrenOf(node.id);
  const f = cardFaces(node, card, kids.map((id) => (shown(id) ? S.nodes.get(id)?.text || '' : HIDDEN)));
  const say = (text) => plain(KB.maskLinks(text));
  return f && { front: say(f.front), back: f.list ? f.list.map(say).join('; ') : say(f.back), partial: !!f.list && kids.some((id) => KB.isPrivate(id)) };
}
/** The text of something on a board with everything below it, one line each. Null when it is private. */
export function itemLines(it) {
  if (itemHidden(it)) return null;
  tell(it.id);
  if (it.type !== 'note') return [it.type === 'frame' ? it.title : it.text].map(KB.maskLinks);
  return [it.node, ...S.descendants(it.node)].filter(shown).map((id) => KB.maskLinks(S.nodes.get(id)?.text));
}

export function describeItems(ids) {
  return ids.map((id) => S.items.get(id)).filter((it) => it && !KB.isPrivate(it.board) && tell(it.id)).map((it) => {
    const base = { item_id: it.id, type: it.type, x: Math.round(it.x || 0), y: Math.round(it.y || 0) };
    if (it.type === 'note') {
      if (!shown(it.node)) return { ...base, text: HIDDEN };
      const n = S.nodes.get(it.node);
      return { ...base, note_id: it.node, text: KB.maskLinks(n?.text), children: S.childrenOf(it.node).filter((k) => !KB.isPrivate(k)).slice(0, 12).filter(shown).map((k) => KB.maskLinks(S.nodes.get(k)?.text)) };
    }
    if (it.type === 'frame') return { ...base, title: KB.maskLinks(it.title) };
    return { ...base, text: KB.maskLinks(it.text) };
  });
}

/** What the user has open. `c` is app.context(). */
export function context(c) {
  if (c.id && KB.isPrivate(c.id)) return { kind: c.kind, title: HIDDEN, note: pick('Privat: Der Inhalt ist für dich nicht sichtbar.', 'Private: you cannot see the content.') };
  const out = { kind: c.kind, id: c.id, title: c.id && S.nodes.has(c.id) ? title(c.id) : c.title };
  if (c.kind === 'doc' && c.id) out.outline = outline(c.id, 20000);
  if (c.kind === 'board') { out.selected = describeItems(c.board?.selected || []); out.visible = describeItems((c.board?.visible || []).slice(0, 80)); }
  return out;
}

export function listDocuments() {
  return KB.topLevel().filter((n) => !KB.isPrivate(n.id)).map((n) => ({ id: n.id, title: title(n.id), kind: n.kind === 'board' ? 'board' : 'doc', folder: KB.folderPath(n.id).map((f) => title(f.id)).join(' / ') || undefined }));
}

const found = (r) => { const it = S.items.get(r.id); return plain(KB.maskLinks(r.kind === 'node' ? fullText(S.nodes.get(r.id)) : it.text || it.title)); };
export function search(query) {
  return KB.search(query || '', Infinity)
    .filter((r) => (r.kind === 'item' ? !itemHidden(S.items.get(r.id)) : !KB.isPrivate(r.id)))
    .slice(0, 25)
    .map((r) => (tell(r.id), { id: r.kind === 'node' ? r.id : undefined, text: found(r).slice(0, 300), in: title(r.doc), doc_id: r.doc }));
}

export function readNote(id) {
  const n = S.nodes.get(id);
  if (!n) return { error: pick('Keine Notiz mit dieser ID.', 'There is no note with this ID.') };
  if (KB.isPrivate(id)) return { error: pick('Diese Notiz ist privat.', 'This note is private.') };
  if (n.kind === 'board') return { note: pick('Das ist ein Canvas, nutze read_board.', 'This is a canvas, use read_board.'), outline: outline(id, 30000) };
  return { outline: outline(id, 40000) };
}

export function readBoard(id) {
  if (!id || !S.nodes.get(id)) return { error: pick('Kein Canvas mit dieser ID.', 'There is no canvas with this ID.') };
  if (KB.isPrivate(id)) return { error: pick('Dieses Canvas ist privat.', 'This canvas is private.') };
  const items = S.itemsOf(id);
  return {
    title: title(id),
    cards: describeItems(items.filter((it) => it.type !== 'arrow' && it.type !== 'ink').map((it) => it.id)),
    arrows: items.filter((it) => it.type === 'arrow' && it.from && it.to).map((a) => ({ from: a.from, to: a.to, label: a.label && KB.maskLinks(a.label) })),
    drawings: items.filter((it) => it.type === 'ink').length,
  };
}

/** What the Mini on a board may show a model: visible notes and their questions. Null for a private board. */
export function petView(boardId, ids, questions = []) {
  if (!boardId || !S.nodes.get(boardId) || KB.isPrivate(boardId)) return null;
  const items = ids.map((id) => S.items.get(id)).filter((it) => it && it.board === boardId);
  return {
    title: title(boardId),
    text: boardText(items).slice(0, 6000),
    questions: questions.filter((q) => q.node && S.nodes.has(q.node) && !KB.isPrivate(q.node) && KB.maskLinks(fullText(S.nodes.get(q.node))) === fullText(S.nodes.get(q.node))).slice(0, 8).map((q) => q.text.slice(0, 200)),
  };
}

/** What the model sees when it designs the spirit of a whole board. Null for a private board. */
export function subjectView(boardId) {
  if (!boardId || !S.nodes.get(boardId) || KB.isPrivate(boardId)) return null;
  return { title: title(boardId), text: boardText(S.itemsOf(boardId)).slice(0, 5000) };
}

/** Text of a board (or of some of its items) for making flashcards. */
export function boardText(items) {
  const parts = [];
  for (const it of items) {
    if (itemHidden(it)) continue;
    tell(it.id);
    if (it.type === 'note') parts.push(outline(it.node, 8000));
    else if (it.text) parts.push('- ' + KB.maskLinks(it.text));
  }
  return parts.join('\n\n').slice(0, 60000);
}
