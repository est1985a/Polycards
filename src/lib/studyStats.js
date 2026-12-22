// Stats page (学習の記録): streaks, the month calendar and the month's review chart. Pure functions.
//
// days: user_study_daily rows [{ day: 'YYYY-MM-DD', reviews, … }] (Japan dates). today: today's
// Japan date in the same form (jstDateKey() in schedule.js). A "study day" is a day with reviews > 0.
// Dates are turned into whole day numbers in UTC, so the device's timezone never matters.
// Only effort is shown here: never got_it / not_yet or accuracy.

const DAY = 24 * 60 * 60 * 1000;

// 'YYYY-MM-DD' → a whole day number, and back.
const dayNumber = (key) => Date.parse(`${key}T00:00:00Z`) / DAY;
const dayKey = (n) => new Date(n * DAY).toISOString().slice(0, 10);

// Day number → reviews, for study days only.
function studyMap(days) {
  const map = new Map();
  for (const row of days || []) {
    if (row.reviews > 0) map.set(dayNumber(row.day), row.reviews);
  }
  return map;
}

// Consecutive study days ending today. If today has no reviews yet, the streak is still alive and is
// counted back from yesterday (todayDone: false).
export function currentStreak(days, today) {
  const map = studyMap(days);
  const t = dayNumber(today);
  const todayDone = map.has(t);
  let count = 0;
  for (let d = todayDone ? t : t - 1; map.has(d); d--) count++;
  return { count, todayDone };
}

// The longest run of consecutive study days ever.
export function bestStreak(days) {
  const sorted = [...studyMap(days).keys()].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  sorted.forEach((d, i) => {
    run = i > 0 && d === sorted[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

export function daysStudied(days) {
  return studyMap(days).size;
}

// A month as { year, month } (month 1–12). The month a 'YYYY-MM-DD' date is in:
export function monthOf(key) {
  return { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) };
}

// n months later (or earlier when n < 0), across years.
export function addMonths({ year, month }, n) {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

// -1, 0 or 1, so months can be compared.
export function compareMonths(a, b) {
  return Math.sign(a.year * 12 + a.month - (b.year * 12 + b.month));
}

// The month of the first study day, or null when there is none.
export function firstStudyMonth(days) {
  const first = Math.min(...studyMap(days).keys());
  return Number.isFinite(first) ? monthOf(dayKey(first)) : null;
}

// The months the calendar can show: from the first study month (or this month) to this month.
export function monthRange(days, today) {
  const last = monthOf(today);
  const first = firstStudyMonth(days);
  return { first: first && compareMonths(first, last) < 0 ? first : last, last };
}

// Every day of a month: [{ day: 'YYYY-MM-DD', date (1–31), reviews, future, isToday }].
// Days after today are future, with 0 reviews.
export function monthDays(days, year, month, today) {
  const map = studyMap(days);
  const t = dayNumber(today);
  const first = Date.UTC(year, month - 1, 1) / DAY;
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length }, (_, i) => {
    const d = first + i;
    const future = d > t;
    return { day: dayKey(d), date: i + 1, reviews: future ? 0 : map.get(d) ?? 0, future, isToday: d === t };
  });
}

// Month calendar: weeks of 7 cells, Sunday first. Cells are monthDays() entries, or null for the
// blanks before the 1st and after the last day (4, 5 or 6 weeks).
export function monthGrid(days, year, month, today) {
  const list = monthDays(days, year, month, today);
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const cells = [...Array(lead).fill(null), ...list];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

// Study days and total reviews in a month.
export function monthTotals(days, year, month, today) {
  const list = monthDays(days, year, month, today);
  return {
    studied: list.filter((d) => d.reviews > 0).length,
    reviews: list.reduce((sum, d) => sum + d.reviews, 0),
  };
}

// Calendar shade for a day's reviews: 0 (none) to 4 (100 or more).
export function shade(reviews) {
  if (!(reviews > 0)) return 0;
  if (reviews < 20) return 1;
  if (reviews < 50) return 2;
  if (reviews < 100) return 3;
  return 4;
}

// ── Personal bests (自己ベスト): reviews only ─────────────────────────────────────────────
// A week is Monday–Sunday on Japan dates, the same week as the class leaderboard (date_trunc('week')
// in the SQL). Ties keep the most recent period. Nothing here reads the clock: today comes in.

// Day number of the Monday of the week a day number is in (day 0 = 1970-01-01, a Thursday).
const weekStart = (n) => n - (((n + 3) % 7) + 7) % 7;
const monthKey = (n) => dayKey(n).slice(0, 7);

// Reviews summed per bucket (keyOf: day number → bucket key), and the best bucket. Walks the days
// in order with >=, so on a tie the later bucket wins. null when there are no study days.
function bucketBest(days, keyOf) {
  const sums = new Map();
  for (const [d, reviews] of [...studyMap(days)].sort((a, b) => a[0] - b[0])) {
    const key = keyOf(d);
    sums.set(key, (sums.get(key) ?? 0) + reviews);
  }
  let best = null;
  for (const [key, reviews] of sums) if (!best || reviews >= best.reviews) best = { key, reviews };
  return best;
}

// The day with the most reviews: { reviews, day } or null.
export function bestDay(days) {
  const best = bucketBest(days, (d) => d);
  return best && { reviews: best.reviews, day: dayKey(best.key) };
}

// The Monday–Sunday week with the most reviews: { reviews, start, end } or null.
export function bestWeek(days) {
  const best = bucketBest(days, weekStart);
  return best && { reviews: best.reviews, start: dayKey(best.key), end: dayKey(best.key + 6) };
}

// The calendar month with the most reviews: { reviews, year, month (1–12) } or null.
export function bestMonth(days) {
  const best = bucketBest(days, monthKey);
  return best && { reviews: best.reviews, ...monthOf(`${best.key}-01`) };
}

// Reviews today, this Monday–Sunday week and this month (0 when none).
export function currentPeriods(days, today) {
  const t = dayNumber(today);
  const week = weekStart(t);
  const month = monthKey(t);
  let day = 0, weekSum = 0, monthSum = 0;
  for (const [d, reviews] of studyMap(days)) {
    if (d === t) day += reviews;
    if (d >= week && d <= week + 6) weekSum += reviews;
    if (monthKey(d) === month) monthSum += reviews;
  }
  return { day, week: weekSum, month: monthSum };
}

// The three rows of the 自己ベスト card, or null with no study days. isBest: the current period is
// the record (an equal current period counts, because ties keep the most recent).
export function personalBests(days, today) {
  const bests = { day: bestDay(days), week: bestWeek(days), month: bestMonth(days) };
  if (!bests.day) return null;
  const current = currentPeriods(days, today);
  return ["day", "week", "month"].map((period) => ({
    period,
    best: bests[period],
    current: current[period],
    isBest: current[period] > 0 && current[period] === bests[period].reviews,
  }));
}

// ── My Deck dashboard: the streak strip and the personal-best toast ────────────────────────

// The strip in the player card: 'lit' (today has reviews), 'waiting' (streak alive from yesterday,
// nothing yet today) or 'none' (no streak). count = the streak, today = today's reviews.
export function dashboardStreak(days, today) {
  const { count, todayDone } = currentStreak(days, today);
  const state = todayDone ? "lit" : count > 0 ? "waiting" : "none";
  return { state, count, today: currentPeriods(days, today).day };
}

// That week's Monday as 'YYYY-MM-DD' (the same Monday–Sunday week as the records).
export function weekKey(today) {
  return dayKey(weekStart(dayNumber(today)));
}

// The old records: the best day other than today and the best week other than this week
// (reviews, or null when there is no such day / week yet).
export function previousBests(days, today) {
  const t = dayNumber(today);
  const week = weekStart(t);
  const others = (keep) => (days || []).filter((row) => keep(dayNumber(row.day)));
  return {
    day: bucketBest(others((d) => d !== t), (d) => d)?.reviews ?? null,
    week: bucketBest(others((d) => weekStart(d) !== week), weekStart)?.reviews ?? null,
  };
}

// Which records a review just broke: 'day' / 'week' when an old record exists and today's (this
// week's) reviews went from at most the old record (before) to above it (after). No old record =
// the first study day / week ever = nothing to beat.
export function newRecords(before, after, today) {
  const old = previousBests(after, today);
  const was = currentPeriods(before, today);
  const now = currentPeriods(after, today);
  return ["day", "week"].filter((p) => old[p] != null && was[p] <= old[p] && now[p] > old[p]);
}
