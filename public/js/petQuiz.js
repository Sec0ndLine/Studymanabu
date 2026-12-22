// The little word games of the Mini on a board: checking typed answers, hints and mixed-up sentences.
// No DOM here, so everything can be tested.

const bare = (s) => s.toLowerCase().replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss').normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, '');
const words = (s) => s.split(/[^\p{L}\p{N}-]+/u).filter((w) => /\p{N}/u.test(w) || w.length > 3);

/** Letters to change, add, remove or swap. */
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

/** Can this answer be typed into one gap? Longer ones cannot be judged letter by letter. */
export const isShort = (answer) => answer.length <= 28 && answer.split(' ').length <= 3;

/** 'ja', 'fast' (a typo), 'teils' (some of a long answer) or 'nein'. Numbers must be exact. */
export function judge(answer, typed) {
  const a = bare(answer), b = bare(typed);
  if (!b) return 'nein';
  if (a === b) return 'ja';
  const digits = (s) => s.replace(/\D/g, '');
  if (isShort(answer)) return digits(a) === digits(b) && a.length > 6 && distance(a, b) <= (a.length > 9 ? 2 : 1) ? 'fast' : 'nein';
  const want = [...new Set(words(answer).map(bare))], have = words(typed).map(bare);
  const hit = want.filter((w) => have.some((x) => x === w || w.length > 5 && digits(w) === digits(x) && (distance(w, x) <= 2 || w.slice(0, 6) === x.slice(0, 6)))).length;
  return want.length && hit / want.length >= .6 ? 'ja' : hit ? 'teils' : 'nein';
}

/** Which letters of the answer are already known: those in `open` and those the guess has in the right place. */
export function keepLetters(answer, guess, open = new Set()) {
  const out = new Set(open);
  [...answer].forEach((c, i) => { if (!/[\p{L}\p{N}]/u.test(c) || (guess[i] || '').toLowerCase() === c.toLowerCase()) out.add(i); });
  return out;
}
export const showLetters = (answer, open) => [...answer].map((c, i) => (open.has(i) ? c : '_')).join('');

const shuffle = (list, random) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const upper = (w) => /^\p{Lu}/u.test(w);

/** The right word and up to three others from the same notes, similar in shape. */
export function choices(answer, texts, random = Math.random) {
  const seen = new Set([bare(answer)]), pool = [];
  for (const w of texts.flatMap((t) => t.match(/[\p{L}\p{N}][\p{L}\p{N}-]{4,}/gu) || [])) { const k = bare(w); if (!seen.has(k) && upper(w) === upper(answer)) { seen.add(k); pool.push(w); } }
  if (pool.length < 2) return null;
  const near = shuffle(pool, random).sort((a, b) => Math.abs(a.length - answer.length) - Math.abs(b.length - answer.length)).slice(0, 3);
  return shuffle([answer, ...near], random);
}

/** A sentence cut into words that have to be put back in order. */
export function puzzle(sentence, random = Math.random) {
  const list = sentence.split(' ');
  if (list.length < 4 || list.length > 9 || new Set(list).size < list.length) return null;
  for (let i = 0; i < 9; i++) { const mixed = shuffle(list, random); if (mixed.filter((w, j) => w === list[j]).length <= 1) return { words: mixed, answer: sentence }; }
  return null;
}

/** One telling word is replaced by a word from another sentence; the learner has to find it. */
export function swap(sentence, others, random = Math.random) {
  const list = sentence.split(' '), core = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  const spots = list.map((w, i) => ({ i, w: core(w) })).filter(({ i, w }) => i > 0 && w.length > 4 && upper(w));
  if (!spots.length || list.length < 4 || list.length > 16) return null;
  const spot = spots[Math.floor(random() * spots.length)], has = new Set(list.map((w) => bare(core(w))));
  const pool = [...new Set(others.filter((t) => t !== sentence).flatMap((t) => t.split(' ').slice(1).map(core)))].filter((w) => w.length > 4 && upper(w) && !has.has(bare(w)) && !bare(w).includes(bare(spot.w)) && !bare(spot.w).includes(bare(w)));
  if (!pool.length) return null;
  const other = pool[Math.floor(random() * pool.length)];
  return { words: list.map((w, i) => (i === spot.i ? w.replace(spot.w, other) : w)), wrong: spot.i, word: spot.w, answer: sentence };
}
