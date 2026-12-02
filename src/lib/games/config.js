// Practice games (練習＆ゲーム tab): the switches and numbers in one place.
// Games are practice only: they never save answers, levels, tickets, EXP or leaderboard reviews.
// The only thing saved is a personal best per student, per single pack, per game
// (supabase/polyvo-game-bests.sql).

// false hides the Games section (and the game buttons on word lists and My Deck rows).
export const GAMES_ENABLED = true;

// The games, in menu order (one tile each). The ids are also the `game` values in user_game_bests.
export const GAME_IDS = ["match", "listening", "scramble", "memory", "speed", "gap", "possort", "rain"];

// Every id a personal best can be saved under: the games, plus the typing modes of Word Rain and
// 穴うめ, which keep their own bests (rain / gap = タップ, rain_typing / gap_typing = タイピング).
// Same list as the CHECK in supabase/polyvo-game-bests-v2.sql.
export const BEST_GAME_IDS = ["match", "listening", "scramble", "memory", "speed", "gap", "gap_typing", "possort", "rain", "rain_typing"];

// Games scored by correct answers (more is better, then lower time). The others are timed (lower is better).
export const SCORE_GAMES = ["listening", "speed", "gap", "gap_typing", "rain", "rain_typing"];
export const isScoreGame = (game) => SCORE_GAMES.includes(game);
export const MAX_SCORE = 200; // = the best_score CHECK

export const MIN_WORDS = 4; // every game needs at least this many usable words
export const MAX_PACKS = 5; // packs a student may tick on the word-choosing screen
export const MATCH_MIX_MAX = 24; // Match Rush with a mix or Random from My Deck: at most this many words
export const ROUND_SIZE = 10; // Listening Pick, Scramble and 穴うめ: words per game

export const MATCH_BOARD = 6; // pairs per Match Rush board
export const MATCH_MIN_BOARD = 3; // a smaller last board is merged into the one before
export const MATCH_PENALTY_MS = 2000; // a wrong pair adds 2 seconds
export const SCRAMBLE_HINT_MS = 3000; // ヒント adds 3 seconds
export const SCRAMBLE_MAX_LETTERS = 14; // longer words are left out of Scramble
export const LISTENING_OPTIONS = 4; // the answer + 3 wrong meanings

// 神経衰弱 / Memory
export const MEMORY_PAIRS = 6; // pairs on the board (12 cards)
export const MEMORY_FLIP_BACK_MS = 900; // two cards that don't match stay open this long

// スピードクイズ / Speed Quiz
export const SPEED_MS = 60000; // the game lasts 60 seconds
export const SPEED_WRONG_MS = 2000; // a wrong answer shows the right one this long (the clock keeps running)

// 品詞ソート / Part-of-Speech Sort
export const POSSORT_PENALTY_MS = 2000; // a wrong bin adds 2 seconds
export const POSSORT_MAX_BINS = 4;
export const POSSORT_MIN_PER_BIN = 2;

// ワードレイン / Word Rain
export const RAIN_WORDS = 20; // the game ends after this many words
export const RAIN_LIVES = 3;
export const RAIN_REVEAL_MS = 1100; // a missed word shows its answer this long
// How long a word takes to land: startMs for the first word, rate faster each word, never under minMs.
export const RAIN_SPEED = {
  tap: { startMs: 6000, rate: 0.06, minMs: 2500 },
  typing: { startMs: 10000, rate: 0.05, minMs: 5000 },
};

// 穴うめ / Fill the Gap
export const GAP_REVEAL_MS = 1500; // タップ: a wrong answer shows the right one this long, then the next question
export const GAP_TYPING_REVEAL_MS = 2000; // タイピング: the answer shows a little longer (reading a typed word takes longer)
