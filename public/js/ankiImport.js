// Turns what was read from an Anki export (ankiRead.js) into the notes and cards of this app.
// Pure functions: no DOM, no store, usable from Node tests.
//
// Two steps: convert() once for the whole file (the preview shows it), build() for what was chosen.

import { t as _t } from './i18n.js';
import { clozes, cardSpecs } from './cards.js';
import { DEFAULT_W, newCardState, DAY } from './fsrs.js';
import { htmlToText, tokens } from './ankiHtml.js';
import { mediaKey, breathe } from './ankiRead.js';

const GAP = '\uE110', GAP_END = '\uE111', SHOWN = '\uE112', SHOWN_END = '\uE113';
const MAX_TEXT = 20000;

// ---------- cloze ----------
/** A field with {{c1::answer::hint}} -> [{ text } | { numbers, parts, hint }]. */
export function parseCloze(field) {
  const root = { parts: [] }, open = [root];
  const re = /\{\{c(\d{1,3}(?:,\d{1,3})*)::|::|\}\}/g;
  let last = 0, m;
  const push = (to) => { const top = open[open.length - 1], s = field.slice(last, to); if (s) { if (top.hint != null) top.hint += s; else top.parts.push(s); } };
  while ((m = re.exec(field))) {
    const top = open[open.length - 1];
    if (m[1]) {
      if (open.length > 8 || top.hint != null) continue;
      push(m.index);
      const node = { numbers: m[1].split(',').map(Number), parts: [], hint: null };
      top.parts.push(node); open.push(node);
    } else if (m[0] === '}}') {
      if (open.length === 1) continue;
      push(m.index); open.pop();
    } else {
      if (open.length === 1 || top.hint != null) continue;
      push(m.index); top.hint = '';
    }
    last = re.lastIndex;
  }
  push(field.length);
  // a gap that is never closed is text
  while (open.length > 1) { const node = open.pop(), parent = open[open.length - 1].parts; parent.splice(parent.indexOf(node), 1, `{{c${node.numbers.join(',')}::`, ...node.parts, ...(node.hint != null ? ['::' + node.hint] : [])); }
  return root.parts;
}
const clozeText = (parts, number, side) => parts.map((p) => {
  if (typeof p === 'string') return p;
  if (!p.numbers.includes(number)) return clozeText(p.parts, number, side);
  if (side === 'front') return GAP + (p.hint ? `[${p.hint}]` : '[…]') + GAP_END;
  return SHOWN + clozeText(p.parts, number, side) + SHOWN_END;
}).join('');
/** Every gap with its depth, in the order of the text. */
const allGaps = (parts, depth = 0) => parts.flatMap((p) => (typeof p === 'string' ? [] : [{ ...p, depth }, ...allGaps(p.parts, depth + 1)]));

// ---------- templates ----------
/** Is there nothing to see in this field? (Anki's rule for {{#Field}}.) */
const blank = (html) => !String(html ?? '').replace(/<\/?(?:br|div|p)\b[^<>]*>|&nbsp;|\s/gi, '');

/** "漢字[かんじ]" as the three furigana filters show it. */
const furigana = {
  furigana: (s) => s.replace(/ ?([^ >[\]]+?)\[(?!sound:)([^\]]*)\]/g, '$1（$2）'),
  kana: (s) => s.replace(/ ?([^ >[\]]+?)\[(?!sound:)([^\]]*)\]/g, '$2'),
  kanji: (s) => s.replace(/ ?([^ >[\]]+?)\[(?!sound:)([^\]]*)\]/g, '$1'),
};

/**
 * renderTemplate(template, { field(name) -> html | undefined, cloze: { number, side } | null, side }) ->
 * { html, hints: [field names asked for with {{hint:…}} on this side], typed: [...] }
 */
export function renderTemplate(template, ctx) {
  const hints = [], typed = [];
  const parts = String(template).split(/\{\{([^{}]*)\}\}/);
  let html = '';
  const hidden = []; // one entry per open {{#…}} / {{^…}}
  for (let i = 0; i < parts.length; i++) {
    const off = hidden.includes(true);
    if (!(i & 1)) { if (!off) html += parts[i]; continue; }
    const tag = parts[i].trim();
    if (tag[0] === '#' || tag[0] === '^') {
      const name = tag.slice(1).trim(), cloze = /^c(\d+)$/.exec(name);
      const empty = cloze && ctx.number != null ? Number(cloze[1]) !== ctx.number : blank(ctx.field(name));
      hidden.push(tag[0] === '#' ? empty : !empty);
      continue;
    }
    if (tag[0] === '/') { hidden.pop(); continue; }
    if (off || html.length > 4 * MAX_TEXT) continue;
    const filters = tag.split(':'), name = filters.pop().trim();
    if (name === 'FrontSide') continue;
    let value = ctx.field(name);
    if (value === undefined) continue;
    for (const filter of filters.reverse().map((f) => f.trim())) {
      if (filter === 'cloze' && ctx.number != null) value = clozeText(parseCloze(value), ctx.number, ctx.side);
      else if (filter === 'cloze-only' && ctx.number != null) value = allGaps(parseCloze(value)).filter((g) => g.numbers.includes(ctx.number)).map((g) => clozeText(g.parts, -1, 'back')).join(', ');
      else if (filter === 'type') { typed.push(name); if (ctx.side === 'front') value = ''; }
      else if (filter === 'hint') { if (!blank(value)) hints.push(name); if (ctx.side === 'front') value = ''; }
      else if (filter === 'text') value = tokens(String(value)).map((t) => t.text ?? ' ').join('');
      else if (Object.hasOwn(furigana, filter)) value = furigana[filter](value);
      else if (filter === 'tts' || filter.startsWith('tts ')) value = '';
    }
    html += value;
  }
  return { html, hints, typed };
}

// ---------- decks and tags ----------
export const deckName = (anki) => String(anki || 'Default').split('::').map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' / ').slice(0, 200) || 'Default';
export function tagLine(tags) {
  return [...new Set(tags.map((tag) => tag.replace(/::/g, '/').replace(/[^\p{L}\p{N}_\-/]+/gu, '_').replace(/^[-/]+/, '').slice(0, 60)).filter(Boolean))].slice(0, 30).map((tag) => '#' + tag).join(' ');
}

// ---------- one note ----------
// files by name, so a sound on both sides of a card, or on two cards, counts once
const emptyLoss = () => ({ sound: new Set(), remote: new Set(), missing: new Set(), svg: new Set(), cut: new Set() });
export const imageMarker = (i) => `\uE100${i}\uE101`;

/** Converts HTML for one note; pictures and sounds are noted in `loss` and `used`. */
function converter(data, images, loss, used) {
  const hooks = {
    image(src) {
      if (/^\s*(?:[a-z][a-z0-9+.-]+:|\/\/)/i.test(src)) { loss.remote.add(src); return _t('[Bild aus dem Internet]'); }
      let name = mediaKey(src);
      if (!data.media.has(name)) { try { name = mediaKey(decodeURIComponent(src)); } catch { /* not encoded */ } }
      if (!data.media.has(name)) { loss.missing.add(name); return _t('[Bild fehlt]'); }
      if (/\.svgz?$/i.test(name)) { loss.svg.add(name); return _t('[Bild]'); }
      let i = images.index.get(name);
      if (i === undefined) { i = images.names.push(name) - 1; images.index.set(name, i); }
      used.add(i);
      return imageMarker(i);
    },
    sound(name) { loss.sound.add(name); return _t('[Ton]'); },
  };
  return (html) => {
    const text = htmlToText(html, hooks);
    if (text.length <= MAX_TEXT) return text;
    loss.cut.add(html);
    return text.slice(0, MAX_TEXT) + '…';
  };
}

const hasAnswerLine = /<hr\b[^<>]*\bid\s*=\s*["']?answer\b[^<>]*>/i;
/** Shows the revealed gaps of a forward card highlighted, where that does not break a formula or other marks. */
const marked = (text) => text.replace(new RegExp(`${SHOWN}([^${SHOWN}${SHOWN_END}]*)${SHOWN_END}`, 'g'), (all, inner, at, whole) => {
  const math = (whole.slice(0, at).split('\n').pop().replace(/\u2060\$/g, '').match(/\$/g) || []).length % 2;
  return !math && inner.trim() && !/[=\n]/.test(inner) ? `==${inner}==` : inner;
}).replace(/[\uE110-\uE115]/g, '');

/** Front, back and hints of one card through its templates. */
function sides(data, type, note, card, template, convert) {
  const number = type.cloze ? card.ord + 1 : null;
  const deck = data.decks.get(String(card.odid || card.did)) || 'Default';
  const special = { Tags: note.tags.join(' '), Type: type.name, Deck: deck, Subdeck: deck.split('::').pop(), Card: template.name, CardFlag: '' };
  const field = (name) => {
    const at = type.fields.indexOf(name);
    return at >= 0 ? note.fields[at] ?? '' : Object.hasOwn(special, name) ? special[name].replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) : undefined;
  };
  const q = renderTemplate(template.qfmt, { field, number, side: 'front' });
  const a = renderTemplate(template.afmt, { field, number, side: 'back' });
  const front = convert(q.html);
  let answer = a.html;
  const line = hasAnswerLine.exec(answer);
  if (line) {
    const above = answer.slice(0, line.index), below = answer.slice(line.index + line[0].length);
    // what stands above the line usually repeats the question
    const plainAbove = htmlToText(above).replace(/[\uE110-\uE115\u2060]|\[…\]/g, '');
    answer = !plainAbove.trim() && !/<img\b/i.test(above) ? below : convert(above).replace(/[\uE110-\uE115]/g, '') === front.replace(/[\uE110-\uE115]/g, '') ? below : above + '<br>' + below;
  }
  let back = convert(answer);
  if (!back && q.typed.length) back = convert(field(q.typed[0]) || '');
  const hints = q.hints.filter((name) => !a.hints.includes(name) && !template.afmt.includes(name + '}}'));
  return { front, back, hints: hints.map((name) => `${name}: ${convert(field(name))}`) };
}

/** The app's own {{…}} can hold this note exactly: each number once, no hints, no nesting, no braces. */
function nativeCloze(data, type, note, cards, convert) {
  const template = type.templates[0];
  const used = [...template.qfmt.matchAll(/\{\{\s*cloze:([^{}]+)\}\}/g)].map((m) => m[1].trim());
  if (used.length !== 1 || used[0].includes(':')) return null;
  const at = type.fields.indexOf(used[0]);
  if (at < 0) return null;
  const parts = parseCloze(note.fields[at] ?? ''), gaps = allGaps(parts);
  if (!gaps.length || gaps.some((g) => g.depth || g.hint != null || g.numbers.length !== 1)) return null;
  const order = gaps.map((g) => g.numbers[0]);
  if (new Set(order).size !== order.length) return null;
  const marks = convert(parts.map((p) => (typeof p === 'string' ? p : GAP + p.parts.join('') + GAP_END)).join(''));
  const inner = [...marks.matchAll(new RegExp(`${GAP}([^${GAP}${GAP_END}]*)${GAP_END}`, 'g'))];
  if (inner.length !== gaps.length || inner.some((m) => !m[1].trim() || /[{}]/.test(m[1]))) return null;
  // a gap inside a formula would not be drawn
  if (marks.split('\n').some((l) => (l.replace(/\u2060\$/g, '').match(/\$[^$]*\$/g) || []).some((f) => f.includes(GAP)))) return null;
  const text = marks.replace(/\uE110/g, '{{').replace(/\uE111/g, '}}');
  if (clozes(text).length !== gaps.length) return null;
  const number = cards[0].ord + 1;
  const field = (side) => (name) => {
    const i = type.fields.indexOf(name);
    return name === used[0] ? '\uE114' : i >= 0 ? note.fields[i] ?? '' : name === 'Tags' ? note.tags.join(' ') : undefined;
  };
  // whatever else the question template shows would be lost: then not this way
  const q = renderTemplate(template.qfmt.replace(/\{\{\s*cloze:[^{}]+\}\}/g, ''), { field: field('front'), number, side: 'front' });
  if (convert(q.html)) return null;
  const a = renderTemplate(template.afmt.replace(/\{\{\s*cloze:[^{}]+\}\}/g, ''), { field: field('back'), number, side: 'back' });
  return { text, extra: convert(a.html.replace(hasAnswerLine, '<br>')), order };
}

/** All cards of one note as items: each becomes one note of the app. */
function noteItems(data, note, cards, images) {
  const type = data.notetypes.get(note.mid);
  if (!type || !type.templates.length) return { items: [], lost: { broken: cards.length } };
  if (note.fields.some((f) => f.includes('image-occlusion:'))) return { items: [], lost: { occlusion: cards.length } };
  const deckOf = (card) => deckName(data.decks.get(String(card.odid || card.did)));
  const base = { guid: note.guid, note: note.id };
  const tags = tagLine(note.tags);
  const lost = {};
  const item = (deck, list, fields, loss, used) => ({ ...base, deck, ords: list.map((c) => c.ord), cards: list, loss, images: [...used], ...fields });

  if (type.cloze) {
    const loss = emptyLoss(), used = new Set(), convert = converter(data, images, loss, used);
    if (cards.every((c) => deckOf(c) === deckOf(cards[0]))) {
      const native = nativeCloze(data, type, note, cards, convert);
      if (native) {
        const have = cards.filter((c) => native.order.includes(c.ord + 1));
        lost.empty = cards.length - have.length;
        const extra = [native.extra, tags].filter(Boolean).join('\n');
        return { items: have.length ? [item(deckOf(cards[0]), have, { cardType: 'cloze', text: native.text, extra, order: native.order }, loss, used)] : [], lost };
      }
    }
  }
  const items = cards.map((card) => {
    const loss = emptyLoss(), used = new Set(), convert = converter(data, images, loss, used);
    const template = type.cloze ? type.templates[0] : type.templates.find((t) => t.ord === card.ord);
    const gap = !type.cloze || note.fields.some((f) => allGaps(parseCloze(f)).some((g) => g.numbers.includes(card.ord + 1)));
    if (!template || !gap) { lost.empty = (lost.empty || 0) + 1; return null; }
    const s = sides(data, type, note, card, template, convert);
    const front = s.front.replace(/[\uE110-\uE115]/g, ''), back = marked(s.back);
    if (!front.trim()) { lost.empty = (lost.empty || 0) + 1; return null; }
    const extra = [...s.hints.map((h) => h.replace(/[\uE110-\uE115]/g, '')), tags].filter(Boolean).join('\n');
    return item(deckOf(card), [card], { cardType: 'f', text: front, back: back || '–', extra }, loss, used);
  }).filter(Boolean);

  // two cards that are each other's mirror image are one note asked in both directions
  if (!type.cloze && items.length === 2) {
    const [a, b] = items;
    if (a.deck === b.deck && a.text === b.back && a.back === b.text && a.extra === b.extra && a.back !== '–') {
      return { items: [{ ...a, cardType: 'both', ords: [...a.ords, ...b.ords], cards: [...a.cards, ...b.cards] }], lost };
    }
  }
  return { items, lost };
}

/**
 * convert(data) -> { items, images: [names], decks: [{ name, cards }], notes, lost }
 * `data` is what readAnki() returned.
 */
export async function convert(data, { signal, onProgress } = {}) {
  const byNote = new Map();
  for (const card of data.cards) {
    if (!byNote.has(card.nid)) byNote.set(card.nid, []);
    byNote.get(card.nid).push(card);
  }
  const images = { names: [], index: new Map() }, items = [], lost = { broken: 0, occlusion: 0, empty: 0, scripts: 0 };
  let done = 0;
  for (const [nid, cards] of [...byNote].sort((a, b) => a[0] - b[0])) {
    if (done % 200 === 0) { onProgress?.(done, byNote.size); await breathe(signal); }
    done++;
    const note = data.notes.get(nid);
    if (!note) { lost.broken += cards.length; continue; }
    const r = noteItems(data, note, cards.sort((a, b) => a.ord - b.ord), images);
    items.push(...r.items);
    for (const [k, v] of Object.entries(r.lost)) lost[k] += v;
  }
  for (const type of data.notetypes.values()) if (type.templates.some((t) => /<script\b/i.test(t.qfmt + t.afmt))) lost.scripts++;
  const count = new Map();
  for (const it of items) count.set(it.deck, (count.get(it.deck) || 0) + it.cards.length);
  const decks = [...count].map(([name, cards]) => ({ name, cards })).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  return { items, images: images.names, decks, notes: byNote.size, lost };
}

// ---------- scheduling ----------
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round = (x) => Math.round(x * 10000) / 10000;

/** Difficulty from Anki's ease, the way FSRS itself converts a card of the old scheduler. */
export function difficultyFromEase(ease, stability, w = DEFAULT_W) {
  return clamp(11 - (ease - 1) / (Math.exp(w[8]) * Math.pow(stability, -w[9]) * (Math.exp(0.1 * w[10]) - 1)), 1, 10);
}

/**
 * The scheduling fields of an Anki card. `progress` false: it starts as new (suspended stays suspended).
 * Anki: type 0 new, 1 learning, 2 review, 3 relearning; queue -1 suspended; due of a review card is a
 * day counted from the creation of the collection, of a learning card a time in seconds.
 */
export function scheduleOf(card, { crt, now, lastReview, progress = true }) {
  const suspended = card.queue === -1 ? { suspended: true } : {};
  if (!progress || !(card.type >= 1 && card.type <= 3)) return { ...newCardState(now), ...suspended };
  let data = {};
  try { data = JSON.parse(card.data || '{}') || {}; } catch { /* without it */ }
  const due = card.odid && card.odue ? card.odue : card.due; // in a filtered deck the real date is set aside
  const review = card.type === 2;
  let at = review || due < 1e9 ? crt + due * DAY : due * 1000;
  if (!(at > 0 && at < now + 36500 * DAY)) at = now;
  const ivl = card.ivl > 0 ? card.ivl : 0; // negative: seconds, a step within a day
  const s = data.s > 0 ? Math.min(data.s, 36500) : ivl ? Math.min(ivl, 36500) : DEFAULT_W[review || card.type === 3 ? 0 : 2];
  const d = data.d >= 1 ? clamp(data.d, 1, 10) : card.factor > 0 ? difficultyFromEase(card.factor / 1000, s) : DEFAULT_W[4] - Math.exp(DEFAULT_W[5] * 2) + 1;
  let last = data.lrt > 0 ? data.lrt * 1000 : lastReview || at - ivl * DAY;
  last = clamp(last, 1, now);
  return {
    state: review ? 'review' : card.type === 1 ? 'learning' : 'relearning',
    due: Math.round(at), s: round(s), d: round(d), last: Math.round(last),
    reps: Math.max(1, card.reps || 0), lapses: Math.max(0, card.lapses || 0), known: true, ...suspended,
  };
}

// ---------- what is already here ----------
/** Which cards of which Anki notes exist: Map<guid, Set<ord>>. Copies of a note have no cards and do not count. */
export function importedCards(nodes) {
  const out = new Map();
  for (const n of nodes) {
    if (!n.anki || !n.card) continue;
    if (!out.has(n.anki)) out.set(n.anki, new Set());
    for (const ord of n.ankiOrds || []) out.get(n.anki).add(ord);
  }
  return out;
}

/** The items of the chosen decks, split into what is new and how many cards are already here. */
export function choose(plan, deckNames, existing) {
  const items = [];
  let skipped = 0, fresh = 0;
  for (const it of plan.items) {
    if (!deckNames.has(it.deck)) continue;
    const have = existing.get(it.guid);
    const cards = have ? it.cards.filter((c) => !have.has(c.ord)) : it.cards;
    skipped += it.cards.length - cards.length;
    fresh += cards.length;
    if (cards.length) items.push({ ...it, cards, ords: cards.map((c) => c.ord) });
  }
  return { items, skipped, cards: fresh };
}

const CARD_KINDS = ['f', 'b'];
/**
 * build(items, …) -> { nodes, cards, decks: [ids], newDecks }. Nothing is saved here.
 * opts: { crt, now, lastReview: Map, progress, images: Map<index, url>, deckNodes, uid, posTop, posIn(deckId), color(i) }
 */
export function build(items, opts) {
  const { now, uid } = opts;
  const nodes = [], cards = [], deckIds = new Map(), next = new Map();
  let top = opts.posTop, newDecks = 0;
  const deckFor = (name) => {
    let id = deckIds.get(name);
    if (id) return id;
    const found = opts.deckNodes.find((d) => d.ankiDeck === name) || opts.deckNodes.find((d) => (d.text || '').trim().toLowerCase() === name.toLowerCase());
    if (found) id = found.id;
    else {
      id = uid();
      nodes.push({ id, parent: null, pos: top++, text: name, kind: 'deck', noCards: true, color: opts.color(newDecks++), ankiDeck: name, created: now, updated: now });
    }
    deckIds.set(name, id);
    next.set(id, found ? opts.posIn(id) : 1);
    return id;
  };
  const picture = (text) => (text || '').replace(/\uE100(\d+)\uE101/g, (_, i) => { const url = opts.images.get(Number(i)); return url ? `![](${url})` : _t('[Bild]'); }).replace(/[\uE000-\uF8FF]/g, '');

  // new cards are asked in the order of their position in Anki
  const newOrder = [];
  for (const it of items) {
    const deck = deckFor(it.deck), id = uid(), pos = next.get(deck);
    next.set(deck, pos + 1);
    const node = {
      id, parent: deck, pos, kind: 'text', card: true, cardType: it.cardType, text: picture(it.text),
      ...(it.cardType === 'cloze' ? {} : { back: picture(it.back) }), ...(it.extra ? { extra: picture(it.extra) } : {}),
      anki: it.guid, ankiOrds: it.ords, created: now, updated: now,
    };
    const specs = cardSpecs(node);
    const off = [];
    specs.forEach((spec, i) => {
      const card = node.cardType === 'cloze' ? it.cards.find((c) => c.ord + 1 === it.order[i]) : node.cardType === 'both' ? it.cards[it.cards.length === 2 ? i : it.cards[0].ord === i ? 0 : -1] : it.cards[0];
      if (!card) { off.push(node.cardType === 'cloze' ? `c:${spec.key}` : CARD_KINDS[i]); return; }
      const state = scheduleOf(card, { crt: opts.crt, now, lastReview: opts.lastReview.get(card.id), progress: opts.progress });
      const made = { ...spec, ...state, created: now };
      cards.push(made);
      if (made.state === 'new') newOrder.push([card.type === 0 ? card.due : card.id, card.id, made]);
    });
    if (off.length) node.cardsOff = off;
    nodes.push(node);
  }
  newOrder.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  newOrder.forEach(([, , card], i) => { card.created = now - newOrder.length + i; });
  return { nodes, cards, decks: [...deckIds.values()], newDecks };
}

/** PNG, JPEG, GIF or WebP by its first bytes, whatever the name says. SVG and anything else: null. */
export function imageType(b) {
  if (!b || b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return 'image/png';
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}
