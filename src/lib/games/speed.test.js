import { describe, it, expect } from 'vitest';
import { cycleStart, cycleNext, cycleTake } from './cycle';
import { speedStart, speedAdvance } from './speed';
import { conflicts } from './match';
import { setupGame } from './play';
import { gameWords } from './words';
import { seededRandom } from './random';

const w = (id, en, jp, pos = null, alts = []) => ({ id, en, jp, pos, alts, audioPath: null });
const many = (n) => Array.from({ length: n }, (_, i) => w(`w${i}`, `word${i}`, `ことば${i}`));

describe('word cycle', () => {
  it('every word once per round, never the same word twice in a row, also with 4 words', () => {
    for (const size of [4, 5, 13]) {
      for (let seed = 1; seed < 30; seed++) {
        const rng = seededRandom(seed);
        const words = many(size);
        let state = cycleStart(words, rng);
        const seen = [];
        for (let k = 0; k < size * 6; k++) {
          const next = cycleNext(state, rng);
          seen.push(next.word.id);
          state = next.state;
        }
        for (let k = 1; k < seen.length; k++) expect(seen[k]).not.toBe(seen[k - 1]);
        for (let r = 0; r < 6; r++) expect(new Set(seen.slice(r * size, (r + 1) * size)).size).toBe(size);
      }
    }
  });

  it('cycleTake: 20 words from a 6-word pack, no repeats in a row', () => {
    const got = cycleTake(many(6), 20, seededRandom(5));
    expect(got).toHaveLength(20);
    for (let k = 1; k < got.length; k++) expect(got[k].id).not.toBe(got[k - 1].id);
    expect(cycleTake([], 20)).toEqual([]);
  });
});

describe('Speed Quiz', () => {
  it('questions keep coming, each with 4 options that never conflict', () => {
    const pool = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('p', 'pretty', 'かわいい', null, ['cute']), w('c', 'cute', 'キュートな'), ...many(6)];
    const rng = seededRandom(7);
    let s = speedStart(pool, rng);
    for (let k = 0; k < 100; k++) {
      const { word, options } = s.question;
      expect(options.filter((o) => o.id === word.id)).toHaveLength(1);
      expect(options).toHaveLength(4);
      for (const a of options) for (const b of options) expect(conflicts(a, b)).toBe(false);
      s = speedAdvance(s, rng);
    }
    expect(s.n).toBe(101);
  });

  it('uses every usable word (not just 10)', () => {
    expect(gameWords('speed', many(30))).toHaveLength(30);
    const g = setupGame('speed', many(30), true, seededRandom(1));
    expect(g.count).toBe(30);
    expect(g.words).toHaveLength(30);
  });
});
