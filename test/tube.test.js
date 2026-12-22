import test from 'node:test';
import assert from 'node:assert/strict';
import { tube, G } from '../public/werkstatt/pixel.js';

// WebKit on the graphics card copies from a picture later than asked. This canvas does the same:
// drawImage only remembers the source, and reading looks at what the source holds by then.
function slowCanvas() {
  const c = { width: 0, height: 0, data: null, copies: [] };
  const ctx = { canvas: c, clearRect() { c.copies = []; }, fillRect() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(d) { c.data = d.data; }, drawImage(from) { c.copies.push(from); } };
  c.getContext = () => ctx;
  return c;
}
const colour = (c) => c.copies.reduce((sum, from) => sum.map((v, i) => v + from.data[i]), [0, 0, 0]);

test('Minis painted one after another never show up in each other\'s picture', (t) => {
  const before = globalThis.document;
  globalThis.document = { createElement: slowCanvas };
  t.after(() => { globalThis.document = before; });
  const B = new Uint8Array(G * G).fill(1), big = slowCanvas(), small = slowCanvas();
  for (let turn = 0; turn < 2; turn++) {
    tube(big.getContext(), B, G, ['#000000', '#102030'], 10);
    tube(small.getContext(), B, G, ['#000000', '#c0d0e0'], 2);
  }
  assert.deepEqual(colour(big), [0x10, 0x20, 0x30]);
  assert.deepEqual(colour(small), [0xc0, 0xd0, 0xe0]);
});
