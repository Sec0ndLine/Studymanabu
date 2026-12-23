// Zstandard decompression (RFC 8878), only what reading Anki exports needs: no dictionaries. Newer
// Anki versions pack their collection and pictures this way, and browsers cannot unpack it themselves.
// Pure functions: no DOM, tested in Node against the reference implementation.
// Input is untrusted: every length is checked and the output never grows beyond `max`.

const bad = () => { throw Object.assign(new Error('zstd'), { code: 'damaged' }); };
const tooBig = () => { throw Object.assign(new Error('zstd'), { code: 'tooBig' }); };
const highBit = (x) => 31 - Math.clz32(x);
const POW = Array.from({ length: 41 }, (_, i) => 2 ** i);

/** Reads a bit stream backwards, as the entropy coded parts are written. Past the start come zeros. */
function backward(src, from, to) {
  if (to <= from || to > src.length || !src[to - 1]) bad();
  let pos = (to - from - 1) * 8 + highBit(src[to - 1]);
  const bits = (at, n) => { // n <= 32 bits starting at bit `at` >= 0
    let i = from + Math.floor(at / 8), value = 0, mul = 1;
    const shift = at % 8;
    for (let have = 0; have < shift + n; have += 8) { value += (src[i++] || 0) * mul; mul *= 256; }
    return Math.floor(value / POW[shift]) % POW[n];
  };
  return {
    peek(n) { const at = pos - n; return n === 0 ? 0 : at >= 0 ? bits(at, n) : pos > 0 ? bits(0, pos) * POW[-at] : 0; },
    skip(n) { pos -= n; },
    read(n) { const v = this.peek(n); pos -= n; return v; },
    get left() { return pos; },
  };
}

/** The table that turns states into symbols, from the normalised counts (-1: less than one). */
function fseTable(counts, log) {
  const size = 1 << log, symbol = new Uint8Array(size), nbBits = new Uint8Array(size), base = new Uint16Array(size);
  const next = new Int32Array(counts.length);
  let high = size - 1;
  for (let s = 0; s < counts.length; s++) if (counts[s] === -1) { symbol[high--] = s; next[s] = 1; } else next[s] = counts[s];
  const step = (size >> 1) + (size >> 3) + 3;
  let pos = 0;
  for (let s = 0; s < counts.length; s++) {
    for (let i = 0; i < counts[s]; i++) {
      symbol[pos] = s;
      do pos = (pos + step) & (size - 1); while (pos > high);
    }
  }
  if (pos !== 0) bad();
  for (let u = 0; u < size; u++) {
    const x = next[symbol[u]]++;
    if (x <= 0) bad();
    nbBits[u] = log - highBit(x);
    base[u] = (x << nbBits[u]) - size;
  }
  return { symbol, nbBits, base, log };
}

/** Reads the description of a table. Returns { table, end }. */
function readTable(src, at, end, maxLog, maxSymbol) {
  let bit = 0;
  const peek = (n) => { let v = 0; for (let i = 0; i < n; i++) { const p = bit + i, byte = at + (p >> 3); if (byte < end) v |= ((src[byte] >> (p & 7)) & 1) << i; } return v; };
  const read = (n) => { const v = peek(n); bit += n; return v; };
  const log = read(4) + 5;
  if (log > maxLog) bad();
  let remaining = (1 << log) + 1, threshold = 1 << log, width = log + 1, zero = false;
  const counts = [];
  while (remaining > 1 && counts.length <= maxSymbol) {
    if (zero) {
      for (;;) {
        const n = read(2);
        for (let i = 0; i < n; i++) counts.push(0);
        if (counts.length > maxSymbol) bad();
        if (n < 3) break;
      }
    }
    const max = 2 * threshold - 1 - remaining;
    let value = peek(width - 1);
    if (value < max) bit += width - 1;
    else { value = read(width); if (value >= threshold) value -= max; }
    value--;
    remaining -= value < 0 ? -value : value;
    counts.push(value);
    zero = value === 0;
    while (remaining < threshold) { width--; threshold >>= 1; }
  }
  const stop = at + Math.ceil(bit / 8);
  if (remaining !== 1 || counts.length > maxSymbol + 1 || stop > end) bad();
  return { table: fseTable(counts, log), end: stop };
}

// ---------- Huffman coded literals ----------
/** The weights of the tree description at `at`. Returns { table: { symbol, nbBits, log }, end }. */
function readHuffman(src, at, end) {
  if (at >= end) bad();
  const head = src[at++];
  const weights = [];
  if (head >= 128) {
    const n = head - 127, bytes = (n + 1) >> 1;
    if (at + bytes > end) bad();
    for (let i = 0; i < n; i++) weights.push(i & 1 ? src[at + (i >> 1)] & 15 : src[at + (i >> 1)] >> 4);
    at += bytes;
  } else {
    const stop = at + head;
    if (stop > end) bad();
    const { table, end: start } = readTable(src, at, stop, 6, 255);
    const bits = backward(src, start, stop);
    let a = bits.read(table.log), b = bits.read(table.log);
    for (;;) {
      if (weights.length > 253) bad();
      weights.push(table.symbol[a]);
      if (bits.left < table.nbBits[a]) { weights.push(table.symbol[b]); break; }
      a = table.base[a] + bits.read(table.nbBits[a]);
      weights.push(table.symbol[b]);
      if (bits.left < table.nbBits[b]) { weights.push(table.symbol[a]); break; }
      b = table.base[b] + bits.read(table.nbBits[b]);
    }
    at = stop;
  }
  let sum = 0;
  for (const w of weights) { if (w > 11) bad(); if (w) sum += 1 << (w - 1); }
  if (!sum) bad();
  const log = highBit(sum) + 1, rest = (1 << log) - sum;
  if (log > 11 || (rest & (rest - 1)) !== 0) bad();
  weights.push(highBit(rest) + 1);
  const symbol = new Uint8Array(1 << log), nbBits = new Uint8Array(1 << log);
  let pos = 0;
  for (let w = 1; w <= log; w++) {
    for (let s = 0; s < weights.length; s++) {
      if (weights[s] !== w) continue;
      symbol.fill(s, pos, pos + (1 << (w - 1)));
      nbBits.fill(log + 1 - w, pos, pos + (1 << (w - 1)));
      pos += 1 << (w - 1);
    }
  }
  if (pos !== 1 << log) bad();
  return { table: { symbol, nbBits, log }, end: at };
}
function huffmanStream(src, from, to, table, out, at, n) {
  const bits = backward(src, from, to);
  for (let i = 0; i < n; i++) {
    const v = bits.peek(table.log);
    out[at + i] = table.symbol[v];
    bits.skip(table.nbBits[v]);
  }
  if (bits.left !== 0) bad();
}

/** The literals of a block. Returns { literals, end }. */
function readLiterals(src, at, end, state) {
  if (at >= end) bad();
  const b0 = src[at], type = b0 & 3, format = (b0 >> 2) & 3;
  const byte = (i) => (at + i < end ? src[at + i] : bad());
  if (type < 2) {
    let size, head;
    if (!(format & 1)) { size = b0 >> 3; head = 1; } else if (format === 1) { size = (b0 >> 4) + (byte(1) << 4); head = 2; } else { size = (b0 >> 4) + (byte(1) << 4) + (byte(2) << 12); head = 3; }
    if (size > 131072) bad();
    at += head;
    if (type === 0) { if (at + size > end) bad(); return { literals: src.subarray(at, at + size), end: at + size }; }
    if (at >= end) bad();
    return { literals: new Uint8Array(size).fill(src[at]), end: at + 1 };
  }
  let size, packed, head, streams = 4;
  if (format < 2) { size = (b0 >> 4) + ((byte(1) & 63) << 4); packed = (byte(1) >> 6) + (byte(2) << 2); head = 3; if (!format) streams = 1; }
  else if (format === 2) { size = (b0 >> 4) + (byte(1) << 4) + ((byte(2) & 3) << 12); packed = (byte(2) >> 2) + (byte(3) << 6); head = 4; }
  else { size = (b0 >> 4) + (byte(1) << 4) + ((byte(2) & 63) << 12); packed = (byte(2) >> 6) + (byte(3) << 2) + (byte(4) << 10); head = 5; }
  at += head;
  const stop = at + packed;
  if (size > 131072 || stop > end) bad();
  if (type === 2) { const h = readHuffman(src, at, stop); state.huffman = h.table; at = h.end; }
  const table = state.huffman || bad();
  const literals = new Uint8Array(size);
  if (streams === 1) huffmanStream(src, at, stop, table, literals, 0, size);
  else {
    if (at + 6 > stop) bad();
    const each = Math.floor((size + 3) / 4);
    let from = at + 6;
    if (each * 3 > size) bad();
    for (let i = 0; i < 4; i++) {
      const to = i < 3 ? from + src[at + i * 2] + (src[at + i * 2 + 1] << 8) : stop;
      if (to > stop) bad();
      huffmanStream(src, from, to, table, literals, each * i, i < 3 ? each : size - each * 3);
      from = to;
    }
  }
  return { literals, end: stop };
}

// ---------- sequences ----------
const LL_BASE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 40, 48, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536];
const LL_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const ML_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 37, 39, 41, 43, 47, 51, 59, 67, 83, 99, 131, 259, 515, 1027, 2051, 4099, 8195, 16387, 32771, 65539];
const ML_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
const KINDS = [ // literal lengths, offsets, match lengths, in the order of their tables
  { max: 35, log: 9, def: 6, counts: [4, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 1, 1, 1, 1, 1, -1, -1, -1, -1] },
  { max: 31, log: 8, def: 5, counts: [1, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1] },
  { max: 52, log: 9, def: 6, counts: [1, 4, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1] },
];
let predefined = null;
const single = (symbol) => ({ symbol: Uint8Array.of(symbol), nbBits: Uint8Array.of(0), base: Uint16Array.of(0), log: 0 });

function block(src, at, end, state, out) {
  const lit = readLiterals(src, at, end, state);
  at = lit.end;
  const literals = lit.literals;
  if (at >= end) bad();
  let n = src[at++];
  if (n >= 128) {
    if (n < 255) { if (at >= end) bad(); n = ((n - 128) << 8) + src[at++]; } else { if (at + 2 > end) bad(); n = src[at] + (src[at + 1] << 8) + 0x7F00; at += 2; }
  }
  if (!n) { if (at !== end) bad(); out.add(literals, 0, literals.length); return; }
  if (at >= end) bad();
  const modes = src[at++];
  if (modes & 3) bad();
  predefined ||= KINDS.map((k) => fseTable(k.counts, k.def));
  const tables = KINDS.map((k, i) => {
    const mode = (modes >> (6 - 2 * i)) & 3;
    if (mode === 0) return (state.tables[i] = predefined[i]);
    if (mode === 1) { if (at >= end || src[at] > k.max) bad(); return (state.tables[i] = single(src[at++])); }
    if (mode === 2) { const r = readTable(src, at, end, k.log, k.max); at = r.end; return (state.tables[i] = r.table); }
    return state.tables[i] || bad();
  });
  const [ll, of, ml] = tables;
  const bits = backward(src, at, end);
  let sl = bits.read(ll.log), so = bits.read(of.log), sm = bits.read(ml.log);
  const reps = state.reps;
  let used = 0;
  for (let i = 0; i < n; i++) {
    const oc = of.symbol[so], mc = ml.symbol[sm], lc = ll.symbol[sl];
    const value = POW[oc] + bits.read(oc);
    const match = ML_BASE[mc] + bits.read(ML_BITS[mc]);
    const len = LL_BASE[lc] + bits.read(LL_BITS[lc]);
    let offset;
    if (value > 3) { offset = value - 3; reps[2] = reps[1]; reps[1] = reps[0]; reps[0] = offset; }
    else {
      const which = value - 1 + (len === 0 ? 1 : 0);
      if (which === 0) offset = reps[0];
      else {
        offset = which === 3 ? reps[0] - 1 : reps[which];
        if (which !== 1) reps[2] = reps[1];
        reps[1] = reps[0]; reps[0] = offset;
      }
    }
    if (used + len > literals.length) bad();
    out.add(literals, used, len);
    used += len;
    out.repeat(offset, match, state.start);
    if (i < n - 1) {
      sl = ll.base[sl] + bits.read(ll.nbBits[sl]);
      sm = ml.base[sm] + bits.read(ml.nbBits[sm]);
      so = of.base[so] + bits.read(of.nbBits[so]);
    }
    if (bits.left < 0) bad();
  }
  if (bits.left !== 0) bad();
  out.add(literals, used, literals.length - used);
}

/** The growing output, never longer than `max`. */
function output(max, guess) {
  let buf = new Uint8Array(Math.min(max, Math.max(guess, 1024))), length = 0;
  const room = (n) => {
    if (length + n > max) tooBig();
    if (length + n <= buf.length) return;
    const bigger = new Uint8Array(Math.min(max, Math.max(length + n, buf.length * 2)));
    bigger.set(buf.subarray(0, length));
    buf = bigger;
  };
  return {
    add(src, from, n) { if (!n) return; room(n); buf.set(src.subarray(from, from + n), length); length += n; },
    fill(byte, n) { room(n); buf.fill(byte, length, length + n); length += n; },
    repeat(offset, n, start) {
      if (offset < 1 || offset > length - start) bad();
      room(n);
      if (offset >= n) buf.copyWithin(length, length - offset, length - offset + n);
      else for (let i = 0; i < n; i++) buf[length + i] = buf[length - offset + i];
      length += n;
    },
    get length() { return length; },
    result: () => buf.subarray(0, length),
  };
}

/** All frames of `src`, a few blocks at a time: yields now and then, returns the unpacked bytes. */
export function* zstdSteps(src, max = 1 << 28) {
  const need = (at, n) => { if (at + n > src.length) bad(); };
  const le = (at, n) => { need(at, n); let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + src[at + i]; return v; };
  let at = 0, out = null, frames = 0, done = 0;
  while (at < src.length) {
    const magic = le(at, 4);
    at += 4;
    if (magic >= 0x184D2A50 && magic <= 0x184D2A5F) { const n = le(at, 4); need(at + 4, n); at += 4 + n; continue; }
    if (magic !== 0xFD2FB528) bad();
    const head = le(at++, 1), single = head & 32, sizeFlag = head >> 6, checksum = head & 4;
    if (head & 8) bad();
    if (!single) { need(at, 1); at++; }
    const dictBytes = [0, 1, 2, 4][head & 3];
    if (dictBytes && le(at, dictBytes) !== 0) bad();
    at += dictBytes;
    const sizeBytes = sizeFlag ? 1 << sizeFlag : single ? 1 : 0;
    const declared = sizeBytes ? le(at, sizeBytes) + (sizeBytes === 2 ? 256 : 0) : null;
    at += sizeBytes;
    if (declared > max) tooBig();
    out ||= output(max, declared ?? src.length * 4);
    const state = { start: out.length, huffman: null, tables: [null, null, null], reps: [1, 4, 8] };
    for (let last = false; !last;) {
      const h = le(at, 3), type = (h >> 1) & 3, size = h >> 3;
      at += 3;
      last = !!(h & 1);
      if (size > 131072) bad();
      if (type === 0) { need(at, size); out.add(src, at, size); at += size; }
      else if (type === 1) { need(at, 1); out.fill(src[at++], size); }
      else if (type === 2) { need(at, size); const before = out.length; block(src, at, at + size, state, out); if (out.length - before > 131072) bad(); at += size; }
      else bad();
      if (out.length - done > 2e6) { done = out.length; yield out.length; }
    }
    if (checksum) { need(at, 4); at += 4; } // the file around it carries its own checksum
    if (declared != null && out.length - state.start !== declared) bad();
    frames++;
  }
  if (!frames) bad();
  return out.result();
}

/** Unpacks everything at once. */
export function zstd(src, max) {
  const steps = zstdSteps(src, max);
  for (;;) { const r = steps.next(); if (r.done) return r.value; }
}
