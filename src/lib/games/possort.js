// 品詞ソート / Part-of-Speech Sort: put each word into the bin of its part of speech (pure functions).
import { POS_KEYS } from "../partsOfSpeech.js";
import { shuffleWith } from "./random.js";
import { POSSORT_MAX_BINS, POSSORT_MIN_PER_BIN, POSSORT_PENALTY_MS, ROUND_SIZE } from "./config.js";

// The bins: the most common parts of speech in the words (words with no pos and 表現 / phrase are
// left out), only those with at least 2 words, at most 4; a tie keeps the POS_KEYS order.
export function posBins(words) {
  const counts = new Map();
  for (const w of words) {
    if (!w.pos || w.pos === "phrase") continue;
    counts.set(w.pos, (counts.get(w.pos) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= POSSORT_MIN_PER_BIN)
    .sort((a, b) => b[1] - a[1] || POS_KEYS.indexOf(a[0]) - POS_KEYS.indexOf(b[0]))
    .slice(0, POSSORT_MAX_BINS)
    .map(([pos]) => pos);
}

// The words that can be sorted: those whose part of speech is one of the bins.
export function posSortUsable(words) {
  const bins = posBins(words);
  return words.filter((w) => bins.includes(w.pos));
}

// The game needs 2 bins at least (and the usual 4 words).
export function posSortEnough(words, min = 4) {
  return posBins(words).length >= 2 && posSortUsable(words).length >= min;
}

// The 10 words: 2 from every bin first (where it has them), then random ones, in a random order.
export function posSortWords(words, rng = Math.random, size = ROUND_SIZE) {
  const bins = posBins(words);
  const byBin = bins.map((pos) => shuffleWith(words.filter((w) => w.pos === pos), rng));
  const picked = byBin.flatMap((list) => list.slice(0, POSSORT_MIN_PER_BIN)).slice(0, size);
  const rest = shuffleWith(byBin.flatMap((list) => list.slice(POSSORT_MIN_PER_BIN)), rng);
  return shuffleWith([...picked, ...rest.slice(0, Math.max(0, size - picked.length))], rng);
}

// Game state. tries: wrong taps on this word; highlight: the right bin, shown after 2 wrong taps;
// wrong: the last wrong bin { bin, at } (for the shake and "+2秒").
export function posSortStart(words, bins) {
  return { words, bins, index: 0, tries: 0, highlight: null, wrong: null, penaltyMs: 0, mistakes: 0, done: words.length === 0 };
}

export function posSortTap(state, bin) {
  if (state.done) return state;
  const word = state.words[state.index];
  if (bin === word.pos) {
    const index = state.index + 1;
    return { ...state, index, tries: 0, highlight: null, wrong: null, done: index >= state.words.length };
  }
  const tries = state.tries + 1;
  return {
    ...state, tries, mistakes: state.mistakes + 1, penaltyMs: state.penaltyMs + POSSORT_PENALTY_MS,
    wrong: { bin, at: state.mistakes + 1 }, highlight: tries >= 2 ? word.pos : null,
  };
}
