// Tests for the class-card summary (Schools Phase 3). Run with: npm test
import { describe, it, expect } from 'vitest';
import { classCardSummary } from './schoolHome';
import { HONESTY } from './honesty';

const NOW = Date.parse('2027-01-12T03:00:00Z'); // 2027-01-12 12:00 in Japan
const done = { added: true, owned: 2, learned: 2, total: 2 };
const learning = { added: true, owned: 2, learned: 1, total: 2 };
const notAdded = { added: false, owned: 0, learned: 0, total: 2 };
// Fast tap わかった: exactly at the threshold (flagged) and one under it (not flagged).
const fastAt = { timed_got_it: HONESTY.minTimedGotIt, fast_got_it: Math.ceil((HONESTY.minTimedGotIt * HONESTY.fastShare) / 100) };
const fastUnder = { ...fastAt, fast_got_it: fastAt.fast_got_it - 1 };

const item = (over = {}) => ({ class_id: 'c1', students: 3, active: 0, honesty: [], assignments: [], ...over });

describe('classCardSummary', () => {
  it('no item or no students: no summary', () => {
    expect(classCardSummary(undefined, NOW)).toBeNull();
    expect(classCardSummary(item({ students: 0 }), NOW)).toBeNull();
  });

  it('nobody active, no flags, no assignment', () => {
    expect(classCardSummary(item(), NOW)).toEqual({ active: 0, total: 3, flags: 0, assignment: null, more: 0 });
  });

  it('counts flags with honestyView(): at the threshold yes, just under no', () => {
    const s = classCardSummary(item({ active: 2, honesty: [fastAt, fastUnder, {}] }), NOW);
    expect(s.active).toBe(2);
    expect(s.flags).toBe(1);
    expect(classCardSummary(item({ honesty: [fastUnder] }), NOW).flags).toBe(0);
  });

  it('due today, in the past and later; everyone done = hidden', () => {
    const one = (due_date, students) => classCardSummary(item({ assignments: [{ id: 'a', due_date, students }] }), NOW).assignment;
    expect(one('2027-01-12', [done, learning])).toEqual({ dueDate: '2027-01-12', key: 'today', done: 1, total: 2 });
    expect(one('2027-01-10', [notAdded]).key).toBe('overdue');
    expect(one('2027-01-14', [notAdded]).key).toBe('soon');
    expect(one('2027-01-19', [notAdded]).key).toBe('later');
    expect(one('2027-01-12', [done, done])).toBeNull();
  });

  it('several: the earliest due one someone hasn\'t finished, plus how many more', () => {
    const s = classCardSummary(item({
      assignments: [
        { id: 'late', due_date: '2027-01-18', students: [learning] },
        { id: 'allDone', due_date: '2027-01-08', students: [done] },
        { id: 'early', due_date: '2027-01-09', students: [done, notAdded] },
        { id: 'mid', due_date: '2027-01-13', students: [learning] },
        { id: 'noDate', due_date: null, students: [learning] },
      ],
    }), NOW);
    expect(s.assignment).toEqual({ dueDate: '2027-01-09', key: 'overdue', done: 1, total: 2 });
    expect(s.more).toBe(2);
  });

  it('never more active students than students', () => {
    expect(classCardSummary(item({ students: 2, active: 5 }), NOW).active).toBe(2);
  });
});
