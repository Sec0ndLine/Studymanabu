// Undo, saving and several windows: nothing that was learned or written may get lost.
import test from 'node:test';
import assert from 'node:assert/strict';
const posts = [], saved = { nodes: [], cards: [], items: [], reviews: [], settings: {}, meta: {} };
let answer = async () => ({ ok: true }), channel, onLoad = () => {};
globalThis.fetch = async (url, o) => { if (o?.body) { posts.push(JSON.parse(o.body).ops); return answer(); } onLoad(); return { ok: true, json: async () => structuredClone(saved) }; };
globalThis.BroadcastChannel = class { constructor() { channel = this; this.sent = []; } postMessage(m) { this.sent.push(m); } };
let reloaded = 0; globalThis.location = { reload: () => { reloaded++; } };
const S = await import('../public/js/store.js');
await S.load();
const { schedule } = await import('../public/js/fsrs.js');
const rate = (id, g) => S.tx(() => { S.putCard(id, schedule(S.cards.get(id), g)); S.addReview(id, g, {}); }, { undo: false });

test('undo of a memory aid keeps the rating that came after it', () => {
  S.putNode('a', { text: 'F >> A', card: true });
  S.putCard('a:f', { memo: 'Bild' });
  rate('a:f', 3); const { due, reps } = S.cards.get('a:f');
  S.undo();
  assert.deepEqual([S.cards.get('a:f').memo, S.cards.get('a:f').due, S.cards.get('a:f').reps], [undefined, due, reps]);
  S.redo(); assert.equal(S.cards.get('a:f').memo, 'Bild'); assert.equal(S.cards.get('a:f').reps, 1);
  S.undo(); S.undo(); assert.ok(!S.cards.has('a:f') && !S.nodes.has('a'));
  S.redo(); assert.equal(S.cards.get('a:f').reps, 1, 'the card comes back with what was learned');
});

test('undo keeps what another window changed in the meantime', () => {
  S.putNode('w', { text: 'eins' }); S.putNode('w', { text: 'zwei' });
  channel.onmessage({ data: { ops: [{ t: 'n', id: 'w', v: { ...S.nodes.get('w'), private: true } }] } });
  S.undo(); assert.equal(S.nodes.get('w').text, 'eins'); assert.equal(S.nodes.get('w').private, true);
  S.redo(); channel.onmessage({ data: { ops: [{ t: 'n', id: 'w', v: null }] } });
  S.undo(); assert.ok(!S.nodes.has('w'), 'deleted elsewhere stays deleted');
});

test('a failed save is repeated in the same order, also with very many changes', async () => {
  await S.saved(); posts.length = 0;
  answer = async () => ({ ok: false, status: 500 });
  S.tx(() => { for (let i = 0; i < 200000; i++) S.putItem('m' + i, { board: 'b' }); }, { undo: false });
  assert.equal(await S.saved(), false);
  S.putItem('m0', { x: 1 });
  answer = async () => ({ ok: true });
  assert.equal(await S.saved(), true);
  const last = posts.at(-1); assert.equal(last.length, 200000, 'each item once'); assert.deepEqual([last[0].id, last.at(-1).id, last.at(-1).v.x], ['m1', 'm0', 1]);
});

test('many changes of the same record are saved once, with the last state, and no answer is left out', async () => {
  await S.saved(); posts.length = 0;
  for (let i = 0; i < 50; i++) S.putItem('drag', { board: 'b', x: i });
  S.setSetting('k', 1); S.setSetting('k', 2); S.putItem('gone', { board: 'b' }); S.deleteItem('gone');
  S.addReview('c', 3, {}); S.addReview('c', 3, {});
  assert.equal(await S.saved(), true);
  const ops = posts.flat();
  assert.deepEqual(ops.map((o) => [o.t, o.id ?? o.k ?? o.v.card, o.t === 'i' ? o.v?.x ?? null : o.t === 's' ? o.v : 0]), [['i', 'drag', 49], ['s', 'k', 2], ['i', 'gone', null], ['r', 'c', 0], ['r', 'c', 0]]);
});

test('changes from another window that arrive while loading are not lost', async () => {
  saved.nodes = [{ id: 'l', text: 'alt' }]; saved.reviews = [['x', 5, 3, 0]];
  onLoad = () => channel.onmessage({ data: { ops: [{ t: 'n', id: 'l', v: { id: 'l', text: 'neu' } }] } });
  const T = await import('../public/js/store.js?zweites');
  await T.load(); assert.equal(T.nodes.get('l').text, 'neu');
});

test('after a restore nothing from before is written any more, in no window', async () => {
  await S.saved(); posts.length = 0; const n = channel.sent.length;
  S.putNode('spaet', { text: 'x' }); S.halt(); S.setSetting('k', 1); await new Promise((r) => setTimeout(r, 400));
  assert.equal(posts.length, 0); assert.ok(channel.sent.length >= n);
});

test('a window that hears of a restore drops what it has not saved yet', async () => {
  const W = await import('../public/js/store.js?fenster'); await W.load(); posts.length = 0;
  W.putNode('offen', { text: 'alt' }); assert.ok(W.hasPendingChanges());
  channel.onmessage({ data: { reload: true } }); assert.equal(reloaded, 1); assert.ok(!W.hasPendingChanges(), 'nothing holds the reload back');
  await W.flush(); await new Promise((r) => setTimeout(r, 350)); assert.equal(posts.length, 0);
});
