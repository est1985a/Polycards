// Which words a game uses (pure functions): from one or more packs, or a random mix of My Deck.
import { posKey } from "../partsOfSpeech.js";
import { shuffleWith } from "./random.js";
import { scrambleUsable } from "./scramble.js";
import { memoryWords } from "./memory.js";
import { posSortUsable, posSortEnough, posSortWords } from "./possort.js";
import { gapUsable, formCardKind } from "./gap.js";
import { MIN_WORDS, MATCH_MIX_MAX, ROUND_SIZE, MAX_PACKS } from "./config.js";

const textOrNull = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

// A library word row (words: id, english, japanese, alt_answers, audio_path, pos, example_en,
// example_ja, plural, verb_past, verb_pp, verb_ing, verb_third) → a game word.
// formKind: 'past' / 'pp' for a form card (ate 「食べた（eatの過去形）」), else null.
export function gameWord(w) {
  return {
    id: w.id,
    en: w.english,
    jp: w.japanese,
    alts: Array.isArray(w.alt_answers) ? w.alt_answers.filter((a) => typeof a === "string" && a.trim()) : [],
    audioPath: w.audio_path || null,
    pos: posKey(w.pos),
    exampleEn: textOrNull(w.example_en),
    exampleJa: textOrNull(w.example_ja),
    forms: {
      plural: textOrNull(w.plural), past: textOrNull(w.verb_past), pp: textOrNull(w.verb_pp),
      ing: textOrNull(w.verb_ing), third: textOrNull(w.verb_third),
    },
    formKind: formCardKind(w.japanese),
  };
}

// Several word lists → one list, each word once (a word shared by two packs is used once).
export function mergeWords(lists) {
  const seen = new Set();
  const out = [];
  for (const list of lists) {
    for (const w of list || []) {
      if (!w || seen.has(w.id)) continue;
      seen.add(w.id);
      out.push(w);
    }
  }
  return out;
}

// The words a game can use: Listening Pick only recorded words, Scramble only spellable ones.
export function usableWords(game, words) {
  if (game === "listening") return words.filter((w) => w.audioPath);
  if (game === "scramble") return words.filter((w) => scrambleUsable(w.en));
  if (game === "possort") return posSortUsable(words);
  if (game === "gap") return gapUsable(words);
  return words;
}

// 品詞ソート also needs at least 2 parts of speech (bins).
export function enoughWords(game, words) {
  if (game === "possort") return posSortEnough(words, MIN_WORDS);
  return usableWords(game, words).length >= MIN_WORDS;
}

// The words for one game, in a random order. Match Rush: every word of a single pack, at most
// 24 from a mix or Random from My Deck. Memory: up to 6 that don't conflict. Speed Quiz: all.
// 品詞ソート: 10 with at least 2 per bin. Listening Pick /
// Scramble: a random 10.
export function gameWords(game, words, { singlePack = false } = {}, rng = Math.random) {
  if (game === "memory") return memoryWords(usableWords(game, words), rng);
  if (game === "possort") return posSortWords(words, rng);
  const usable = shuffleWith(usableWords(game, words), rng);
  if (game === "match") return singlePack ? usable : usable.slice(0, MATCH_MIX_MAX);
  if (game === "speed" || game === "rain") return usable; // words go round (cycle.js)
  if (game === "gap") return usable; // gapStart picks the 10 (tap mode may skip some)
  return usable.slice(0, ROUND_SIZE);
}

// Random from My Deck. rows: user_cards rows { word_id, level, words: {...} } (two per word).
// Words with a card at Lv1 or higher come first; when they aren't enough for this game, every
// owned word is used.
export function myDeckWords(game, rows) {
  const byId = new Map();
  for (const r of rows || []) {
    if (!r?.words) continue;
    const prev = byId.get(r.word_id);
    const learned = (r.level ?? 0) >= 1 || prev?.learned;
    byId.set(r.word_id, { word: prev?.word ?? gameWord({ ...r.words, id: r.word_id }), learned });
  }
  const all = [...byId.values()];
  const learned = all.filter((x) => x.learned).map((x) => x.word);
  return enoughWords(game, learned) ? learned : all.map((x) => x.word);
}

// The word-choosing screen's ticked packs: a list of ids (order kept), at most MAX_PACKS.
// Ticking a ticked id unticks it; a 6th tick is ignored.
export function toggleTicked(ticked, id) {
  if (ticked.includes(id)) return ticked.filter((x) => x !== id);
  if (ticked.length >= MAX_PACKS) return ticked;
  return [...ticked, id];
}
