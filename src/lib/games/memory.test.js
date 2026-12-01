import { describe, it, expect } from 'vitest';
import { memoryWords, memoryStart, memoryTap, memoryHide, memoryCardState } from './memory';
import { conflicts } from './match';
import { setupGame } from './play';
import { seededRandom } from './random';

const w = (id, en, jp, alts = []) => ({ id, en, jp, alts, pos: null, audioPath: null });
const many = (n) => Array.from({ length: n }, (_, i) => w(`w${i}`, `word${i}`, `ことば${i}`));

describe('memoryWords', () => {
  it('6 words from a big pack, 4–5 from a small one', () => {
    expect(memoryWords(many(20), seededRandom(1))).toHaveLength(6);
    expect(memoryWords(many(5), seededRandom(1))).toHaveLength(5);
    expect(memoryWords(many(4), seededRandom(1))).toHaveLength(4);
  });

  it('never two conflicting words on the board (same English, same Japanese, alternates)', () => {
    const pool = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('p', 'pretty', 'かわいい', ['cute']), w('c', 'cute', 'キュートな'),
      w('k', 'kind', 'かわいい'), ...many(6)];
    for (let seed = 1; seed < 80; seed++) {
      const board = memoryWords(pool, seededRandom(seed));
      expect(board).toHaveLength(6);
      for (const a of board) for (const b of board) expect(conflicts(a, b)).toBe(false);
    }
  });
});

describe('memory board', () => {
  const start = () => memoryStart(many(6), seededRandom(4));
  const keyOf = (s, id, side) => s.cards.find((c) => c.wordId === id && c.side === side).key;

  it('12 cards, an English and a Japanese card per word, all face down', () => {
    const s = start();
    expect(s.cards).toHaveLength(12);
    expect(s.cards.filter((c) => c.side === 'en')).toHaveLength(6);
    expect(s.cards.every((c) => memoryCardState(s, c) === 'down')).toBe(true);
  });

  it('a pair stays open; a mismatch is busy until hidden, and taps wait meanwhile', () => {
    let s = start();
    s = memoryTap(s, keyOf(s, 'w0', 'en'));
    s = memoryTap(s, keyOf(s, 'w0', 'jp'));
    expect(s.matched).toEqual(['w0']);
    expect(s.open).toEqual([]);
    s = memoryTap(s, keyOf(s, 'w1', 'en'));
    s = memoryTap(s, keyOf(s, 'w2', 'jp'));
    expect(s.busy).toBe(true);
    const same = memoryTap(s, keyOf(s, 'w3', 'en'));
    expect(same).toBe(s);
    s = memoryHide(s);
    expect(s.busy).toBe(false);
    expect(s.open).toEqual([]);
  });

  it('tapping the same card twice or a found card does nothing; two cards of one side never match', () => {
    let s = start();
    const k = keyOf(s, 'w0', 'en');
    s = memoryTap(s, k);
    expect(memoryTap(s, k)).toBe(s);
    s = memoryHide(memoryTap(s, keyOf(s, 'w1', 'en')));
    expect(s.matched).toEqual([]);
  });

  it('done when every pair is found', () => {
    let s = start();
    for (let i = 0; i < 6; i++) s = memoryTap(memoryTap(s, keyOf(s, `w${i}`, 'jp')), keyOf(s, `w${i}`, 'en'));
    expect(s.done).toBe(true);
  });

  it('setupGame("memory") builds the board from the chosen words', () => {
    const g = setupGame('memory', many(10), true, seededRandom(2));
    expect(g.count).toBe(6);
    expect(g.start.cards).toHaveLength(12);
  });
});
