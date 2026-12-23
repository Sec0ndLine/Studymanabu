// A small ZIP reader for Anki exports. It reads the table of contents and then single entries straight
// from the file, so a large export never sits in memory as a whole. Names are only keys in a map,
// never paths. Input is untrusted: sizes, counts and checksums are all checked.

const fail = (code) => { throw Object.assign(new Error('zip ' + code), { code }); };
const u16 = (b, i) => b[i] | (b[i + 1] << 8);
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u64 = (b, i) => u32(b, i) + u32(b, i + 4) * 4294967296;

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/**
 * openZip(blob) -> { has(name), size(name), read(name, max) }.
 * limits: entries (number of files), total (bytes unpacked over all reads).
 */
export async function openZip(blob, { entries: maxEntries = 100000, total = 2 ** 31 } = {}) {
  const bytes = async (from, to) => {
    if (from < 0 || to > blob.size || to < from) fail('damaged');
    const out = new Uint8Array(await blob.slice(from, to).arrayBuffer());
    if (out.length !== to - from) fail('damaged');
    return out;
  };
  if (blob.size < 22) fail('notZip');
  const tailAt = Math.max(0, blob.size - 22 - 65535 - 20);
  const tail = await bytes(tailAt, blob.size);
  let end = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (u32(tail, i) === 0x06054b50 && i + 22 + u16(tail, i + 20) === tail.length) { end = i; break; }
  if (end < 0) {
    const head = await bytes(0, 4);
    fail(u32(head, 0) === 0x04034b50 ? 'damaged' : 'notZip'); // starts like a zip but has no end: cut off
  }
  let count = u16(tail, end + 10), dirSize = u32(tail, end + 12), dirAt = u32(tail, end + 16);
  if (end >= 20 && u32(tail, end - 20) === 0x07064b50) { // zip64
    const at = u64(tail, end - 20 + 8);
    const rec = await bytes(at, at + 56);
    if (u32(rec, 0) !== 0x06064b50) fail('damaged');
    count = u64(rec, 32); dirSize = u64(rec, 40); dirAt = u64(rec, 48);
  }
  if (count > maxEntries || dirSize > 64 * 1024 * 1024) fail('tooBig');
  const dir = await bytes(dirAt, dirAt + dirSize);
  const map = new Map(), names = new TextDecoder();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (p + 46 > dir.length || u32(dir, p) !== 0x02014b50) fail('damaged');
    const flags = u16(dir, p + 8), method = u16(dir, p + 10), crc = u32(dir, p + 16);
    let packed = u32(dir, p + 20), size = u32(dir, p + 24), at = u32(dir, p + 42);
    const nameLen = u16(dir, p + 28), extraLen = u16(dir, p + 30), commentLen = u16(dir, p + 32);
    const next = p + 46 + nameLen + extraLen + commentLen;
    if (next > dir.length) fail('damaged');
    const name = names.decode(dir.subarray(p + 46, p + 46 + nameLen));
    for (let x = p + 46 + nameLen, stop = x + extraLen; x + 4 <= stop;) {
      const id = u16(dir, x), len = u16(dir, x + 2);
      let q = x + 4;
      if (id === 1) {
        const big = () => { if (q + 8 > x + 4 + len || q + 8 > stop) fail('damaged'); const v = u64(dir, q); q += 8; return v; };
        if (size === 0xFFFFFFFF) size = big();
        if (packed === 0xFFFFFFFF) packed = big();
        if (at === 0xFFFFFFFF) at = big();
      }
      x += 4 + len;
    }
    if (map.has(name)) fail('damaged');
    map.set(name, { flags, method, crc, packed, size, at });
    p = next;
  }

  let unpacked = 0;
  async function inflate(data, size) {
    const out = new Uint8Array(size);
    let n = 0;
    const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (n + value.length > size) { reader.cancel().catch(() => {}); fail('damaged'); } // unpacks to more than it says
        out.set(value, n);
        n += value.length;
      }
    } catch (e) { if (e.code) throw e; fail('damaged'); }
    if (n !== size) fail('damaged');
    return out;
  }

  return {
    has: (name) => map.has(name),
    size: (name) => map.get(name)?.size ?? 0,
    count: map.size,
    async read(name, max = 2 ** 28) {
      const e = map.get(name);
      if (!e) fail('damaged');
      if (e.flags & 1) fail('encrypted');
      if (e.size > max || e.packed > max + 65536 || (unpacked += e.size) > total) fail('tooBig');
      const head = await bytes(e.at, e.at + 30);
      if (u32(head, 0) !== 0x04034b50) fail('damaged');
      const from = e.at + 30 + u16(head, 26) + u16(head, 28);
      const data = await bytes(from, from + e.packed);
      let out;
      if (e.method === 0) { if (e.packed !== e.size) fail('damaged'); out = data; } else if (e.method === 8) out = await inflate(data, e.size); else fail('method');
      if (crc32(out) !== e.crc) fail('damaged');
      return out;
    },
  };
}
