// The タップ / タイピング choice of the games that have one (ワードレイン, 穴うめ), saved on this
// device under each game's own key (never the review answer mode). Pure, with try/catch storage.
import { loadAnswerMode } from "../spelling.js";

// The first choice comes from the review answer mode: typing → typing; tap or handwriting → tap.
export function modeFromAnswerMode(answerMode) {
  return answerMode === "typing" ? "typing" : "tap";
}

export function loadMode(storage, key, modes, handwritingEnabled = true) {
  try {
    const saved = storage?.getItem(key);
    if (modes.includes(saved)) return saved;
  } catch {
    // blocked storage: fall through to the review answer mode
  }
  return modeFromAnswerMode(loadAnswerMode(storage, handwritingEnabled));
}

export function saveMode(storage, key, mode) {
  try {
    storage?.setItem(key, mode);
  } catch {
    // ignore: private browsing or blocked site data
  }
}
