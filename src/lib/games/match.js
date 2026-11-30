// マッチラッシュ / Match Rush: boards of English and Japanese tiles to pair up (pure functions).
import { normalizeEn, normalizeJa } from "../dictionary.js";
import { shuffleWith } from "./random.js";
import { MATCH_BOARD, MATCH_MIN_BOARD, MATCH_PENALTY_MS } from "./config.js";

// Two words that must never be on the same board (or offered as wrong Listening options):
// the same Japanese, the same English, or one's English among the other's accepted alternates.
// (The library has same-English cards with different meanings: store 店 / 蓄える.)
export function conflicts(a, b) {
  if (!a || !b || a.id === b.id) return false;
  const enA = normalizeEn(a.en);
  const enB = normalizeEn(b.en);
  if (enA && enA === enB) return true;
  const jpA = normalizeJa(a.jp);
  if (jpA && jpA === normalizeJa(b.jp)) return true;
  const altsA = (a.alts || []).map(normalizeEn);
  const altsB = (b.alts || []).map(normalizeEn);
  return altsA.includes(enB) || altsB.includes(enA);
}

// How many pairs each board gets: boards of up to `size`, and a last board under `min` pairs is
// merged into the one before (13 words → [6, 7]; 14 → [6, 6, 2] → [6, 8]; 15 → [6, 6, 3]).
export function boardSizes(n, size = MATCH_BOARD, min = MATCH_MIN_BOARD) {
  if (n <= 0) return [];
  const sizes = [];
  for (let left = n; left > 0; left -= size) sizes.push(Math.min(size, left));
  if (sizes.length > 1 && sizes[sizes.length - 1] < min) {
    const last = sizes.pop();
    sizes[sizes.length - 1] += last;
  }
  return sizes;
}

// Split the words into boards so no board holds two conflicting words. Each word goes to the
// first board that still has room and no conflict; a word that fits nowhere opens an extra board.
// An extra board left under `min` pairs is merged into any board it doesn't conflict with, else
// its words are dropped (they can't be shown fairly). Returns [[word, ...], ...].
export function splitBoards(words, size = MATCH_BOARD, min = MATCH_MIN_BOARD) {
  const caps = boardSizes(words.length, size, min);
  const boards = caps.map(() => []);
  const overflow = [];
  for (const w of words) {
    const i = boards.findIndex((b, k) => b.length < caps[k] && !b.some((x) => conflicts(x, w)));
    if (i >= 0) boards[i].push(w);
    else {
      // Room may be left only on a board it conflicts with: open (or use) an extra board.
      const j = overflow.findIndex((b) => b.length < size && !b.some((x) => conflicts(x, w)));
      if (j >= 0) overflow[j].push(w);
      else overflow.push([w]);
    }
  }
  const all = [...boards.filter((b) => b.length > 0)];
  for (const extra of overflow) {
    if (extra.length >= min) { all.push(extra); continue; }
    for (const w of extra) {
      const k = all.findIndex((b) => !b.some((x) => conflicts(x, w)));
      if (k >= 0) all[k].push(w);
    }
  }
  return all;
}

// The boards with their tile order: [{ words, en: [id...], jp: [id...] }].
export function buildBoards(words, rng = Math.random) {
  return splitBoards(words).map((b) => ({
    words: b,
    en: shuffleWith(b.map((w) => w.id), rng),
    jp: shuffleWith(b.map((w) => w.id), rng),
  }));
}

// Game state. selected: the tapped tile on each side (a word id or null).
// wrong: the last wrong pair { en, jp, at } (for the shake and "+2秒"), cleared by the next tap.
export function matchStart(boards) {
  return { boards, board: 0, matched: [], selected: { en: null, jp: null }, wrong: null, penaltyMs: 0, mistakes: 0, done: boards.length === 0 };
}

// A tap on a tile. side: "en" | "jp"; id: the word id on the tile.
export function matchTap(state, side, id) {
  if (state.done || state.matched.includes(id)) return state;
  const other = side === "en" ? "jp" : "en";
  // Tapping the selected tile again unselects it.
  if (state.selected[side] === id) return { ...state, selected: { ...state.selected, [side]: null }, wrong: null };
  const selected = { ...state.selected, [side]: id };
  if (selected[other] == null) return { ...state, selected, wrong: null };
  if (selected.en === selected.jp) {
    const matched = [...state.matched, id];
    const board = state.boards[state.board];
    if (matched.length < board.words.length) {
      return { ...state, matched, selected: { en: null, jp: null }, wrong: null };
    }
    const next = state.board + 1;
    const done = next >= state.boards.length;
    return { ...state, board: done ? state.board : next, matched: done ? matched : [], selected: { en: null, jp: null }, wrong: null, done };
  }
  return {
    ...state,
    selected: { en: null, jp: null },
    wrong: { en: selected.en, jp: selected.jp, at: state.mistakes + 1 },
    penaltyMs: state.penaltyMs + MATCH_PENALTY_MS,
    mistakes: state.mistakes + 1,
  };
}
