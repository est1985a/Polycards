// Tests for the teacher's 招待 list and the paste's invite count (Schools Phase 2). Run with: npm test
import { describe, it, expect, afterEach } from 'vitest';
import {
  inviteState, inviteChip, inviteActions, expiryDate, sortInvites, quotaText, newInviteCount, inviteOverLimit,
} from './invites';
import { setLang } from '../i18n';

const NOW = Date.parse('2026-12-04T03:00:00Z'); // 12:00 in Japan
const row = (status, expires_at = '2027-01-03T03:00:00Z', extra = {}) => ({ status, expires_at, ...extra });

afterEach(() => setLang('ja'));

describe('inviteState', () => {
  it('passes the database states through', () => {
    for (const s of ['pending', 'expired', 'declined', 'accepted']) expect(inviteState(row(s), NOW)).toBe(s);
  });

  it('a pending invite whose end date has passed is expired (worked out from expires_at)', () => {
    expect(inviteState(row('pending', '2026-12-04T02:59:59Z'), NOW)).toBe('expired');
    expect(inviteState(row('pending', '2026-12-04T03:00:01Z'), NOW)).toBe('pending');
  });

  it('only pending can turn into expired', () => {
    expect(inviteState(row('declined', '2026-01-01T00:00:00Z'), NOW)).toBe('declined');
    expect(inviteState(row('accepted', '2026-01-01T00:00:00Z'), NOW)).toBe('accepted');
  });

  it('an unknown or missing state is null', () => {
    expect(inviteState(row('cancelled'), NOW)).toBe(null);
    expect(inviteState(null, NOW)).toBe(null);
  });
});

describe('expiryDate', () => {
  it('is the Japan date as M/D', () => {
    expect(expiryDate('2027-01-03T03:00:00Z')).toBe('1/3');
    expect(expiryDate('2026-12-31T15:30:00Z')).toBe('1/1'); // 00:30 on Jan 1 in Japan
  });

  it("is '' when missing", () => {
    expect(expiryDate(null)).toBe('');
    expect(expiryDate('nonsense')).toBe('');
  });
});

describe('inviteChip', () => {
  it('pending shows the end date, in gold', () => {
    expect(inviteChip(row('pending'), NOW)).toEqual({ state: 'pending', label: '招待中・期限 1/3', tone: 'gold' });
  });

  it('expired (also from the date), declined and joined are muted', () => {
    expect(inviteChip(row('pending', '2026-12-01T00:00:00Z'), NOW)).toEqual({ state: 'expired', label: '期限切れ', tone: 'muted' });
    expect(inviteChip(row('declined'), NOW)).toEqual({ state: 'declined', label: '辞退', tone: 'muted' });
    expect(inviteChip(row('accepted'), NOW)).toEqual({ state: 'accepted', label: '参加済み', tone: 'muted' });
  });

  it('English', () => {
    setLang('en');
    expect(inviteChip(row('pending'), NOW).label).toBe('Invited · expires 1/3');
    expect(inviteChip(row('declined'), NOW).label).toBe('Declined');
  });

  it('null for an unknown state', () => {
    expect(inviteChip(row('cancelled'), NOW)).toBe(null);
  });
});

describe('inviteActions', () => {
  it('pending: cancel or edit; expired and declined: resend or cancel; joined: nothing', () => {
    expect(inviteActions('pending')).toEqual(['cancel', 'edit']);
    expect(inviteActions('expired')).toEqual(['resend', 'cancel']);
    expect(inviteActions('declined')).toEqual(['resend', 'cancel']);
    expect(inviteActions('accepted')).toEqual([]);
    expect(inviteActions(null)).toEqual([]);
  });
});

describe('sortInvites', () => {
  it('open invites first, joined last; then 出席番号 (none last), then name', () => {
    const rows = [
      { id: 'a', status: 'accepted', student_number: 1, real_name: 'A' },
      { id: 'b', status: 'pending', expires_at: '2027-01-01T00:00:00Z', student_number: null, real_name: 'B' },
      { id: 'c', status: 'declined', student_number: 5, real_name: 'C' },
      { id: 'd', status: 'pending', expires_at: '2027-01-01T00:00:00Z', student_number: 2, real_name: 'D' },
      { id: 'e', status: 'expired', student_number: 5, real_name: 'B' },
    ];
    expect(sortInvites(rows, NOW).map((r) => r.id)).toEqual(['d', 'e', 'c', 'b', 'a']);
  });

  it('never changes the list it was given', () => {
    const rows = [{ id: 'x', status: 'accepted' }, { id: 'y', status: 'pending' }];
    sortInvites(rows, NOW);
    expect(rows.map((r) => r.id)).toEqual(['x', 'y']);
  });
});

describe("today's invites", () => {
  it('quotaText: あと N 件, or nothing while unknown', () => {
    expect(quotaText({ limit: 100, used: 3, left: 97 })).toBe('今日の招待：あと 97 件');
    expect(quotaText({ limit: 100, used: 100, left: 0 })).toBe('今日の招待：あと 0 件');
    expect(quotaText(null)).toBe('');
    setLang('en');
    expect(quotaText({ left: 1 })).toBe('Invites left today: 1');
  });

  it('newInviteCount counts only rows that will become invites', () => {
    const rows = [{ status: 'invited' }, { status: 'added_pending' }, { status: 'invited' }, { status: 'declined' }, { status: 'updated' }];
    expect(newInviteCount(rows)).toBe(2);
    expect(newInviteCount(null)).toBe(0);
  });

  it('inviteOverLimit: more new invites than are left today; unknown quota = let the database decide', () => {
    const rows = [{ status: 'invited' }, { status: 'invited' }, { status: 'added_pending' }];
    expect(inviteOverLimit(rows, { left: 1 })).toBe(true);
    expect(inviteOverLimit(rows, { left: 2 })).toBe(false);
    expect(inviteOverLimit([{ status: 'added_pending' }], { left: 0 })).toBe(false); // roster rows never count
    expect(inviteOverLimit(rows, null)).toBe(false);
  });
});
