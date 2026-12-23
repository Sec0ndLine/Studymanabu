// Decks and deliberate card creation. Cards only come into being through the functions in this
// file (or a note that carries `card: true` from them); writing ">>" in a note is not enough.
// No DOM in here, so it can be tested in Node. Dialogs and menus are in cardui.js.

import { t as _t, T as _T } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import { cardSpecs, cardSuffix, splitCard } from './cards.js';

export function createDeck(name, color = null) {
  const id = S.uid();
  S.putNode(id, { parent: null, pos: S.posAfter(null, undefined), text: name.trim() || _t('Neuer Stapel'), kind: 'deck', noCards: true, color });
  return id;
}

/** Would this note give cards if the user asked for it? */
export const canBeCard = (node) => cardSpecs({ ...node, noCards: false }).length > 0;

/** Turn a note into a card, optionally in a deck. Returns the number of cards it has now. */
export function makeCard(nodeId, deckId) {
  S.putNode(nodeId, { card: true, noCards: undefined, cardsOff: undefined, ...(deckId === undefined ? {} : { deck: deckId || undefined }) });
  return S.cardsOf(nodeId).length;
}

const fieldsOf = ({ type, front, back }) => ({ cardType: type, text: front.trim(), back: type === 'cloze' ? undefined : (back || '').trim() });

/** Write a new card directly into a deck. type: 'f' (one way), 'both' or 'cloze'. Returns its note id. */
export function addCard(deckId, fields) {
  const id = S.uid();
  S.putNode(id, { parent: deckId, pos: S.posAfter(deckId, undefined), card: true, ...fieldsOf(fields) });
  return id;
}

/** Both sides of a card note as form fields, or null when its answer is a list of sub-notes. */
export function cardFields(node) {
  if (node.cardType) return { type: node.cardType, front: node.text || '', back: node.back || '' };
  const split = splitCard(node.text || '');
  if (!split) return { type: 'cloze', front: node.text || '', back: '' };
  if (split.multi) return null;
  if (split.delim === '<<') return { type: 'f', front: split.right, back: split.left };
  return { type: ['::', '<>'].includes(split.delim) ? 'both' : 'f', front: split.left, back: split.right };
}

export function updateCard(nodeId, fields) {
  const before = S.nodes.get(nodeId);
  const extra = fields.extra === undefined ? {} : { extra: fields.extra.trim() || undefined };
  S.putNode(nodeId, { ...fieldsOf(fields), ...extra, cardsOff: before.cardType === fields.type ? before.cardsOff : undefined });
}

/**
 * Delete single cards. Notes in documents and on boards always stay; a card that only lives in a
 * deck disappears together with its last direction.
 */
export function deleteCards(cardIds) {
  const byNode = new Map();
  for (const id of cardIds) {
    const c = S.cards.get(id);
    if (c) byNode.set(c.node, [...(byNode.get(c.node) || []), c]);
  }
  S.tx(() => {
    for (const [nodeId, gone] of byNode) {
      const node = S.nodes.get(nodeId);
      if (gone.length < S.cardsOf(nodeId).length) S.putNode(nodeId, { cardsOff: [...(node.cardsOff || []), ...gone.map(cardSuffix)] });
      else if (KB.homeDeck(nodeId)) S.deleteNode(nodeId);
      else S.putNode(nodeId, { card: undefined, cardsOff: undefined, deck: undefined, ...KB.keepPrivate(nodeId) });
    }
  });
}

/** Put the cards of these notes into a deck (null = no deck, only possible for cards that come from a note). */
export function moveToDeck(nodeIds, deckId) {
  S.tx(() => {
    for (const id of new Set(nodeIds)) {
      const home = KB.homeDeck(id);
      if (!home) S.putNode(id, { deck: deckId || undefined });
      else if (deckId && home !== deckId) S.putNode(id, { parent: deckId, pos: S.posAfter(deckId, undefined), deck: undefined });
    }
  });
}

// ---- copying notes ----
const PLACE = ['id', 'parent', 'pos', 'created', 'updated', 'folder'];
const without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
/** A note with everything below it and what was learned about it, for the clipboard. */
export const noteTree = (id, top = true) => ({ node: { ...S.nodes.get(id), ...(top ? KB.keepPrivate(id) : {}) }, cards: S.cardsOf(id), kids: S.childrenOf(id).map((k) => noteTree(k, false)) });
/**
 * Puts such a tree under `parent` and returns the id of its first note. A note that is gone by now (cut out) comes
 * back as itself with its learning state. A copy starts without flashcards, so nothing is learned twice.
 */
export function plantTree({ node, cards, kids }, parent, after) {
  const back = !S.nodes.has(node.id), id = back ? node.id : S.uid();
  S.tx(() => {
    S.putNode(id, { ...without(node, back ? PLACE : [...PLACE, 'deck', 'card', 'cardsOff']), ...(node.kind === 'board' ? { kind: 'text' } : {}), parent, pos: S.posAfter(parent, after) });
    if (back) restoreCards(cards);
    let last;
    for (const k of kids) last = plantTree(k, id, last);
  });
  return id;
}
/** Gives the cards of a note that came back their learning state again. */
export const restoreCards = (cards) => { for (const c of cards) if (S.cards.has(c.id)) S.putCard(c.id, c); };

/** Cards of a deck: `own` were written into it, `linked` come from notes that stay when the deck goes. */
export function deckCards(deckId) {
  const own = [], linked = [];
  for (const c of S.cards.values()) if (KB.deckOf(c.node) === deckId) (KB.homeDeck(c.node) === deckId ? own : linked).push(c);
  return { own, linked };
}

export function deleteDeck(deckId) {
  const hidden = S.nodes.get(deckId)?.private ? { private: true } : {}; // cards of a private deck stay private
  S.tx(() => {
    for (const n of [...S.nodes.values()]) if (n.deck === deckId) S.putNode(n.id, { deck: undefined, ...hidden });
    S.deleteNode(deckId);
  });
}

// ---- once, when coming from a version that made cards automatically ----
/** Notes of the sample content that used to become cards without being asked for. */
const SAMPLES = new Set([
  'Was bedeutet FSRS >> Free Spaced Repetition Scheduler, ein moderner Wiederhol-Algorithmus',
  'Spaced Repetition :: Wiederholen in wachsenden Abständen, kurz bevor man vergisst',
  'Die Hauptstadt von Australien ist {{Canberra}}.',
  'Lichtreaktion :: findet in den Thylakoiden statt', 'Calvin-Zyklus :: fixiert CO₂ im Stroma',
  'Produkt der Photosynthese >> Glucose und Sauerstoff',
]);

/** Keep existing cards as deliberate ones, but drop sample cards that were never practised. */
export function migrate() {
  if (S.settings.cardsOnRequest) return;
  S.tx(() => {
    for (const id of new Set([...S.cards.values()].map((c) => c.node))) {
      const n = S.nodes.get(id);
      if (!n || n.card) continue;
      const sample = [...SAMPLES].some((s) => s === n.text || _t(s) === n.text) && S.cardsOf(id).every((c) => !c.reps);
      S.putNode(id, { card: !sample });
    }
  }, { undo: false });
  S.setSetting('cardsOnRequest', true);
}
