import { describe, it, expect } from 'vitest';
import { scrambleUsable, scrambleSlots, shuffleTiles, scrambleStart, placeTile, returnTile, isSolved, isFullWrong, hint } from './scramble';
import { seededRandom } from './random';

const fill = (s, order) => order.reduce((st, id) => placeTile(st, id), s);
const idsFor = (s, word) => {
  // tile ids that spell the word, using each tile once
  const used = new Set();
  return [...word].map((ch) => {
    const t = s.tiles.find((x) => x.ch === ch && !used.has(x.id));
    used.add(t.id);
    return t.id;
  });
};

describe('scrambleUsable', () => {
  it('leaves out ~ … ... ( ) / and words over 14 letters', () => {
    expect(scrambleUsable('apple')).toBe(true);
    expect(scrambleUsable('Good morning.')).toBe(true);
    expect(scrambleUsable("o'clock")).toBe(true);
    expect(scrambleUsable('be good at ~')).toBe(false);
    expect(scrambleUsable('How old …?')).toBe(false);
    expect(scrambleUsable('enjoy ...ing')).toBe(false);
    expect(scrambleUsable('(the) bus')).toBe(false);
    expect(scrambleUsable('a / an')).toBe(false);
    expect(scrambleUsable('internationalism')).toBe(false); // 16 letters
    expect(scrambleUsable('responsibility')).toBe(true); // 14 letters
    expect(scrambleUsable('I')).toBe(false);
    expect(scrambleUsable('')).toBe(false);
  });
});

describe('scrambleSlots', () => {
  it('letters keep their case, spaces are gaps, other characters are printed', () => {
    expect(scrambleSlots("Mr. O'Neil")).toEqual([
      { type: 'letter', ch: 'M' }, { type: 'letter', ch: 'r' }, { type: 'fixed', ch: '.' }, { type: 'gap' },
      { type: 'letter', ch: 'O' }, { type: 'fixed', ch: "'" }, { type: 'letter', ch: 'N' }, { type: 'letter', ch: 'e' },
      { type: 'letter', ch: 'i' }, { type: 'letter', ch: 'l' },
    ]);
  });
});

describe('shuffleTiles', () => {
  it('never the word in order', () => {
    const rng = seededRandom(7);
    for (let i = 0; i < 200; i++) {
      const tiles = shuffleTiles(scrambleSlots('cat'), rng);
      expect(tiles.map((t) => t.ch).join('')).not.toBe('cat');
    }
  });
  it('a capital first letter never comes first', () => {
    const rng = seededRandom(11);
    for (const word of ['Japan', 'Monday', 'Mr. Brown', 'Aa']) {
      for (let i = 0; i < 200; i++) {
        const tiles = shuffleTiles(scrambleSlots(word), rng);
        expect(tiles[0].ch).not.toBe(word[0]);
      }
    }
  });
  it('words that can\'t be mixed still work (aa)', () => {
    expect(shuffleTiles(scrambleSlots('aa')).map((t) => t.ch).join('')).toBe('aa');
  });
});

describe('placing tiles', () => {
  it('duplicate letters are interchangeable', () => {
    const s0 = scrambleStart('apple', seededRandom(2));
    const ps = s0.tiles.filter((t) => t.ch === 'p').map((t) => t.id);
    const [a] = s0.tiles.filter((t) => t.ch === 'a').map((t) => t.id);
    const [l] = s0.tiles.filter((t) => t.ch === 'l').map((t) => t.id);
    const [e] = s0.tiles.filter((t) => t.ch === 'e').map((t) => t.id);
    expect(isSolved(fill(s0, [a, ps[1], ps[0], l, e]))).toBe(true);
    expect(isSolved(fill(s0, [a, ps[0], ps[1], l, e]))).toBe(true);
  });
  it('a placed tile goes back; a full wrong word is not solved', () => {
    const s0 = scrambleStart('dog', seededRandom(5));
    const [d, o, g] = idsFor(s0, 'dog');
    let s = fill(s0, [g, o, d]);
    expect(isFullWrong(s)).toBe(true);
    s = returnTile(s, 0);
    expect(s.placed[0]).toBe(null);
    expect(placeTile(s, o)).toBe(s); // already placed
    s = returnTile(returnTile(s, 2), 1);
    s = fill(s, [d, o, g]);
    expect(isSolved(s)).toBe(true);
  });
  it('ヒント places the next right letter, locks it and counts', () => {
    const s0 = scrambleStart('book', seededRandom(9));
    const [, o1, , k] = idsFor(s0, 'book');
    let s = fill(s0, [k, o1]); // k in slot 0 is wrong
    s = hint(s);
    expect(s.hints).toBe(1);
    expect(s.tiles.find((t) => t.id === s.placed[0]).ch).toBe('b');
    expect(s.locked[0]).toBe(true);
    expect(returnTile(s, 0)).toBe(s);
    s = hint(s); // slot 1 already has an o: slot 2
    s = hint(s); // slot 3
    expect(isSolved(s)).toBe(true);
    expect(s.hints).toBe(3);
    expect(hint(s)).toBe(s); // nothing left to hint
  });
  it('ヒント takes a letter from a slot where it is wrong when the tray has none', () => {
    const s0 = scrambleStart('at', seededRandom(1));
    const [a, tt] = idsFor(s0, 'at');
    let s = fill(s0, [tt, a]);
    s = hint(s);
    expect(isSolved(s)).toBe(false);
    expect(s.tiles.find((x) => x.id === s.placed[0]).ch).toBe('a');
    s = placeTile(s, tt);
    expect(isSolved(s)).toBe(true);
  });
});
