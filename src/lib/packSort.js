// Sorting the student's own packs (追加したパック on My Deck and the game chooser): 単語パック順 (the
// Word Packs library's order, with group headings), 新しい順 / 古い順 (by added_at).
// Pure functions, tested in packSort.test.js; the choice is kept on the device.
import { localName } from './library';

export const PACK_SORTS = ['library', 'newest', 'oldest'];
export const DEFAULT_PACK_SORT = 'library';
const SORT_KEY = 'polycards.packSort';

const byName = (a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, { numeric: true });
const time = (deck) => {
  const ms = Date.parse(deck.added_at ?? '');
  return Number.isNaN(ms) ? 0 : ms;
};

export function loadPackSort(storage) {
  try {
    const saved = storage?.getItem(SORT_KEY);
    return PACK_SORTS.includes(saved) ? saved : DEFAULT_PACK_SORT;
  } catch {
    return DEFAULT_PACK_SORT;
  }
}

export function savePackSort(storage, value) {
  try {
    storage?.setItem(SORT_KEY, value);
  } catch {
    // ignore: private browsing or blocked site data
  }
}

// Every pack's place in the Word Packs library: Map(deckId → { rank, group }). Textbook packs first,
// in the order the 教科書パック screens show them (textbooks from shapeLibrary: JHS → HS → Other,
// units by unit_order, packs by sort_order / name), group = the textbook's name; then Select Packs,
// walking the collections tree (shapeCollections) as its screens do: sub-collections first, then the
// collection's own packs; group = the collection path ("コア単語 › 基本の単語" / "Core › Beginner").
// A pack in two places keeps the first. collections null (still loading) = textbook packs only.
export function libraryPlaces(textbooks, collections, lang) {
  const places = new Map();
  const put = (id, group) => { if (!places.has(id)) places.set(id, { rank: places.size, group }); };
  for (const tb of textbooks || []) {
    for (const unit of tb.units || []) for (const deck of unit.decks || []) put(deck.id, tb.name);
  }
  const walk = (node, path, depth) => {
    const here = [...path, localName(node.name, lang)];
    if (depth < 10) for (const child of node.children || []) walk(child, here, depth + 1);
    for (const deck of node.decks || []) put(deck.id, here.join(' › '));
  };
  for (const root of collections || []) walk(root, [], 0);
  return places;
}

// The packs in the chosen order → [{ deck, group }]. group: the heading the pack sits under in
// 単語パック順 (null in the other orders). Packs the library doesn't know go last, by name, under
// otherGroup (only when some packs were placed, else no headings at all). Until the collections have
// loaded (ready false) 単語パック順 keeps the oldest-first order with no headings, so nothing jumps
// between groups while loading.
export function sortPacks(decks, mode, places, { ready = true, otherGroup = '' } = {}) {
  const list = [...(decks || [])];
  if (mode === 'newest') return list.sort((a, b) => time(b) - time(a)).map((deck) => ({ deck, group: null }));
  if (mode !== 'library' || !ready) return list.sort((a, b) => time(a) - time(b)).map((deck) => ({ deck, group: null }));
  const placed = list.filter((d) => places?.has(d.id)).sort((a, b) => places.get(a.id).rank - places.get(b.id).rank);
  const rest = list.filter((d) => !places?.has(d.id)).sort(byName);
  if (placed.length === 0) return rest.map((deck) => ({ deck, group: null }));
  return [
    ...placed.map((deck) => ({ deck, group: places.get(deck.id).group })),
    ...rest.map((deck) => ({ deck, group: otherGroup })),
  ];
}

// True when this row starts a new group (a heading goes before it).
export function startsGroup(rows, i) {
  const group = rows[i]?.group;
  return group != null && (i === 0 || rows[i - 1].group !== group);
}
