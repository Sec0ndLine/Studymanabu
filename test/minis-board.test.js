// Minis you put on a board yourself: they stay, keep whole areas, show them again and act by what they are.
import test from 'node:test';
import assert from 'node:assert/strict';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const S = await import('../public/js/store.js'), H = await import('../public/js/homes.js'), L = await import('../public/js/board-layout.js');
const { flight } = await import('../public/js/flight.js'), { entryOf, awayOf, ENTRIES } = await import('../public/js/miniKinds.js');
const { genome } = await import('../public/werkstatt/colony.js'), { crosses } = await import('../public/js/miniMoves.js');
const kate = { seed: 21, name: 'Kate', gestalt: 'mini5', record: {} };
let n = 0;
function board() {
  const b = 'p' + ++n; S.putNode(b, { kind: 'board', text: 'Bio' });
  return { b, item: (id, v) => { S.putItem(b + id, { board: b, type: 'sticky', text: id, x: 0, y: 0, w: 10, h: 10, ...v }); return b + id; } };
}
const rect = (it) => ({ x: it.x, y: it.y, w: it.w, h: it.h }), members = (b) => (f) => L.membersOf(f, S.itemsOf(b), rect);
test('A Mini put on a board stays there without cards, and leaves without losing anything', () => {
  const { b, item } = board(), home = H.place(b, kate, [50, 60]);
  assert.deepEqual(H.living(b).map((h) => [h.id, h.x, h.y]), [[home.id, 50, 60]]);
  const c = item('c'); H.eat(b, home.id, [c]); H.giveBack([c]); assert.equal(H.living(b).length, 1);
  H.leave(b, home.id); assert.equal(H.living(b).length, 0); assert.equal(H.place(b, kate, [1, 2]).id, home.id);
});
test('A whole area goes along with everything in it, drawings too, and comes back', () => {
  const { b, item } = board(), f = item('f', { type: 'frame', x: 0, y: 0, w: 500, h: 500 }), c = item('c', { x: 20, y: 20 }), k = item('k', { type: 'ink', x: 60, y: 60 }), out = item('o', { x: 900 });
  const all = H.eatable(S.itemsOf(b), [f], members(b), L.branchIndex(S.itemsOf(b))); assert.deepEqual(all.sort(), [c, f, k].sort());
  const home = H.place(b, kate, [100, 100]); H.eat(b, home.id, all); assert.equal(H.foodOf(b, home.id).level, 1);
  assert.ok(S.items.get(out) && !S.items.get(out).eaten); H.giveBack(all); assert.ok(all.every((i) => !S.items.get(i).eaten));
});
test('The area around a Mini is the smallest one, and one that another Mini keeps does not count', () => {
  const { b, item } = board(); item('g', { type: 'frame', w: 900, h: 900 }); const s = item('s', { type: 'frame', w: 200, h: 200 });
  assert.equal(H.areaAt(b, [50, 50]).id, s); const home = H.place(b, kate, [50, 50]); H.eat(b, home.id, [s]);
  assert.equal(H.areaAt(b, [50, 50]).id, b + 'g'); assert.equal(H.areaAt(b, [50, 50], home.id).id, s); assert.equal(H.areaAt(b, [5000, 0]), null);
});
test('What is added to an area while it is open belongs to its Mini afterwards', () => {
  const { b, item } = board(), f = item('f', { type: 'frame', w: 500, h: 500 }), home = H.place(b, kate, [50, 50]); H.eat(b, home.id, [f]);
  const c = item('neu', { x: 30, y: 30 }), k = item('k', { type: 'ink', x: 50, y: 50 }); item('weg', { x: 900 });
  assert.deepEqual(H.newcomers(b, home.id, members(b)).sort(), [c, k].sort());
  assert.deepEqual(H.newcomers(b, home.id, members(b), new Set([c])), [k], 'a card that was taken out on purpose stays out');
});
test('Cards fly from the mouth to their place and back, areas first, never longer than two seconds', () => {
  const cards = Array.from({ length: 200 }, (_, i) => ({ id: 'c' + i, rect: { x: i * 50, y: 0, w: 40, h: 20 } })).concat({ id: 'f', first: true, rect: { x: 0, y: 0, w: 900, h: 300 } });
  const go = flight(cards, [10, 10], true, 1000), back = flight(cards, [10, 10], false, 1000); assert.ok(go.ms < 2000);
  for (const c of cards) {
    assert.deepEqual(go.rect(c.id, c.rect, 1000 + go.ms), c.rect); assert.deepEqual(back.rect(c.id, c.rect, 1000), c.rect);
    const s = go.rect(c.id, c.rect, 1000), e = back.rect(c.id, c.rect, 1000 + back.ms); for (const q of [s, e]) { assert.ok(Math.abs(q.x + q.w / 2 - 10) < 1 && q.w <= c.rect.w * .021); }
    let last = 0; for (let t = 1000; t <= 1000 + go.ms; t += 50) { const v = go.share(c.id, t); assert.ok(v >= last); last = v; }
  }
  assert.ok(go.share('f', 1300) > go.share('c199', 1300)); const other = { x: 1, y: 2, w: 3, h: 4 }; assert.equal(go.rect('fremd', other, 1100), other);
});
test('Every Mini has a way to appear and a way to make cards disappear', () => {
  const seen = new Set(), ways = new Set();
  for (let i = 0; i < 1500; i++) { const k = genome(i * 7919 >>> 0), e = entryOf(k), a = awayOf(k); assert.ok(ENTRIES.includes(e)); seen.add(e); ways.add(a); if (k.genes?.body === 'blade') assert.deepEqual([e, a], ['steel', 'cut']); if (k.genes?.body === 'slime') assert.equal(a, 'suck'); if (k.genes?.body === 'flame') assert.equal(e, 'fire'); }
  assert.deepEqual([...seen].sort(), [...ENTRIES].sort()); assert.deepEqual([...ways].sort(), ['cut', 'magic', 'snap', 'suck']);
});
test('A sword stroke hits what it crosses, also when the mouse jumps over it', () => {
  const r = { x: 100, y: 100, w: 50, h: 30 };
  assert.ok(crosses(r, [0, 115], [400, 115])); assert.ok(crosses(r, [120, 110], [120, 110])); assert.ok(crosses(r, [90, 90], [160, 140]));
  assert.ok(!crosses(r, [0, 0], [400, 0])); assert.ok(!crosses(r, [0, 115], [90, 115])); assert.ok(!crosses(r, [90, 120], [120, 160]));
});
