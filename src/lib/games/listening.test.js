import { describe, it, expect } from 'vitest';
import { pickOptions, buildListening } from './listening';
import { seededRandom } from './random';
import { conflicts } from './match';

const w = (id, en, jp, pos = null, alts = []) => ({ id, en, jp, pos, alts, audioPath: `${id}.mp3` });

describe('pickOptions', () => {
  it('the answer plus 3 wrong meanings, no repeated Japanese', () => {
    const pool = [w('a', 'dog', '犬', 'noun'), w('b', 'cat', 'ねこ', 'noun'), w('c', 'bird', '鳥', 'noun'), w('d', 'fish', '魚', 'noun'), w('e', 'run', '走る', 'verb')];
    const rng = seededRandom(4);
    for (let i = 0; i < 50; i++) {
      const opts = pickOptions(pool[0], pool, rng);
      expect(opts).toHaveLength(4);
      expect(opts.filter((o) => o.id === 'a')).toHaveLength(1);
      expect(new Set(opts.map((o) => o.jp)).size).toBe(4);
      // three nouns exist, so the verb is never needed
      expect(opts.some((o) => o.id === 'e')).toBe(false);
    }
  });

  it('never a word with the same English (store 店 / 蓄える, fast 速い / 断食)', () => {
    const pool = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('f1', 'fast', '速い'), w('f2', 'fast', '断食'),
      w('x', 'dog', '犬'), w('y', 'cat', 'ねこ'), w('z', 'bird', '鳥')];
    const rng = seededRandom(8);
    for (let i = 0; i < 100; i++) {
      expect(pickOptions(pool[0], pool, rng).some((o) => o.id === 's2')).toBe(false);
      expect(pickOptions(pool[2], pool, rng).some((o) => o.id === 'f2')).toBe(false);
    }
  });

  it('never a word whose English is in the other\'s alternates, or with the same Japanese', () => {
    const pool = [w('p', 'pretty', 'かわいい', null, ['cute']), w('c', 'cute', 'キュートな'), w('k', 'kind', 'かわいい'),
      w('x', 'dog', '犬'), w('y', 'cat', 'ねこ'), w('z', 'bird', '鳥')];
    const rng = seededRandom(9);
    for (let i = 0; i < 100; i++) {
      const ids = pickOptions(pool[0], pool, rng).map((o) => o.id);
      expect(ids).not.toContain('c');
      expect(ids).not.toContain('k');
    }
  });

  it('no two options conflict with each other either (so they also work in English)', () => {
    const pool = [w('a', 'dog', '犬'), w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('p', 'pretty', 'かわいい', null, ['cute']),
      w('c', 'cute', 'キュートな'), w('k', 'kind', 'やさしい'), w('k2', 'gentle', 'やさしい')];
    const rng = seededRandom(3);
    for (let i = 0; i < 200; i++) {
      const opts = pickOptions(pool[0], pool, rng);
      for (const x of opts) for (const y of opts) expect(conflicts(x, y), `${x.en} / ${y.en}`).toBe(false);
    }
  });

  it('fewer options when the pool is too small', () => {
    const pool = [w('a', 'dog', '犬'), w('b', 'cat', 'ねこ')];
    expect(pickOptions(pool[0], pool)).toHaveLength(2);
  });
});

describe('buildListening', () => {
  it('one round per word, options from the whole pool', () => {
    const pool = [w('a', 'dog', '犬'), w('b', 'cat', 'ねこ'), w('c', 'bird', '鳥'), w('d', 'fish', '魚'), w('e', 'cow', '牛')];
    const rounds = buildListening(pool.slice(0, 2), pool, seededRandom(1));
    expect(rounds.map((r) => r.word.id)).toEqual(['a', 'b']);
    expect(rounds.every((r) => r.options.length === 4)).toBe(true);
  });
});
