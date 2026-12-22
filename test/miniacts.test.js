// The pictures of cutting and swallowing: copies only, few of them, and gone at once when stopped.
import test from 'node:test';
import assert from 'node:assert/strict';

class Node { constructor(tag) { Object.assign(this, { tag, children: [], attrs: {}, dataset: {}, className: '', moves: [], style: { setProperty(k, v) { this[k] = v; } } }); const el = this; this.classList = { remove: (...c) => { el.className = el.className.split(' ').filter((x) => !c.includes(x)).join(' '); } }; }
  append(...c) { for (const x of c) { if (x instanceof Node) x.parent = this; this.children.push(x); } }
  setAttribute(k, v) { this.attrs[k] = v; } removeAttribute(k) { delete this.attrs[k]; } addEventListener() {}
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; }
  cloneNode() { const n = new Node(this.tag); n.className = this.className; n.attrs = { ...this.attrs }; n.style = { ...this.style }; return n; }
  querySelectorAll() { return []; }
  animate(frames, opts) { this.moves.push({ frames, opts }); return { cancel() {} }; }
  get all() { return [this, ...this.children.filter((c) => c instanceof Node).flatMap((c) => c.all)]; } }
globalThis.Node = Node;
globalThis.document = { createElement: (t) => new Node(t), createTextNode: (t) => ({ t }) };
const A = await import('../public/js/miniActs.js');

const entries = (n) => Array.from({ length: n }, (_, i) => { const el = new Node('div'); el.className = 'it it-note sel'; el.attrs['data-id'] = 'x' + i; return { el, rect: { x: i * 10, y: 5, w: 120, h: 60 }, zoom: .5 }; });
const cards = (root) => root.all.filter((n) => n.className.includes('actCard'));

test('Of two hundred cards twelve are shown, as copies without their id', () => {
  const list = entries(200), shots = A.snapshot(list);
  assert.equal(shots.length, 12); assert.ok(shots.every((s, i) => s.el !== list[i].el && !('data-id' in s.el.attrs) && !s.el.className.includes('sel')));
  assert.equal(list[0].el.className, 'it it-note sel');
  assert.deepEqual(A.union(shots), { x: 0, y: 5, w: 230, h: 60 });
});
test('Cutting makes two pieces for every card and cleans up by itself', async () => {
  const root = new Node('div'), act = A.cut(root, A.snapshot(entries(3)), '#f00');
  assert.equal(cards(root).length, 6); assert.ok(cards(root).every((c) => c.style.clipPath.startsWith('polygon(')));
  await act.done; assert.equal(root.children.length, 0);
});
test('Stopping removes everything at once and settles', async () => {
  const root = new Node('div');
  for (const make of [() => A.cut(root, A.snapshot(entries(5)), '#f00'), () => A.swallow(root, A.snapshot(entries(200)), [10, 10], { suck: true }), () => A.swallow(root, A.snapshot(entries(2)), [10, 10], {})]) { const act = make(); assert.ok(root.children.length); act.stop(); assert.equal(root.children.length, 0); await act.done; act.stop(); }
});
test('Nothing to show ends without an error', async () => {
  const root = new Node('div'); await A.cut(root, [], '#f00').done; await A.swallow(root, [], [0, 0], { suck: true }).done; assert.equal(root.children.length, 0); assert.equal(A.union([]), null);
});
test('Twelve cards are swallowed one after the other, all ending in the mouth', () => {
  const root = new Node('div'), shots = A.snapshot(entries(200)), act = A.swallow(root, shots, [40, 400], { suck: true, wait: 300 }), list = cards(root);
  assert.equal(list.length, 12); assert.ok(act.ms < 3000 && act.ms > 1200); assert.equal(act.from, 300);
  list.forEach((c, i) => { const last = c.moves.at(-1).frames.at(-1), [, x, y] = last.transform.match(/translate\((-?[\d.]+)px, ?(-?[\d.]+)px\)/); assert.ok(Math.abs(shots[i].rect.x + 60 + +x - 40) < 1 && Math.abs(35 + +y - 400) < 1); assert.ok(last.transform.includes('scale(0')); });
  act.stop();
});
