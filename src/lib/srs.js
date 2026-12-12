import { t } from '../i18n';

// SRS settings (My Cards)
// Wait time (in hours) before a card is due again, by level it has just reached.
// Level 0 = new, level 7 = about 4 months. A correct answer at level 7 makes the card Mastered.
// The database works out the saved level itself: LEVEL_HOURS must stay in step with
// study_level_hours() in supabase/polycards-answers.sql.
export const LEVEL_HOURS = [0, 4, 24, 72, 168, 336, 720, 2880];
export const MAX_LEVEL = LEVEL_HOURS.length - 1; // highest level that is still reviewed
// Mastered is stored as one level above MAX_LEVEL, with no next review.
export const MASTERED = MAX_LEVEL + 1;
// Points each card (one word in one direction) is worth, by its level. New cards are worth 0;
// the last entry is for Mastered cards. Keep in step with card_points() in
// supabase/polycards-server-peak-points.sql (the database saves the peak from it).
export const CARD_POINTS = [0, 1, 2, 3, 5, 8, 13, 21, 34];
// Max cards per review session: the student picks 10, 20 or 30 in settings (1回の枚数, saved on
// the device, see loadSessionSize in settings.js). 20 until they choose.
export const SESSION_SIZES = [10, 20, 30];
export const DEFAULT_SESSION_SIZE = 20;

// The full due total, but only when it is more than one session can hold (otherwise null).
export function extraDueTotal(dueCount, sessionSize = DEFAULT_SESSION_SIZE) {
  return dueCount > sessionSize ? dueCount : null;
}
// Due cards per deck, from fetchDueRows() rows ({ words: { deck_words: [{ deck_id }] } }):
// { [deckId]: n }. A word can be in several decks, so a due card counts toward each of them; a word
// the student added on its own also counts under SINGLE_WORDS_DECK.
export function dueByDeck(dueRows) {
  const counts = {};
  (dueRows || []).forEach((r) => {
    r.words?.deck_words?.forEach(({ deck_id: d }) => {
      counts[d] = (counts[d] || 0) + 1;
    });
    if (r.words?.user_words?.length) counts[SINGLE_WORDS_DECK] = (counts[SINGLE_WORDS_DECK] || 0) + 1;
  });
  return counts;
}

// The words a student added on their own (dictionary pop-up, user_words) are reviewed like one more
// pack in My Deck; this is its id wherever a deck id goes (due counts, reviews, removing).
export const SINGLE_WORDS_DECK = 'single-words';

// True when a fetchDueRows() row belongs to this deck (or to the single words).
export function dueRowInDeck(row, deckId) {
  if (deckId === SINGLE_WORDS_DECK) return Boolean(row.words?.user_words?.length);
  return Boolean(row.words?.deck_words?.some((d) => d.deck_id === deckId));
}

// Continue reviewing (the 全部クリア panel). A card's key: word id + direction.
export function cardKey(wordId, direction) {
  return `${wordId}:${direction}`;
}
// Keys of the cards in a review session (the ones just reviewed).
export function sessionCardKeys(cards) {
  return new Set((cards || []).map((c) => cardKey(c.wordId, c.direction)));
}
// Cards due right now, from fetchDueRows() rows, for one deck (deckId) or all of them (null),
// leaving out the session's own cards (skipKeys), whose last answers may still be saving.
export function moreDueCount(dueRows, deckId, skipKeys) {
  return (dueRows || []).filter((r) =>
    !skipKeys.has(cardKey(r.word_id, r.direction))
    && (!deckId || dueRowInDeck(r, deckId))
  ).length;
}
// The next review's rows: fetchReviewRows() rows without the session's cards, at most limit.
export function nextSetRows(rows, skipKeys, limit) {
  return (rows || []).filter((r) => !skipKeys.has(cardKey(r.word_id, r.direction))).slice(0, limit);
}

// A mastered card put back into reviews starts again at this level, due right away.
export const RESTORED_LEVEL = 1;

export function isMastered(level) {
  return level >= MASTERED;
}

// Level after a correct first-try answer (level 7 → Mastered).
export function levelAfterCorrect(level) {
  return Math.min(level + 1, MASTERED);
}

// Wrong-answer penalty (WaniKani style):
// - every 2 misses on the same card in a session = 1 step down
// - from level 5 up, the penalty is doubled
// - a card you had already learned never drops below level 1
// The saved level comes from record_answer() in supabase/polycards-answers.sql (keep both in step);
// the app uses this for the level-up float and tests.
export function levelAfterWrong(level, wrongCount) {
  if (level <= 0) return 0;
  const factor = level >= 5 ? 2 : 1;
  const drop = Math.ceil(wrongCount / 2) * factor;
  return Math.max(1, level - drop);
}

// When a card at this level is due again (null for a Mastered card: it is never due).
export function nextReviewDate(level, now = Date.now()) {
  if (isMastered(level)) return null;
  return new Date(now + LEVEL_HOURS[level] * 3600 * 1000);
}

// The fields that put a Mastered card back into reviews: level 1, due now. The database function
// restore_mastered_card (supabase/polyvo-security-a.sql) does exactly this; keep them in step.
export function restoreUpdate(now = Date.now()) {
  return { level: RESTORED_LEVEL, next_review_at: new Date(now).toISOString(), mastered_at: null };
}

// Text of the "Level Up!" float after an SRS answer, or null when nothing should show.
// level: the card's level at the start of the session. wrongsSoFar: misses on it this session.
// Only a clean correct answer moves a card up (same rule as record_answer); a card
// at the top level becomes Mastered.
export function levelUpLabel(level, knew, wrongsSoFar = 0) {
  if (!knew || wrongsSoFar > 0) return null;
  const next = levelAfterCorrect(level);
  if (isMastered(next)) return t("review.levelUpMastered");
  return t("review.levelUp", { n: next });
}

// A new id for one review session (record_answer uses it to spot a まだ card coming back).
// crypto.randomUUID() is missing in older browsers and on plain-http addresses, so fall back
// to building a random UUID v4 by hand.
export function newSessionId() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

// What one SRS answer does. level: the card's level at the start of the session.
// result: 'got_it' (わかった, or a correct spelling), 'not_yet' (まだ) or 'dont_know' (わからない,
// typing mode; a miss like まだ). wrongsSoFar: misses on it this session. spelling: typing mode's
// checkSpelling() result, or null. Every answer is sent to record_answer, even わかった on a card
// missed earlier: the database logs it without changing the level.
// label / mastered: the level-up float (null label = no float). again: the card comes back later.
// spellingBonus: show "+1 スペル" (a correct spelling on a card not missed this session).
export function srsAnswer(level, result, wrongsSoFar = 0, spelling = null) {
  const knew = result === "got_it";
  const label = levelUpLabel(level, knew, wrongsSoFar);
  return {
    result,
    wrongs: knew ? wrongsSoFar : wrongsSoFar + 1,
    label,
    mastered: Boolean(label) && isMastered(levelAfterCorrect(level)),
    again: !knew,
    spellingBonus: knew && spelling === "exact" && wrongsSoFar === 0,
  };
}

// Shows a failed review save at most once per session (each failure is still logged in
// api.js). Make a new one for each review session.
export function saveErrorReporter(show = (message) => alert(message)) {
  let shown = false;
  return (error) => {
    if (shown) return;
    shown = true;
    show(error.message);
  };
}

// How long a card took, for the teachers' honesty hint (record_answer's p_reveal_ms / p_answer_ms).
// timing: { shownAt, revealAt } in performance.now() ms (shownAt null = not timed, e.g. a card put
// back by 元に戻す; revealAt null = not flipped by a tap). now: the moment of the answer.
export function answerTiming(timing, now) {
  const since = (at) => (timing?.shownAt == null || at == null ? null : Math.max(0, Math.round(at - timing.shownAt)));
  return { revealMs: since(timing?.revealAt), answerMs: since(now) };
}
