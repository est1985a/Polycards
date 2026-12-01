// Going round a word list for as long as a game needs (Speed Quiz, Word Rain): every word once in a
// random order, then a new shuffle, and never the same word twice in a row (pure functions).
import { shuffleWith } from "./random.js";

export function cycleStart(words, rng = Math.random) {
  return { words, order: shuffleWith(words, rng), i: 0, last: null };
}

// The next word and the state after it: { word, state }.
export function cycleNext(state, rng = Math.random) {
  let { order, i } = state;
  if (i >= order.length) {
    order = shuffleWith(state.words, rng);
    i = 0;
    // A new shuffle that starts with the word just shown: swap it with another one.
    if (order.length > 1 && state.last && order[0].id === state.last.id) {
      const j = 1 + Math.floor(rng() * (order.length - 1));
      order = [...order];
      [order[0], order[j]] = [order[j], order[0]];
    }
  }
  const word = order[i] ?? null;
  return { word, state: { ...state, order, i: i + 1, last: word } };
}

// The first n words of a cycle (Word Rain's 20 words).
export function cycleTake(words, n, rng = Math.random) {
  const out = [];
  let state = cycleStart(words, rng);
  for (let k = 0; k < n && words.length > 0; k++) {
    const next = cycleNext(state, rng);
    out.push(next.word);
    state = next.state;
  }
  return out;
}
