// A minimal read-only reader for SQLite files, enough for an Anki collection: table b-trees, index
// b-trees for WITHOUT ROWID tables, overflow pages, records, UTF-8. No indexes, no SQL.
// Input is untrusted: no page is visited twice in a table, depth, rows and record sizes are limited.

const fail = (code = 'damaged') => { throw Object.assign(new Error('sqlite ' + code), { code }); };
const text = new TextDecoder();

export function openSqlite(data, { maxRows = 1000000, maxRecord = 16 * 1024 * 1024 } = {}) {
  if (data.length < 512 || text.decode(data.subarray(0, 16)) !== 'SQLite format 3\0') fail();
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const pageSize = view.getUint16(16) === 1 ? 65536 : view.getUint16(16);
  if (pageSize < 512 || (pageSize & (pageSize - 1))) fail();
  const usable = pageSize - data[20];
  if (usable < 480) fail();
  if (view.getUint32(56) > 1) fail(); // Anki writes UTF-8
  const pages = Math.floor(data.length / pageSize);

  const varint = (at) => {
    let v = 0;
    for (let i = 0; i < 8; i++) {
      if (at + i >= data.length) fail();
      const b = data[at + i];
      v = v * 128 + (b & 127);
      if (b < 128) return [v, at + i + 1];
    }
    return [v * 256 + data[at + 8], at + 9];
  };

  /** The whole record of a cell whose local part starts at `at`. */
  function payload(at, size, index, pageEnd) {
    if (size > maxRecord || size < 0) fail();
    const max = index ? Math.floor((usable - 12) * 64 / 255) - 23 : usable - 35;
    if (size <= max) { if (at + size > pageEnd) fail(); return data.subarray(at, at + size); }
    const min = Math.floor((usable - 12) * 32 / 255) - 23;
    let local = min + ((size - min) % (usable - 4));
    if (local > max) local = min;
    if (at + local + 4 > pageEnd) fail();
    const out = new Uint8Array(size);
    out.set(data.subarray(at, at + local));
    let done = local, next = view.getUint32(at + local);
    while (done < size) {
      if (next < 1 || next > pages) fail();
      const start = (next - 1) * pageSize, n = Math.min(usable - 4, size - done);
      out.set(data.subarray(start + 4, start + 4 + n), done);
      done += n; // every page adds bytes, so the chain ends even if it runs in a circle
      next = view.getUint32(start);
    }
    return out;
  }

  function record(bytes) {
    const at = bytes.byteOffset - 0;
    const buf = bytes, dv = new DataView(buf.buffer, at, buf.length);
    const read = (i) => { let v = 0; for (let k = 0; k < 9; k++) { if (i + k >= buf.length) fail(); const b = buf[i + k]; if (k === 8) return [v * 256 + b, i + 9]; v = v * 128 + (b & 127); if (b < 128) return [v, i + k + 1]; } return fail(); };
    let [headSize, p] = read(0);
    if (headSize > buf.length) fail();
    let body = headSize;
    const values = [];
    while (p < headSize) {
      let type;
      [type, p] = read(p);
      const len = type >= 12 ? (type - 12 - (type & 1)) / 2 : [0, 1, 2, 3, 4, 6, 8, 8, 0, 0, 0, 0][type];
      if (body + len > buf.length) fail();
      if (type === 0) values.push(null);
      else if (type <= 6) { let v = dv.getInt8(body); for (let k = 1; k < len; k++) v = v * 256 + buf[body + k]; values.push(v); }
      else if (type === 7) values.push(dv.getFloat64(body));
      else if (type === 8 || type === 9) values.push(type - 8);
      else if (type >= 12) values.push(type & 1 ? text.decode(buf.subarray(body, body + len)) : buf.subarray(body, body + len));
      else fail();
      body += len;
    }
    return values;
  }

  /** All cells of the tree at `root`, in key order: [rowid, values]. */
  function* walk(root) {
    const seen = new Set();
    let count = 0;
    function* page(n, depth) {
      if (n < 1 || n > pages || depth > 40 || seen.has(n)) fail();
      seen.add(n);
      const start = (n - 1) * pageSize, end = start + usable, head = n === 1 ? start + 100 : start;
      const type = data[head], cells = view.getUint16(head + 3);
      const interior = type === 2 || type === 5, index = type === 2 || type === 10;
      if (![2, 5, 10, 13].includes(type)) fail();
      const pointers = head + (interior ? 12 : 8);
      if (pointers + cells * 2 > end) fail();
      for (let i = 0; i < cells; i++) {
        let at = start + view.getUint16(pointers + i * 2);
        if (at < pointers || at >= end - (interior ? 4 : 0)) fail();
        if (interior) { const child = view.getUint32(at); at += 4; yield* page(child, depth + 1); }
        if (type === 5) continue;
        let size, rowid = null;
        [size, at] = varint(at);
        if (type === 13) [rowid, at] = varint(at);
        if (++count > maxRows) fail('tooBig');
        yield [rowid, record(payload(at, size, index, end))];
      }
      if (interior) yield* page(view.getUint32(head + 8), depth + 1);
    }
    yield* page(root, 0);
  }

  // the table of tables
  const tables = new Map();
  for (const [, row] of walk(1)) {
    const [type, name, , rootpage, sql] = row;
    if (type === 'table' && typeof name === 'string' && typeof sql === 'string') tables.set(name.toLowerCase(), { root: rootpage, ...columns(sql) });
  }

  return {
    has: (name) => tables.has(name),
    /** Every row of a table as an object with its column names. */
    *rows(name) {
      const t = tables.get(name);
      if (!t) fail();
      for (const [rowid, values] of walk(t.root)) {
        const out = {};
        t.order.forEach((col, i) => { out[col] = values[i] ?? null; });
        if (t.rowid) out[t.rowid] = rowid;
        yield out;
      }
    },
  };
}

/** Column names of a CREATE TABLE statement, in the order in which a record stores them. */
export function columns(sql) {
  const clean = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, ' ');
  const inner = clean.slice(clean.indexOf('(') + 1, clean.lastIndexOf(')'));
  const parts = [];
  let depth = 0, from = 0, quote = '';
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'" || c === '`') quote = c; else if (c === '[') quote = ']';
    else if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && !depth) { parts.push(inner.slice(from, i)); from = i + 1; }
  }
  parts.push(inner.slice(from));
  const bare = (s) => s.trim().replace(/^["'`[]|["'`\]]$/g, '').toLowerCase();
  const names = [];
  let rowid = null, key = [];
  const withoutRowid = /\)\s*(?:strict\s*,\s*)?without\s+rowid/i.test(clean);
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    const table = /^(?:constraint\s+\S+\s+)?primary\s+key\s*\(([^)]*)\)/i.exec(part);
    if (table) { key = table[1].split(',').map((k) => bare(k.trim().split(/\s+/)[0])); continue; }
    if (/^(constraint|unique|check|foreign)\b/i.test(part)) continue;
    const name = bare(/^("[^"]*"|'[^']*'|`[^`]*`|\[[^\]]*\]|\S+)/.exec(part)[1]);
    names.push(name);
    if (/\bprimary\s+key\b/i.test(part)) { key = [name]; if (/^\S+\s+integer\b/i.test(part)) rowid = name; }
  }
  if (!withoutRowid && !rowid && key.length === 1) {
    const at = parts.findIndex((p) => bare(p.trim().split(/\s+/)[0]) === key[0]);
    if (at >= 0 && /^\s*\S+\s+integer\b/i.test(parts[at])) rowid = key[0];
  }
  // WITHOUT ROWID: the record holds the key first, then the other columns
  return { order: withoutRowid ? [...key, ...names.filter((n) => !key.includes(n))] : names, rowid: withoutRowid ? null : rowid };
}
