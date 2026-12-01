import { describe, it, expect } from 'vitest';
import { posBins, posSortWords, posSortStart, posSortTap, posSortEnough } from './possort';
import { usableWords, enoughWords, gameWords } from './words';
import { setupGame } from './play';
import { seededRandom } from './random';

let k = 0;
const w = (pos) => ({ id: `w${k++}`, en: `word${k}`, jp: `ことば${k}`, pos, alts: [], audioPath: null });
const some = (pos, n) => Array.from({ length: n }, () => w(pos));

describe('posBins', () => {
  it('the most common parts of speech, no null and no phrase, at least 2 words each, at most 4', () => {
    const words = [...some('noun', 6), ...some('verb', 4), ...some('adjective', 3), ...some('adverb', 2), ...some('pronoun', 2),
      ...some('preposition', 1), ...some(null, 9), ...some('phrase', 8)];
    expect(posBins(words)).toEqual(['noun', 'verb', 'adjective', 'adverb']);
  });

  it('a tie keeps the POS_KEYS order', () => {
    expect(posBins([...some('pronoun', 2), ...some('adverb', 2), ...some('verb', 2)])).toEqual(['verb', 'adverb', 'pronoun']);
  });

  it('fewer than 2 bins → not enough words', () => {
    const one = [...some('noun', 8), ...some('verb', 1), ...some('phrase', 5)];
    expect(posBins(one)).toEqual(['noun']);
    expect(posSortEnough(one)).toBe(false);
    expect(enoughWords('possort', one)).toBe(false);
    const two = [...some('noun', 2), ...some('verb', 2)];
    expect(enoughWords('possort', two)).toBe(true);
    expect(usableWords('possort', [...two, ...some(null, 3)])).toHaveLength(4);
  });
});

describe('the 10 words', () => {
  it('every bin gets at least 2 words where possible', () => {
    const words = [...some('noun', 20), ...some('verb', 2), ...some('adjective', 3), ...some('adverb', 2)];
    for (let seed = 1; seed < 40; seed++) {
      const picked = posSortWords(words, seededRandom(seed));
      expect(picked).toHaveLength(10);
      for (const pos of ['noun', 'verb', 'adjective', 'adverb']) expect(picked.filter((x) => x.pos === pos).length).toBeGreaterThanOrEqual(2);
      expect(new Set(picked.map((x) => x.id)).size).toBe(10);
    }
  });

  it('a small selection uses every sortable word; gameWords / setupGame use the rule', () => {
    const words = [...some('noun', 3), ...some('verb', 3), ...some(null, 4)];
    expect(posSortWords(words, seededRandom(1))).toHaveLength(6);
    expect(gameWords('possort', words, {}, seededRandom(1))).toHaveLength(6);
    const g = setupGame('possort', words, true, seededRandom(1));
    expect(g.start.bins).toEqual(['noun', 'verb']);
    expect(g.count).toBe(6);
  });
});

describe('sorting', () => {
  const start = () => posSortStart([w('noun'), w('verb')], ['noun', 'verb']);

  it('a right bin moves on; a wrong one adds 2 s and keeps the word; the 2nd wrong try shows the right bin', () => {
    let s = start();
    s = posSortTap(s, 'verb');
    expect(s.index).toBe(0);
    expect(s.penaltyMs).toBe(2000);
    expect(s.highlight).toBe(null);
    s = posSortTap(s, 'verb');
    expect(s.penaltyMs).toBe(4000);
    expect(s.highlight).toBe('noun');
    s = posSortTap(s, 'noun');
    expect(s).toMatchObject({ index: 1, tries: 0, highlight: null, wrong: null });
    s = posSortTap(s, 'verb');
    expect(s.done).toBe(true);
    expect(posSortTap(s, 'noun')).toBe(s);
  });
});
