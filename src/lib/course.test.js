// Tests for the course display helpers (the rules themselves are in SQL: check-course.sql).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COURSE, CORE_ROOT_ID, hasReviewed, gachaHintDue, cardState, nextPackPercent, shouldAutoAdvance, shouldOffer, skipNote, courseLevels, levelKey } from './course';

const level = { id: 'L2', name: '標準の単語 / Intermediate', index: 2, pack_count: 56 };
const current = { id: 'D7', name: 'Intermediate 7', index_in_level: 7, in_my_deck: true };
const next = { deck_id: 'D8', name: 'Intermediate 8', in_my_deck: false };
const running = (extra = {}) => ({ level, current, next, ready: false, ready_share: 0.4, due_count: 0, blocked_by_backlog: false, complete: false, paused: false, ...extra });

describe('the numbers match the SQL', () => {
  const sql = readFileSync(join(import.meta.dirname, '../../supabase/polyvo-course.sql'), 'utf8');
  it('ready level and share', () => {
    expect(Number(sql.match(/when 'ready_level'\s+then '(\d+)'/)[1])).toBe(COURSE.readyLevel);
    expect(Number(sql.match(/when 'ready_share'\s+then '([\d.]+)'/)[1])).toBe(COURSE.readyShare);
  });
  it('the Core root', () => {
    expect(sql.match(/when 'core_root'\s+then '([0-9a-f-]+)'/)[1]).toBe(CORE_ROOT_ID);
  });
});

describe('cardState', () => {
  it('hidden until the status is known', () => {
    expect(cardState(null)).toBe('hidden');
  });
  it('no course: invite, choose, or closed', () => {
    expect(cardState({ level: null, invite: true })).toBe('invite');
    expect(cardState({ level: null, invite: false })).toBe('none');
    expect(cardState({ level: null, invite: false, course_invite_closed_at: '2026-12-02' })).toBe('hidden');
  });
  it('teachers see no card until they start a course', () => {
    expect(cardState({ level: null, is_teacher: true, invite: false })).toBe('hidden');
    expect(cardState(running({ is_teacher: true }))).toBe('progress');
  });
  it('progress, ready, blocked', () => {
    expect(cardState(running())).toBe('progress');
    expect(cardState(running({ ready: true }))).toBe('ready');
    expect(cardState(running({ ready: true, blocked_by_backlog: true }))).toBe('blocked');
    // a next pack already in My Deck is never blocked (nothing to add)
    expect(cardState(running({ ready: true, blocked_by_backlog: true, next: { ...next, in_my_deck: true } }))).toBe('ready');
  });
  it('paused, re-add, complete', () => {
    expect(cardState(running({ paused: true, ready: true }))).toBe('paused');
    expect(cardState(running({ current: { ...current, in_my_deck: false } }))).toBe('readd');
    expect(cardState(running({ complete: true, next: null }))).toBe('complete');
  });
});

describe('nextPackPercent', () => {
  it('share ÷ 0.8, capped at 100, rounded down', () => {
    expect(nextPackPercent(0)).toBe(0);
    expect(nextPackPercent(0.4)).toBe(50);
    expect(nextPackPercent(0.7)).toBe(87);
    expect(nextPackPercent(0.8)).toBe(100);
    expect(nextPackPercent(1)).toBe(100);
    expect(nextPackPercent(null)).toBe(0);
  });
});

describe('shouldOffer / shouldAutoAdvance', () => {
  it('offers a ready pack once a day, never while blocked or for the first pack', () => {
    expect(shouldOffer(running({ ready: true }))).toBe(true);
    expect(shouldOffer(running({ ready: true, offer_shown_today: true }))).toBe(false);
    expect(shouldOffer(running({ ready: true, blocked_by_backlog: true }))).toBe(false);
    expect(shouldOffer(running({ ready: false }))).toBe(false);
    expect(shouldOffer(running({ ready: true, current: null }))).toBe(false);
    expect(shouldOffer(running({ ready: true, paused: true }))).toBe(false);
  });
  it('a ready next pack already in My Deck is taken silently, not offered', () => {
    const s = running({ ready: true, next: { ...next, in_my_deck: true } });
    expect(shouldOffer(s)).toBe(false);
    expect(shouldAutoAdvance(s)).toBe(true);
    expect(shouldAutoAdvance(running({ ready: true }))).toBe(false);
    expect(shouldAutoAdvance({ ...s, paused: true })).toBe(false);
    expect(shouldAutoAdvance({ ...s, ready: false })).toBe(false);
  });
});

describe('skipNote', () => {
  it('none, one, two, and more than two packs', () => {
    expect(skipNote([])).toBe(null);
    expect(skipNote(undefined)).toBe(null);
    expect(skipNote(['Beginner 3'])).toEqual({ names: ['Beginner 3'], more: 0 });
    expect(skipNote(['Beginner 3', 'Beginner 4'])).toEqual({ names: ['Beginner 3', 'Beginner 4'], more: 0 });
    expect(skipNote(['Beginner 3', 'Beginner 4', 'Beginner 5', 'Beginner 6'])).toEqual({ names: ['Beginner 3', 'Beginner 4'], more: 2 });
  });
});

describe('courseLevels', () => {
  it('the Core children in the order the library shows them', () => {
    const tree = [{ id: 'x', children: [] }, { id: CORE_ROOT_ID, children: [
      { id: 'a', name: '基本の単語 / Beginner', deckCount: 45, children: [] },
      { id: 'b', name: '標準の単語 / Intermediate', deckCount: 56, children: [] },
    ] }];
    expect(courseLevels(tree)).toEqual([
      { id: 'a', name: '基本の単語 / Beginner', index: 1, packCount: 45 },
      { id: 'b', name: '標準の単語 / Intermediate', index: 2, packCount: 56 },
    ]);
    expect(courseLevels(null)).toEqual([]);
  });
  it('level keys for the descriptions', () => {
    expect([1, 2, 3, 4, 5].map(levelKey)).toEqual(['beginner', 'intermediate', 'advanced', 'expert', null]);
  });
});

describe('the gacha hint', () => {
  const status = { onboarding_kind: 'first_run', gacha_hint_at: null };
  const reviewed = [10, 3, 0, 0, 0, 0, 0, 0, 0];
  it('after the first review, with a ticket, for first-run students, once', () => {
    expect(gachaHintDue({ status, tickets: 1, levelCounts: reviewed })).toBe(true);
    expect(gachaHintDue({ status, tickets: 1, levelCounts: reviewed, done: true })).toBe(false);
    expect(gachaHintDue({ status: { ...status, gacha_hint_at: '2026-12-02' }, tickets: 1, levelCounts: reviewed })).toBe(false);
  });
  it('not before a review, without a ticket, or for students who didn\'t come through the first-run flow', () => {
    expect(gachaHintDue({ status, tickets: 1, levelCounts: [20, 0, 0, 0, 0, 0, 0, 0, 0] })).toBe(false);
    expect(gachaHintDue({ status, tickets: 0, levelCounts: reviewed })).toBe(false);
    expect(gachaHintDue({ status: { onboarding_kind: 'invite' }, tickets: 1, levelCounts: reviewed })).toBe(false);
    expect(gachaHintDue({ status: null, tickets: 1, levelCounts: reviewed })).toBe(false);
  });
  it('hasReviewed: any card at Lv1 or higher', () => {
    expect(hasReviewed(null)).toBe(false);
    expect(hasReviewed([5, 0, 0, 0, 0, 0, 0, 0, 0])).toBe(false);
    expect(hasReviewed([5, 0, 0, 0, 0, 0, 0, 0, 1])).toBe(true);
  });
});
