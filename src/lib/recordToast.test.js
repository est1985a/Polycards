// Tests for the personal-best toast memory. Run with: npm test
import { describe, it, expect } from 'vitest';
import { takeRecordToasts, recordToastKey } from './recordToast';

const memory = () => {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), map };
};

describe('takeRecordToasts', () => {
  it('shows a day record once per Japan day', () => {
    const s = memory();
    expect(takeRecordToasts(s, 'u1', ['day'], '2026-12-22')).toEqual(['day']);
    expect(takeRecordToasts(s, 'u1', ['day'], '2026-12-22')).toEqual([]);
    expect(takeRecordToasts(s, 'u1', ['day'], '2026-12-23')).toEqual(['day']);
  });

  it('shows a week record once per Monday–Sunday week', () => {
    const s = memory();
    expect(takeRecordToasts(s, 'u1', ['week'], '2026-12-22')).toEqual(['week']);
    expect(takeRecordToasts(s, 'u1', ['week'], '2026-12-27')).toEqual([]); // Sunday, same week
    expect(takeRecordToasts(s, 'u1', ['week'], '2026-12-28')).toEqual(['week']); // next Monday
  });

  it('keeps the two kinds apart', () => {
    const s = memory();
    expect(takeRecordToasts(s, 'u1', ['week'], '2026-12-22')).toEqual(['week']);
    expect(takeRecordToasts(s, 'u1', ['day', 'week'], '2026-12-23')).toEqual(['day']);
  });

  it('is per account', () => {
    const s = memory();
    takeRecordToasts(s, 'u1', ['day'], '2026-12-22');
    expect(takeRecordToasts(s, 'u2', ['day'], '2026-12-22')).toEqual(['day']);
    expect([...s.map.keys()]).toEqual(['polycards.bestToast.u1', 'polycards.bestToast.u2']);
  });

  it('survives broken storage', () => {
    const broken = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(takeRecordToasts(broken, 'u1', ['day'], '2026-12-22')).toEqual(['day']);
    const junk = { getItem: () => 'not json', setItem: () => {} };
    expect(takeRecordToasts(junk, 'u1', ['week'], '2026-12-22')).toEqual(['week']);
  });

  it('nothing without kinds or a user', () => {
    expect(takeRecordToasts(memory(), 'u1', [], '2026-12-22')).toEqual([]);
    expect(takeRecordToasts(memory(), null, ['day'], '2026-12-22')).toEqual([]);
  });
});

describe('recordToastKey', () => {
  it('picks one text', () => {
    expect(recordToastKey(['day'])).toBe('bestToast.day');
    expect(recordToastKey(['week'])).toBe('bestToast.week');
    expect(recordToastKey(['day', 'week'])).toBe('bestToast.both');
  });
});
