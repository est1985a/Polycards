// 神経衰弱 / Memory: face-down English and Japanese cards, find the pairs (pure functions).
import { conflicts } from "./match.js";
import { shuffleWith } from "./random.js";
import { MEMORY_PAIRS } from "./config.js";

// The words on the board: up to 6, in a random order, no two that conflict (the same rule as a
// Match Rush board), so every English card has exactly one Japanese card that fits it.
export function memoryWords(words, rng = Math.random, pairs = MEMORY_PAIRS) {
  const picked = [];
  for (const w of shuffleWith(words, rng)) {
    if (picked.length >= pairs) break;
    if (!picked.some((p) => conflicts(p, w))) picked.push(w);
  }
  return picked;
}

// The board: two cards per word (en, jp), shuffled. open: up to 2 card keys face up;
// matched: word ids found; busy: two cards that don't match are showing (taps wait).
export function memoryStart(words, rng = Math.random) {
  const cards = shuffleWith(words.flatMap((w) => [
    { key: `${w.id}:en`, wordId: w.id, side: "en", text: w.en },
    { key: `${w.id}:jp`, wordId: w.id, side: "jp", text: w.jp },
  ]), rng);
  return { cards, open: [], matched: [], busy: false, flips: 0, done: cards.length === 0 };
}

const cardOf = (state, key) => state.cards.find((c) => c.key === key);

// A tap on a card. Ignored while busy, on an open card or on a found pair.
export function memoryTap(state, key) {
  const card = cardOf(state, key);
  if (!card || state.done || state.busy || state.open.includes(key) || state.matched.includes(card.wordId)) return state;
  const open = [...state.open, key];
  const flips = state.flips + 1;
  if (open.length < 2) return { ...state, open, flips };
  const first = cardOf(state, open[0]);
  if (first.wordId === card.wordId && first.side !== card.side) {
    const matched = [...state.matched, card.wordId];
    return { ...state, open: [], matched, flips, done: matched.length * 2 === state.cards.length };
  }
  return { ...state, open, flips, busy: true };
}

// After MEMORY_FLIP_BACK_MS: the two cards that didn't match turn face down again.
export function memoryHide(state) {
  if (!state.busy) return state;
  return { ...state, open: [], busy: false };
}

// What one card shows: 'down' | 'up' | 'matched'.
export function memoryCardState(state, card) {
  if (state.matched.includes(card.wordId)) return "matched";
  return state.open.includes(card.key) ? "up" : "down";
}
