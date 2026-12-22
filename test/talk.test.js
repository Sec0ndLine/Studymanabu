import test from 'node:test';
import assert from 'node:assert/strict';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const S = await import('../public/js/store.js');
const { subjectQuestions, checkAnswer, romaji } = await import('../public/js/petTalk.js');
const { scene, pair, choose, reading, WAIT, WRITE, teach, prepare } = await import('../public/werkstatt/talk.js');
const { behave, CHEER } = await import('../public/werkstatt/flock.js');

const NOW = 1e12, node = (id, v) => S.nodes.set(id, { id, parent: null, pos: 1, kind: 'text', text: id, ...v });
const card = (id, due, v = {}) => S.cards.set(id + ':f', { id: id + ':f', node: id, kind: 'f', due, ...v });
node('jp', { kind: 'deck', text: 'Wörter' }); node('bio', { kind: 'deck', text: 'Biologie' });
S.settings.jpDeckwords = 'jp';
const w = (id, v) => node(id, { parent: 'jp', card: true, cardType: 'f', jpSource: 'words1', ...v });
w('w1', { text: '私', back: 'わたし\nIch (höflich)\n私は元気だよ。' }); card('w1', NOW + 1);
w('w2', { text: 'さん', back: 'さん\nHerr, Frau' }); card('w2', NOW - 1);
w('w3', { text: '白い', back: 'しろい\nweiß' }); card('w3', NOW + 1);
w('w4', { text: '飛ぶ', back: 'とぶ\nfliegen' }); card('w4', NOW + 1);
w('w5', { text: 'GEHEIM', back: 'GEHEIM', private: true }); card('w5', NOW + 1);
w('w6', { text: 'PAUSE', back: 'PAUSE' }); card('w6', NOW + 1, { suspended: true });
node('b1', { parent: 'bio', card: true, text: 'Die **Osmose** >> Diffusion durch eine Membran' }); card('b1', NOW + 1);
for (const [id, r] of [['w1', 1], ['w1', 3], ['w2', 4], ['w3', 1], ['w5', 4], ['w6', 4], ['b1', 4]]) S.reviews.push([id + ':f', NOW - 9, r]);

test('Minis ask learned cards of their subject, nothing new, private or paused', () => {
  const q = subjectQuestions('~jp', NOW);
  assert.deepEqual(q.map((x) => x.q), ['Was heißt 私?', 'Was heißt さん?', 'Was heißt 白い?']);
  assert.equal(q[0].a, 'わたし · Ich (höflich)');
  assert.equal(q[1].a, 'Herr, Frau');
  assert.deepEqual(subjectQuestions('bio', NOW), [{ id: 'b1:f', q: 'Die Osmose', a: 'Diffusion durch eine Membran', accept: ['Diffusion durch eine Membran'], known: true, due: false }]);
  assert.deepEqual(subjectQuestions('gibtsnicht', NOW), []);
});
test('Due and shaky cards are never given away', () => {
  assert.deepEqual(subjectQuestions('~jp', NOW).map((x) => x.known), [true, false, false]);
  const t = { a: 0, b: 1, q: 'Was heißt 白い?', answer: 'しろい · weiß', known: false, start: 0, shown: null };
  let end = 0;
  for (let n = 0; scene(t, n); n += 50) { assert.notEqual(scene(t, n).text, t.answer); end = n; }
  assert.ok(end > WAIT && end < WAIT + 20000);
  // "Auflösen" shows it, and then the talk ends.
  t.shown = 9000;
  assert.equal(scene(t, 9001).text, t.answer); assert.equal(scene(t, 9001).who, 0);
  assert.equal(scene(t, 40000), null);
});
test('A known card: question, thinking, answer, end', () => {
  const t = { a: 2, b: 5, q: 'Frage?', answer: 'Antwort', known: true, start: 100, shown: null }, steps = [];
  for (let n = 100; scene(t, n); n += 50) { const s = scene(t, n); if (steps.at(-1)?.[0] !== s.step) steps.push([s.step, s.who]); }
  assert.deepEqual(steps, [['frage', 2], ['denkt', 5], ['antwort', 5]]);
  assert.ok(reading('x'.repeat(110)) > reading('kurz') && reading('x'.repeat(999)) <= 9000);
});
test('Friends are asked first, a lone Mini asks a neighbour, invisible ones are left out', () => {
  const w = { pets: [1, 2, 3, 4, 5].map((seed) => ({ seed })), at: [0, 1, 2, 3, 4].map((i) => [i * 100, 0]), groups: [[0], [1, 2], [3, 4]] };
  for (let i = 0; i < 40; i++) {
    const r = () => (i * 0.137) % 1;
    const lone = pair(w, (k) => k === 0, () => true, r); assert.equal(lone[0], 0); assert.ok([1, 2, 3].includes(lone[1]));
    assert.deepEqual(pair(w, (k) => k === 1, () => true, r), [1, 2]);
    assert.deepEqual(pair(w, (k) => k === 1, (k) => k !== 2 && k < 4, r)?.[0], 1);
    assert.notEqual(pair(w, (k) => k === 1, (k) => k !== 2, r)[1], 2);
  }
  assert.equal(pair(w, () => false, () => true), null);
  assert.equal(pair(w, () => true, (k) => k === 0), null);
});
test('Questions do not repeat before all were asked', () => {
  const list = ['a', 'b', 'c'].map((q) => ({ q })), said = [];
  assert.deepEqual(new Set([1, 2, 3].map(() => choose(list, said).q)), new Set(['a', 'b', 'c']));
  assert.ok(choose(list, said)); assert.equal(choose([], []), null);
});
test('Who does not know looks at you, the asker keeps looking at the other', () => {
  const pets = [1, 2, 3].map((seed) => ({ seed, record: {} }));
  const w = { pets, at: [[0, 0], [100, 0], [200, 0]], groups: [[0], [1, 2]], base: [2, 2, 2], pointer: null, stir: 0, call: null, talk: { a: 0, b: 1, step: 'du' } };
  assert.deepEqual(behave(1, 500, w), { gaze: [0, 0], mood: 0 });
  assert.deepEqual(behave(0, 500, w).gaze, [3, 0]);
  w.talk = { a: 0, b: 1, step: 'denkt' }; assert.equal(behave(1, 500, w).mood, 4);
  w.talk = { a: 0, b: 1, step: 'frage', typing: true }; assert.equal(behave(0, 500, w).talk, true); assert.equal(behave(1, 500, w).talk, false);
});

test('Japanese answers: meaning, reading in kana or in Latin letters, but not the word itself', () => {
  const q = subjectQuestions('~jp', NOW), [ich, san, weiss] = q;
  for (const x of ['ich', 'Ich', 'わたし', 'ワタシ', 'watashi', 'watasi', ' Watashi ']) assert.equal(checkAnswer(ich, x), 'ja', x);
  for (const x of ['', 'du', 'わたく', '私', 'wata', 'höflich gesagt']) assert.notEqual(checkAnswer(ich, x), 'ja', x);
  for (const x of ['Herr', 'frau', 'die Frau', 'Herr, Frau']) assert.equal(checkAnswer(san, x), 'ja', x);
  assert.equal(checkAnswer(san, 'さん'), 'nein');
  assert.equal(checkAnswer(weiss, 'weiss'), 'ja'); assert.equal(checkAnswer(weiss, 'shiroi'), 'ja'); assert.equal(checkAnswer(weiss, 'kuroi'), 'nein');
  // が and か are different sounds.
  assert.equal(checkAnswer({ accept: ['がく'] }, 'かく'), 'nein'); assert.equal(checkAnswer({ accept: ['がく'] }, 'kaku'), 'nein');
});
test('Kana in Latin letters', () => {
  for (const [k, r] of [['にほんご', 'nihongo'], ['しゃしん', 'shashin'], ['がっこう', 'gakkou'], ['きょう', 'kyou'], ['まっちゃ', 'matcha'], ['じゅう', 'juu'], ['つづく', 'tsuzuku'], ['コーヒー', 'kohi']]) assert.equal(romaji(k), r);
  for (const x of ['gakkou', 'gakko', 'gakkō']) assert.equal(checkAnswer({ accept: ['がっこう'] }, x), 'ja', x);
});
test('Two cards for one word: both answers are right. Other subjects: typos and parts', () => {
  w('h1', { text: '人', back: 'ひと\nPerson' }); card('h1', NOW + 1); w('h2', { text: '人', back: 'じん\nEinwohner eines Landes' }); card('h2', NOW + 1);
  S.reviews.push(['h2:f', NOW, 4]);
  const x = subjectQuestions('~jp', NOW).filter((q) => q.q === 'Was heißt 人?');
  assert.equal(x.length, 1); for (const a of ['hito', 'jin', 'Person', 'じん']) assert.equal(checkAnswer(x[0], a), 'ja', a);
  const o = { accept: ['Mitochondrium'] };
  assert.equal(checkAnswer(o, 'Mitochondrum'), 'fast'); assert.equal(checkAnswer(o, 'Zellkern'), 'nein');
  assert.equal(checkAnswer({ accept: ['nach etwas fragen'] }, 'fragen'), 'teils');
  assert.equal(checkAnswer({ accept: ['Diffusion durch eine Membran'] }, 'Diffusion durch die Membran'), 'ja');
});
test('What you teach a Mini stays, but a due card remains a question', () => {
  let book = teach(undefined, 7, 'x:f', [7, 8]); book = teach(book, 8, 'y:f', [7, 8]); book = teach(book, 7, 'x:f', [7, 8]);
  assert.deepEqual(book, { 7: ['x:f'], 8: ['y:f'] });
  assert.deepEqual(teach(book, 8, 'z:f', [8]), { 8: ['y:f', 'z:f'] });
  for (let i = 0; i < 400; i++) book = teach(book, 7, 'c' + i, [7]); assert.equal(book[7].length, 300); assert.equal(book[7].at(-1), 'c399');
  const x = { id: 'x:f', known: false, due: false }, b = { 7: ['x:f'] };
  assert.deepEqual(prepare(x, b, 7), { known: true, taught: true }); assert.deepEqual(prepare(x, b, 8), { known: false, taught: false });
  assert.deepEqual(prepare({ ...x, due: true }, b, 7), { known: false, taught: true });
  const t = { a: 0, b: 1, q: 'F?', answer: 'GEHEIM', start: 0, shown: null, ...prepare({ ...x, due: true }, b, 7) };
  for (let n = 0; scene(t, n); n += 100) assert.ok(!scene(t, n).text.includes('GEHEIM'));
  assert.ok(scene({ ...t, known: true }, 6500).text.startsWith('Das hast du mir beigebracht: GEHEIM'));
});
test('While you type the Mini waits, a right answer ends the question', () => {
  const t = { a: 0, b: 1, q: 'F?', answer: 'A', known: false, start: 0, shown: null };
  assert.notEqual(scene(t, WAIT + 5000)?.step, 'du');
  t.busy = 20000; assert.equal(scene(t, WAIT + 20000).step, 'du'); assert.notEqual(scene(t, 20000 + WRITE + 100)?.step, 'du');
  t.solved = 30000; assert.equal(scene(t, 30001).step, 'gelernt'); assert.equal(scene(t, 30001).who, 1); assert.equal(scene(t, 60000), null);
});
test('The whole group cheers, even sleepers, the others do not', () => {
  const pets = [1, 2, 3, 4].map((seed) => ({ seed, record: {} }));
  const w = { pets, at: pets.map((_, i) => [i * 100, 0]), groups: [[0], [1, 2], [3]], base: [2, 2, 2, 2], pointer: null, stir: 1000, call: null, talk: { a: 0, b: 1, step: 'gelernt' }, cheer: { i: 1, at: 1000 } };
  for (const i of [0, 1, 2]) { const p = behave(i, 1900, w); assert.equal(p.mood, 1); assert.ok(1900 - p.jump < 1150, String(p.jump)); }
  assert.equal(behave(3, 1900, w).jump, undefined);
  assert.equal(behave(2, 1000 + CHEER + 800, w).jump, undefined);
  w.talk.step = 'du'; w.cheer = null; w.talk.missed = 1800; assert.equal(behave(1, 1900, w).mood, 4); assert.equal(behave(1, 4000, w).mood, 0);
});
