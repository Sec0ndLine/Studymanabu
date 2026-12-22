// Pure statistics over the review log and the card set: streaks, daily counts,
// forecasts and mastery levels. No DOM, no store access, so it is easy to test.
//
// A review is [cardId, ts, rating, ms?]. `dayStart` is the hour at which a new
// study day begins (0-23, default 4 = 04:00, like most SRS apps).

export const DAY = 86400000;

/** Index of the study day a timestamp belongs to (days since epoch, local time, shifted by dayStart hours). */
export function dayIndex(ts, dayStart = 4) {
  const d = new Date(ts - dayStart * 3600000);
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY);
}

/** Start timestamp (ms) of a study day index. */
export function dayStartTs(index, dayStart = 4) {
  const d = new Date(index * DAY);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), dayStart).getTime();
}

/** Reviews per study day: Map<dayIndex, { count, ms, again, hard, good, easy, cards:Set }>. */
export function reviewsByDay(reviews, dayStart = 4) {
  const out = new Map();
  for (const r of reviews) {
    const k = dayIndex(r[1], dayStart);
    let e = out.get(k);
    if (!e) { e = { count: 0, ms: 0, again: 0, hard: 0, good: 0, easy: 0, cards: new Set() }; out.set(k, e); }
    e.count++;
    e.ms += Math.min(Math.max(0, r[3] || 0), 120000);   // answer time, capped at 2 min per card
    e[['', 'again', 'hard', 'good', 'easy'][r[2]] || 'good']++;
    e.cards.add(r[0]);
  }
  return out;
}

/** The last `days` study days as [{ day, date, count, ms, ... }], oldest first, including empty days. */
export function lastDays(reviews, days = 7, now = Date.now(), dayStart = 4) {
  const by = reviewsByDay(reviews, dayStart);
  const today = dayIndex(now, dayStart);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const k = today - i;
    const e = by.get(k) || { count: 0, ms: 0, again: 0, hard: 0, good: 0, easy: 0, cards: new Set() };
    out.push({ day: k, date: new Date(dayStartTs(k, dayStart)), ...e, cards: e.cards.size });
  }
  return out;
}

/**
 * Streak with freezes, RemNote-style: a day counts when `goal` cards were studied; every `earnEvery`
 * counted days in a row earn one freeze (max `maxFreezes`); a missed day consumes a freeze instead of
 * breaking the streak. Today never breaks the streak (it is still running).
 * Returns { current, longest, freezes, frozenDays:Set, studiedDays:Set, goalHitToday }.
 */
export function streak(reviews, { goal = 10, earnEvery = 6, maxFreezes = 2, now = Date.now(), dayStart = 4 } = {}) {
  const by = reviewsByDay(reviews, dayStart);
  const today = dayIndex(now, dayStart);
  const days = [...by.keys()].sort((a, b) => a - b);
  const studiedDays = new Set(days.filter((k) => by.get(k).count >= goal));
  const frozenDays = new Set();
  if (!studiedDays.size) return { current: 0, longest: 0, freezes: 0, frozenDays, studiedDays, goalHitToday: false };
  let run = 0, longest = 0, freezes = 0, sinceEarn = 0;
  const first = Math.min(...studiedDays);
  for (let k = first; k <= today; k++) {
    if (studiedDays.has(k)) {
      run++; sinceEarn++;
      if (sinceEarn >= earnEvery) { sinceEarn = 0; freezes = Math.min(maxFreezes, freezes + 1); }
    } else if (k === today) {
      break;                                   // still open
    } else if (freezes > 0) {
      freezes--; frozenDays.add(k);            // the freeze keeps the run alive
    } else {
      run = 0; sinceEarn = 0;
    }
    longest = Math.max(longest, run);
  }
  return { current: run, longest, freezes, frozenDays, studiedDays, goalHitToday: studiedDays.has(today) };
}

/** Cards due per day for the next `days` days (index 0 = today, overdue counted into today), split by state. */
export function forecast(cards, days = 30, now = Date.now(), dayStart = 4) {
  const today = dayIndex(now, dayStart);
  const out = Array.from({ length: days }, (_, i) => ({ day: today + i, review: 0, learning: 0 }));
  for (const c of cards) {
    if (c.state === 'new' || c.suspended) continue;
    const k = Math.max(0, dayIndex(c.due, dayStart) - today);
    if (k >= days) continue;
    out[k][c.state === 'review' ? 'review' : 'learning']++;
  }
  return out;
}

/** Mastery buckets: new / learning / young (stability < 21 d) / mature / paused. */
export function mastery(cards) {
  const m = { new: 0, learning: 0, young: 0, mature: 0, paused: 0, total: 0 };
  for (const c of cards) {
    m.total++;
    if (c.suspended) m.paused++;
    else if (c.state === 'new') m.new++;
    else if (c.state === 'learning' || c.state === 'relearning') m.learning++;
    else if ((c.s || 0) < 21) m.young++;
    else m.mature++;
  }
  return m;
}

/** Summary of the last `days` days: cards, reviews, minutes, accuracy (non-again share), per-rating counts. */
export function summary(reviews, days = 7, now = Date.now(), dayStart = 4) {
  const rows = lastDays(reviews, days, now, dayStart);
  const t = { reviews: 0, cards: 0, ms: 0, again: 0, hard: 0, good: 0, easy: 0, daysStudied: 0 };
  for (const r of rows) {
    t.reviews += r.count; t.cards += r.cards; t.ms += r.ms; t.again += r.again; t.hard += r.hard; t.good += r.good; t.easy += r.easy;
    if (r.count) t.daysStudied++;
  }
  t.minutes = Math.round(t.ms / 60000);
  t.accuracy = t.reviews ? (t.reviews - t.again) / t.reviews : null;
  return t;
}

/** Weekly totals for the last `weeks` weeks (oldest first): [{ week, reviews, ms }]. */
export function weekly(reviews, weeks = 12, now = Date.now(), dayStart = 4) {
  const rows = lastDays(reviews, weeks * 7, now, dayStart);
  const out = [];
  for (let w = 0; w < weeks; w++) {
    const slice = rows.slice(w * 7, w * 7 + 7);
    out.push({ week: w - weeks + 1, reviews: slice.reduce((a, r) => a + r.count, 0), ms: slice.reduce((a, r) => a + r.ms, 0), start: slice[0].date });
  }
  return out;
}

/**
 * Daily goal: how many cards to study today.
 * mode 'spread': due today plus the week's backlog spread evenly (RemNote "Spread over the week");
 * mode 'all': everything due; mode 'limit': fixed number (at most what is due + new).
 */
export function dailyGoal({ due, fresh, mode = 'spread', limit = 30, upcomingWeek = 0 }) {
  if (mode === 'all') return due + fresh;
  if (mode === 'limit') return Math.min(limit, due + fresh);
  // spread: today's due plus a seventh of the next week's load, so backlogs melt away over a week
  return Math.min(due + fresh, Math.max(10, Math.ceil(due * 0.5 + (due + upcomingWeek) / 7) + Math.min(fresh, 10)));
}

/** Simple exam study plan: cards still to learn spread over the study days until the exam. */
export function examPlan({ examDay, today, toLearn, due = 0, studyDays = [1, 2, 3, 4, 5, 6, 0], perCardSec = 25 }) {
  const daysLeft = Math.max(0, examDay - today);
  const sessions = [];
  for (let i = 0; i < daysLeft; i++) {
    const dow = new Date(dayStartTs(today + i)).getDay();
    if (studyDays.includes(dow)) sessions.push(today + i);
  }
  const perDay = sessions.length ? Math.ceil(toLearn / sessions.length) : toLearn;
  const todayIsStudyDay = sessions[0] === today;
  return {
    daysLeft, sessions: sessions.length, perDay, todayNew: todayIsStudyDay ? Math.min(toLearn, perDay) : 0,
    minutesPerDay: Math.round(((todayIsStudyDay ? perDay : 0) + due) * perCardSec / 60),
    status: daysLeft === 0 ? 'today' : toLearn === 0 ? 'done' : perDay > 60 ? 'behind' : 'on-track',
  };
}
