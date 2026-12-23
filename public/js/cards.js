// Turns note text into flashcards. Pure functions: no DOM, usable from Node tests.
//
//   Front >> Back        forward card
//   Front << Back        backward card (asks for Front when shown Back)
//   Front <> Back        both directions
//   Term :: Definition   concept: both directions
//   Aspect ;; Detail     descriptor: forward only, shown under its parent as context
//   Front >>             (nothing after the arrow) the child notes are the answer list
//   The {{hidden}} part  cloze: one card per {{...}}
//
// A separator only counts with a space before it and a space or line end after it,
// so code like a>>b or std::map never becomes a card by accident.
//
// The syntax only describes what a card looks like. Whether a note makes cards at all is the
// user's decision: `node.card` (see wantedCards).
//
// Cards written directly into a deck have `cardType` ('f' | 'both' | 'cloze') and keep their two
// sides in `text` and `back`, so any separator typed there is plain text. An optional `extra` is shown
// below the answer, whichever side is asked (hints and tags of imported cards).

export const CLOZE_GAP = '';      // rendered as [...]
export const CLOZE_OPEN = '';     // start of the revealed answer
export const CLOZE_CLOSE = '';

const DELIM = /(^|\s)(>>>|>>|<<|<>|::|;;)(?=\s|$)/;
const CLOZE = /\{\{([^{}]+)\}\}/g;
const DIRECTIONS = { '>>': ['f'], '>>>': ['f'], '<<': ['b'], '<>': ['f', 'b'], '::': ['f', 'b'], ';;': ['f'] };

/** Replace `inline code` with blanks of equal length so separators inside code are ignored. */
function maskCode(text) {
  return text.replace(/`[^`\n]*`/g, (m) => ' '.repeat(m.length));
}

/** Split a note into front/back around the first separator, or null if there is none. */
export function splitCard(text) {
  const m = DELIM.exec(maskCode(text));
  if (!m) return null;
  const at = m.index + m[1].length;
  const left = text.slice(0, at).trim();
  const right = text.slice(at + m[2].length).trim();
  if (!left) return null;
  return { left, right, delim: m[2], multi: right === '' };
}

function hash(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** All {{cloze}} spans with a key that stays the same when other clozes are added or moved. */
export function clozes(text) {
  const masked = maskCode(text);
  const seen = new Map();
  const out = [];
  for (const m of masked.matchAll(CLOZE)) {
    const inner = text.slice(m.index + 2, m.index + m[0].length - 2);
    const base = hash(inner.trim());
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    out.push({ key: n === 1 ? base : `${base}~${n}`, start: m.index, end: m.index + m[0].length, inner });
  }
  return out;
}

/** The cards a note should have: [{ id, node, kind: 'f'|'b'|'c', key? }]. */
export function cardSpecs(node) {
  if (!node || node.kind === 'code' || node.kind === 'divider' || node.noCards) return [];
  const text = node.text || '';
  const specs = [];
  if (node.cardType === 'f' || node.cardType === 'both') {
    if (!text.trim() || !(node.back || '').trim()) return [];
    return (node.cardType === 'both' ? ['f', 'b'] : ['f']).map((kind) => ({ id: `${node.id}:${kind}`, node: node.id, kind }));
  }
  const split = node.cardType === 'cloze' ? null : splitCard(text);
  if (split) {
    for (const dir of DIRECTIONS[split.delim]) {
      if (dir === 'b' && split.multi) continue; // a list answer cannot be asked backwards
      specs.push({ id: `${node.id}:${dir}`, node: node.id, kind: dir });
    }
  }
  for (const c of clozes(text)) specs.push({ id: `${node.id}:c:${c.key}`, node: node.id, kind: 'c', key: c.key });
  return specs;
}

/** The part of a card id behind the note id: 'f', 'b' or 'c:<key>'. */
export const cardSuffix = (card) => card.id.slice(card.node.length + 1);

/** The cards a note really gets: only when the user made it a card, without single cards they deleted. */
export function wantedCards(node) {
  if (!node?.card) return [];
  const off = new Set(node.cardsOff || []);
  return cardSpecs(node).filter((s) => !off.has(cardSuffix(s)));
}

/** One line of text for a note, including the second side of a deck card (search, export). */
export function noteText(node) {
  const t = node?.text || '';
  const line = node?.cardType && node.cardType !== 'cloze' ? `${t} ${node.cardType === 'both' ? '::' : '>>'} ${node.back || ''}` : t;
  return node?.extra ? `${line} ${node.extra}` : line;
}

const stripClozeBraces = (t) => t.replace(CLOZE, '$1');

/**
 * What to show for a card: { front, back, list } as note-markup strings.
 * `list` is the child texts when the answer is the list of child notes.
 * Returns null when the card cannot be asked (for example its answer is still empty).
 */
export function cardFaces(node, card, childTexts = []) {
  const text = node.text || '';
  const below = (answer) => (node.extra ? `${answer}\n${node.extra}` : answer);
  if (card.kind === 'c') {
    const all = clozes(text);
    const target = all.find((c) => c.key === card.key);
    if (!target) return null;
    let front = '', back = '', pos = 0;
    for (const c of all) {
      const before = text.slice(pos, c.start);
      front += before; back += before;
      if (c === target) { front += CLOZE_GAP; back += CLOZE_OPEN + c.inner + CLOZE_CLOSE; }
      else { front += c.inner; back += c.inner; }
      pos = c.end;
    }
    front += text.slice(pos); back += text.slice(pos);
    return { front, back: below(back), list: null, cloze: true };
  }
  if (node.cardType) return card.kind === 'f' ? { front: text, back: below(node.back || ''), list: null } : { front: node.back || '', back: below(text), list: null };
  const split = splitCard(text);
  if (!split) return null;
  const left = stripClozeBraces(split.left), right = stripClozeBraces(split.right);
  if (split.multi) {
    const list = childTexts.filter((t) => t.trim());
    if (card.kind !== 'f' || !list.length) return null;
    return { front: left, back: '', list };
  }
  return card.kind === 'f' ? { front: left, back: right, list: null } : { front: right, back: left, list: null };
}
