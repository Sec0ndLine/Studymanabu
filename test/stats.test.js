import test from 'node:test';
import assert from 'node:assert/strict';
import { dayIndex, lastDays, streak, forecast, mastery, summary, dailyGoal, examPlan, DAY } from '../public/js/stats.js';

const noon = (daysAgo, now) => now - daysAgo * DAY;
const rev = (daysAgo, now, n, rating = 3) => Array.from({ length: n }, (_, i) => ['c' + i, noon(daysAgo, now) + i * 1000, rating, 4000]);

test('study day boundaries respect the day start hour', () => {
  const t = new Date(2026, 10, 12, 3, 30).getTime();   // 03:30 belongs to the previous study day (start 04:00)
  assert.equal(dayIndex(t), dayIndex(new Date(2026, 10, 11, 12).getTime()));
  assert.equal(dayIndex(t, 0), dayIndex(new Date(2026, 10, 12, 12).getTime(), 0));
});

test('lastDays fills empty days and counts ratings and time', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const rows = lastDays([...rev(0, now, 3), ...rev(2, now, 2, 1)], 4, now);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.count), [0, 2, 0, 3]);
  assert.equal(rows[1].again, 2);
  assert.equal(rows[3].ms, 12000);
});

test('streak counts goal days, earns freezes and uses them on a missed day', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  let reviews = [];
  for (let d = 1; d <= 7; d++) reviews.push(...rev(d, now, 10));    // 7 days in a row, nothing today yet
  let s = streak(reviews, { now });
  assert.equal(s.current, 7);
  assert.equal(s.freezes, 1);                                          // earned after 6 days
  assert.equal(s.goalHitToday, false);
  // a gap at day 3 is bridged by the freeze earned on days 9..4
  reviews = [];
  for (const d of [9, 8, 7, 6, 5, 4, 2, 1]) reviews.push(...rev(d, now, 10));
  s = streak(reviews, { now });
  assert.equal(s.current, 8);
  assert.equal(s.frozenDays.size, 1);
  assert.equal(s.freezes, 0);
  // below the goal a day does not count
  s = streak(rev(1, now, 5), { now, goal: 10 });
  assert.equal(s.current, 0);
  // two gaps without freezes break it
  reviews = [...rev(5, now, 10), ...rev(1, now, 10)];
  s = streak(reviews, { now });
  assert.equal(s.current, 1);
  assert.equal(s.longest, 1);
});

test('forecast buckets due cards per day and mastery counts states', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const cards = [
    { state: 'review', due: now - DAY, s: 30 }, { state: 'review', due: now + 2 * DAY, s: 5 },
    { state: 'learning', due: now + 2 * DAY + 1000, s: 1 }, { state: 'new', due: now, s: 0 }, { state: 'review', due: now, s: 40, suspended: true },
  ];
  const f = forecast(cards, 5, now);
  assert.equal(f[0].review, 1);
  assert.equal(f[2].review, 1);
  assert.equal(f[2].learning, 1);
  assert.deepEqual(mastery(cards), { new: 1, learning: 1, young: 1, mature: 1, paused: 1, total: 5 });
});

test('summary, daily goal and exam plan', () => {
  const now = new Date(2026, 10, 12, 12).getTime();
  const s = summary([...rev(0, now, 4), ...rev(1, now, 2, 1)], 7, now);
  assert.equal(s.reviews, 6);
  assert.equal(s.again, 2);
  assert.ok(Math.abs(s.accuracy - 4 / 6) < 1e-9);
  assert.equal(dailyGoal({ due: 100, fresh: 0, mode: 'all' }), 100);
  assert.equal(dailyGoal({ due: 100, fresh: 20, mode: 'limit', limit: 30 }), 30);
  assert.ok(dailyGoal({ due: 100, fresh: 0, mode: 'spread', upcomingWeek: 40 }) < 100);
  assert.equal(dailyGoal({ due: 3, fresh: 2, mode: 'spread' }), 5);
  const today = dayIndex(now);
  const p = examPlan({ examDay: today + 10, today, toLearn: 50, studyDays: [0, 1, 2, 3, 4, 5, 6] });
  assert.equal(p.sessions, 10);
  assert.equal(p.perDay, 5);
  assert.equal(p.todayNew, 5);
  assert.equal(p.status, 'on-track');
  assert.equal(examPlan({ examDay: today, today, toLearn: 5 }).status, 'today');
});
