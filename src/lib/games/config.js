// Practice games (練習＆ゲーム tab): the switches and numbers in one place.
// Games are practice only: they never save answers, levels, tickets, EXP or leaderboard reviews.
// The only thing saved is a personal best per student, per single pack, per game
// (supabase/polyvo-game-bests.sql).

// false hides the Games section (and the game buttons on word lists and My Deck rows).
export const GAMES_ENABLED = true;

// The three games, in menu order. The ids are also the `game` values in user_game_bests.
export const GAME_IDS = ["match", "listening", "scramble"];

export const MIN_WORDS = 4; // every game needs at least this many usable words
export const MAX_PACKS = 5; // packs a student may tick on the word-choosing screen
export const MATCH_MIX_MAX = 24; // Match Rush with a mix or Random from My Deck: at most this many words
export const ROUND_SIZE = 10; // Listening Pick and Scramble: words per game

export const MATCH_BOARD = 6; // pairs per Match Rush board
export const MATCH_MIN_BOARD = 3; // a smaller last board is merged into the one before
export const MATCH_PENALTY_MS = 2000; // a wrong pair adds 2 seconds
export const SCRAMBLE_HINT_MS = 3000; // ヒント adds 3 seconds
export const SCRAMBLE_MAX_LETTERS = 14; // longer words are left out of Scramble
export const LISTENING_OPTIONS = 4; // the answer + 3 wrong meanings
