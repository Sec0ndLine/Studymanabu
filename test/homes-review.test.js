// Cases the final review found: cards given back stay visible, privacy survives a copy, nothing is deleted along.
import test from 'node:test';
import assert from 'node:assert/strict';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const S = await import('../public/js/store.js');
const KB = await import('../public/js/kb.js');
const H = await import('../public/js/homes.js');
const L = await import('../public/js/board-layout.js');
const kate = { seed: 11, name: 'Kate', gestalt: 'mini5', record: {} };
let n = 0;
function board(opts = {}) {
  const b = 'r' + ++n; S.putNode(b, { kind: 'board', text: 'Bio', ...opts });
  const item = (id, v) => { S.putItem(b + id, { board: b, type: 'sticky', text: id, x: 0, y: 0, w: 10, h: 10, ...v }); return b + id; };
  const hidden = () => { const all = S.itemsOf(b); return L.hiddenItems(all, L.branchIndex(all), new Set(H.living(b).map((h) => h.id))); };
  return { b, item, hidden, home: H.settle(b, kate, [0, 0]).id };
}
test('A card given back out of a folded frame is visible, drawings stay hidden', () => {
  const { b, item, hidden, home } = board(), c = item('c'), d = item('d'), k = item('k', { type: 'ink' }), f = item('f', { type: 'frame', folded: true, members: [c, d, k] });
  H.eat(b, home, [f, c, d]); assert.ok(hidden().has(k));
  H.giveBack([c]); assert.ok(!hidden().has(c)); assert.ok(hidden().has(d) && hidden().has(f) && hidden().has(k));
  H.giveBack([f]); assert.ok(!hidden().has(f) && !hidden().has(c), 'the frame opens instead of taking the card along'); assert.ok(hidden().has(d));
});
test('The same for a branch of a folded card, in one undo step', () => {
  const { b, item, hidden, home } = board(), p = item('p', { folded: true }), k = item('k', { branchOf: p, order: 1 }), g = item('g', { branchOf: k, order: 1 });
  H.eat(b, home, [p, k, g]); H.giveBack([g]); assert.ok(!hidden().has(g)); assert.ok(hidden().has(k));
  S.undo(); assert.equal(hidden().size, 3);
});
test('Is the container folded on the board, it opens for the card', () => {
  const { b, item, hidden, home } = board(), c = item('c'), f = item('f', { type: 'frame', folded: true, members: [c] });
  H.eat(b, home, [c]); H.giveBack([c]); assert.ok(!hidden().has(c)); assert.ok(!S.items.get(f).folded);
  S.undo(); assert.ok(S.items.get(f).folded && S.items.get(c).eaten);
});
test('Given back together, a folded frame stays folded', () => {
  const { b, item, home } = board(), c = item('c'), f = item('f', { type: 'frame', folded: true, members: [c] });
  H.eat(b, home, [f, c]); H.giveBack([f, c]); assert.ok(S.items.get(f).folded); assert.deepEqual(S.items.get(f).members, [c]);
});
test('A map keeps notes private that are private through their parent or deck', () => {
  const { b, item, home } = board();
  S.putNode(b + 'p', { parent: b, pos: 1, text: 'geheim', private: true }); S.putNode(b + 'k', { parent: b + 'p', pos: 1, text: 'Kind' });
  S.putNode(b + 'deck', { kind: 'deck', text: 'D', private: true }); S.putNode(b + 'q', { parent: b, pos: 2, text: 'im Stapel', deck: b + 'deck' }); S.putNode(b + 'o', { parent: b, pos: 3, text: 'offen' });
  H.eat(b, home, [item('1', { type: 'note', node: b + 'k' }), item('2', { type: 'note', node: b + 'q' }), item('3', { type: 'note', node: b + 'o' })]);
  const map = H.saveMap(b, home, 'M'), by = Object.fromEntries(S.itemsOf(map).map((i) => [S.nodes.get(i.node).text, KB.isPrivate(i.node)]));
  assert.deepEqual(by, { Kind: true, 'im Stapel': true, offen: false });
});
test('A map keeps headings and ticks, holds every note once, and makes no flashcards', () => {
  const { b, item, home } = board(), cards = S.cards.size;
  S.putNode(b + 'a', { parent: b, pos: 1, text: 'A', kind: 'heading', level: 2 }); S.putNode(b + 'c', { parent: b + 'a', pos: 1, text: 'fertig >> ja', kind: 'todo', done: true, card: true });
  H.eat(b, home, [item('2', { type: 'note', node: b + 'c' }), item('1', { type: 'note', node: b + 'a' })]);
  const map = H.saveMap(b, home, 'M'), notes = S.descendants(map).map((id) => S.nodes.get(id)), its = S.itemsOf(map);
  assert.equal(notes.length, 2); const c = notes.find((x) => x.done), a = notes.find((x) => x.level === 2); assert.ok(a && c); assert.equal(c.parent, a.id); assert.deepEqual(its.map((i) => i.node).sort(), [a.id, c.id].sort());
  assert.equal(S.cards.size, cards + 1);
});
test('Deleting a note does not take along a subnote that a Mini keeps', () => {
  const { b, item, home } = board();
  S.putNode(b + 'a', { parent: b, pos: 1, text: 'A', private: true }); S.putNode(b + 'm', { parent: b + 'a', pos: 1, text: 'M' }); S.putNode(b + 'c', { parent: b + 'm', pos: 1, text: 'C' }); S.putNode(b + 'x', { parent: b + 'c', pos: 1, text: 'X' });
  item('1', { type: 'note', node: b + 'a' }); const c = item('2', { type: 'note', node: b + 'c' }), x = item('3', { type: 'note', node: b + 'x' }); H.eat(b, home, [c, x]);
  S.tx(() => { H.rescue(b + 'a', b); S.deleteNode(b + 'a'); });
  assert.ok(S.items.get(c) && S.items.get(x)); assert.equal(S.nodes.get(b + 'c').parent, b); assert.equal(S.nodes.get(b + 'x').parent, b + 'c'); assert.ok(KB.isPrivate(b + 'c')); assert.ok(!S.nodes.get(b + 'm'));
  S.undo(); assert.equal(S.nodes.get(b + 'c').parent, b + 'm'); assert.ok(!S.nodes.get(b + 'c').private);
});
test('What is learned for a Mini carries its name', () => {
  const { b, home } = board(); assert.equal(H.scopeName(H.scopeOf(b, home)), 'Kate'); assert.equal(H.scopeName('mini:weg:weg'), 'Mini'); assert.equal(H.scopeName('exam:1'), null); assert.equal(H.scopeName(null), null);
});
