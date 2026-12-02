import { describe, it, expect } from 'vitest';
import { gameWord, mergeWords, usableWords, enoughWords, gameWords, myDeckWords, toggleTicked } from './words';
import { isBetter, seconds, bestOf, bestsByDeck } from './scoring';
import { seededRandom } from './random';

const row = (id, english, japanese, extra = {}) => ({ id, english, japanese, alt_answers: [], audio_path: null, pos: null, ...extra });
const many = (n, extra = {}) => Array.from({ length: n }, (_, i) => gameWord(row(`w${i}`, `word${i}`, `ことば${i}`, extra)));

describe('gameWord', () => {
  it('keeps what the games need', () => {
    expect(gameWord(row('a', 'dog', '犬', { alt_answers: ['puppy', ' '], audio_path: 'a.mp3', pos: 'noun' })))
      .toMatchObject({ id: 'a', en: 'dog', jp: '犬', alts: ['puppy'], audioPath: 'a.mp3', pos: 'noun', exampleEn: null, exampleJa: null, formKind: null });
    expect(gameWord(row('c', 'ran', '走った（runの過去形）', { example_en: ' I ran. ', example_ja: '走った。', verb_past: 'x', plural: ' ' })))
      .toMatchObject({ exampleEn: 'I ran.', exampleJa: '走った。', formKind: 'past', forms: { past: 'x', plural: null, pp: null, ing: null, third: null } });
    expect(gameWord(row('b', 'x', 'y', { alt_answers: null, pos: 'nonsense' }))).toMatchObject({ alts: [], audioPath: null, pos: null });
  });
});

describe('mergeWords', () => {
  it('a word shared by two packs is used once', () => {
    const a = many(3);
    const merged = mergeWords([a, [a[1], ...many(1).map((w) => ({ ...w, id: 'z' }))], null]);
    expect(merged.map((w) => w.id)).toEqual(['w0', 'w1', 'w2', 'z']);
  });
});

describe('usable words and counts', () => {
  const words = [...many(3, { audio_path: 'x.mp3' }), gameWord(row('p', 'be good at ~', '～が得意だ')), gameWord(row('q', 'apple', 'りんご'))];
  it('Listening needs audio, Scramble a spellable word', () => {
    expect(usableWords('listening', words).map((w) => w.id)).toEqual(['w0', 'w1', 'w2']);
    expect(usableWords('scramble', words).map((w) => w.id)).toEqual(['w0', 'w1', 'w2', 'q']);
    expect(usableWords('match', words)).toHaveLength(5);
  });
  it('at least 4 usable words', () => {
    expect(enoughWords('listening', words)).toBe(false);
    expect(enoughWords('scramble', words)).toBe(true);
  });
});

describe('gameWords', () => {
  const rng = seededRandom(5);
  it('Match Rush: all words of one pack, at most 24 from a mix', () => {
    expect(gameWords('match', many(40), { singlePack: true }, rng)).toHaveLength(40);
    expect(gameWords('match', many(40), { singlePack: false }, rng)).toHaveLength(24);
  });
  it('Listening / Scramble: a random 10, fewer when small', () => {
    expect(gameWords('scramble', many(40), {}, rng)).toHaveLength(10);
    expect(gameWords('listening', many(6, { audio_path: 'a' }), {}, rng)).toHaveLength(6);
  });
  it('the order is random', () => {
    const ids = gameWords('match', many(20), { singlePack: true }, seededRandom(2)).map((w) => w.id);
    expect(ids).not.toEqual(many(20).map((w) => w.id));
  });
});

describe('myDeckWords', () => {
  const r = (id, level, extra = {}) => ({ word_id: id, level, words: row(id, `en${id}`, `jp${id}`, extra) });
  it('learned words (a card at Lv1+) when there are enough, once each', () => {
    const rows = [r('a', 1), r('a', 0), r('b', 0), r('b', 2), r('c', 3), r('d', 1), r('e', 0), r('e', 0)];
    expect(myDeckWords('match', rows).map((w) => w.id).sort()).toEqual(['a', 'b', 'c', 'd']);
  });
  it('every owned word when the learned ones are too few for this game', () => {
    const rows = [r('a', 1), r('b', 0), r('c', 0), r('d', 0), r('e', 0)];
    expect(myDeckWords('match', rows).map((w) => w.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('counts usable words per game (Listening needs audio)', () => {
    const rows = [r('a', 1), r('b', 1), r('c', 1), r('d', 1), r('e', 0, { audio_path: 'x' })];
    expect(myDeckWords('listening', rows)).toHaveLength(5);
  });
});

describe('toggleTicked', () => {
  it('up to 5 packs, ticking again unticks', () => {
    let t = [];
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) t = toggleTicked(t, id);
    expect(t).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(toggleTicked(t, 'c')).toEqual(['a', 'b', 'd', 'e']);
  });
});

describe('scoring', () => {
  it('time games: lower is better', () => {
    expect(isBetter('match', { score: 0, ms: 30000 }, { score: 0, ms: 31000 })).toBe(true);
    expect(isBetter('scramble', { score: 0, ms: 31000 }, { score: 0, ms: 31000 })).toBe(false);
    expect(isBetter('match', { score: 0, ms: 50000 }, null)).toBe(true);
  });
  it('Listening: more correct first, then time', () => {
    expect(isBetter('listening', { score: 8, ms: 90000 }, { score: 7, ms: 20000 })).toBe(true);
    expect(isBetter('listening', { score: 8, ms: 20000 }, { score: 8, ms: 21000 })).toBe(true);
    expect(isBetter('listening', { score: 7, ms: 1000 }, { score: 8, ms: 60000 })).toBe(false);
  });
  it('every best id: score games by correct then time, the rest by time', () => {
    for (const g of ['listening', 'speed', 'rain', 'rain_typing']) {
      expect(isBetter(g, { score: 9, ms: 90000 }, { score: 8, ms: 20000 }), g).toBe(true);
      expect(isBetter(g, { score: 8, ms: 20000 }, { score: 8, ms: 21000 }), g).toBe(true);
      expect(isBetter(g, { score: 8, ms: 60000 }, { score: 8, ms: 60000 }), g).toBe(false);
      expect(isBetter(g, { score: 7, ms: 1000 }, { score: 8, ms: 60000 }), g).toBe(false);
    }
    for (const g of ['match', 'scramble', 'memory', 'possort']) {
      expect(isBetter(g, { score: 0, ms: 30000 }, { score: 0, ms: 31000 }), g).toBe(true);
      expect(isBetter(g, { score: 0, ms: 31000 }, { score: 0, ms: 30000 }), g).toBe(false);
    }
  });
  it('bestsByDeck keeps the two Word Rain ids apart', () => {
    const rows = [{ deck_id: 'd1', game: 'rain', best_ms: 50000, best_score: 12 }, { deck_id: 'd1', game: 'rain_typing', best_ms: 90000, best_score: 7 }];
    expect(bestsByDeck(rows, 'rain')).toEqual({ d1: { score: 12, ms: 50000 } });
    expect(bestsByDeck(rows, 'rain_typing')).toEqual({ d1: { score: 7, ms: 90000 } });
  });
  it('seconds and saved rows', () => {
    expect(seconds(42345)).toBe('42.3');
    expect(seconds(-5)).toBe('0.0');
    expect(bestOf({ best_ms: 1200, best_score: 3 })).toEqual({ score: 3, ms: 1200 });
    expect(bestOf(null)).toBe(null);
    expect(bestsByDeck([{ deck_id: 'd', game: 'match', best_ms: 5000, best_score: 0 }, { deck_id: 'e', game: 'scramble', best_ms: 1, best_score: 0 }], 'match'))
      .toEqual({ d: { score: 0, ms: 5000 } });
  });
});
