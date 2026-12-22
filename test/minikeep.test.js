// How Minis take cards in: a way for every kind, everything ends at the Mini, stopping leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';

const all = [];
class Node { constructor(tag) { Object.assign(this, { tag, children: [], attrs: {}, dataset: {}, className: '', moves: [], style: { setProperty(k, v) { this[k] = v; } } }); }
  append(...c) { for (const x of c) { if (x instanceof Node) x.parent = this; this.children.push(x); } }
  setAttribute(k, v) { this.attrs[k] = v; } addEventListener() {}
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; }
  cloneNode() { return new Node(this.tag); }
  animate(frames, opts) { const a = { frames, opts, cancel() { a.off = true; } }; this.moves.push(a); all.push(a); return a; }
  get all() { return [this, ...this.children.filter((c) => c instanceof Node).flatMap((c) => c.all)]; } }
globalThis.Node = Node;
globalThis.document = { createElement: (t) => new Node(t), createTextNode: (t) => ({ t }) };
const { WAYS, biteEdge, keep } = await import('../public/js/miniKeep.js');
const { keepOf } = await import('../public/js/miniKinds.js'), { gapeAt } = await import('../public/js/miniMoves.js'), { genome } = await import('../public/werkstatt/colony.js'), { BRED } = await import('../public/werkstatt/life.js');

const shots = (n) => Array.from({ length: n }, (_, i) => ({ el: new Node('div'), rect: { x: 40 + i * 9, y: 30, w: 200, h: 70 } }));

test('Every Mini, old or new, has a way of its kind', () => {
  const seen = new Set();
  for (let i = 0; i < 1500; i++) { const how = keepOf(genome(i * 7919 >>> 0)); assert.ok(how === 'suck' || WAYS[how], how); seen.add(how); }
  assert.deepEqual([...seen].sort(), ['suck', ...Object.keys(WAYS)].sort());
  for (let i = 0; i < BRED; i++) { const how = keepOf({ seed: 5, gestalt: 'mini' + i }); assert.ok(how === 'suck' || WAYS[how], i + ' ' + how); }
  const of = (body) => keepOf({ gestalt: 'mini113', genes: { body } });
  assert.deepEqual(['slime', 'cat', 'ogre', 'knight', 'axe', 'book', 'dragon'].map(of), ['suck', 'nibble', 'crumple', 'fold', 'fold', 'read', 'orbit']);
});
test('Nothing moves after the end, no frame is broken, twelve cards take less than three seconds', () => {
  for (const how of Object.keys(WAYS)) for (const n of [1, 12]) {
    const root = new Node('div'), body = [], act = keep(root, shots(n), [400, 90], { how, wait: 300, body: (frames, opts) => { const a = { opts, cancel() { a.off = true; } }; body.push(a); return a; } });
    assert.ok(act.ms < 3000, how + act.ms); assert.equal(act.from, 300);
    for (const el of root.all) for (const m of el.moves) {
      assert.ok(m.opts.delay >= 300 && m.opts.delay + m.opts.duration <= act.ms + 1, `${how}: ${m.opts.delay} + ${m.opts.duration} > ${act.ms}`);
      assert.ok(!/NaN|Infinity|undefined/.test(JSON.stringify(m.frames)), how);
      let last = 0; for (const f of m.frames) if (f.offset != null) { assert.ok(f.offset >= last && f.offset <= 1, how); last = f.offset; }
    }
    assert.ok(body.length); act.stop(); act.stop();
    assert.equal(root.children.length, 0); assert.ok(body.every((a) => a.off), 'the Mini stands still again');
  }
});
test('Bites fit together without a gap', () => {
  assert.deepEqual(biteEdge(0, 90, 30, 6).map(([x]) => x), Array(13).fill(0)); assert.ok(biteEdge(1, 90, 30, 6).every(([x]) => x === 90));
  const e = biteEdge(1 / 3, 90, 30, 6); assert.deepEqual([e[0][1], e.at(-1)[1]], [0, 30]); assert.ok(e.every(([x]) => x <= 30 && x >= 24));
});
test('A chewing mouth opens and shuts, and is shut before and after', () => {
  const open = { from: 100, to: 760, chew: 220 };
  assert.equal(gapeAt(open, 100), 0); assert.equal(gapeAt(open, 210), 1); assert.equal(gapeAt(open, 320), 0); assert.equal(gapeAt(open, 760), 0);
});
