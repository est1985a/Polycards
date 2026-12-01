// スピードクイズ / Speed Quiz: an English word, choose its Japanese meaning from 4, as many as
// possible in 60 seconds (pure functions).
import { pickOptions } from "./listening.js";
import { cycleStart, cycleNext } from "./cycle.js";

// One question: the word and 4 meanings (the same rules as Listening Pick: no conflicts).
export function speedQuestion(word, pool, rng = Math.random) {
  return { word, options: pickOptions(word, pool, rng) };
}

// The game: words go round in a cycle (reshuffled when used up, never the same word twice in a row).
export function speedStart(words, rng = Math.random) {
  return speedAdvance({ pool: words, cycle: cycleStart(words, rng), question: null, n: 0 }, rng);
}

// The next question.
export function speedAdvance(state, rng = Math.random) {
  const { word, state: cycle } = cycleNext(state.cycle, rng);
  return { ...state, cycle, question: word ? speedQuestion(word, state.pool, rng) : null, n: state.n + 1 };
}
