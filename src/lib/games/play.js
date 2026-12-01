// Starting a game and showing bests (shared by the game screens).
import { gameWords, usableWords } from './words';
import { buildBoards, matchStart } from './match';
import { buildListening } from './listening';
import { memoryStart } from './memory';
import { posBins, posSortStart } from './possort';
import { rainStart, rainGameId, loadRainMode } from './rain';
import { gapStart, gapGameId, loadGapMode } from './gap';
import { HANDWRITING_ENABLED } from '../../handwriting/config';
import { seconds } from './scoring';
import { isScoreGame } from './config';
import { speakWord } from '../speech';
import { t } from '../../i18n';

// What one game will use, worked out at スタート (a new random pick each time).
// mode: 'tap' | 'typing' for the games that have the switch (Word Rain, 穴うめ).
export function setupGame(game, baseWords, singlePack, rng = Math.random, { mode = "tap" } = {}) {
  const words = gameWords(game, baseWords, { singlePack }, rng);
  if (game === "rain") {
    const start = rainStart(words, usableWords(game, baseWords), mode, rng);
    return { game, count: start.items.length, start };
  }
  if (game === "gap") {
    const start = gapStart(words, usableWords(game, baseWords), mode, rng);
    return { game, count: start.items.length, start };
  }
  if (game === "match") return { game, count: words.length, start: matchStart(buildBoards(words, rng)) };
  if (game === "possort") return { game, count: words.length, start: posSortStart(words, posBins(baseWords)) };
  if (game === "memory") return { game, count: words.length, start: memoryStart(words, rng) };
  if (game === "listening") return { game, count: words.length, rounds: buildListening(words, usableWords("listening", baseWords), rng) };
  return { game, count: words.length, words };
}

// Plays a Listening round's word (its recording). Called from taps where possible, for iPad auto-play.
export function playRound(round, slow = false) {
  if (round) speakWord(round.word.en, { slow, audioPath: round.word.audioPath });
}

// A pack's best for this game, as a short line: "ベスト 42.3秒" or "ベスト 正解 8"; null = none.
export function bestText(game, best) {
  if (!best) return null;
  const value = isScoreGame(game) ? `${t("games.correct")} ${best.score}` : t("games.seconds", { n: seconds(best.ms) });
  return `${t("games.best")} ${value}`;
}

// The games with a タップ / タイピング switch: the mode saved on this device and the best id per mode.
export const MODE_GAMES = {
  rain: { load: loadRainMode, bestId: rainGameId },
  gap: { load: loadGapMode, bestId: gapGameId },
};

// The id a game's best is kept under: Word Rain and 穴うめ follow the mode saved on this device.
export function bestIdFor(game) {
  const m = MODE_GAMES[game];
  if (!m) return game;
  let storage;
  try { storage = typeof localStorage !== "undefined" ? localStorage : null; } catch { storage = null; }
  return m.bestId(m.load(storage, HANDWRITING_ENABLED));
}
