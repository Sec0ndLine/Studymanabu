// Reads an Anki export (.apkg, .colpkg) into plain objects. Old exports hold collection.anki2 or
// .anki21 (schema 11, note types and decks as JSON); newer ones collection.anki21b (zstd, schema 18,
// note types in tables, protobuf), next to a dummy collection.anki2 that must never be imported.
// Pure functions: no DOM, usable from Node tests. Errors carry a `code`.

import { openZip } from './zip.js';
import { openSqlite } from './sqlite.js';
import { zstdSteps } from './zstd.js';

export const LIMITS = { file: 2 ** 31, collection: 300 * 2 ** 20, media: 25 * 2 ** 20, mediaTotal: 2 ** 30, notes: 100000, cards: 200000 };

const fail = (code) => { throw Object.assign(new Error('anki ' + code), { code }); };
const utf8 = new TextDecoder();

/** Lets the interface breathe and stops when the user cancelled. */
export async function breathe(signal) {
  await new Promise((r) => setTimeout(r));
  if (signal?.aborted) fail('cancelled');
}

async function unzstd(data, max, signal) {
  const steps = zstdSteps(data, max);
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
    await breathe(signal);
  }
}

/** The fields of a protobuf message: Map<number, [value | bytes, ...]>. */
export function proto(bytes) {
  const out = new Map();
  let at = 0;
  const varint = () => {
    let v = 0, mul = 1;
    for (let i = 0; i < 10; i++) {
      if (at >= bytes.length) fail('damaged');
      const b = bytes[at++];
      v += (b & 127) * mul;
      if (b < 128) return v;
      mul *= 128;
    }
    return fail('damaged');
  };
  while (at < bytes.length) {
    const key = varint(), id = Math.floor(key / 8), type = key % 8;
    let value;
    if (type === 0) value = varint();
    else if (type === 2) { const n = varint(); if (at + n > bytes.length) fail('damaged'); value = bytes.subarray(at, at + n); at += n; }
    else if (type === 1 || type === 5) { const n = type === 1 ? 8 : 4; value = bytes.subarray(at, at + n); at += n; }
    else fail('damaged');
    if (!out.has(id)) out.set(id, []);
    out.get(id).push(value);
  }
  return out;
}
const str = (msg, id) => (msg.get(id)?.[0] instanceof Uint8Array ? utf8.decode(msg.get(id)[0]) : '');

/** Name of a picture in the archive as it is compared with what the cards say. */
export const mediaKey = (name) => String(name).normalize('NFC');

function parseJson(text) {
  try { const v = JSON.parse(text); if (v && typeof v === 'object') return v; } catch { /* falls through */ }
  return fail('damaged');
}

/** Note types and decks of schema 11: JSON in the table "col". */
function oldSchema(col) {
  const notetypes = new Map(), decks = new Map();
  for (const m of Object.values(parseJson(col.models))) {
    const byOrd = (list) => (Array.isArray(list) ? list : []).slice().sort((a, b) => a.ord - b.ord);
    notetypes.set(String(m.id), {
      name: String(m.name || ''), cloze: m.type === 1,
      fields: byOrd(m.flds).map((f) => String(f.name)),
      templates: byOrd(m.tmpls).map((t) => ({ ord: t.ord, name: String(t.name || ''), qfmt: String(t.qfmt || ''), afmt: String(t.afmt || '') })),
    });
  }
  for (const d of Object.values(parseJson(col.decks))) decks.set(String(d.id), String(d.name || ''));
  return { notetypes, decks };
}

/** Note types and decks of schema 18: their own tables, details as protobuf. */
function newSchema(db) {
  const notetypes = new Map(), decks = new Map();
  for (const r of db.rows('notetypes')) notetypes.set(String(r.id), { name: String(r.name), cloze: proto(r.config || new Uint8Array()).get(1)?.[0] === 1, fields: [], templates: [] });
  const fields = [...db.rows('fields')].sort((a, b) => a.ord - b.ord);
  for (const r of fields) notetypes.get(String(r.ntid))?.fields.push(String(r.name));
  const templates = [...db.rows('templates')].sort((a, b) => a.ord - b.ord);
  for (const r of templates) {
    const config = proto(r.config || new Uint8Array());
    notetypes.get(String(r.ntid))?.templates.push({ ord: r.ord, name: String(r.name), qfmt: str(config, 1), afmt: str(config, 2) });
  }
  for (const r of db.rows('decks')) decks.set(String(r.id), String(r.name).split('\x1f').join('::'));
  return { notetypes, decks };
}

/**
 * readAnki(blob) -> { latest, crt (ms), decks: Map<id, 'A::B'>, notetypes, notes: Map<id, …>, cards: [],
 *   lastReview: Map<cardId, ms>, media: Map<name, …>, readMedia(name) }
 */
export async function readAnki(blob, { signal, limits = LIMITS } = {}) {
  if (blob.size > limits.file) fail('tooBig');
  const zip = await openZip(blob);
  const latest = zip.has('collection.anki21b');
  const meta = zip.has('meta') ? proto(await zip.read('meta', 1024)).get(1)?.[0] : 0;
  if (meta > 3 || (meta === 3 && !latest)) fail('newer');
  const name = latest ? 'collection.anki21b' : zip.has('collection.anki21') ? 'collection.anki21' : zip.has('collection.anki2') ? 'collection.anki2' : fail('notAnki');
  let data = await zip.read(name, limits.collection);
  await breathe(signal);
  if (latest) data = await unzstd(data, limits.collection, signal);

  const db = openSqlite(data, { maxRows: Math.max(limits.notes, limits.cards) * 3 });
  for (const table of ['col', 'notes', 'cards']) if (!db.has(table)) fail('notAnki');
  const col = db.rows('col').next().value || fail('damaged');
  const { notetypes, decks } = db.has('notetypes') ? newSchema(db) : oldSchema(col);

  let step = 0;
  const notes = new Map();
  for (const r of db.rows('notes')) {
    if (notes.size >= limits.notes) fail('tooMany');
    notes.set(r.id, { id: r.id, guid: String(r.guid), mid: String(r.mid), tags: String(r.tags || '').split(/\s+/).filter(Boolean), fields: String(r.flds ?? '').split('\x1f') });
    if (++step % 2000 === 0) await breathe(signal);
  }
  const cards = [];
  for (const r of db.rows('cards')) {
    if (cards.length >= limits.cards) fail('tooMany');
    cards.push(r);
    if (++step % 2000 === 0) await breathe(signal);
  }
  // only the time of the last answer: the history itself is not taken over
  const lastReview = new Map();
  if (db.has('revlog')) {
    const reviews = openSqlite(data, { maxRows: 3000000 });
    for (const r of reviews.rows('revlog')) {
      if (!(lastReview.get(r.cid) >= r.id)) lastReview.set(r.cid, r.id);
      if (++step % 5000 === 0) await breathe(signal);
    }
  }
  if (name === 'collection.anki2' && notes.size <= 1 && [...notes.values()].some((n) => /update to the latest Anki version/i.test(n.fields[0]))) fail('newer');

  // pictures and sounds: name -> where it is in the archive
  const media = new Map();
  if (zip.has('media')) {
    let list = await zip.read('media', 32 * 2 ** 20);
    if (latest) {
      list = await unzstd(list, 64 * 2 ** 20, signal);
      (proto(list).get(1) || []).forEach((entry, i) => {
        const e = proto(entry);
        media.set(mediaKey(str(e, 1)), String(e.get(255)?.[0] ?? i));
      });
    } else {
      for (const [key, file] of Object.entries(parseJson(utf8.decode(list)))) media.set(mediaKey(file), key);
    }
  }
  return {
    latest, crt: Number(col.crt) * 1000 || 0, decks, notetypes, notes, cards, lastReview, media,
    async readMedia(file) {
      const at = media.get(mediaKey(file));
      if (at == null || !zip.has(at)) return null;
      if (zip.size(at) > limits.media) fail('mediaTooBig');
      let bytes = await zip.read(at, limits.media);
      if (latest) bytes = await unzstd(bytes, limits.media, signal);
      return bytes;
    },
  };
}
