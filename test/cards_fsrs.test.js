import test from 'node:test';
import assert from 'node:assert/strict';
import { cardSpecs, cardFaces, splitCard, clozes, CLOZE_GAP } from '../public/js/cards.js';
import { schedule, newCardState, preview, retrievability, intervalFor, AGAIN, HARD, GOOD, EASY, DAY } from '../public/js/fsrs.js';

const node = (text, extra = {}) => ({ id: 'n1', text, kind: 'text', ...extra });

test('card separators create the right cards', () => {
  assert.deepEqual(cardSpecs(node('Frage >> Antwort')).map((c) => c.kind), ['f']);
  assert.deepEqual(cardSpecs(node('Term :: Def')).map((c) => c.kind), ['f', 'b']);
  assert.deepEqual(cardSpecs(node('A <> B')).map((c) => c.kind), ['f', 'b']);
  assert.deepEqual(cardSpecs(node('Gesucht << Gegeben')).map((c) => c.kind), ['b']);
  assert.deepEqual(cardSpecs(node('Liste >>')).map((c) => c.kind), ['f']);
});

test('code and separators without spaces never become cards', () => {
  assert.equal(cardSpecs(node('std::vector and a>>b')).length, 0);
  assert.equal(cardSpecs(node('use `a >> b` in code')).length, 0);
  assert.equal(cardSpecs(node('x >> y', { kind: 'code' })).length, 0);
  assert.equal(cardSpecs(node('x >> y', { noCards: true })).length, 0);
});

test('cloze ids stay stable when another cloze is added', () => {
  const a = cardSpecs(node('Die {{Sonne}} ist ein Stern.')).map((c) => c.id);
  const b = cardSpecs(node('Die {{Sonne}} ist ein {{Stern}}.')).map((c) => c.id);
  assert.ok(b.includes(a[0]));
  assert.equal(b.length, 2);
});

test('card faces', () => {
  const n = node('Hauptstadt von Frankreich >> Paris');
  assert.deepEqual(cardFaces(n, { kind: 'f' }), { front: 'Hauptstadt von Frankreich', back: 'Paris', list: null });
  const c = node('Die {{Sonne}} ist ein {{Stern}}.');
  const [k1] = clozes(c.text);
  const f = cardFaces(c, { kind: 'c', key: k1.key });
  assert.ok(f.front.includes(CLOZE_GAP) && f.front.includes('Stern'));
  const list = cardFaces(node('Primärfarben >>'), { kind: 'f' }, ['Rot', 'Gelb', '', 'Blau']);
  assert.deepEqual(list.list, ['Rot', 'Gelb', 'Blau']);
  assert.equal(splitCard('nichts hier'), null);
});

test('FSRS: new card, then increasing intervals Hard < Good < Easy', () => {
  const now = Date.UTC(2026, 0, 1);
  let c = { ...newCardState(now) };
  c = { ...c, ...schedule(c, GOOD, now) };
  assert.equal(c.state, 'learning');
  c = { ...c, ...schedule(c, GOOD, now + 10 * 60000) };
  assert.equal(c.state, 'review');
  const later = c.due;
  const p = preview(c, later);
  assert.ok(p[HARD].due < p[GOOD].due && p[GOOD].due < p[EASY].due);
  assert.ok(p[AGAIN].due - later < DAY);
  const after = schedule(c, AGAIN, later);
  assert.equal(after.state, 'relearning');
  assert.equal(after.lapses, 1);
});

test('FSRS: retrievability is 90% after exactly one stability interval', () => {
  assert.ok(Math.abs(retrievability(10, 10) - 0.9) < 1e-9);
  assert.equal(intervalFor(10, 0.9), 10);
});
