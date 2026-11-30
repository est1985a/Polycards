import { describe, it, expect } from 'vitest';
import {
  liveCodeFromPath, liveUrl, saveLiveCode, takeLiveCode, peekLiveCode, clearLiveCode, LIVE_CODE_KEY, hostTopic, statusTopic, goalLine,
  applyPlayerEvent, sortRace, raceRows, podium, notEnoughWordsInfo, canCreateLive, createArgs, playPhase,
  LIVE_GOALS, LIVE_MIN_WORDS, LIVE_MAX_PACKS,
} from './liveQuiz';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}

describe('the /live/CODE link', () => {
  it('reads a code from the path, in any case or width', () => {
    expect(liveCodeFromPath('/live/ABC234')).toBe('ABC234');
    expect(liveCodeFromPath('/live/abc234/')).toBe('ABC234');
    expect(liveCodeFromPath('/live/ＡＢＣ２３４')).toBe('ABC234');
    expect(liveCodeFromPath(encodeURI('/live/ＡＢＣ-２３４'))).toBe('ABC234');
  });
  it('ignores other paths and bad codes', () => {
    for (const p of ['/', '/live', '/live/', '/live/ABC23', '/live/ABC2340', '/live/ABC10O', '/hw-test', '/live/ABC234/x', null]) {
      expect(liveCodeFromPath(p)).toBe(null);
    }
  });
  it('builds the address shown under the QR code', () => {
    expect(liveUrl('ABC234', 'https://www.polyvocards.com')).toBe('https://www.polyvocards.com/live/ABC234');
    expect(liveUrl('ABC234', 'https://x.example/')).toBe('https://x.example/live/ABC234');
  });
  it('keeps the code through sign-in once, then forgets it', () => {
    const s = memoryStorage();
    saveLiveCode(s, 'ABC234');
    expect(s.m.get(LIVE_CODE_KEY)).toBe('ABC234');
    expect(takeLiveCode(s)).toBe('ABC234');
    expect(takeLiveCode(s)).toBe(null);
  });
  it('keeps the code while the student signs in (peek), then forgets it (clear)', () => {
    const s = memoryStorage();
    saveLiveCode(s, 'abc234');
    expect(peekLiveCode(s)).toBe('ABC234');
    expect(peekLiveCode(s)).toBe('ABC234');
    clearLiveCode(s);
    expect(peekLiveCode(s)).toBe(null);
  });
  it('never throws when storage is blocked', () => {
    const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
    expect(() => saveLiveCode(blocked, 'ABC234')).not.toThrow();
    expect(takeLiveCode(blocked)).toBe(null);
    expect(takeLiveCode(null)).toBe(null);
  });
});

describe('topics and the goal line', () => {
  it('names the two Realtime topics', () => {
    expect(hostTopic('q1')).toBe('live:q1:host');
    expect(statusTopic('q1')).toBe('live:q1:status');
  });
  it('says the goal', () => {
    expect(goalLine({ goal_mode: 'points', goal_points: 15, total: 15 })).toEqual({ key: 'live.goalPoints', n: 15 });
    expect(goalLine({ goal_mode: 'clear', goal_points: null, total: 24 })).toEqual({ key: 'live.goalClear', n: 24 });
    expect(goalLine(null)).toBe(null);
  });
});

describe('the race on the projector', () => {
  const a = { player_id: 'a', nickname: 'A', score: 3 };
  const b = { player_id: 'b', nickname: 'B', score: 1 };
  it('adds a new player, updates a score and keeps the order by score', () => {
    let list = applyPlayerEvent([], { player_id: 'a', nickname: 'A', score: 0, joined: true });
    list = applyPlayerEvent(list, { player_id: 'b', nickname: 'B', score: 0, joined: true });
    expect(list.map((p) => p.player_id)).toEqual(['a', 'b']);
    list = applyPlayerEvent(list, { player_id: 'b', nickname: 'B', score: 2 });
    expect(list.map((p) => p.player_id)).toEqual(['b', 'a']);
  });
  it('drops a removed player and ignores a message without an id', () => {
    expect(applyPlayerEvent([a, b], { player_id: 'a', removed: true })).toEqual([b]);
    expect(applyPlayerEvent([a, b], {})).toEqual([a, b]);
  });
  it('keeps equal scores in their order (whoever got there first stays ahead)', () => {
    expect(sortRace([{ player_id: 'x', score: 2 }, { player_id: 'y', score: 2 }, { player_id: 'z', score: 5 }]).map((p) => p.player_id)).toEqual(['z', 'x', 'y']);
  });
  it('gives places (ties share) and progress toward the goal, top 10 only', () => {
    const players = Array.from({ length: 12 }, (_, i) => ({ player_id: `p${i}`, score: i === 1 ? 10 : 4 }));
    const rows = raceRows(players, 10);
    expect(rows).toHaveLength(10);
    expect(rows[0]).toMatchObject({ player_id: 'p1', place: 1, pct: 1 });
    expect(rows[1]).toMatchObject({ place: 2, pct: 0.4 });
    expect(rows[9].place).toBe(2);
  });
  it('builds the podium with shared steps, never with 0 points', () => {
    const steps = podium([{ player_id: 'a', score: 5 }, { player_id: 'b', score: 5 }, { player_id: 'c', score: 3 }, { player_id: 'd', score: 1 }, { player_id: 'e', score: 0 }]);
    expect(steps.map((s) => [s.place, s.players.map((p) => p.player_id)])).toEqual([[1, ['a', 'b']], [3, ['c']]]);
    expect(podium([{ player_id: 'e', score: 0 }])).toEqual([]);
  });
});

describe('creating a quiz', () => {
  it('reads the words of a not_enough_words error', () => {
    expect(notEnoughWordsInfo({ code: 'not_enough_words', details: '{"count": 8, "words": ["big", "large"]}' })).toEqual({ count: 8, words: ['big', 'large'] });
    expect(notEnoughWordsInfo({ code: 'not_enough_words', details: 'not json' })).toEqual({ count: 0, words: [] });
    expect(notEnoughWordsInfo({ code: 'bad_packs' })).toBe(null);
  });
  it('needs a class, 1–5 packs and at least 8 words', () => {
    const packs = [{ id: 'd1' }];
    expect(canCreateLive({ classId: 'c', packs, wordCount: LIVE_MIN_WORDS })).toBe(true);
    expect(canCreateLive({ classId: 'c', packs, wordCount: LIVE_MIN_WORDS - 1 })).toBe(false);
    expect(canCreateLive({ classId: 'c', packs, wordCount: null })).toBe(false);
    expect(canCreateLive({ classId: null, packs, wordCount: 20 })).toBe(false);
    expect(canCreateLive({ classId: 'c', packs: [], wordCount: 20 })).toBe(false);
    expect(canCreateLive({ classId: 'c', packs: Array.from({ length: LIVE_MAX_PACKS + 1 }, (_, i) => ({ id: i })), wordCount: 20 })).toBe(false);
  });
  it('turns the setup into the create arguments', () => {
    expect(createArgs({ classId: 'c', packs: [{ id: 'd1' }, { id: 'd2' }], direction: 'mixed', goal: 20 }))
      .toEqual({ classId: 'c', deckIds: ['d1', 'd2'], direction: 'mixed', goalMode: 'points', goalPoints: 20 });
    expect(createArgs({ classId: 'c', packs: [{ id: 'd1' }], direction: 'en2jp', goal: 'clear' }))
      .toEqual({ classId: 'c', deckIds: ['d1'], direction: 'en2jp', goalMode: 'clear', goalPoints: null });
    expect(createArgs({ classId: 'c', packs: [], direction: 'x', goal: 12 })).toMatchObject({ direction: 'jp2en', goalPoints: LIVE_GOALS[0] });
  });
});

describe('the student screen', () => {
  it('picks the phase from the state', () => {
    expect(playPhase(null)).toBe('loading');
    expect(playPhase({ status: 'lobby' })).toBe('lobby');
    expect(playPhase({ status: 'playing', question: { seq: 1 } })).toBe('question');
    expect(playPhase({ status: 'playing', question: null })).toBe('lobby');
    expect(playPhase({ status: 'finished' })).toBe('finished');
  });
});
