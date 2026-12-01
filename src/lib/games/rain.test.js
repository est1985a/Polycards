import { describe, it, expect } from 'vitest';
import { typedCatches, fallMs, rainModeFrom, loadRainMode, saveRainMode, rainGameId, rainStart, rainCatch, rainMiss, rainAdvance } from './rain';
import { conflicts } from './match';
import { setupGame } from './play';
import { seededRandom } from './random';
import { checkSpelling } from '../spelling';

const w = (id, en, jp, alts = []) => ({ id, en, jp, alts, pos: null, audioPath: null });
const many = (n) => Array.from({ length: n }, (_, i) => w(`w${i}`, `word${i}`, `ことば${i}`));
const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

describe('falling speed', () => {
  it('tap: 6 s for the first word, about 6% faster each word, never under 2.5 s', () => {
    expect(fallMs('tap', 0)).toBe(6000);
    expect(fallMs('tap', 1)).toBe(5640);
    expect(fallMs('tap', 5)).toBeLessThan(fallMs('tap', 4));
    expect(fallMs('tap', 19)).toBe(2500);
    expect(fallMs('tap', 200)).toBe(2500);
  });
  it('typing: 10 s, about 5% faster each word, never under 5 s', () => {
    expect(fallMs('typing', 0)).toBe(10000);
    expect(fallMs('typing', 1)).toBe(9500);
    expect(fallMs('typing', 19)).toBe(5000);
    expect(fallMs('typing', 13)).toBeGreaterThan(5000);
  });
});

describe('the mode', () => {
  it('first comes from the review answer mode: typing → typing, tap / handwriting → tap', () => {
    expect(rainModeFrom('off')).toBe('tap');
    expect(rainModeFrom('typing')).toBe('typing');
    expect(rainModeFrom('handwriting')).toBe('tap');
    expect(rainModeFrom(undefined)).toBe('tap');
    expect(loadRainMode(memStorage({ 'polycards.answerMode': 'typing' }))).toBe('typing');
    expect(loadRainMode(memStorage({ 'polycards.answerMode': 'handwriting' }))).toBe('tap');
    expect(loadRainMode(memStorage({ 'polycards.answerMode': 'off' }))).toBe('tap');
    expect(loadRainMode(memStorage({ 'polycards.answerMode': 'nonsense' }))).toBe('tap');
    expect(loadRainMode(null)).toBe('tap');
  });

  it('the Word Rain choice is saved on its own and never changes the review answer mode', () => {
    const s = memStorage({ 'polycards.answerMode': 'off' });
    saveRainMode(s, 'typing');
    expect(loadRainMode(s)).toBe('typing');
    expect(s.getItem('polycards.answerMode')).toBe('off');
    expect(loadRainMode(memStorage({ 'polycards.answerMode': 'typing', 'polycards.wordRainMode': 'tap' }))).toBe('tap');
  });

  it('blocked storage never throws', () => {
    const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
    expect(loadRainMode(broken)).toBe('tap');
    expect(() => saveRainMode(broken, 'typing')).not.toThrow();
  });

  it('each mode has its own best id', () => {
    expect(rainGameId('tap')).toBe('rain');
    expect(rainGameId('typing')).toBe('rain_typing');
  });
});

describe('a game', () => {
  it('20 words from a small pack, never the same word twice in a row; tap options never conflict', () => {
    const pool = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('p', 'pretty', 'かわいい', ['cute']), w('c', 'cute', 'キュートな'), ...many(3)];
    const s = rainStart(pool, pool, 'tap', seededRandom(3));
    expect(s.items).toHaveLength(20);
    for (let k = 1; k < 20; k++) expect(s.items[k].word.id).not.toBe(s.items[k - 1].word.id);
    for (const it of s.items) {
      expect(it.options.some((o) => o.id === it.word.id)).toBe(true);
      for (const a of it.options) for (const b of it.options) expect(conflicts(a, b)).toBe(false);
    }
    expect(rainStart(pool, pool, 'typing').items[0].options).toBe(null);
  });

  it('3 lives: a miss shows the answer and costs a life; the game ends at 0 lives', () => {
    let s = rainStart(many(8), many(8), 'tap', seededRandom(1));
    s = rainCatch(s);
    expect(s).toMatchObject({ index: 1, caught: 1, lives: 3 });
    for (let k = 0; k < 3; k++) {
      s = rainMiss(s, 'x');
      expect(s.reveal.word.id).toBe(s.items[s.index].word.id);
      expect(rainCatch(s)).toBe(s); // nothing counts while the answer shows
      s = rainAdvance(s);
    }
    expect(s.lives).toBe(0);
    expect(s.done).toBe(true);
    expect(s.caught).toBe(1);
  });

  it('ends after the 20th word', () => {
    let s = rainStart(many(8), many(8), 'typing', seededRandom(1));
    for (let k = 0; k < 19; k++) s = rainCatch(s);
    expect(s.done).toBe(false);
    s = rainCatch(s);
    expect(s).toMatchObject({ done: true, caught: 20 });
  });

  it('setupGame("rain") uses the chosen mode; 20 words, any pack size', () => {
    const g = setupGame('rain', many(6), true, seededRandom(2), { rainMode: 'typing' });
    expect(g.start.mode).toBe('typing');
    expect(g.count).toBe(20);
  });

  it('typing: the word or an alternate catches it at once; close never counts', () => {
    const word = w('p', 'pretty', 'かわいい', ['cute']);
    expect(typedCatches('cute', word)).toBe(true);
    expect(typedCatches('Pretty ', word)).toBe(true);
    expect(checkSpelling('prety', 'pretty', ['cute'])).toBe('close');
    expect(typedCatches('prety', word)).toBe(false);
    expect(typedCatches('pret', word)).toBe(false);
    expect(typedCatches('', word)).toBe(false);
  });
});
