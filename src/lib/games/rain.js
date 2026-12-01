// ワードレイン / Word Rain: a Japanese meaning falls; answer with its English word before it lands
// (pure functions). Two answer modes, each with its own personal best:
//   tap    (game id rain):        4 English buttons
//   typing (game id rain_typing): a text box; the exact spelling catches the word at once
import { loadAnswerMode, checkSpelling } from "../spelling.js";
import { pickOptions } from "./listening.js";
import { cycleTake } from "./cycle.js";
import { RAIN_SPEED, RAIN_WORDS, RAIN_LIVES } from "./config.js";

export const RAIN_MODES = ["tap", "typing"];
const RAIN_MODE_KEY = "polycards.wordRainMode";

// How long word number `index` (0 = the first) takes to land, in ms.
export function fallMs(mode, index) {
  const s = RAIN_SPEED[mode] ?? RAIN_SPEED.tap;
  return Math.max(s.minMs, Math.round(s.startMs * (1 - s.rate) ** index));
}

// The first choice comes from the review answer mode: typing → typing; tap or handwriting → tap
// (writing is too slow while words are falling).
export function rainModeFrom(answerMode) {
  return answerMode === "typing" ? "typing" : "tap";
}

// The Word Rain choice saved on this device (separate from the review answer mode).
export function loadRainMode(storage, handwritingEnabled = true) {
  try {
    const saved = storage?.getItem(RAIN_MODE_KEY);
    if (RAIN_MODES.includes(saved)) return saved;
  } catch {
    // blocked storage: fall through to the review answer mode
  }
  return rainModeFrom(loadAnswerMode(storage, handwritingEnabled));
}

export function saveRainMode(storage, mode) {
  try {
    storage?.setItem(RAIN_MODE_KEY, mode);
  } catch {
    // ignore: private browsing or blocked site data
  }
}

// The id the best is kept under.
export const rainGameId = (mode) => (mode === "typing" ? "rain_typing" : "rain");

// The game: 20 words (packs under 20 words go round, never the same word twice in a row), each
// with 4 English options in tap mode (no two that conflict). pool: every usable word of the selection.
export function rainStart(words, pool, mode, rng = Math.random, count = RAIN_WORDS) {
  const items = cycleTake(words, count, rng).map((word) => ({ word, options: mode === "tap" ? pickOptions(word, pool, rng) : null }));
  return { mode, items, index: 0, lives: RAIN_LIVES, caught: 0, reveal: null, done: items.length === 0 };
}

const nextIndex = (state) => {
  const index = state.index + 1;
  return { ...state, index, reveal: null, done: state.lives <= 0 || index >= state.items.length };
};

// The right answer: the word pops, the next one falls.
export function rainCatch(state) {
  if (state.done || state.reveal) return state;
  return nextIndex({ ...state, caught: state.caught + 1 });
}

// The word landed (or a wrong button in tap mode): a life is lost and the answer shows for a moment.
// picked: the wrong option's word id (tap mode), else null.
export function rainMiss(state, picked = null) {
  if (state.done || state.reveal) return state;
  return { ...state, lives: state.lives - 1, reveal: { word: state.items[state.index].word, picked } };
}

// After the answer was shown: the next word, or the end (no lives left, or after the last word).
export function rainAdvance(state) {
  if (!state.reveal) return state;
  return nextIndex(state);
}

// Typing mode: what is typed catches the word only when it is exactly the word or an accepted
// alternate (the same clean-up as the review); close spellings never count.
export function typedCatches(typed, word) {
  return !!typed?.trim() && checkSpelling(typed, word.en, word.alts) === "exact";
}
