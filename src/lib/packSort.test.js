// Tests for sorting the student's own packs. Run with: npm test
import { describe, it, expect } from 'vitest';
import { libraryPlaces, sortPacks, startsGroup, loadPackSort, savePackSort, DEFAULT_PACK_SORT } from './packSort';
import { shapeLibrary, shapeCollections } from './library';

const textbooks = shapeLibrary([
  { id: 'hs1', name: 'Power On 1', school_level: 'HS', units: [{ id: 'p1', name: 'Lesson 1', unit_order: 1, decks: [{ id: 'po-1', name: 'Lesson 1', sort_order: 0 }] }] },
  { id: 'nh2', name: 'New Horizon 2', school_level: 'JHS', units: [
    { id: 'u2', name: 'Unit 2', unit_order: 2, decks: [{ id: 'nh2-u2', name: 'Unit 2', sort_order: 0 }] },
    { id: 'u1', name: 'Unit 1', unit_order: 1, decks: [{ id: 'nh2-u1b', name: 'Part 2', sort_order: 0 }, { id: 'nh2-u1a', name: 'Part 1', sort_order: 0 }] },
  ] },
  { id: 'nh1', name: 'New Horizon 1', school_level: 'JHS', units: [{ id: 'v1', name: 'Unit 1', unit_order: 1, decks: [{ id: 'nh1-u1', name: 'Unit 1', sort_order: 0 }] }] },
]);
const deck = (id, name, sort_order = 0) => ({ id, name, sort_order, deck_words: [{ count: 20 }] });
const collections = shapeCollections(
  [
    { id: 'core', name: 'コア単語 / Core', parent_id: null, sort_order: 20 },
    { id: 'adv', name: '発展の単語 / Advanced', parent_id: 'core', sort_order: 30 },
    { id: 'beg', name: '基本の単語 / Beginner', parent_id: 'core', sort_order: 10 },
    { id: 'int', name: '標準の単語 / Intermediate', parent_id: 'core', sort_order: 20 },
    { id: 'es', name: '小学校の英語', parent_id: null, sort_order: 10 },
  ],
  [
    { collection_id: 'beg', decks: deck('b10', 'Beginner 10') },
    { collection_id: 'beg', decks: deck('b2', 'Beginner 2') },
    { collection_id: 'int', decks: deck('i1', 'Intermediate 1') },
    { collection_id: 'adv', decks: deck('a1', 'Advanced 1') },
    { collection_id: 'es', decks: deck('es1', '1 あいさつ') },
  ],
);
const places = libraryPlaces(textbooks, collections, 'ja');
const mine = (ids) => ids.map((id, i) => ({ id, name: id, added_at: `2026-11-${String(10 + i).padStart(2, '0')}T00:00:00Z` }));

describe('libraryPlaces', () => {
  it('follows the Word Packs screens: JHS → HS textbooks, units by order, then Select Packs by sort_order', () => {
    const order = [...places.keys()];
    expect(order).toEqual(['nh1-u1', 'nh2-u1a', 'nh2-u1b', 'nh2-u2', 'po-1', 'es1', 'b2', 'b10', 'i1', 'a1']);
  });
  it('groups by textbook name or collection path, in the chosen language', () => {
    expect(places.get('nh2-u2').group).toBe('New Horizon 2');
    expect(places.get('b2').group).toBe('コア単語 › 基本の単語');
    expect(libraryPlaces(textbooks, collections, 'en').get('i1').group).toBe('Core › Intermediate');
  });
  it('works before the collections load', () => {
    expect(libraryPlaces(textbooks, null, 'ja').size).toBe(5);
  });
});

describe('sortPacks', () => {
  const decks = mine(['a1', 'b10', 'zz-unknown', 'nh2-u2', 'b2', 'aa-unknown', 'nh1-u1']);
  it('単語パック順: library order, Beginner 2 before Beginner 10, Core levels in order, unknown packs last by name', () => {
    const rows = sortPacks(decks, 'library', places, { otherGroup: 'その他' });
    expect(rows.map((r) => r.deck.id)).toEqual(['nh1-u1', 'nh2-u2', 'b2', 'b10', 'a1', 'aa-unknown', 'zz-unknown']);
    expect(rows.map((r) => r.group)).toEqual(['New Horizon 1', 'New Horizon 2', 'コア単語 › 基本の単語', 'コア単語 › 基本の単語', 'コア単語 › 発展の単語', 'その他', 'その他']);
  });
  it('headings only where a group starts', () => {
    const rows = sortPacks(decks, 'library', places, { otherGroup: 'その他' });
    expect(rows.map((_, i) => startsGroup(rows, i))).toEqual([true, true, true, false, true, true, false]);
  });
  it('新しい順 / 古い順 by added_at, no headings', () => {
    expect(sortPacks(decks, 'newest', places).map((r) => r.deck.id)).toEqual(['nh1-u1', 'aa-unknown', 'b2', 'nh2-u2', 'zz-unknown', 'b10', 'a1']);
    const oldest = sortPacks([...decks].reverse(), 'oldest', places);
    expect(oldest.map((r) => r.deck.id)).toEqual(decks.map((d) => d.id));
    expect(oldest.every((r) => r.group === null)).toBe(true);
  });
  it('while the library is loading, 単語パック順 keeps the oldest order with no headings', () => {
    const rows = sortPacks(decks, 'library', places, { ready: false });
    expect(rows.map((r) => r.deck.id)).toEqual(decks.map((d) => d.id));
    expect(rows.some((_, i) => startsGroup(rows, i))).toBe(false);
  });
  it('no headings when the library knows none of the packs', () => {
    const rows = sortPacks(mine(['x2', 'x10']), 'library', places, { otherGroup: 'その他' });
    expect(rows.map((r) => r.deck.id)).toEqual(['x2', 'x10']);
    expect(rows.every((r) => r.group === null)).toBe(true);
  });
});

describe('saved choice', () => {
  const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
  it('defaults to 単語パック順 and remembers the choice', () => {
    const s = store();
    expect(loadPackSort(s)).toBe(DEFAULT_PACK_SORT);
    savePackSort(s, 'newest');
    expect(loadPackSort(s)).toBe('newest');
    s.setItem('polycards.packSort', 'nonsense');
    expect(loadPackSort(s)).toBe('library');
  });
  it('survives blocked storage', () => {
    const bad = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
    expect(loadPackSort(bad)).toBe('library');
    expect(() => savePackSort(bad, 'oldest')).not.toThrow();
  });
});
