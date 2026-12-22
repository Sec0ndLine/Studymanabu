// Decks and deliberate card creation: nothing becomes a card unless the user asks for it.
import test from 'node:test';
import assert from 'node:assert/strict';

let stored = null;              // what the (fake) server returns for /api/all
globalThis.fetch = async () => ({ ok: true, json: async () => stored || {} });
delete globalThis.BroadcastChannel;
const S = await import('../public/js/store.js');
const KB = await import('../public/js/kb.js');
const D = await import('../public/js/decks.js');
const { cardFaces } = await import('../public/js/cards.js');

function reset() {
  for (const n of [...S.nodes.values()]) if (S.nodes.has(n.id)) S.deleteNode(n.id);
  S.reviews.length = 0;
  for (const k of Object.keys(S.settings)) delete S.settings[k];
  S.tx(() => { S.putNode('doc', { text: 'Mitschrift' }); S.putNode('x', { parent: 'doc', text: 'x' }); });
}
const note = (id, text, extra = {}) => S.putNode(id, { parent: 'doc', pos: 1, text, ...extra });
const faces = (c) => cardFaces(S.nodes.get(c.node), c);

test('writing a separator or cloze in a note does not create cards', () => {
  reset();
  note('a', 'Hauptstadt von Frankreich >> Paris'); note('b', 'Term :: Definition'); note('c', 'Die {{Sonne}}');
  assert.equal(S.cards.size, 0);
});

test('a note becomes a card only on request, and keeps following its text', () => {
  reset();
  const deck = D.createDeck('Mathe');
  note('a', 'Term :: Definition');
  assert.equal(D.makeCard('a', deck), 2);
  assert.equal(KB.deckOf('a'), deck);
  S.putNode('a', { text: 'Term >> Definition' });
  assert.deepEqual(S.cardsOf('a').map((c) => c.kind), ['f']);
});

test('cards made directly in a deck keep both sides exactly as typed', () => {
  reset();
  const deck = D.createDeck('C++');
  const id = D.addCard(deck, { type: 'both', front: 'Was macht a >> b ?', back: 'Bits {{schieben}} :: rechts' });
  const cs = S.cardsOf(id);
  assert.deepEqual(cs.map((c) => c.kind), ['f', 'b']);
  assert.deepEqual(faces(cs[0]), { front: 'Was macht a >> b ?', back: 'Bits {{schieben}} :: rechts', list: null });
  assert.equal(faces(cs[1]).back, 'Was macht a >> b ?');
  const cz = D.addCard(deck, { type: 'cloze', front: 'a :: b ist {{c}}' });
  assert.deepEqual(S.cardsOf(cz).map((c) => c.kind), ['c']);
});

test('editing a card keeps its learning state', () => {
  reset();
  const id = D.addCard(D.createDeck('Japanisch'), { type: 'f', front: 'neko', back: 'Hund' });
  S.putCard(id + ':f', { state: 'review', reps: 4 });
  D.updateCard(id, { type: 'f', front: 'neko', back: 'Katze' });
  assert.equal(S.cards.get(id + ':f').reps, 4);
  assert.equal(faces(S.cards.get(id + ':f')).back, 'Katze');
  D.updateCard(id, { type: 'cloze', front: 'neko heißt {{Katze}}' });
  assert.deepEqual(S.cardsOf(id).map((c) => c.kind), ['c']);
});

test('deleting a card from a note keeps the note; undo brings the card back', () => {
  reset();
  note('a', 'Frage >> Antwort'); D.makeCard('a', D.createDeck('Physik'));
  D.deleteCards(['a:f']);
  assert.equal(S.cards.size, 0);
  assert.equal(S.nodes.get('a').text, 'Frage >> Antwort');
  S.putNode('a', { text: 'Frage >> Antwort neu' });
  assert.equal(S.cards.size, 0, 'editing the note must not revive a deleted card');
  S.undo(); S.undo();
  assert.ok(S.cards.get('a:f'));
});

test('deleting one direction keeps the other one, also after editing', () => {
  reset();
  note('a', 'Term :: Def'); D.makeCard('a');
  D.deleteCards(['a:b']);
  S.putNode('a', { text: 'Term :: Def 2' });
  assert.deepEqual([...S.cards.keys()], ['a:f']);
  D.deleteCards(['a:f']);
  assert.equal(S.cards.size, 0);
  assert.equal(D.makeCard('a'), 2, 'asking again gives all cards of the note');
});

test('deleting a card that only lives in a deck removes it completely', () => {
  reset();
  const id = D.addCard(D.createDeck('Rhetorik'), { type: 'both', front: 'Anapher', back: 'Wiederholung' });
  D.deleteCards([id + ':f', id + ':b']);
  assert.equal(S.cards.size, 0);
  assert.equal(S.nodes.has(id), false);
});

test('decks are no documents, but can be studied, paused and used as a scope', () => {
  reset();
  const ja = D.createDeck('Japanisch'), ma = D.createDeck('Mathe');
  const id = D.addCard(ja, { type: 'f', front: 'inu', back: 'Hund' });
  note('a', '1+1 >> 2'); D.makeCard('a', ma);
  note('b', 'lose >> Karte'); D.makeCard('b');
  assert.deepEqual(KB.topLevel().map((n) => n.id), ['doc']);
  assert.ok(!KB.sideItems(null).some((n) => n.kind === 'deck'));
  const q = (s) => KB.studyQueue(Date.now(), s).fresh.map((c) => c.node).sort();
  assert.deepEqual(q(ja), [id]);
  assert.deepEqual(q(ma), ['a']);
  assert.deepEqual(q('_nodeck'), ['b']);
  S.putNode(ma, { priority: 'paused' });
  assert.ok(!q(null).includes('a'));
});

test('moving cards between decks', () => {
  reset();
  const ja = D.createDeck('Japanisch'), ma = D.createDeck('Mathe');
  const id = D.addCard(ja, { type: 'f', front: 'q', back: 'a' });
  note('a', '1+1 >> 2'); D.makeCard('a');
  D.moveToDeck([id, 'a'], ma);
  assert.equal(KB.deckOf(id), ma); assert.equal(KB.deckOf('a'), ma);
  assert.equal(S.nodes.get('a').parent, 'doc', 'the note stays in its document');
  D.moveToDeck([id, 'a'], null);
  assert.equal(KB.deckOf('a'), null);
  assert.equal(KB.deckOf(id), ma, 'a card without a note always needs a deck');
});

test('deleting a deck removes its own cards and frees cards from notes; one undo restores all', () => {
  reset();
  const d = D.createDeck('Mathe');
  const id = D.addCard(d, { type: 'f', front: 'q', back: 'a' });
  note('a', '1+1 >> 2'); D.makeCard('a', d);
  D.deleteDeck(d);
  assert.deepEqual([...S.cards.keys()], ['a:f']);
  assert.equal(KB.deckOf('a'), null);
  S.undo();
  assert.ok(S.cards.has(id + ':f')); assert.equal(KB.deckOf('a'), d);
});

test('migration drops untouched sample cards and keeps the user\'s own', async () => {
  reset();
  stored = { nodes: [], cards: [], items: [], reviews: [], settings: {}, meta: {} };
  const old = (id, text, card = {}) => { stored.nodes.push({ id, parent: 'doc', pos: 1, text, kind: 'text' }); stored.cards.push({ id: id + ':f', node: id, kind: 'f', state: 'new', reps: 0, ...card }); };
  old('s', 'Was bedeutet FSRS >> Free Spaced Repetition Scheduler, ein moderner Wiederhol-Algorithmus', { suspended: true });
  old('p', 'Produkt der Photosynthese >> Glucose und Sauerstoff', { state: 'review', reps: 3 });
  old('m', 'Eigene >> Karte');
  await S.load();
  D.migrate();
  assert.deepEqual([...S.cards.keys()].sort(), ['m:f', 'p:f']);
  assert.ok(S.nodes.has('s'));
  S.putNode('m', { text: 'Eigene >> Karte 2' });
  assert.ok(S.cards.has('m:f'), 'kept cards survive editing');
});

test.after(() => setTimeout(() => process.exit(), 50).unref());

test('raw rendering keeps separators and braces of deck cards as typed', async () => {
  const { render } = await import('../public/js/markup.js');
  assert.equal(render('x >> y und {{z}}', { cards: 'raw' }), 'x &gt;&gt; y und {{z}}');
});

test('cut out and pasted again: a note keeps its cards and what was learned, a copy starts without', async () => {
  const { noteTree, plantTree } = await import('../public/js/decks.js');
  S.putNode('cutdoc', { text: 'Dok', kind: 'doc' }); S.putNode('cut1', { parent: 'cutdoc', text: 'F >> A', card: true, private: true }); S.putNode('cut2', { parent: 'cut1', text: 'Kind' });
  S.putCard('cut1:f', { reps: 7, s: 9, state: 'review' });
  const tree = noteTree('cut1'), copy = plantTree(tree, 'cutdoc');
  assert.notEqual(copy, 'cut1'); assert.equal(S.cardsOf(copy).length, 0); assert.ok(S.nodes.get(copy).private); assert.equal(S.childrenOf(copy).length, 1);
  S.deleteNode('cut1'); assert.ok(!S.cards.has('cut1:f'));
  assert.equal(plantTree(tree, 'cutdoc'), 'cut1'); assert.equal(S.cards.get('cut1:f').reps, 7); assert.equal(S.nodes.get('cut2').parent, 'cut1');
});

test('the cards of a scope are found with one look at the scope, also with thousands of cards', () => {
  S.tx(() => { S.putNode('big', { text: 'Groß', kind: 'deck', noCards: true }); for (let i = 0; i < 4000; i++) S.putNode('big' + i, { parent: 'big', text: 'F' + i, back: 'A', cardType: 'f', card: true }); }, { undo: false });
  const t = performance.now(); assert.equal(KB.cardsIn('big').length, 4000); assert.ok(performance.now() - t < 1000); assert.deepEqual(KB.cardsIn('gibt es nicht'), []);
});
