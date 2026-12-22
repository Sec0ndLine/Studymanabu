// Minis that live on a board: what they keep, what they ask, and that nothing gets lost.
import test from 'node:test';
import assert from 'node:assert/strict';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const S = await import('../public/js/store.js');
const KB = await import('../public/js/kb.js');
const H = await import('../public/js/homes.js');
const L = await import('../public/js/board-layout.js');

const kate = { seed: 11, name: 'Kate', gestalt: 'mini5', record: { points: 60 }, secretStuff: 1 }, blob = { seed: 22, name: 'Blob', gestalt: 'mini90', record: {} };
let n = 0;
function board(opts = {}) {
  const b = 'b' + ++n;
  S.putNode(b, { kind: 'board', text: 'Biologie', ...opts });
  const note = (id, text, v = {}) => { S.putNode(b + id, { parent: b, pos: n, text, ...v }); S.putItem(b + 'i' + id, { board: b, type: 'note', node: b + id, x: 0, y: 0, w: 200, h: 60 }); return b + 'i' + id; };
  return { b, note, item: (id, v) => { S.putItem(b + id, { board: b, x: 0, y: 0, w: 100, h: 60, ...v }); return b + id; } };
}
const hidden = (b) => L.hiddenItems(S.itemsOf(b), L.branchIndex(S.itemsOf(b)), new Set(H.homesOf(b).map((h) => h.id)));

test('Eating hides a card and its arrows, undo and giving back show them again', () => {
  const { b, note, item } = board(), a = note('1', 'Zelle'), c = note('2', 'Kern'), arrow = item('p', { type: 'arrow', from: a, to: c });
  const home = H.settle(b, kate, [0, 0]);
  assert.deepEqual(H.living(b), []);
  H.eat(b, home.id, [a]); assert.deepEqual([...hidden(b)].sort(), [a, arrow].sort()); assert.equal(H.living(b).length, 1);
  S.undo(); assert.equal(hidden(b).size, 0); S.redo(); assert.ok(hidden(b).has(a));
  H.giveBack([a]); assert.equal(hidden(b).size, 0); assert.ok(S.nodes.get(b + '1'));
});
test('Without its Mini a card is visible, and broken settings break nothing', () => {
  const { b, note } = board(), a = note('1', 'x');
  S.putItem(a, { eaten: 'gibtesnicht' }); assert.equal(hidden(b).size, 0);
  for (const bad of [null, 'x', 7, [], { [b]: 'x' }, { [b]: [null, 3, { id: 'q' }, { id: 'q', x: NaN, y: 1, seed: 1 }] }]) { S.settings.miniHomes = bad; assert.deepEqual(H.homesOf(b), []); }
  S.settings.miniHomes = {}; assert.ok(H.settle(b, kate, [1, 2]).id);
});
test('A frame is eaten with everything in it, also when it or a branch is folded', () => {
  const { b, note, item } = board(), a = note('1', 'x'), c = note('2', 'y'), d = note('3', 'z'), f = item('f', { type: 'frame', folded: true, members: [a, c] }), ink = item('k', { type: 'ink' });
  S.putItem(d, { branchOf: c }); S.putItem(c, { folded: true });
  const items = S.itemsOf(b), got = H.eatable(items, [f, ink], (fr) => fr.members, L.branchIndex(items));
  assert.deepEqual([...got].sort(), [a, c, d, f].sort());
  assert.deepEqual(H.eatable(items, [a], () => [], L.branchIndex(items)), [a]);
});
test('The nearest Mini within reach eats, and each lives on a board once', () => {
  const { b } = board(), one = H.settle(b, kate, [0, 0]), two = H.settle(b, blob, [1000, 0]);
  assert.equal(H.homeNear(b, [599, 0]).id, two.id); assert.equal(H.homeNear(b, [100, 0]).id, one.id); assert.equal(H.homeNear(b, [-601, 0]), null); assert.equal(H.homeNear(b, [-599, 0]).id, one.id);
  assert.equal(H.settle(b, kate, [5000, 0]).id, one.id); assert.equal(H.homesOf(b).length, 2);
  H.moveHome(b, one.id, [50, 60]); assert.deepEqual([H.homesOf(b)[0].x, H.homesOf(b)[0].y], [50, 60]);
  // It can still be drawn after its card was merged into another one.
  assert.deepEqual(H.lookOf(one, []).name, 'Kate'); assert.equal(H.lookOf(one, [{ ...kate, name: 'Neu' }]).name, 'Neu'); assert.ok(!('secretStuff' in one.look));
});
test('A question becomes a card only when it is agreed, and the note stays as it is', () => {
  const { b, note, item } = board(), a = note('1', 'Osmose >> Diffusion durch eine Membran'), p = note('2', 'GEHEIM mein Tagebuch von gestern Abend', { private: true }), s = item('s', { type: 'sticky', text: 'Die Zelle hat einen Kern und eine Wand.' });
  const home = H.settle(b, kate, [0, 0]), before = S.nodes.get(b + '1').text, cards = S.cards.size;
  assert.deepEqual(H.propose(S.items.get(a)), { front: 'Osmose', back: 'Diffusion durch eine Membran' }); assert.equal(H.propose(S.items.get(s)), null);
  assert.equal(S.cards.size, cards);
  const c1 = H.agree(b, home.id, S.items.get(a), { front: 'Osmose?', back: 'Diffusion' }), deck = H.homesOf(b)[0].deck;
  const c2 = H.agree(b, home.id, S.items.get(s), { front: 'Was hat die Zelle?', back: 'Kern' });
  assert.equal(S.nodes.get(c1).parent, deck); assert.equal(S.nodes.get(c2).parent, deck); assert.equal(KB.titleOf(deck), 'Kate · Biologie'); assert.equal(S.cards.size, cards + 2);
  assert.equal(S.nodes.get(b + '1').text, before);
  const c3 = H.agree(b, home.id, S.items.get(p), { front: 'GEHEIM?', back: 'ja' }); assert.ok(KB.isPrivate(c3)); assert.ok(!KB.isPrivate(c1));
  S.deleteNode(deck); const c4 = H.agree(b, home.id, S.items.get(a), { front: 'Neu?', back: 'ja' }); assert.ok(S.nodes.get(S.nodes.get(c4).parent)); assert.notEqual(S.nodes.get(c4).parent, deck);
});
test('Only notes that need it get a question, private ones never reach a model', () => {
  const { b, note, item } = board(), a = note('1', 'Die Zelle hat einen Kern und eine Wand.'), p = note('2', 'GEHEIM mein Tagebuch von gestern Abend', { private: true }), done = note('3', 'A >> B', { card: true }), img = item('m', { type: 'image' }), empty = note('5', ' ');
  S.putNode(b + '9', { parent: b + '1', pos: 1, text: 'GEHEIM Unterpunkt', private: true });
  const r = H.questionRequest(S.items.get(a)); assert.equal(r.localOnly, true); assert.ok(!JSON.stringify(r).includes('GEHEIM')); assert.ok(r.messages[0].text.includes('Kern'));
  assert.equal(H.questionRequest(S.items.get(p)), null); assert.deepEqual([a, p, done, img, empty].map((i) => H.needsQuestion(S.items.get(i))), [true, true, false, false, false]);
  assert.deepEqual(H.questionAnswer('Gern: {"frage":"Was hat die Zelle?","antwort":"Einen **Kern**"}'), { front: 'Was hat die Zelle?', back: 'Einen Kern' });
  for (const bad of ['', 'nein', '{"frage":"Was?"}', '{"frage":7,"antwort":[]}', '[]', null]) assert.equal(H.questionAnswer(bad), null);
});
test('A Mini knows its cards, their links, open questions and how well they sit', () => {
  const { b, note, item } = board(), a = note('1', 'Osmose läuft durch die Membran. Warum ist das so?'), c = note('2', 'Kern'), out = note('3', 'draußen');
  const inner = item('p', { type: 'arrow', from: a, to: c }), outer = item('q', { type: 'arrow', from: c, to: out }), home = H.settle(b, kate, [0, 0]);
  H.eat(b, home.id, [a, c]); H.agree(b, home.id, S.items.get(a), { front: 'Osmose?', back: 'Diffusion' });
  const k = H.knowledge(b, home.id);
  assert.deepEqual(k.items.map((i) => i.id).sort(), [a, c].sort()); assert.deepEqual(k.links.map((l) => l.id), [inner]); assert.deepEqual(k.outside.map((l) => l.id), [outer]);
  assert.deepEqual(k.questions, ['Warum ist das so?']); assert.equal(k.total, 1); assert.equal(k.due, 1); assert.equal(k.p, 0); assert.ok(k.deck);
  const scope = KB.scopeSet(H.scopeOf(b, home.id)); assert.ok([...S.cards.values()].filter((c) => scope.has(c.node)).length === 1); assert.ok(!scope.has(b + '3'));
  assert.deepEqual(H.foodOf(b, home.id), { theme: 'bio', level: 1 });
  assert.equal(H.knowledge(b, 'weg').items.length, 0);
});
test('A saved map is complete, visible, its own, and gone with one undo', () => {
  const { b, note, item } = board(), a = note('1', 'Zelle'), p = note('2', 'GEHEIM', { private: true }), f = item('f', { type: 'frame', title: 'Alles', folded: true, members: [a, p], w: 900, h: 900 }), s = item('s', { type: 'sticky', text: 'klebt' }), arrow = item('p', { type: 'arrow', from: a, to: p });
  S.putNode(b + '7', { parent: b + '1', pos: 1, text: 'Unterpunkt' }); S.putNode(b + '8', { parent: b + '7', pos: 1, text: 'tiefer' });
  S.putNode('extern' + b, { text: 'Anderes Dokument' }); const ext = item('e', { type: 'note', node: 'extern' + b });
  const home = H.settle(b, kate, [0, 0]); H.eat(b, home.id, [a, p, f, s, ext]);
  const sizes = [S.nodes.size, S.items.size], map = H.saveMap(b, home.id, 'Kate: Zelle'), items = S.itemsOf(map);
  assert.equal(S.nodes.get(map).kind, 'board'); assert.equal(items.length, 6); assert.equal(hidden(map).size, 0); assert.ok(items.every((i) => !i.eaten && !i.folded));
  const link = items.find((i) => i.type === 'arrow'); assert.ok(items.some((i) => i.id === link.from) && items.some((i) => i.id === link.to) && link.id !== arrow);
  S.undo(); assert.deepEqual([S.nodes.size, S.items.size], sizes); S.redo();
  S.deleteNode(b);
  const texts = S.itemsOf(map).filter((i) => i.type === 'note').map((i) => S.nodes.get(i.node)); assert.equal(texts.length, 3); assert.ok(texts.every(Boolean));
  const cell = texts.find((x) => x.text === 'Zelle'), sub = S.childrenOf(cell.id); assert.equal(S.nodes.get(sub[0]).text, 'Unterpunkt'); assert.equal(S.nodes.get(S.childrenOf(sub[0])[0]).text, 'tiefer');
  assert.ok(KB.isPrivate(texts.find((x) => x.text === 'GEHEIM').id)); assert.ok(!KB.isPrivate(cell.id));
});
test('Two hundred cards at once are all kept', () => {
  const { b, item } = board(), ids = Array.from({ length: 200 }, (_, i) => item('s' + i, { type: 'sticky', text: 'x' + i })), home = H.settle(b, kate, [0, 0]);
  H.eat(b, home.id, ids); assert.equal(H.knowledge(b, home.id).items.length, 200); assert.equal(hidden(b).size, 200); S.undo(); assert.equal(hidden(b).size, 0);
});
