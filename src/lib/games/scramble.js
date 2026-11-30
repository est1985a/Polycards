// 並べかえ / Scramble: build the English word from shuffled letter tiles (pure functions).
import { shuffleWith } from "./random.js";
import { SCRAMBLE_MAX_LETTERS } from "./config.js";

const LETTER = /[A-Za-z]/;
// Entries Scramble leaves out: ~ ～ 〜 … ... ( ) / (phrases with blanks, notes or choices).
const SKIP = /[~\uff5e\u301c\u2026()/]|\.\.\./;

const letterCount = (en) => [...(en || "")].filter((c) => LETTER.test(c)).length;

// Can this word be played? 2 to 14 letters, none of the skipped characters.
export function scrambleUsable(en) {
  const text = (en || "").trim();
  if (!text || SKIP.test(text)) return false;
  const n = letterCount(text);
  return n >= 2 && n <= SCRAMBLE_MAX_LETTERS;
}

// The answer row: letters become slots for tiles (capitals kept, as written in Japan), spaces are
// fixed gaps and anything else (' - . ? !) is printed in place.
// "o'clock" → letter o, fixed ', letter c, …
export function scrambleSlots(en) {
  const out = [];
  for (const ch of (en || "").trim().replace(/\s+/g, " ")) {
    if (ch === " ") out.push({ type: "gap" });
    else if (LETTER.test(ch)) out.push({ type: "letter", ch });
    else out.push({ type: "fixed", ch });
  }
  return out;
}

// The letter tiles in a shuffled order: [{ id, ch }]. The shuffle is never the word in order, and
// when the word starts with a capital the capital tile never comes first (so the capital doesn't
// give the first letter away). Both only where the letters allow it (aa, TV…).
export function shuffleTiles(slots, rng = Math.random) {
  const letters = slots.filter((s) => s.type === "letter").map((s, i) => ({ id: i, ch: s.ch }));
  const word = letters.map((t) => t.ch).join("");
  const first = letters[0]?.ch;
  const capitalFirst = first && first !== first.toLowerCase();
  const canMoveFirst = capitalFirst && letters.some((t) => t.ch !== first);
  const canUnorder = new Set(letters.map((t) => t.ch)).size > 1;
  const ok = (tiles) =>
    (!canUnorder || tiles.map((t) => t.ch).join("") !== word) && (!canMoveFirst || tiles[0].ch !== first);
  for (let tries = 0; tries < 60; tries++) {
    const tiles = shuffleWith(letters, rng);
    if (ok(tiles)) return tiles;
  }
  // Fallback (practically never): rotate by one until it fits.
  let tiles = [...letters];
  for (let i = 0; i < letters.length; i++) {
    tiles = [...tiles.slice(1), tiles[0]];
    if (ok(tiles)) return tiles;
  }
  return tiles;
}

// Game state of one word. placed[k]: the tile id in letter slot k, or null. locked[k]: placed by
// ヒント (can't be sent back). hints: how many ヒント were used on this word.
export function scrambleStart(en, rng = Math.random) {
  const slots = scrambleSlots(en);
  const target = slots.filter((s) => s.type === "letter").map((s) => s.ch);
  return { slots, target, tiles: shuffleTiles(slots, rng), placed: target.map(() => null), locked: target.map(() => false), hints: 0 };
}

const tileCh = (state, id) => state.tiles.find((t) => t.id === id)?.ch;

// Tap a tile in the tray: it goes to the first empty slot. Duplicate letters are interchangeable,
// because a slot only checks its letter, not which tile is in it.
export function placeTile(state, tileId) {
  if (state.placed.includes(tileId) || !state.tiles.some((t) => t.id === tileId)) return state;
  const k = state.placed.indexOf(null);
  if (k < 0) return state;
  const placed = [...state.placed];
  placed[k] = tileId;
  return { ...state, placed };
}

// Tap a placed tile: it goes back to the tray (not one placed by ヒント).
export function returnTile(state, slot) {
  if (state.placed[slot] == null || state.locked[slot]) return state;
  const placed = [...state.placed];
  placed[slot] = null;
  return { ...state, placed };
}

export function isSolved(state) {
  return state.placed.every((id, k) => id != null && tileCh(state, id) === state.target[k]);
}

// Every slot filled but the word isn't right.
export function isFullWrong(state) {
  return state.placed.every((id) => id != null) && !isSolved(state);
}

// ヒント: the first slot that isn't right gets a correct letter (a wrong tile there goes back first,
// the letter is taken from the tray or from a slot where it is wrong) and is locked.
export function hint(state) {
  const k = state.placed.findIndex((id, i) => id == null || tileCh(state, id) !== state.target[i]);
  if (k < 0) return state;
  const want = state.target[k];
  const placed = [...state.placed];
  placed[k] = null;
  let id = state.tiles.find((t) => t.ch === want && !placed.includes(t.id))?.id;
  if (id == null) {
    // Every tile with this letter is placed: take one from a slot where it is wrong.
    const j = placed.findIndex((pid, i) => pid != null && tileCh(state, pid) === want && state.target[i] !== want);
    if (j < 0) return state;
    id = placed[j];
    placed[j] = null;
  }
  placed[k] = id;
  const locked = [...state.locked];
  locked[k] = true;
  return { ...state, placed, locked, hints: state.hints + 1 };
}
