// In-memory copy of the whole knowledge base, with transactions, undo/redo and
// background saving to the local server. Three kinds of records:
//   n: notes (the outline tree; boards are notes with kind 'board')
//   c: flashcards (scheduling state, derived from notes the user turned into cards)
//   i: canvas items (things placed on a board)

import { api } from './net.js';
import { wantedCards } from './cards.js';
import { newCardState } from './fsrs.js';
import { bindLang, t } from './i18n.js';

export const maps = { n: new Map(), c: new Map(), i: new Map() };
export const nodes = maps.n, cards = maps.c, items = maps.i;
export const reviews = [];            // [cardId, ts, rating]
export const settings = {};
bindLang(() => settings.lang);
export const meta = {};

const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (info) => { for (const fn of listeners) fn(info); };

export const uid = () => {
  const a = new Uint8Array(9);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => (b % 36).toString(36)).join('');
};

// ---- derived indexes (rebuilt lazily) ----
let kids = null, cardsByNode = null, itemsByBoard = null;
const ROOT = '';

function buildKids() {
  kids = new Map();
  for (const n of nodes.values()) {
    const k = n.parent || ROOT;
    if (!kids.has(k)) kids.set(k, []);
    kids.get(k).push(n);
  }
  for (const [k, arr] of kids) kids.set(k, arr.sort((a, b) => a.pos - b.pos || (a.id < b.id ? -1 : 1)).map((n) => n.id));
}
export function childrenOf(id) { if (!kids) buildKids(); return kids.get(id || ROOT) || []; }
export function cardsOf(nodeId) {
  if (!cardsByNode) {
    cardsByNode = new Map();
    for (const c of cards.values()) { if (!cardsByNode.has(c.node)) cardsByNode.set(c.node, []); cardsByNode.get(c.node).push(c); }
  }
  return cardsByNode.get(nodeId) || [];
}
export function itemsOf(boardId) {
  if (!itemsByBoard) {
    itemsByBoard = new Map();
    for (const it of items.values()) { if (!itemsByBoard.has(it.board)) itemsByBoard.set(it.board, []); itemsByBoard.get(it.board).push(it); }
    for (const arr of itemsByBoard.values()) arr.sort((a, b) => (a.z || 0) - (b.z || 0));
  }
  return itemsByBoard.get(boardId) || [];
}
function invalidate(t) { if (t === 'n') kids = null; else if (t === 'c') cardsByNode = null; else itemsByBoard = null; }

export function ancestors(id) {
  const out = [];
  let n = nodes.get(id), guard = 0;
  while (n && n.parent && guard++ < 500) { n = nodes.get(n.parent); if (n) out.unshift(n); }
  return out;
}
export function descendants(id, out = []) {
  for (const c of childrenOf(id)) { out.push(c); descendants(c, out); }
  return out;
}
export function docOf(id) { const a = ancestors(id); return a.length ? a[0] : nodes.get(id); }

// ---- transactions ----
let cur = null;
const undoStack = [], redoStack = [];
let pending = [];                     // ops waiting to be saved
let saveTimer = null, saving = false;
export const saveState = { status: 'saved', error: '' };

function record(t, id, before, after) {
  const key = t + ':' + id;
  const c = cur.changes.get(key);
  if (c) c.after = after; else cur.changes.set(key, { t, id, before, after });
}

function raw(t, id, value) {
  const map = maps[t];
  const before = map.get(id) ?? null;
  if (value == null) map.delete(id); else map.set(id, value);
  invalidate(t);
  record(t, id, before, value ?? null);
}

/** Run several changes as one undoable step. `coalesce`: merge with the previous step of the same key (typing). */
export function tx(fn, opts = {}) {
  if (cur) return fn();
  cur = { changes: new Map(), coalesce: opts.coalesce || null, undo: opts.undo !== false, time: Date.now(), extra: [] };
  let result;
  try { result = fn(); } finally {
    const t = cur;
    cur = null;
    commit(t, opts);
  }
  return result;
}

function commit(t, opts) {
  const changes = [...t.changes.values()].filter((c) => JSON.stringify(c.before) !== JSON.stringify(c.after));
  if (!changes.length && !t.extra.length) return;
  if (changes.length && t.undo) {
    const top = undoStack[undoStack.length - 1];
    if (t.coalesce && top && top.coalesce === t.coalesce && t.time - top.time < 1500) {
      for (const c of changes) {
        const prev = top.changes.find((p) => p.t === c.t && p.id === c.id);
        if (prev) prev.after = c.after; else top.changes.push(c);
      }
      top.time = t.time;
    } else {
      undoStack.push({ changes, coalesce: t.coalesce, time: t.time });
      if (undoStack.length > 300) undoStack.shift();
    }
    redoStack.length = 0;
  }
  const ops = changes.map((c) => ({ t: c.t, id: c.id, v: c.after })).concat(t.extra);
  enqueue(ops);
  emit({ changes, source: opts.source || 'local' });
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** `now` with only those fields set back that differ between `from` and `to`. */
function patched(now, from, to) {
  const out = { ...now };
  for (const k of new Set([...Object.keys(from), ...Object.keys(to)])) if (!same(from[k], to[k])) { if (k in to) out[k] = to[k]; else delete out[k]; }
  return out;
}
/**
 * Takes a step back or runs it again. What happened to a record since then without being part of the step stays:
 * a rating, a measured height, a change from another window.
 */
function replay(step, dir) {
  const ops = [], changes = [];
  for (const c of step.changes) {
    const [from, to] = dir === 'undo' ? [c.after, c.before] : [c.before, c.after], now = maps[c.t].get(c.id) ?? null;
    let v = to;
    if (from && to) { if (!now) continue; v = patched(now, from, to); } // deleted elsewhere: nothing to change any more
    else if (!to && now) { if (dir === 'undo') c.after = now; else c.before = now; } // it comes back the way it leaves now
    if (v == null) maps[c.t].delete(c.id); else maps[c.t].set(c.id, v);
    invalidate(c.t);
    ops.push({ t: c.t, id: c.id, v }); changes.push({ t: c.t, id: c.id, before: now, after: v });
  }
  enqueue(ops);
  emit({ changes, source: dir });
}
export function undo() { const s = undoStack.pop(); if (!s) return false; redoStack.push(s); replay(s, 'undo'); return true; }
/** An undo function for the latest change only: does nothing when something else was changed since. */
export function undoLast() {
  const step = undoStack[undoStack.length - 1];
  return () => (step && undoStack[undoStack.length - 1] === step ? undo() : false);
}
export function redo() { const s = redoStack.pop(); if (!s) return false; undoStack.push(s); replay(s, 'redo'); return true; }

/** Note fields that decide which cards a note has. */
const CARD_FIELDS = ['text', 'kind', 'noCards', 'card', 'cardsOff', 'cardType', 'back'];

// ---- record helpers (call inside tx, or alone as a one-change step) ----
export function putNode(id, patch, opts = {}) {
  return tx(() => {
    const before = nodes.get(id);
    const now = Date.now();
    const after = before ? { ...before, ...patch, updated: now } : { id, parent: null, pos: 0, text: '', kind: 'text', created: now, updated: now, ...patch };
    raw('n', id, after);
    if (!before || CARD_FIELDS.some((k) => before[k] !== after[k])) syncCards(after);
    return after;
  }, opts);
}

/**
 * Many new notes with exactly these cards, as one step (an import). putNode would look up the cards after
 * every note, which takes minutes with thousands of them. Existing records are never overwritten.
 */
export function addMany(newNodes, newCards) {
  tx(() => {
    for (const n of newNodes) if (!nodes.has(n.id)) raw('n', n.id, n);
    for (const c of newCards) if (!cards.has(c.id)) raw('c', c.id, c);
  });
}

export function deleteNode(id) {
  tx(() => {
    const gone = new Set([...descendants(id), id]);
    for (const d of gone) {
      for (const c of [...cardsOf(d)]) raw('c', c.id, null);
      for (const it of [...itemsOf(d)]) raw('i', it.id, null);     // items on a deleted board
    }
    // cards placed on other boards that show a deleted note, and arrows attached to them
    const goneItems = new Set();
    for (const it of items.values()) if (it.type === 'note' && gone.has(it.node)) goneItems.add(it.id);
    for (const it of items.values()) if (it.type === 'arrow' && (goneItems.has(it.from) || goneItems.has(it.to))) goneItems.add(it.id);
    for (const iid of goneItems) if (items.has(iid)) raw('i', iid, null);
    for (const d of gone) raw('n', d, null);
  });
}

function syncCards(node) {
  const want = wantedCards(node);
  const have = cardsOf(node.id);
  const wantIds = new Set(want.map((s) => s.id));
  for (const c of [...have]) if (!wantIds.has(c.id)) raw('c', c.id, null);
  for (const s of want) if (!cards.has(s.id)) raw('c', s.id, { ...s, ...newCardState(), created: Date.now() });
}

export function putCard(id, patch) { tx(() => { const b = cards.get(id); if (b) raw('c', id, { ...b, ...patch }); }); }
export function putItem(id, patch, opts = {}) {
  return tx(() => {
    const before = items.get(id);
    const after = before ? { ...before, ...patch } : { id, ...patch };
    raw('i', id, after);
    return after;
  }, opts);
}
export function deleteItem(id) { tx(() => raw('i', id, null)); }

export function addReview(cardId, rating, data) {
  const ts = Date.now();
  reviews.push([cardId, ts, rating, data?.ms || 0]);
  const op = { t: 'r', v: { card: cardId, ts, rating, data } };
  if (cur) cur.extra.push(op); else enqueue([op]);
}
export function setSetting(k, v) {
  settings[k] = v;
  enqueue([{ t: 's', k, v }]);
  emit({ changes: [], source: 'settings' });
}

/** Saves everything and waits for it. False when that did not work. */
export async function saved() {
  do { await flush(); if (saving) await new Promise((r) => setTimeout(r, 30)); } while (saving || (pending.length && saveState.status !== 'error'));
  return !pending.length;
}

/** Position for a new child of `parent`, placed right after sibling `afterId` (or first if null, last if undefined). */
export function posAfter(parent, afterId) {
  const sibs = childrenOf(parent).map((id) => nodes.get(id));
  if (afterId === undefined) return sibs.length ? sibs[sibs.length - 1].pos + 1 : 1;
  if (afterId === null) return sibs.length ? sibs[0].pos - 1 : 1;
  const i = sibs.findIndex((s) => s.id === afterId);
  if (i < 0 || i === sibs.length - 1) return (sibs.length ? sibs[sibs.length - 1].pos : 0) + 1;
  return (sibs[i].pos + sibs[i + 1].pos) / 2;
}

// ---- saving ----
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('studycraft') : null;
if (channel) {
  channel.onmessage = (e) => {
    if (e.data.reload) { drop(); location.reload(); return; }
    if (early) early.push(...e.data.ops || []); else mirror(e.data.ops || []);
  };
}
/** Another window of this app changed something: show it here without saving it again. */
function mirror(ops) {
  const changes = [];
  for (const op of ops) {
    if (op.t in maps) {
      const before = maps[op.t].get(op.id) ?? null;
      if (op.v == null) maps[op.t].delete(op.id); else maps[op.t].set(op.id, op.v);
      invalidate(op.t);
      changes.push({ t: op.t, id: op.id, before, after: op.v });
    } else if (op.t === 'r') reviews.push([op.v.card, op.v.ts, op.v.rating, op.v.data?.ms || 0]);
    else if (op.t === 's') settings[op.k] = op.v;
  }
  emit({ changes, source: 'remote' });
}
let early = [];                       // changes from other windows that arrive while the data is still loading
let halted = false;
/** After a backup was restored nothing from before may be written over it, not from any window. The page has to be loaded again. */
function drop() { halted = true; pending = []; clearTimeout(saveTimer); }
export function halt() { drop(); channel?.postMessage({ reload: true }); }

function enqueue(ops) {
  if (!ops.length || halted) return;
  for (const op of ops) pending.push(op);
  channel?.postMessage({ ops });
  saveState.status = 'saving';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}

/** Only the last state of each record: dragging many items leaves one change per item for every movement of the mouse. */
function latest(ops) {
  const last = new Map();
  for (const op of ops) { const key = op.t === 'r' ? op : op.t + ':' + (op.id ?? op.k); last.delete(key); last.set(key, op); }
  return [...last.values()];
}
export async function flush() {
  if (saving || halted || !pending.length) return;
  saving = true;
  const batch = latest(pending);
  pending = [];
  try {
    const res = await api('/api/ops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops: batch }) });
    if (!res.ok) throw new Error(t('Server antwortete {0}', [res.status]));
    saveState.status = pending.length ? 'saving' : 'saved';
    saveState.error = '';
  } catch (e) {
    pending = halted ? [] : batch.concat(pending); // keep the changes and try again
    saveState.status = 'error';
    saveState.error = e.message;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 3000);
  } finally {
    saving = false;
    emit({ changes: [], source: 'save' });
    if (pending.length && saveState.status !== 'error') flush();
  }
}

export async function load() {
  const res = await api('/api/all');
  if (!res.ok) throw new Error(t('Daten konnten nicht geladen werden ({0})', [res.status]));
  const data = await res.json();
  for (const n of data.nodes) nodes.set(n.id, n);
  for (const c of data.cards) cards.set(c.id, c);
  for (const it of data.items) items.set(it.id, it);
  reviews.push(...data.reviews);
  Object.assign(settings, data.settings);
  Object.assign(meta, data.meta);
  kids = cardsByNode = itemsByBoard = null;
  const missed = early || []; early = null;
  if (missed.length) mirror(missed.filter((op) => op.t !== 'r' || !reviews.some(([c, ts]) => c === op.v.card && ts === op.v.ts)));
}

export const hasPendingChanges = () => pending.length > 0 || saving;
