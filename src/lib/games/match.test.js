import { describe, it, expect } from 'vitest';
import { conflicts, boardSizes, splitBoards, buildBoards, matchStart, matchTap } from './match';
import { seededRandom } from './random';

const w = (id, en, jp, alts = []) => ({ id, en, jp, alts, audioPath: null, pos: null });
const words = (n) => Array.from({ length: n }, (_, i) => w(`w${i}`, `word${i}`, `ことば${i}`));

describe('conflicts', () => {
  it('same English with different meanings (store 店 / 蓄える)', () => {
    expect(conflicts(w('a', 'store', '店'), w('b', 'store', '蓄える'))).toBe(true);
    expect(conflicts(w('a', 'fast', '速い'), w('b', 'Fast', '断食'))).toBe(true);
  });
  it('same Japanese (katakana / hiragana and spaces ignored)', () => {
    expect(conflicts(w('a', 'accurate', '正確な'), w('b', 'exact', '正確な'))).toBe(true);
    expect(conflicts(w('a', 'pen', 'ペン'), w('b', 'pen2', 'ぺん'))).toBe(true);
  });
  it('English among the other word\'s alternates, either way', () => {
    expect(conflicts(w('a', 'pretty', 'かわいい', ['cute']), w('b', 'cute', 'キュートな'))).toBe(true);
    expect(conflicts(w('b', 'cute', 'キュートな'), w('a', 'pretty', 'かわいい', ['cute']))).toBe(true);
  });
  it('different words and the same word', () => {
    expect(conflicts(w('a', 'dog', '犬'), w('b', 'cat', 'ねこ'))).toBe(false);
    const a = w('a', 'dog', '犬');
    expect(conflicts(a, a)).toBe(false);
  });
});

describe('boardSizes', () => {
  it('boards of 6, a tiny last board merged into the one before', () => {
    expect(boardSizes(4)).toEqual([4]);
    expect(boardSizes(6)).toEqual([6]);
    expect(boardSizes(7)).toEqual([7]);
    expect(boardSizes(8)).toEqual([8]);
    expect(boardSizes(9)).toEqual([6, 3]);
    expect(boardSizes(13)).toEqual([6, 7]);
    expect(boardSizes(14)).toEqual([6, 8]);
    expect(boardSizes(15)).toEqual([6, 6, 3]);
    expect(boardSizes(24)).toEqual([6, 6, 6, 6]);
    expect(boardSizes(0)).toEqual([]);
  });
  it('no board under 3 pairs, every word placed', () => {
    for (let n = 3; n <= 60; n++) {
      const sizes = boardSizes(n);
      expect(sizes.every((s) => s >= 3 && s <= 8)).toBe(true);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
    }
  });
});

describe('splitBoards', () => {
  it('never puts conflicting words on one board', () => {
    const list = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), ...words(10), w('f1', 'fast', '速い'), w('f2', 'fast', '断食')];
    const boards = splitBoards(list);
    for (const b of boards) {
      for (const x of b) for (const y of b) expect(conflicts(x, y)).toBe(false);
    }
    expect(boards.flat().length).toBe(list.length);
    expect(boards.every((b) => b.length >= 3)).toBe(true);
  });
  it('a single board with a conflict pair: the extra word is merged elsewhere or dropped, never a tiny board', () => {
    const list = [w('s1', 'store', '店'), w('s2', 'store', '蓄える'), w('a', 'dog', '犬'), w('b', 'cat', 'ねこ')];
    const boards = splitBoards(list);
    expect(boards.every((b) => b.length >= 3)).toBe(true);
    for (const b of boards) for (const x of b) for (const y of b) expect(conflicts(x, y)).toBe(false);
  });
});

describe('Match Rush play', () => {
  const boards = buildBoards(words(9), seededRandom(3));

  it('tile orders hold every word of the board', () => {
    expect(boards.map((b) => b.words.length)).toEqual([6, 3]);
    for (const b of boards) {
      expect([...b.en].sort()).toEqual(b.words.map((x) => x.id).sort());
      expect([...b.jp].sort()).toEqual(b.words.map((x) => x.id).sort());
    }
  });

  it('a right pair is matched; a wrong pair adds 2 seconds', () => {
    let s = matchStart(boards);
    const [a, b] = s.boards[0].words;
    s = matchTap(s, 'en', a.id);
    s = matchTap(s, 'jp', b.id);
    expect(s.penaltyMs).toBe(2000);
    expect(s.mistakes).toBe(1);
    expect(s.wrong).toMatchObject({ en: a.id, jp: b.id });
    s = matchTap(s, 'jp', a.id);
    expect(s.wrong).toBe(null);
    s = matchTap(s, 'en', a.id);
    expect(s.matched).toEqual([a.id]);
    expect(s.selected).toEqual({ en: null, jp: null });
  });

  it('tapping a selected tile again unselects it; matched tiles ignore taps', () => {
    let s = matchStart(boards);
    const a = s.boards[0].words[0];
    s = matchTap(s, 'en', a.id);
    s = matchTap(s, 'en', a.id);
    expect(s.selected.en).toBe(null);
    s = matchTap(matchTap(s, 'en', a.id), 'jp', a.id);
    expect(matchTap(s, 'en', a.id)).toBe(s);
  });

  it('clearing every board finishes the game', () => {
    let s = matchStart(boards);
    for (let k = 0; k < boards.length; k++) {
      expect(s.board).toBe(k);
      for (const x of boards[k].words) s = matchTap(matchTap(s, 'jp', x.id), 'en', x.id);
    }
    expect(s.done).toBe(true);
    expect(s.penaltyMs).toBe(0);
  });
});
