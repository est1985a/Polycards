// 穴うめ / Fill the Gap: a word's example sentence with the word blanked out and its Japanese
// translation under it; answer with the missing English word (pure functions). Two answer modes,
// each with its own personal best:
//   tap    (game id gap):        4 English choices, all in the same form as the answer
//   typing (game id gap_typing): a text box (exact = right; close = おしい, one more try)
// Word forms come ONLY from the saved columns (plural, verb_past, verb_pp, verb_ing, verb_third):
// no spelling rules, so nothing like "ated" or "musics" is ever made up.
import { normalizeEn, normalizeJa } from "../dictionary.js";
import { checkSpelling } from "../spelling.js";
import { conflicts } from "./match.js";
import { shuffleWith } from "./random.js";
import { modeFromAnswerMode, loadMode, saveMode } from "./mode.js";
import { ROUND_SIZE, LISTENING_OPTIONS } from "./config.js";

export const GAP_MODES = ["tap", "typing"];
const GAP_MODE_KEY = "polycards.gapMode";
export const FORM_KINDS = ["plural", "past", "pp", "ing", "third"];

// The word's English as it should appear in a sentence: ( ) / [ ] optional parts removed, a leading
// or trailing "..." / "…" / "~" / "～" removed, a final . ? ! removed, spaces tidied. A "~" left in the middle (a phrase
// pattern like "between ~ and ...") can't be one gap: null.
export function gapBase(english) {
  const text = (english || "")
    .normalize("NFKC")
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:\.{2,}|\u2026|[~\u301c\uff5e])\s*/, "")
    .replace(/\s*(?:\.{2,}|\u2026|[~\u301c\uff5e])$/, "")
    .replace(/([^.])[.?!]$/, "$1") // "Goodbye." / "See you." are found in "Goodbye, everyone!"
    .trim();
  if (!text || /\.{2,}|\u2026|[~\u301c\uff5e/]/.test(text)) return null;
  return text;
}

// A form card: a word whose own English is a past form or past participle (ate 「食べた（eatの過去形）」,
// begun 「begin（始める）の過去分詞」). Its kind, or null for an ordinary word.
// 過去形・過去分詞 counts as past (and may also stand in for a past participle).
export function formCardKind(japanese) {
  const ja = (japanese || "").normalize("NFKC");
  if (/\u306e\u904e\u53bb\u5f62/.test(ja)) return "past";
  if (/\u306e\u904e\u53bb\u5206\u8a5e/.test(ja)) return "pp";
  return null;
}

// A saved form column may hold two forms ("was / were").
const splitForms = (value) => (value || "").split("/").map((s) => s.trim()).filter(Boolean);

// The texts a word has in one form (kind "base" = its own English): [] when it has none.
export function formsOf(word, kind) {
  const base = gapBase(word.en);
  if (kind === "base") return word.formKind ? [] : base ? [base] : [];
  if (word.formKind && base) {
    if (word.formKind === kind) return [base];
    if (kind === "pp" && /\u306e\u904e\u53bb\u5f62\u30fb\u904e\u53bb\u5206\u8a5e/.test((word.jp || "").normalize("NFKC"))) return [base];
  }
  return splitForms(word.forms?.[kind]);
}

// Every form to look for in the sentence, in order: the English itself, then the saved forms.
// A form card's English is looked for as its own kind (no "(eat)" hint).
export function gapForms(word) {
  const out = [];
  const base = gapBase(word.en);
  if (base) out.push({ kind: word.formKind || "base", text: base });
  if (!word.formKind) for (const kind of FORM_KINDS) for (const text of formsOf(word, kind)) out.push({ kind, text });
  return out;
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A whole-word, case-insensitive pattern for a form (no letter, digit or hyphen just before or after,
// so "cat" never matches "catch" or "cat-like"; "dog's" is fine). Spaces match any spacing, and
// straight / curly apostrophes match each other.
function formPattern(text) {
  const body = text.split(/\s+/).map((w) => escapeRegExp(w).replace(/['\u2019]/g, "['\u2019]")).join("\\s+");
  // No lookbehind (older iPad Safari lacks it): the character before is captured instead.
  return new RegExp(`(^|[^A-Za-z0-9-])(${body})(?![A-Za-z0-9-])`, "gi");
}

// Every place the form appears: [{ index, text }].
function findAll(sentence, text) {
  return [...(sentence || "").matchAll(formPattern(text))].map((m) => ({ index: m.index + m[1].length, text: m[2] }));
}

// True when the form appears as a whole word in the sentence.
export function inSentence(sentence, text) {
  return !!text && findAll(sentence, text).length > 0;
}

// The question for one word: the first form found in example_en, every place it appears blanked,
// the rest kept exactly. { kind, answer, hint, parts: [{ text, gap }] } or null (not found).
// hint: the dictionary form, shown small under the gap when the answer is a changed form (ran → run).
export function findGap(word) {
  const sentence = word.exampleEn;
  if (!sentence || !word.exampleJa) return null;
  for (const form of gapForms(word)) {
    const parts = [];
    let last = 0;
    for (const m of findAll(sentence, form.text)) {
      if (m.index > last) parts.push({ text: sentence.slice(last, m.index), gap: false });
      parts.push({ text: m.text, gap: true });
      last = m.index + m.text.length;
    }
    if (parts.length === 0) continue;
    if (last < sentence.length) parts.push({ text: sentence.slice(last), gap: false });
    const base = gapBase(word.en);
    const hint = form.kind !== "base" && !word.formKind && base && base.toLowerCase() !== form.text.toLowerCase() ? base : null;
    return { kind: form.kind, answer: form.text, hint, parts };
  }
  return null;
}

// The words the game can use: an example sentence, its translation and a gap that can be made.
export function gapUsable(words) {
  return (words || []).filter((w) => findGap(w));
}

// The answers typing accepts: the answer and the word's alternates in the same form (only when the
// form is the word's own English: a saved form column has no alternates).
export function gapAccepted(word, question) {
  if (question.kind !== "base" && question.kind !== word.formKind) return [];
  return (word.alts || []).map(gapBase).filter(Boolean);
}

// The answer plus 3 wrong choices, shuffled, or null when 3 can't be found (tap mode then skips the
// word). Wrong words follow the pickOptions rules (no conflicts, no repeated Japanese, same part of
// speech first) and are put into the answer's form; a word with no saved form of that kind is left
// out, and so is a form that appears anywhere in the sentence, equals the answer or an accepted
// alternate, or repeats another choice. options: [{ id, text }] (the answer's id = the word's id).
export function gapOptions(word, question, pool, rng = Math.random) {
  const sentence = word.exampleEn;
  const taken = new Set([question.answer, ...gapAccepted(word, question)].map(normalizeEn));
  const seenJa = new Set([normalizeJa(word.jp)]);
  const chosen = [word];
  const ok = pool.filter((w) => w.id !== word.id && !conflicts(word, w));
  const same = shuffleWith(ok.filter((w) => word.pos && w.pos === word.pos), rng);
  const rest = shuffleWith(ok.filter((w) => !(word.pos && w.pos === word.pos)), rng);
  const wrong = [];
  for (const w of [...same, ...rest]) {
    if (wrong.length >= LISTENING_OPTIONS - 1) break;
    const jaKey = normalizeJa(w.jp);
    if (seenJa.has(jaKey) || chosen.some((c) => conflicts(c, w))) continue;
    const text = formsOf(w, question.kind)[0];
    if (!text || taken.has(normalizeEn(text)) || inSentence(sentence, text)) continue;
    taken.add(normalizeEn(text));
    seenJa.add(jaKey);
    chosen.push(w);
    wrong.push({ id: w.id, text });
  }
  if (wrong.length < LISTENING_OPTIONS - 1) return null;
  return shuffleWith([{ id: word.id, text: question.answer }, ...wrong], rng);
}

// The game: up to 10 questions (no word twice). words: the usable words in a random order;
// pool: every usable word of the selection (wrong choices may come from words that aren't asked).
// Tap mode skips a word that can't get 3 wrong choices in its form and takes the next one.
export function gapStart(words, pool, mode, rng = Math.random, count = ROUND_SIZE) {
  const items = [];
  for (const word of words) {
    if (items.length >= count) break;
    const question = findGap(word);
    if (!question) continue;
    const options = mode === "tap" ? gapOptions(word, question, pool, rng) : null;
    if (mode === "tap" && !options) continue;
    items.push({ word, question, options });
  }
  return { mode, items, index: 0, correct: 0, close: false, reveal: null, done: items.length === 0 };
}

// Tap mode: a choice. Right = +1 and the next question at once; wrong = marked, the right one shows
// (reveal), then gapAdvance.
export function gapPick(state, optionId) {
  if (state.done || state.reveal) return state;
  const item = state.items[state.index];
  if (optionId === item.word.id) return next({ ...state, correct: state.correct + 1 });
  return { ...state, reveal: { picked: optionId, right: false } };
}

// Typing mode: what was typed, checked against the answer (and its accepted alternates).
// 'exact' → right; 'close' → おしい, one more try (once); anything else, or a 2nd miss → the answer
// shows (reveal), then gapAdvance.
export function gapCheck(typed, item) {
  return checkSpelling(typed, item.question.answer, gapAccepted(item.word, item.question));
}

export function gapTyped(state, verdict) {
  if (state.done || state.reveal) return state;
  if (verdict === "exact") return next({ ...state, correct: state.correct + 1 });
  if (verdict === "close" && !state.close) return { ...state, close: true };
  return { ...state, reveal: { picked: null, right: false } };
}

// わからない: the answer shows (counts as wrong).
export function gapGiveUp(state) {
  if (state.done || state.reveal) return state;
  return { ...state, reveal: { picked: null, right: false } };
}

// After the answer was shown: the next question, or the end.
export function gapAdvance(state) {
  if (!state.reveal) return state;
  return next(state);
}

function next(state) {
  const index = state.index + 1;
  return { ...state, index, close: false, reveal: null, done: index >= state.items.length };
}

// The first choice comes from the review answer mode: typing → typing; tap or handwriting → tap.
export const gapModeFrom = modeFromAnswerMode;

// The 穴うめ choice saved on this device (separate from the review answer mode and Word Rain's).
export const loadGapMode = (storage, handwritingEnabled = true) => loadMode(storage, GAP_MODE_KEY, GAP_MODES, handwritingEnabled);
export const saveGapMode = (storage, mode) => saveMode(storage, GAP_MODE_KEY, mode);

// The id the best is kept under.
export const gapGameId = (mode) => (mode === "typing" ? "gap_typing" : "gap");
