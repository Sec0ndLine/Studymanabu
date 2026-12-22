// FSRS spaced-repetition scheduler (FSRS-5 formulas and default weights, from the
// open-spaced-repetition project). Pure functions: no DOM, usable from Node tests.

export const DEFAULT_W = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192,
  1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621,
];
const DECAY = -0.5;
const FACTOR = 19 / 81; // makes retrievability exactly 90% when elapsed time equals stability
export const DAY = 86400000;
const MIN = 60000;
const MAX_INTERVAL = 36500;

export const AGAIN = 1, HARD = 2, GOOD = 3, EASY = 4;
export const RATING_NAMES = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' };

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Probability of recalling a card `days` after its last review, given stability `s`. */
export function retrievability(days, s) {
  return Math.pow(1 + (FACTOR * days) / s, DECAY);
}

/** Days until retrievability falls to `retention`. */
export function intervalFor(s, retention = 0.9) {
  const days = (s / FACTOR) * (Math.pow(retention, 1 / DECAY) - 1);
  return clamp(Math.round(days), 1, MAX_INTERVAL);
}

function initStability(g, w) { return Math.max(w[g - 1], 0.1); }
function initDifficulty(g, w) { return clamp(w[4] - Math.exp(w[5] * (g - 1)) + 1, 1, 10); }

function nextDifficulty(d, g, w) {
  const delta = -w[6] * (g - 3);
  const damped = d + (delta * (10 - d)) / 9;
  // mean reversion toward the difficulty of a card first rated Easy
  return clamp(w[7] * initDifficulty(EASY, w) + (1 - w[7]) * damped, 1, 10);
}

function recallStability(d, s, r, g, w) {
  const hardPenalty = g === HARD ? w[15] : 1;
  const easyBonus = g === EASY ? w[16] : 1;
  return s * (1 + Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * hardPenalty * easyBonus);
}

function forgetStability(d, s, r, w) {
  const sf = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]);
  return Math.min(sf, s);
}

function shortTermStability(s, g, w) {
  return s * Math.exp(w[17] * (g - 3 + w[18]));
}

/** A card that has never been reviewed. */
export function newCardState(now = Date.now()) {
  return { state: 'new', due: now, s: 0, d: 0, reps: 0, lapses: 0, last: 0 };
}

/**
 * Returns the card's scheduling fields after answering with `rating` at time `now`.
 * States: new -> learning -> review; a forgotten review card goes to relearning.
 * Short steps (minutes) are used while learning; day intervals come from stability.
 */
export function schedule(card, rating, now = Date.now(), opts = {}) {
  const w = opts.w || DEFAULT_W;
  const retention = opts.retention || 0.9;
  const out = { state: card.state, due: card.due, s: card.s, d: card.d, reps: (card.reps || 0) + 1, lapses: card.lapses || 0, last: now };
  const days = (n) => now + n * DAY;

  if (card.state === 'new' || !card.s) {
    out.s = initStability(rating, w);
    out.d = initDifficulty(rating, w);
    if (rating === EASY) { out.state = 'review'; out.due = days(intervalFor(out.s, retention)); }
    else { out.state = 'learning'; out.due = now + (rating === AGAIN ? 1 : rating === HARD ? 5 : 10) * MIN; }
    return out;
  }

  const elapsed = Math.max(0, (now - card.last) / DAY);
  const r = retrievability(elapsed, card.s);
  out.d = nextDifficulty(card.d, rating, w);

  if (card.state === 'learning' || card.state === 'relearning') {
    out.s = elapsed < 1 ? shortTermStability(card.s, rating, w)
      : rating === AGAIN ? forgetStability(card.d, card.s, r, w) : recallStability(card.d, card.s, r, rating, w);
    out.s = Math.max(out.s, 0.1);
    if (rating === AGAIN) out.due = now + 5 * MIN;
    else if (rating === HARD) out.due = now + 10 * MIN;
    else {
      out.state = 'review';
      let ivl = intervalFor(out.s, retention);
      if (rating === EASY) ivl = Math.max(ivl, intervalFor(shortTermStability(card.s, GOOD, w), retention) + 1);
      out.due = days(ivl);
    }
    return out;
  }

  // review state
  if (rating === AGAIN) {
    out.s = Math.max(forgetStability(card.d, card.s, r, w), 0.1);
    out.lapses += 1;
    out.state = 'relearning';
    out.due = now + 5 * MIN;
    return out;
  }
  out.s = recallStability(card.d, card.s, r, rating, w);
  // keep Hard < Good < Easy so the buttons never contradict each other
  const hardI = intervalFor(recallStability(card.d, card.s, r, HARD, w), retention);
  const goodI = Math.max(intervalFor(recallStability(card.d, card.s, r, GOOD, w), retention), hardI + 1);
  const easyI = Math.max(intervalFor(recallStability(card.d, card.s, r, EASY, w), retention), goodI + 1);
  out.due = days(Math.min(rating === HARD ? hardI : rating === GOOD ? goodI : easyI, MAX_INTERVAL));
  return out;
}

/** Human label for the gap between now and a due time: "10m", "3d", "2.5mo", "1.2y". */
export function formatInterval(ms) {
  if (ms < 3600000) return `${Math.max(1, Math.round(ms / MIN))}m`;
  if (ms < DAY) return `${Math.round(ms / 3600000)}h`;
  const d = ms / DAY;
  if (d < 30.5) return `${Math.round(d)}d`;
  if (d < 365) return `${(d / 30.44).toFixed(1).replace(/\.0$/, '')}mo`;
  return `${(d / 365.25).toFixed(1).replace(/\.0$/, '')}y`;
}

/** Preview of what each answer button would do: { 1: {due, label}, ... }. */
export function preview(card, now = Date.now(), opts = {}) {
  const out = {};
  for (const g of [AGAIN, HARD, GOOD, EASY]) {
    const next = schedule(card, g, now, opts);
    out[g] = { ...next, label: formatInterval(next.due - now) };
  }
  return out;
}
