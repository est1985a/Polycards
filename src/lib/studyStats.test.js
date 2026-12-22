// Tests for the stats page logic (streaks, calendar, daily chart). Pure, never touches the database.
// Run with: npm test
import { describe, it, expect } from 'vitest';
import {
  currentStreak, bestStreak, daysStudied, shade,
  monthOf, addMonths, compareMonths, firstStudyMonth, monthRange, monthDays, monthGrid, monthTotals,
  bestDay, bestWeek, bestMonth, currentPeriods, personalBests,
  dashboardStreak, weekKey, previousBests, newRecords,
} from './studyStats';
import { jstDateKey } from './schedule';

const rows = (...list) => list.map(([day, reviews]) => ({ day, reviews, spelled_correctly: 0, bonus_points: 0 }));
const weekday = (key) => new Date(`${key}T00:00:00Z`).getUTCDay();

describe('currentStreak', () => {
  it('is 0 with no data', () => {
    expect(currentStreak([], '2026-10-24')).toEqual({ count: 0, todayDone: false });
    expect(currentStreak(null, '2026-10-24')).toEqual({ count: 0, todayDone: false });
  });

  it('counts consecutive study days ending today', () => {
    const days = rows(['2026-10-20', 5], ['2026-10-22', 3], ['2026-10-23', 1], ['2026-10-24', 8]);
    expect(currentStreak(days, '2026-10-24')).toEqual({ count: 3, todayDone: true });
  });

  it('keeps the streak alive when today is not done yet but yesterday was', () => {
    const days = rows(['2026-10-22', 3], ['2026-10-23', 1]);
    expect(currentStreak(days, '2026-10-24')).toEqual({ count: 2, todayDone: false });
  });

  it('is 0 when yesterday was missed', () => {
    const days = rows(['2026-10-20', 5], ['2026-10-21', 5], ['2026-10-22', 5]);
    expect(currentStreak(days, '2026-10-24')).toEqual({ count: 0, todayDone: false });
  });

  it('ignores days with 0 reviews', () => {
    const days = rows(['2026-10-22', 4], ['2026-10-23', 0], ['2026-10-24', 0]);
    expect(currentStreak(days, '2026-10-24')).toEqual({ count: 0, todayDone: false });
  });

  it('runs across month and year boundaries', () => {
    expect(currentStreak(rows(['2026-10-30', 1], ['2026-10-31', 1], ['2026-11-01', 1]), '2026-11-01').count).toBe(3);
    expect(currentStreak(rows(['2026-12-30', 1], ['2026-12-31', 1], ['2027-01-01', 1]), '2027-01-01').count).toBe(3);
    expect(currentStreak(rows(['2028-02-28', 1], ['2028-02-29', 1], ['2028-03-01', 1]), '2028-03-01').count).toBe(3);
  });
});

describe('bestStreak and daysStudied', () => {
  it('are 0 with no data', () => {
    expect(bestStreak([])).toBe(0);
    expect(daysStudied([])).toBe(0);
  });

  it('finds the longest run, with gaps in between', () => {
    const days = rows(
      ['2026-09-01', 2], ['2026-09-02', 2], ['2026-09-03', 2], ['2026-09-04', 2],
      ['2026-09-10', 1], ['2026-09-11', 0], ['2026-09-12', 1], ['2026-09-13', 1],
    );
    expect(bestStreak(days)).toBe(4);
    expect(daysStudied(days)).toBe(7);
  });

  it('counts a run across the end of the year', () => {
    expect(bestStreak(rows(['2026-12-31', 1], ['2027-01-01', 1], ['2027-01-03', 1]))).toBe(2);
  });
});

describe('months', () => {
  it('moves between months across years', () => {
    expect(monthOf('2026-10-24')).toEqual({ year: 2026, month: 10 });
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(addMonths({ year: 2026, month: 10 }, -14)).toEqual({ year: 2025, month: 8 });
    expect(compareMonths({ year: 2026, month: 9 }, { year: 2026, month: 10 })).toBe(-1);
    expect(compareMonths({ year: 2027, month: 1 }, { year: 2026, month: 12 })).toBe(1);
  });

  it('finds the first study month, ignoring days with 0 reviews', () => {
    expect(firstStudyMonth([])).toBeNull();
    expect(firstStudyMonth(rows(['2026-07-31', 0], ['2026-08-03', 2], ['2026-10-01', 5]))).toEqual({ year: 2026, month: 8 });
  });

  it('ranges from the first study month to this month (only this month with no data)', () => {
    expect(monthRange(rows(['2026-08-03', 2]), '2026-10-24')).toEqual({ first: { year: 2026, month: 8 }, last: { year: 2026, month: 10 } });
    expect(monthRange([], '2026-10-24')).toEqual({ first: { year: 2026, month: 10 }, last: { year: 2026, month: 10 } });
  });
});

describe('monthDays', () => {
  it('has every day of the month', () => {
    expect(monthDays([], 2026, 10, '2026-10-24')).toHaveLength(31);
    expect(monthDays([], 2026, 11, '2026-10-24')).toHaveLength(30);
    expect(monthDays([], 2026, 2, '2026-10-24')).toHaveLength(28);
    expect(monthDays([], 2028, 2, '2028-03-01').at(-1).day).toBe('2028-02-29');
  });

  it('puts reviews on the right day, and marks today and future days', () => {
    const data = rows(['2026-10-01', 60], ['2026-10-22', 12], ['2026-09-30', 9]);
    const list = monthDays(data, 2026, 10, '2026-10-24');
    expect(list[0]).toEqual({ day: '2026-10-01', date: 1, reviews: 60, future: false, isToday: false });
    expect(list[21].reviews).toBe(12);
    expect(list[23]).toMatchObject({ date: 24, isToday: true, future: false });
    expect(list.slice(24).every((d) => d.future && d.reviews === 0)).toBe(true);
    expect(monthTotals(data, 2026, 10, '2026-10-24')).toEqual({ studied: 2, reviews: 72 });
  });

  it('a past month has no future days', () => {
    expect(monthDays([], 2026, 9, '2026-10-24').some((d) => d.future || d.isToday)).toBe(false);
  });
});

describe('monthGrid', () => {
  const shape = (weeks) => weeks.map((w) => w.map((c) => (c ? c.date : 0)));

  it('a month starting on a Sunday (February 2026) fills exactly 4 weeks', () => {
    const weeks = monthGrid([], 2026, 2, '2026-10-24');
    expect(weekday('2026-02-01')).toBe(0);
    expect(weeks).toHaveLength(4);
    expect(shape(weeks)[0]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(weeks.flat().every(Boolean)).toBe(true);
  });

  it('a month starting on a Saturday (August 2026) needs 6 weeks', () => {
    const weeks = monthGrid([], 2026, 8, '2026-10-24');
    expect(weekday('2026-08-01')).toBe(6);
    expect(weeks).toHaveLength(6);
    expect(shape(weeks)[0]).toEqual([0, 0, 0, 0, 0, 0, 1]);
    expect(shape(weeks)[5]).toEqual([30, 31, 0, 0, 0, 0, 0]);
  });

  it('February 2028 (leap year) has 29 days', () => {
    const weeks = monthGrid([], 2028, 2, '2028-03-01');
    expect(weekday('2028-02-01')).toBe(2);
    expect(weeks.flat().filter(Boolean)).toHaveLength(29);
    expect(shape(weeks)[0]).toEqual([0, 0, 1, 2, 3, 4, 5]);
    expect(weeks).toHaveLength(5);
  });

  it("today's month has today and future days; every week has 7 cells", () => {
    const weeks = monthGrid(rows(['2026-10-22', 12]), 2026, 10, '2026-10-21');
    weeks.forEach((w) => expect(w).toHaveLength(7));
    const cells = weeks.flat().filter(Boolean);
    expect(cells.find((c) => c.isToday).day).toBe('2026-10-21');
    expect(cells.filter((c) => c.future)).toHaveLength(10);
    expect(cells.find((c) => c.day === '2026-10-22').reviews).toBe(0); // future days show no reviews
  });
});

describe('shade', () => {
  it('steps at 1, 20, 50 and 100 reviews', () => {
    expect([0, 1, 19, 20, 49, 50, 99, 100, 250].map(shade)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('jstDateKey', () => {
  it('uses the Japan date, whatever the device timezone', () => {
    expect(jstDateKey(Date.parse('2026-10-24T14:59:00Z'))).toBe('2026-10-24'); // 23:59 in Japan
    expect(jstDateKey(Date.parse('2026-10-24T15:00:00Z'))).toBe('2026-10-25'); // midnight in Japan
    expect(jstDateKey(Date.parse('2026-12-31T15:30:00Z'))).toBe('2027-01-01');
  });
});

describe('personal bests', () => {
  it('are null with no study days', () => {
    expect(bestDay([])).toBeNull();
    expect(bestWeek(null)).toBeNull();
    expect(bestMonth(rows(['2026-10-01', 0]))).toBeNull();
    expect(personalBests([], '2026-12-22')).toBeNull();
  });

  it('find the best day, keeping the most recent on a tie', () => {
    expect(bestDay(rows(['2026-10-01', 5]))).toEqual({ reviews: 5, day: '2026-10-01' });
    expect(bestDay(rows(['2026-10-01', 9], ['2026-10-05', 3], ['2026-10-07', 9]))).toEqual({ reviews: 9, day: '2026-10-07' });
    // order of rows doesn't matter
    expect(bestDay(rows(['2026-10-07', 9], ['2026-10-01', 9]))).toEqual({ reviews: 9, day: '2026-10-07' });
  });

  it('use Monday–Sunday weeks', () => {
    // Sun 2026-12-20 is in the week of Mon 12-14; Mon 12-21 starts a new week.
    const days = rows(['2026-12-14', 4], ['2026-12-20', 4], ['2026-12-21', 5]);
    expect(bestWeek(days)).toEqual({ reviews: 8, start: '2026-12-14', end: '2026-12-20' });
    expect(weekday('2026-12-14')).toBe(1);
  });

  it('sum a week across a month and a year', () => {
    const days = rows(['2026-12-28', 10], ['2027-01-03', 10], ['2027-01-04', 15]);
    expect(bestWeek(days)).toEqual({ reviews: 20, start: '2026-12-28', end: '2027-01-03' });
    expect(bestMonth(days)).toEqual({ reviews: 25, year: 2027, month: 1 });
  });

  it('keep the most recent week and month on a tie', () => {
    const days = rows(['2026-11-02', 7], ['2026-12-07', 7]);
    expect(bestWeek(days).start).toBe('2026-12-07');
    expect(bestMonth(days)).toEqual({ reviews: 7, year: 2026, month: 12 });
  });

  it('count today, this week and this month', () => {
    const days = rows(['2026-11-30', 6], ['2026-12-21', 3], ['2026-12-22', 4]);
    expect(currentPeriods(days, '2026-12-22')).toEqual({ day: 4, week: 7, month: 7 });
    // today not studied yet
    expect(currentPeriods(days, '2026-12-23')).toEqual({ day: 0, week: 7, month: 7 });
    // a new week (Mon 12-28) with nothing yet
    expect(currentPeriods(days, '2026-12-28')).toEqual({ day: 0, week: 0, month: 7 });
  });

  it('mark the current period when it is (or ties) the record', () => {
    const days = rows(['2026-11-02', 20], ['2026-12-21', 5], ['2026-12-22', 5]);
    const list = personalBests(days, '2026-12-22');
    expect(list.map((r) => r.period)).toEqual(['day', 'week', 'month']);
    expect(list[0]).toMatchObject({ current: 5, isBest: false, best: { reviews: 20, day: '2026-11-02' } });
    expect(list[1]).toMatchObject({ current: 10, isBest: false });
    expect(personalBests(rows(['2026-12-21', 5], ['2026-12-22', 5]), '2026-12-22').map((r) => r.isBest)).toEqual([true, true, true]);
  });

  it('never mark a period with 0 reviews', () => {
    const list = personalBests(rows(['2026-12-01', 3]), '2026-12-22');
    expect(list.map((r) => r.isBest)).toEqual([false, false, true]);
    expect(list[0].current).toBe(0);
  });
});

describe('dashboard streak strip and records', () => {
  it('dashboardStreak: lit, waiting and none', () => {
    expect(dashboardStreak(rows(['2026-12-21', 4], ['2026-12-22', 7]), '2026-12-22')).toEqual({ state: 'lit', count: 2, today: 7 });
    expect(dashboardStreak(rows(['2026-12-20', 4], ['2026-12-21', 4]), '2026-12-22')).toEqual({ state: 'waiting', count: 2, today: 0 });
    expect(dashboardStreak(rows(['2026-12-19', 4]), '2026-12-22')).toEqual({ state: 'none', count: 0, today: 0 });
    expect(dashboardStreak(null, '2026-12-22')).toEqual({ state: 'none', count: 0, today: 0 });
  });

  it('dashboardStreak counts across a month end', () => {
    expect(dashboardStreak(rows(['2026-11-30', 1], ['2026-12-01', 2]), '2026-12-01').count).toBe(2);
  });

  it('weekKey gives the Monday of the week', () => {
    expect(weekKey('2026-12-27')).toBe('2026-12-21'); // Sunday
    expect(weekKey('2026-12-21')).toBe('2026-12-21'); // Monday
    expect(weekday(weekKey('2027-01-01'))).toBe(1);
  });

  it('previousBests leaves out today and this week', () => {
    const days = rows(['2026-12-08', 30], ['2026-12-21', 10], ['2026-12-22', 50]);
    expect(previousBests(days, '2026-12-22')).toEqual({ day: 30, week: 30 });
    expect(previousBests(rows(['2026-12-22', 5]), '2026-12-22')).toEqual({ day: null, week: null });
  });

  it('newRecords: nothing on the first study day or week ever', () => {
    expect(newRecords([], rows(['2026-12-22', 40]), '2026-12-22')).toEqual([]);
  });

  it('newRecords: day, week, both, equal and already above', () => {
    const past = [['2026-12-08', 20], ['2026-12-09', 20]]; // best day 20, best week 40
    const today = '2026-12-22';
    expect(newRecords(rows(...past), rows(...past, ['2026-12-22', 25]), today)).toEqual(['day']);
    expect(newRecords(rows(...past), rows(...past, ['2026-12-22', 20]), today)).toEqual([]);
    expect(newRecords(rows(...past, ['2026-12-21', 25]), rows(...past, ['2026-12-21', 25], ['2026-12-22', 20]), today)).toEqual(['week']);
    expect(newRecords(rows(...past, ['2026-12-21', 19]), rows(...past, ['2026-12-21', 19], ['2026-12-22', 30]), today)).toEqual(['day', 'week']);
    expect(newRecords(rows(...past, ['2026-12-22', 25]), rows(...past, ['2026-12-22', 35]), today)).toEqual([]);
  });
});
