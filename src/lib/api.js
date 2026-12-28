// Every Supabase query the app makes lives here.
// Each function throws an Error if something goes wrong, so screens can show the message.
import { supabase } from './supabaseClient';
import { DEFAULT_SESSION_SIZE, MASTERED, SINGLE_WORDS_DECK } from './srs';
import { shapeLibrary, shapeCollections } from './library';
import { jstDayBounds, jstHourStart, jstDateTime } from './schedule';
import { posKey } from './partsOfSpeech';
import { HONESTY } from './honesty';
import { t } from '../i18n';

// Global library: textbooks → units → decks (with each deck's word count), as a flat list
// shaped by shapeLibrary. deck_words ( count ) returns only a number per deck, not the rows.
export async function fetchLibrary() {
  const { data, error } = await supabase
    .from('textbooks')
    .select(`
      id, name, school_level,
      units ( id, name, unit_order, decks ( id, name, sort_order, deck_words ( count ) ) )
    `)
    .order('created_at', { ascending: true });
  if (error) throw new Error("Supabase Error: " + error.message);
  return shapeLibrary(data);
}

// Tests & Themes: every collection and the decks linked to each (with word counts), as a tree
// shaped by shapeCollections. Both lists are read in pages, so nothing is cut off at 1,000 rows.
export async function fetchCollections() {
  const [collections, links] = await Promise.all([
    fetchAllPages(
      (withCount) => supabase
        .from('collections')
        .select('id, name, parent_id, sort_order', withCount ? { count: 'exact' } : undefined)
        .order('id', { ascending: true }),
      "Could not load collections: ",
    ),
    fetchAllPages(
      (withCount) => supabase
        .from('collection_decks')
        .select('collection_id, decks ( id, name, sort_order, deck_words ( count ) )', withCount ? { count: 'exact' } : undefined)
        .order('collection_id', { ascending: true })
        .order('deck_id', { ascending: true }),
      "Could not load collection decks: ",
    ),
  ]);
  return shapeCollections(collections, links);
}

// Decks this student added to My Cards, oldest first.
export async function fetchMyDecks() {
  const { data, error } = await supabase
    .from('user_decks')
    .select('deck_id, added_at, decks ( id, name, units ( name, textbooks ( name ) ) )')
    .order('added_at', { ascending: true });
  if (error) throw new Error(error.message);
  return data || [];
}

// Cards that are due now (used for the due counts). Mastered cards are never due.
// Each row lists every deck its word belongs to, since words can be shared between decks, and
// whether the student added the word on its own (user_words: only their own rows are visible).
// Read in pages, so the totals stay right beyond 1,000 due cards.
export async function fetchDueRows() {
  const now = new Date().toISOString();
  return fetchAllPages(
    (withCount) => supabase
      .from('user_cards')
      .select('word_id, direction, words ( deck_words ( deck_id ), user_words ( word_id ) )', withCount ? { count: 'exact' } : undefined)
      .lt('level', MASTERED)
      .lte('next_review_at', now)
      .order('word_id', { ascending: true })
      .order('direction', { ascending: true }),
    "Could not load due cards: ",
  );
}

// Words (english/japanese pairs) in one deck.
export async function fetchDeckWords(deckId) {
  const { data, error } = await supabase
    .from('deck_words')
    .select('position, words ( id, english, japanese, example_en, example_ja, alt_answers, audio_path, pos, plural, verb_past, verb_pp, verb_ing, verb_third )')
    .eq('deck_id', deckId)
    .order('position', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map((r) => r.words).filter(Boolean);
}

// Which of these words the student already has (a user_cards row in either direction).
// Returns the word ids (no duplicates), or null when it can't tell (not signed in, no words,
// or the query failed: only a console.warn). Never throws.
export async function fetchOwnedWordIds(userId, wordIds) {
  if (!userId || !wordIds || wordIds.length === 0) return null;
  try {
    const { data, error } = await supabase
      .from('user_cards')
      .select('word_id')
      .eq('user_id', userId)
      .in('word_id', wordIds);
    if (error) throw error;
    return [...new Set((data || []).map((r) => r.word_id))];
  } catch (e) {
    console.warn("Could not check which words you already have: " + e.message);
    return null;
  }
}

// Study-table writes (user_cards, user_decks, user_words) go only through database functions
// (supabase/polyvo-security-a.sql); the browser never writes these tables itself.
// Database error code → i18n key of the message; anything else keeps the English fallback.
const STUDY_ERRORS = {
  not_signed_in: "errors.notSignedIn",
  deck_not_found: "errors.deckNotFound",
  deck_empty: "cardSets.deckEmpty",
  word_not_found: "errors.wordNotFound",
  card_not_found: "errors.cardNotFound",
};

// Calls one of the study-table functions. Throws an Error with the student-facing message
// (or `fallback` + the database message) and the database code as .code.
async function callStudy(name, args, fallback) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) {
    const text = error.message || "";
    const code = Object.keys(STUDY_ERRORS).find((c) => text.includes(c)) || null;
    const err = new Error(code ? t(STUDY_ERRORS[code]) : fallback + text);
    err.code = code;
    throw err;
  }
  return data;
}

// Adds a pack to My Deck (add_pack: both cards of every word at Lv0, due now, and the user_decks
// row, in one transaction; cards the student already has are kept). Returns { wordIds,
// ownedWordIds }: the deck's words, and the ones the student already had before adding (for the
// pack opening's 所持済み cards).
export async function addDeckToMyCards(deckId) {
  const data = await callStudy('add_pack', { p_deck: deckId }, "Could not save deck: ");
  return { wordIds: data?.word_ids || [], ownedWordIds: data?.owned_word_ids ?? null };
}

// Removes a pack from My Deck (remove_pack). Progress is only deleted for words that are not
// also in another pack the student still has, or added on their own (user_words).
export async function removeDeckFromMyCards(deckId) {
  await callStudy('remove_pack', { p_deck: deckId }, "Could not remove deck: ");
}

// Due cards for a review session (all decks, one deck, or SINGLE_WORDS_DECK = the words added on
// their own), oldest due first. Never Mastered cards.
// limit: the student's 1回の枚数 (10, 20 or 30).
export async function fetchReviewRows(deckId = null, limit = DEFAULT_SESSION_SIZE) {
  const fields = 'id, english, japanese, example_en, example_ja, alt_answers, audio_path, pos';
  const select = deckId === SINGLE_WORDS_DECK
    ? `word_id, direction, level, words!inner ( ${fields}, user_words!inner ( word_id ) )`
    : deckId
      ? `word_id, direction, level, words!inner ( ${fields}, deck_words!inner ( deck_id ) )`
      : `word_id, direction, level, words!inner ( ${fields} )`;
  let query = supabase
    .from('user_cards')
    .select(select)
    .lt('level', MASTERED)
    .lte('next_review_at', new Date().toISOString())
    .order('next_review_at', { ascending: true })
    .limit(limit);
  if (deckId && deckId !== SINGLE_WORDS_DECK) query = query.eq('words.deck_words.deck_id', deckId);

  const { data, error } = await query;
  if (error) throw new Error("Could not load reviews: " + error.message);
  return data || [];
}

// Review answers that haven't finished saving yet. The study screen doesn't wait for saves,
// so points are only counted after these are done (see waitForPendingSaves).
const pendingSaves = new Set();
// Answers are sent one at a time, in the order they were given, so a まだ and the same
// card's next answer can never reach the database out of order.
let answerQueue = Promise.resolve();

// Database error code → i18n key of the message.
const ANSWER_ERRORS = {
  not_signed_in: "errors.notSignedIn",
};

export function answerErrorMessage(error) {
  const text = error?.message || "";
  const code = Object.keys(ANSWER_ERRORS).find((c) => text.includes(c));
  return t(code ? ANSWER_ERRORS[code] : "errors.saveFailed");
}

// Saves one SRS review answer through the database function record_answer(), which works out
// the new level, saves the card and logs the answer. result: 'got_it' (わかった) or 'not_yet' (まだ).
// sessionId: one id per review session. typed: what the student typed (typing mode), else null;
// the database checks the spelling itself. extra: { mode, revealMs, answerMs } (how the card was
// answered and how fast, for the teachers' honesty hint; each sent only when set). Resolves with
// what the database returns. Two cases are only a console warning, never a pop-up: null for a card
// that is no longer due, and { removed: true } for a card the student no longer has (e.g. a teacher
// took the word out of a school pack during the review: StudySession then skips it quietly).
export function recordAnswer(card, result, sessionId, typed = null, extra = null) {
  const save = answerQueue.then(() => sendAnswer(card, result, sessionId, typed, extra));
  answerQueue = save.catch(() => {}); // a failed answer doesn't hold up the next one
  pendingSaves.add(save);
  const done = () => pendingSaves.delete(save);
  save.then(done, done);
  return save;
}

async function sendAnswer(card, result, sessionId, typed, extra) {
  const args = {
    p_word_id: card.wordId,
    p_direction: card.direction,
    p_result: result,
    p_session_id: sessionId,
  };
  if (typed !== null) args.p_typed = typed;
  if (extra?.mode) args.p_mode = extra.mode;
  if (extra?.revealMs != null) args.p_reveal_ms = extra.revealMs;
  if (extra?.answerMs != null) args.p_answer_ms = extra.answerMs;
  const { data, error } = await supabase.rpc('record_answer', args);
  if (error) {
    if ((error.message || "").includes('not_due')) {
      console.warn("Answer not saved: card is not due", card.wordId, card.direction);
      return null;
    }
    if ((error.message || "").includes('card_not_found')) {
      console.warn("Answer not saved: the student no longer has this card", card.wordId, card.direction);
      return { removed: true };
    }
    console.error("record_answer failed:", error.message);
    throw new Error(answerErrorMessage(error));
  }
  return data;
}

// Typing mode: is what the student typed another library word that shares a Japanese meaning
// with this card (e.g. "from" on the から card that wants "since")? Saves nothing. A failed check
// counts as false (only a console warning, never a pop-up), so the answer is simply wrong.
export async function checkOtherMeaning(wordId, typed) {
  try {
    const { data, error } = await supabase.rpc('other_meaning_check', { p_word_id: wordId, p_typed: typed });
    if (error) throw error;
    return data === true;
  } catch (error) {
    console.warn("other_meaning_check failed, treating the answer as wrong:", error?.message || error);
    return false;
  }
}

// The last まだ / わかった answer is held back so the student can undo it (StudySession). It is
// sent when the next answer is given, when the review is left, when the app goes to the
// background, and before signing out. heldSend: a function that sends it (calls recordAnswer).
let heldSend = null;

// Holds one answer; an answer already held is sent first, so answers still go in order.
export function holdAnswer(send) {
  flushHeldAnswer();
  heldSend = send;
}

// Sends the held answer now (it goes into pendingSaves straight away). true if there was one.
export function flushHeldAnswer() {
  const send = heldSend;
  heldSend = null;
  if (!send) return false;
  send();
  return true;
}

// Undo: forgets the held answer without sending it.
export function dropHeldAnswer() {
  heldSend = null;
}

export async function waitForPendingSaves() {
  await Promise.allSettled([...pendingSaves]);
}

// Reads every row of a query in pages, because Supabase returns at most 1,000 rows per request
// and a big collection has more cards than that. makeQuery() must return a new, sorted query each time.
async function fetchAllPages(makeQuery, errorText) {
  const PAGE = 1000;
  const rows = [];
  let total = null;
  while (total === null || rows.length < total) {
    const { data, error, count } = await makeQuery(total === null)
      .range(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(errorText + error.message);
    if (total === null) total = count ?? 0;
    if (!data || data.length === 0) break; // safety: rows were removed while reading
    rows.push(...data);
  }
  return rows;
}

// The next review after now: { at, count }, where count is how many cards come due in that
// Japan-time clock hour (one user_cards row = one card, like the due count). null when no card is
// waiting (no cards, or all Mastered). The count is a head-only query, so the 1,000-row limit never applies.
export async function fetchNextReview() {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('user_cards')
    .select('next_review_at')
    .lt('level', MASTERED)
    .gt('next_review_at', now)
    .order('next_review_at', { ascending: true })
    .limit(1);
  if (error) throw new Error("Could not load the next review: " + error.message);
  if (!data || data.length === 0) return null;

  const at = Date.parse(data[0].next_review_at);
  const hourEnd = new Date(jstHourStart(at) + 3600 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from('user_cards')
    .select('word_id', { count: 'exact', head: true })
    .lt('level', MASTERED)
    .gt('next_review_at', now)
    .lt('next_review_at', hourEnd);
  if (countError) throw new Error("Could not load the next review: " + countError.message);
  return { at, count: count ?? 0 };
}

// Review times of cards due between now and the end of tomorrow (Japan time), for the
// review plan pop-up (grouped by groupReviewPlan). Read in pages, so nothing is cut off at 1,000.
export async function fetchReviewPlanRows() {
  const now = Date.now();
  const { endOfTomorrow } = jstDayBounds(now);
  return fetchAllPages(
    (withCount) => supabase
      .from('user_cards')
      .select('next_review_at, level', withCount ? { count: 'exact' } : undefined)
      .lt('level', MASTERED)
      .gt('next_review_at', new Date(now).toISOString())
      .lt('next_review_at', new Date(endOfTomorrow).toISOString())
      .order('word_id', { ascending: true })
      .order('direction', { ascending: true }),
    "Could not load the review plan: ",
  );
}

// Level of every one of the student's cards.
export async function fetchAllCardLevels() {
  const rows = await fetchAllPages(
    (withCount) => supabase
      .from('user_cards')
      .select('level', withCount ? { count: 'exact' } : undefined)
      .order('word_id', { ascending: true })
      .order('direction', { ascending: true }),
    "Could not load card levels: ",
  );
  return rows.map((r) => r.level);
}

// The student's Mastered cards with their words, newest mastered first.
export async function fetchMasteredCards() {
  const rows = await fetchAllPages(
    (withCount) => supabase
      .from('user_cards')
      .select('word_id, direction, mastered_at, words ( english, japanese, pos )', withCount ? { count: 'exact' } : undefined)
      .eq('level', MASTERED)
      .order('mastered_at', { ascending: false, nullsFirst: false })
      .order('word_id', { ascending: true })
      .order('direction', { ascending: true }),
    "Could not load Mastered cards: ",
  );
  return rows.filter((r) => r.words).map((r) => ({
    id: `${r.word_id}-${r.direction}`,
    wordId: r.word_id,
    direction: r.direction,
    en: r.words.english,
    jp: r.words.japanese,
    pos: posKey(r.words.pos),
    masteredAt: r.mastered_at,
  }));
}

// Puts a Mastered card back into reviews (restore_mastered_card: level 1, due now).
export async function restoreMasteredCard(card) {
  await callStudy('restore_mastered_card', { p_word: card.wordId, p_direction: card.direction }, "Could not put the card back: ");
}

// Highest points the student has ever had (0 if they have no user_stats row yet). Calculated and
// saved only by the database (supabase/polycards-server-peak-points.sql); students can only read it.
export async function fetchPeakPoints() {
  const { data, error } = await supabase
    .from('user_stats')
    .select('peak_points')
    .maybeSingle();
  if (error) throw new Error("Could not load points: " + error.message);
  return data?.peak_points ?? 0;
}

// Spelling bonus points the student has earned in typing mode (0 if they have no row yet).
// They count toward rank on top of the peak (see playerRank in points.js).
export async function fetchBonusPoints() {
  const { data, error } = await supabase
    .from('user_study_totals')
    .select('bonus_points')
    .maybeSingle();
  if (error) throw new Error("Could not load bonus points: " + error.message);
  return data?.bonus_points ?? 0;
}

// Stats page: every day the student studied (Japan dates, oldest first). Only effort counters are
// read, never got_it / not_yet (the stats page shows no accuracy).
export async function fetchStudyDays() {
  return fetchAllPages(
    () => supabase
      .from('user_study_daily')
      .select('day, reviews, spelled_correctly, bonus_points', { count: 'exact' })
      .order('day', { ascending: true }),
    "Could not load study days: ",
  );
}

// Stats page: all-time totals (zeros if the student has no row yet).
export async function fetchStudyTotals() {
  const { data, error } = await supabase
    .from('user_study_totals')
    .select('reviews, spelled_correctly, bonus_points')
    .maybeSingle();
  if (error) throw new Error("Could not load study totals: " + error.message);
  return {
    reviews: data?.reviews ?? 0,
    spelled_correctly: data?.spelled_correctly ?? 0,
    bonus_points: data?.bonus_points ?? 0,
  };
}

// Stats page: the most-missed words of the last 30 days (my_trouble_words() with its defaults,
// supabase/polycards-trouble-words.sql): [{ word_id, english, japanese, misses, last_missed, lowest_level }].
export async function fetchTroubleWords() {
  const { data, error } = await supabase.rpc('my_trouble_words');
  if (error) throw new Error("Could not load trouble words: " + error.message);
  return data || [];
}

// ---------------------------------------------------------------------
// Settings saved on the account (user_settings, supabase/polycards-user-settings.sql; own row only).
// ---------------------------------------------------------------------

// The account's settings object, or null when the account has none saved yet.
export async function fetchUserSettings() {
  const { data, error } = await supabase
    .from('user_settings')
    .select('settings')
    .maybeSingle();
  if (error) throw new Error("Could not load settings: " + error.message);
  return data ? (data.settings ?? {}) : null;
}

// First save for an account: never overwrites a row another device already created
// (then that row wins at the next sync).
export async function createUserSettings(userId, settings) {
  const { error } = await supabase
    .from('user_settings')
    .upsert({ user_id: userId, settings }, { onConflict: 'user_id', ignoreDuplicates: true });
  if (error) throw new Error("Could not save settings: " + error.message);
}

// Saves are sent one at a time in the order they were made, so a quick second change can't be
// overwritten by the first one arriving late.
let settingsSaves = Promise.resolve();

export function saveUserSettings(userId, settings) {
  const save = settingsSaves.then(async () => {
    const { error } = await supabase
      .from('user_settings')
      .upsert({ user_id: userId, settings, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) throw new Error("Could not save settings: " + error.message);
  });
  settingsSaves = save.catch(() => {});
  return save;
}

// Resolves once every settings save made so far has finished (failed ones included).
export function waitForSettingsSaves() {
  return settingsSaves;
}

// ---------------------------------------------------------------------
// Gacha. The app only calls these database functions (see supabase/polycards-gacha.sql),
// never the gacha tables. Reviews and tickets are counted by the database.
// ---------------------------------------------------------------------

// Database error code → i18n key of the message.
const GACHA_ERRORS = {
  no_tickets: "errors.noTickets",
  collection_complete: "errors.collectionComplete",
  not_owned: "errors.notOwned",
  theme_locked: "errors.themeLocked",
  not_signed_in: "errors.notSignedIn",
};

// Turns a database error code (e.g. "no_tickets") into a friendly message.
export function gachaErrorMessage(error) {
  const text = error?.message || "";
  const code = Object.keys(GACHA_ERRORS).find((c) => text.includes(c));
  return code ? t(GACHA_ERRORS[code]) : t("errors.gachaFailed", { detail: text || "unknown error" });
}

async function callGacha(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(gachaErrorMessage(error));
  return data;
}

// Tickets, progress to the next ticket, live odds, owned/total and the equipped avatar.
export function fetchGachaStatus() {
  return callGacha('gacha_status');
}

// One pull: { avatar: { id, slug, name_ja, name_en, rarity, series, image_url }, tickets_left }
export function pullGacha() {
  return callGacha('gacha_pull');
}

// Every avatar for the collection. Unowned ones come without a name; unowned Secrets also without a picture.
export async function fetchGachaCollection() {
  return (await callGacha('gacha_collection')) || [];
}

export function equipAvatar(avatarId) {
  return callGacha('gacha_equip_avatar', { p_avatar_id: avatarId });
}

// Saves the chosen theme on the account (only themes unlocked at the student's rank, else theme_locked).
// gacha_status() returns it as `theme`.
export function setGachaTheme(theme) {
  return callGacha('gacha_set_theme', { p_theme: theme });
}

// The rank needed for each theme: [{ theme_key, unlock_level }]. Signed-in users may read this
// table (the one gacha table the app reads directly). Read once after sign-in.
export async function fetchThemeUnlocks() {
  const { data, error } = await supabase
    .from('theme_unlocks')
    .select('theme_key, unlock_level')
    .order('unlock_level', { ascending: true });
  if (error) throw new Error("Could not load themes: " + error.message);
  return data || [];
}

// Unlocked themes the student has already been told about (saved on the account,
// supabase/polycards-seen-theme-unlocks.sql): a list of theme keys.
export async function fetchSeenThemeUnlocks() {
  const { data, error } = await supabase.rpc('seen_theme_unlocks');
  if (error) throw new Error("Could not load seen themes: " + error.message);
  return Array.isArray(data) ? data : [];
}

// Adds these theme keys to the seen list; returns the whole saved list.
export async function markThemeUnlocksSeen(keys) {
  const { data, error } = await supabase.rpc('mark_theme_unlocks_seen', { p_keys: keys });
  if (error) throw new Error("Could not save seen themes: " + error.message);
  return Array.isArray(data) ? data : [];
}

// Rank-up pop-up (supabase/polycards-rankup-special.sql): { rank, last_seen_rank, specials: [{ id, slug,
// name_ja, name_en, rarity, image_url, unlock_rank, owned, obtained_at }] }. rank = gacha_player_level(),
// the only rank the pop-up uses. Never throws: null when it can't be read (or the SQL isn't run yet),
// which simply means no pop-up.
export async function fetchRankRewards() {
  const { data, error } = await supabase.rpc('rank_rewards');
  if (error) {
    console.warn("Could not load rank rewards: " + error.message);
    return null;
  }
  if (!data || typeof data !== 'object' || data.rank == null || data.last_seen_rank == null) return null;
  return { ...data, specials: Array.isArray(data.specials) ? data.specials : [] };
}

// Saves that the pop-up for this rank was shown (the database never saves more than the real rank).
// Never throws (an error only console.errors; the pop-up may then show once more next time).
export async function markRankSeen(rank) {
  const { error } = await supabase.rpc('mark_rank_seen', { p_rank: rank });
  if (error) console.error("Could not save the seen rank: " + error.message);
}

// Training tab progress (supabase/polycards-training-progress.sql): the student's own rows,
// [{ practice_id, times_completed, first_completed_at, last_completed_at }].
export async function fetchTrainingProgress() {
  const { data, error } = await supabase
    .from('user_training_progress')
    .select('practice_id, times_completed, first_completed_at, last_completed_at');
  if (error) throw new Error("Could not load training progress: " + error.message);
  return data || [];
}

// A practice was completed (practice ids: letterPracticeId() in training.js).
export async function recordTrainingCompletion(practiceId) {
  const { error } = await supabase.rpc('record_training_completion', { p_practice_id: practiceId });
  if (error) throw new Error("Could not save training progress: " + error.message);
}

// ABC ticket rewards (supabase/polycards-training-rewards.sql): a Set of the reward ids the student
// has claimed ('abc-upper' / 'abc-lower'). Never throws: null when they can't be read (e.g. the
// SQL isn't run yet), and the Training screens then hide the reward.
export async function fetchTrainingRewards() {
  const { data, error } = await supabase.from('training_rewards').select('reward_id');
  if (error) {
    console.error("Could not load training rewards: " + error.message);
    return null;
  }
  return new Set((data || []).map((row) => row.reward_id));
}

// Claim one reward: { claimed: true, already } (already = given before, no new ticket).
// Throws an Error with a friendly message and .code ('not_complete', 'not_signed_in', ...).
export async function claimTrainingReward(rewardId) {
  const { data, error } = await supabase.rpc('claim_training_reward', { p_reward_id: rewardId });
  if (error) {
    console.error("claim_training_reward failed:", error.message);
    const code = ['not_complete', 'not_signed_in', 'bad_reward'].find((c) => error.message?.includes(c)) ?? null;
    const failure = new Error(trainingRewardErrorMessage(code));
    failure.code = code;
    throw failure;
  }
  return { claimed: true, already: Boolean(data?.already) };
}

export function trainingRewardErrorMessage(code) {
  if (code === 'not_complete') return t("errors.trainingRewardNotComplete");
  if (code === 'not_signed_in') return t("errors.notSignedIn");
  return t("errors.trainingRewardFailed");
}

// ---- Teachers and classes (supabase/polycards-teachers.sql) ----
// Every call goes through a database function that checks who is calling; hiding the 先生 tab is
// only for convenience.

// Database error code → i18n key of the message. Codes that contain another code come first
// (not_class_teacher before not_teacher), because the message is matched by "includes".
const CLASS_ERRORS = {
  not_class_teacher: "errors.notClassTeacher",
  not_teacher: "errors.notTeacher",
  not_signed_in: "errors.notSignedIn",
  bad_code: "errors.badJoinCode",
  class_archived: "errors.classArchived",
  already_member: "errors.alreadyMember",
  not_member: "errors.notMember",
  bad_class_name: "errors.badClassName",
  bad_school_year: "errors.badSchoolYear",
  bad_name: "errors.badRealName",
  bad_number: "errors.badStudentNumber",
  query_too_short: "errors.queryTooShort",
  user_not_found: "errors.userNotFound",
  target_not_teacher: "errors.targetNotTeacher",
  already_teacher: "errors.alreadyTeacher",
  last_teacher: "errors.lastTeacher",
  teacher_not_in_class: "errors.teacherNotInClass",
  bad_amount: "errors.badAmount",
  message_too_long: "errors.messageTooLong",
  no_students: "errors.noStudents",
  nickname_taken: "errors.nicknameTaken",
  bad_nickname: "errors.badNickname",
  already_assigned: "errors.alreadyAssigned",
  assignment_not_found: "errors.assignmentNotFound",
  deck_not_found: "errors.deckNotFound",
  note_too_long: "errors.noteTooLong",
  bad_due_date: "errors.badDueDate",
  // Pre-filled rosters (supabase/polycards-roster-prefill.sql)
  too_many_rows: "errors.tooManyRosterRows",
  no_rows: "errors.noRosterRows",
  bad_rows: "errors.badRosterRows",
  bad_email: "errors.badEmail",
  roster_entry_not_found: "errors.rosterEntryNotFound",
  roster_email_taken: "errors.rosterEmailTaken",
  // Schools (supabase/polyvo-schools-phase1.sql)
  google_only: "errors.googleOnly",
  already_in_school: "errors.alreadyInSchool",
  school_not_found: "errors.schoolNotFound",
  school_exists: "errors.schoolExists",
  bad_school_name: "errors.badSchoolName",
  bad_school_kana: "errors.badSchoolKana",
  bad_prefecture: "errors.badPrefecture",
  bad_school_type: "errors.badSchoolType",
  bad_display_name: "errors.badDisplayName",
  no_request: "errors.noRequest",
  request_not_found: "errors.requestNotFound",
  not_school_admin: "errors.notSchoolAdmin",
  teacher_not_in_school: "errors.teacherNotInSchool",
  last_admin: "errors.lastAdmin",
  not_platform_admin: "errors.notPlatformAdmin",
  school_not_pending: "errors.schoolNotPending",
  bad_domain: "errors.badDomain",
  free_mail_domain: "errors.freeMailDomain",
  domain_taken: "errors.domainTaken",
  school_not_verified: "errors.schoolNotVerified",
  student_not_in_school: "errors.studentNotInSchool",
  outside_school_domain: "errors.outsideSchoolDomain",
  // Invites (supabase/polyvo-schools-phase2-invites.sql)
  invite_not_found: "errors.inviteNotFound",
  invite_expired: "errors.inviteExpired",
  invite_limit: "errors.inviteLimit",
  // Live quiz (supabase/polyvo-live-quiz.sql)
  quiz_not_found: "errors.liveQuizNotFound",
  not_in_class: "errors.notInClass",
  quiz_finished: "errors.liveQuizFinished",
  removed_from_quiz: "errors.liveRemoved",
  needs_nickname: "errors.liveNeedsNickname",
  quiz_not_playing: "errors.liveNotPlaying",
  not_in_quiz: "errors.liveNotInQuiz",
  bad_option: "errors.liveFailed",
  quiz_not_lobby: "errors.liveAlreadyStarted",
  no_players: "errors.liveNoPlayers",
  player_not_found: "errors.livePlayerNotFound",
  bad_packs: "errors.liveBadPacks",
  bad_settings: "errors.liveFailed",
  not_enough_words: "errors.liveNotEnoughWords",
  // Course (supabase/polyvo-course.sql)
  bad_level: "errors.courseFailed",
  course_not_started: "errors.courseNotStarted",
  course_paused: "errors.coursePaused",
  not_next_pack: "errors.courseNotNextPack",
  course_backlog: "errors.courseBacklog",
  bad_mark: "errors.courseFailed",
  bad_placement: "errors.courseFailed",
  // School packs (supabase/polyvo-school-packs-2.sql)
  school_packs_off: "errors.schoolPacksOff",
  word_not_found: "errors.wordNotFound",
  bad_pack_name: "schoolPacks.block.nameLong",
  pack_empty: "schoolPacks.block.empty",
  too_many_words: "schoolPacks.block.tooMany",
  word_limit: "schoolPacks.block.limit",
  pack_changed: "errors.packChanged",
  pack_assigned: "errors.packAssigned",
  bad_pack_word: "errors.badPackWord",
  word_exists: "errors.wordExists",
};

// The known code in a database error (e.g. "bad_code"), or null. The LONGEST code found in the
// message wins, so "target_not_teacher" is never read as "not_teacher".
function classErrorCode(error, status = null) {
  // 401 = the sign-in was lost (see sessionWatch.js): never show "permission denied for function …".
  if (status === 401) return "not_signed_in";
  const text = error?.message || "";
  return Object.keys(CLASS_ERRORS)
    .filter((c) => text.includes(c))
    .sort((a, b) => b.length - a.length)[0] ?? null;
}

// Turns a database error (e.g. "bad_code") into a friendly message.
export function classErrorMessage(error, status = null) {
  const code = classErrorCode(error, status);
  return code ? t(CLASS_ERRORS[code]) : t("errors.classFailed", { detail: error?.message || "unknown error" });
}

async function callClass(name, args) {
  const { data, error, status } = await supabase.rpc(name, args);
  if (error) {
    // The message is for the screen; .code (e.g. 'teacher_not_in_class') lets a screen react to it.
    const failure = new Error(classErrorMessage(error, status));
    failure.code = classErrorCode(error, status);
    failure.details = error.details ?? null; // e.g. the live quiz's not_enough_words word list
    throw failure;
  }
  return data;
}

// Am I a teacher? (shows the 先生 tab). true / false, or null when it couldn't be checked. Never throws.
export async function fetchIsTeacher() {
  const { data, error } = await supabase.rpc('is_teacher');
  if (error) {
    console.warn("Could not check teacher status: " + error.message);
    return null;
  }
  return data === true;
}

// My classes as a teacher: [{ id, name, school_year, join_code, archived, student_count, created_at }].
export async function fetchTeacherClasses(archived = false) {
  return (await callClass('teacher_classes', { p_archived: archived })) || [];
}

// A new class (the caller becomes its teacher): { id, join_code }.
export function createClass(name, schoolYear) {
  return callClass('create_class', { p_name: name, p_school_year: schoolYear });
}

export function updateClass(classId, name, schoolYear) {
  return callClass('update_class', { p_class_id: classId, p_name: name, p_school_year: schoolYear });
}

export function setClassArchived(classId, archived) {
  return callClass('set_class_archived', { p_class_id: classId, p_archived: archived });
}

// A new join code (the old one stops working). Returns the new code.
export function regenerateJoinCode(classId) {
  return callClass('regenerate_join_code', { p_class_id: classId });
}

// One class: { class: { id, name, school_year, join_code, archived },
//   students: [{ student_id, real_name, student_number, display_name, email, joined_at }],
//   teachers: [{ teacher_id, display_name, is_me }] }
export async function fetchClassDetail(classId) {
  const data = await callClass('class_detail', { p_class_id: classId });
  return { class: data?.class ?? null, students: data?.students ?? [], teachers: data?.teachers ?? [] };
}

// Teachers only: accounts whose username, Google name or email contains the text (max 20):
// [{ id, display_name, username, email, is_teacher }]. teachersOnly: for adding a co-teacher.
// Since polyvo-schools-phase1.sql: only students already in a class of my school (archived too) /
// teachers of my school, and email is always null.
export async function searchUsers(query, teachersOnly = false) {
  return (await callClass('search_users', { p_query: query, p_teachers_only: teachersOnly })) || [];
}

export function addStudentToClass(classId, studentId, realName, studentNumber) {
  return callClass('add_student_to_class', {
    p_class_id: classId, p_student_id: studentId, p_real_name: realName, p_student_number: studentNumber,
  });
}

export function updateClassMember(classId, studentId, realName, studentNumber) {
  return callClass('update_class_member', {
    p_class_id: classId, p_student_id: studentId, p_real_name: realName, p_student_number: studentNumber,
  });
}

export function removeStudentFromClass(classId, studentId) {
  return callClass('remove_student_from_class', { p_class_id: classId, p_student_id: studentId });
}

export function addCoTeacher(classId, teacherUserId) {
  return callClass('add_co_teacher', { p_class_id: classId, p_teacher_user_id: teacherUserId });
}

// Remove a teacher (or myself) from a class. A class always keeps one teacher (last_teacher).
export function removeCoTeacher(classId, teacherUserId) {
  return callClass('remove_co_teacher', { p_class_id: classId, p_teacher_user_id: teacherUserId });
}

// ---------------------------------------------------------------------
// Schools and teacher sign-up (supabase/polyvo-schools-phase1.sql)
// ---------------------------------------------------------------------

// For the account menu: { google, is_teacher, is_platform_admin,
//   membership: { status: 'pending'|'approved', role, new_school, school: { id, name, prefecture, school_type } } | null }.
// Never throws: null on any error (also before the SQL is run), so the menu just shows nothing new.
export async function fetchMySchoolStatus() {
  const { data, error } = await supabase.rpc('my_school_status');
  if (error) {
    console.warn("Could not load school status: " + error.message);
    return null;
  }
  return data ?? null;
}

// Approved schools by (part of) the name or reading, optionally one prefecture:
// [{ id, name, prefecture, school_type }] (max 20; with only a prefecture, max 100).
export async function searchSchools(query, prefecture = null) {
  return (await callClass('search_schools', { p_query: query ?? '', p_prefecture: prefecture || null })) || [];
}

// Ask to join an approved school → { status: 'approved' | 'pending', school_name }.
export function requestJoinSchool(schoolId, displayName) {
  return callClass('request_join_school', { p_school_id: schoolId, p_display_name: displayName });
}

// Register a new school (waits for a Polyvo admin) → { status: 'pending', school_id }.
export function registerSchool({ name, kana = null, prefecture, schoolType, displayName }) {
  return callClass('register_school', {
    p_name: name, p_kana: kana || null, p_prefecture: prefecture, p_school_type: schoolType, p_display_name: displayName,
  });
}

// Cancel my waiting request (a school I registered that is still waiting is deleted with it).
export function cancelSchoolRequest() {
  return callClass('cancel_school_request', {});
}

// My school (teachers): { school: { id, name, name_kana, prefecture, school_type, auto_approve_domain },
//   domains, is_admin, teachers: [{ user_id, display_name, role, is_me, class_count }],
//   requests: [{ user_id, display_name, account_name, email, requested_at }] (admins only, else []) }
export async function fetchMySchool() {
  const data = await callClass('my_school', {});
  return {
    school: data?.school ?? null,
    domains: data?.domains ?? [],
    is_admin: data?.is_admin === true,
    teachers: data?.teachers ?? [],
    requests: data?.requests ?? [],
  };
}

// School admins: approve (true) or decline (false) a join request.
export function decideSchoolRequest(userId, approve) {
  return callClass('decide_school_request', { p_user: userId, p_approve: approve });
}

// School admins: make a teacher of the school an admin (true) or a plain teacher (false).
export function setSchoolAdmin(userId, admin) {
  return callClass('set_school_admin', { p_user: userId, p_admin: admin });
}

// School admins remove a teacher; any teacher can pass their own id to leave the school.
export function removeSchoolTeacher(userId) {
  return callClass('remove_school_teacher', { p_user: userId });
}

// School admins (and the Polyvo admin): domain auto-approve on / off.
export function setSchoolAutoApprove(schoolId, on) {
  return callClass('set_school_auto_approve', { p_school: schoolId, p_on: on });
}

// Polyvo admin: every school, waiting ones first (see admin_schools() in the SQL).
export async function fetchAdminSchools() {
  return (await callClass('admin_schools', {})) || [];
}

// Polyvo admin: approve (with its verified domains, may be empty) or decline a waiting school.
export function adminDecideSchool(schoolId, approve, domains = []) {
  return callClass('admin_decide_school', { p_school: schoolId, p_approve: approve, p_domains: domains });
}

// Polyvo admin: replace a school's verified domains.
export function adminSetSchoolDomains(schoolId, domains) {
  return callClass('admin_set_school_domains', { p_school: schoolId, p_domains: domains });
}

// Join codes (supabase/polycards-class-leave-and-join-limit.sql): a wrong code, and too many wrong
// codes, come back as { error: 'bad_code' } / { error: 'too_many_tries', retry_at } (a raised error
// would undo the server's failure count). The older SQL raised bad_code instead; both end up as the
// same thrown error with .code, so the app works before and after that SQL is run.
export function joinCodeFailure(data) {
  const message = data.error === 'too_many_tries'
    ? t("errors.joinCodeLocked", { time: jstDateTime(data.retry_at)?.time ?? '' })
    : classErrorMessage({ message: data.error });
  const failure = new Error(message);
  failure.code = data.error === 'too_many_tries' ? 'too_many_tries' : classErrorCode({ message: data.error });
  return failure;
}

async function callJoin(name, args) {
  const data = await callClass(name, args);
  if (data?.error) throw joinCodeFailure(data);
  return data;
}

// Student: is this code a class I can join? { id, name } (else bad_code / too_many_tries /
// class_archived / already_member).
export function checkJoinCode(code) {
  return callJoin('check_join_code', { p_code: code });
}

// Student: join the class with this code, with the nickname classmates will see. { id, name }
export function joinClass(code, realName, studentNumber, nickname) {
  return callJoin('join_class', { p_code: code, p_real_name: realName, p_student_number: studentNumber, p_nickname: nickname });
}

// Teacher: students who left this class and haven't rejoined, newest first:
// [{ student_id, real_name, student_number, nickname, left_at }]. Never throws: an error (e.g. the
// SQL isn't run yet) only console.warns and gives [].
export async function fetchClassLeavers(classId) {
  const { data, error } = await supabase.rpc('class_leavers', { p_class_id: classId });
  if (error) {
    console.warn("Could not load students who left: " + error.message);
    return [];
  }
  return data || [];
}

// ---- Pre-filled rosters (supabase/polycards-roster-prefill.sql) ----

// Teacher: add pasted rows ([{ student_number, real_name, email }], max 200) to a class. dryRun: the
// same answers, nothing saved (the preview). One result per row, in order:
// [{ row, email, status, reason }]. status: added_pending | added_member | already_member | updated |
// error, and since polyvo-schools-phase2-invites.sql invited (an address that isn't on the school's
// verified domain) | declined (the student declined: only 再送 asks again). A real paste over
// today's invite limit throws with code invite_limit (nothing saved).
export async function addRosterEntries(classId, rows, dryRun = false) {
  return (await callClass('add_roster_entries', { p_class_id: classId, p_rows: rows, p_dry_run: dryRun })) || [];
}

// Teacher: the class's 未ログイン rows: [{ id, email, real_name, student_number, created_at }].
// Never throws: an error (e.g. the SQL isn't run yet) only console.warns and gives [].
export async function fetchRosterPending(classId) {
  const { data, error } = await supabase.rpc('class_roster_pending', { p_class_id: classId });
  if (error) {
    console.warn("Could not load the pre-filled roster: " + error.message);
    return [];
  }
  return data || [];
}

// Teacher: 未ログイン counts for every class I teach: { [classId]: n }. Never throws ({} on an error).
export async function fetchRosterPendingCounts() {
  const { data, error } = await supabase.rpc('teacher_roster_pending_counts');
  if (error) {
    console.warn("Could not load the pre-filled roster counts: " + error.message);
    return {};
  }
  return Object.fromEntries((data || []).map((r) => [r.class_id, r.pending]));
}

// Teacher (Schools Phase 3): the class-card summary for every current class I teach, by class id:
// { [classId]: { class_id, students, active, honesty: [counts], assignments: [{ id, due_date, students }] } }.
// Never throws: on an error the cards simply show no summary ({}).
export async function fetchTeacherHome() {
  const { data, error } = await supabase.rpc('teacher_home', {
    p_days: 7, p_due_days: 7, p_fast_ms: HONESTY.fastMs, p_honesty_days: HONESTY.days,
  });
  if (error) {
    console.warn("Could not load the class summaries: " + error.message);
    return {};
  }
  return Object.fromEntries((Array.isArray(data) ? data : []).map((c) => [c.class_id, c]));
}

// Teacher (Schools Phase 3): every student in a current class of my school.
// { classes: [{ id, name, school_year, is_mine, teachers: [name] }],
//   students: [{ student_id, real_name, last_studied_on ('YYYY-MM-DD', Japan date, or null), class_ids }] }
export async function fetchSchoolStudents() {
  const data = await callClass('school_students', {});
  return { classes: data?.classes ?? [], students: data?.students ?? [] };
}

// --- School packs, the teacher's side (supabase/polyvo-school-packs-2.sql) ---

// The packs of my school: { can_edit, school_id, words_left, schools, packs: [{ deck_id, name,
// word_count, made_by, made_at, edited_by, edited_at, … }] }. can_edit is true only for a teacher at a
// school where packs are switched on. Never throws: an error (e.g. before the SQL is run) counts as
// "not here", so the パック choice just doesn't show.
export async function fetchSchoolPacks() {
  const { data, error } = await supabase.rpc('school_packs');
  if (error) {
    console.warn("Could not load the school packs: " + error.message);
    return { can_edit: false, school_id: null, words_left: 0, schools: [], packs: [] };
  }
  return { ...data, can_edit: data?.can_edit === true, packs: data?.packs ?? [] };
}

// One pack for the editor: { deck_id, name, last_seen, words_left, students, classes, words, … }.
export function fetchSchoolPack(deckId) {
  return callClass('school_pack', { p_deck: deckId });
}

// The words the pack editor checks against and suggests: library words and the words of this school
// only. (Reading "every word I may see" is too wide: a teacher who changed schools still sees the old
// school's words they have cards for, and the database refuses those in a pack.)
const PACK_WORD_FIELDS = 'id, english, japanese, pos, example_en, example_ja, alt_answers, verb_past, verb_pp, verb_ing, verb_third, school_id';
export async function fetchPackWords(schoolId) {
  const PAGE = 1000;
  const page = async (from, withCount) => {
    const { data, error, count } = await supabase
      .from('words')
      .select(PACK_WORD_FIELDS, withCount ? { count: 'exact' } : undefined)
      .or(`school_id.is.null,school_id.eq.${schoolId}`)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error("Could not load the words: " + error.message);
    return { rows: data || [], count };
  };
  const first = await page(0, true);
  const starts = [];
  for (let from = PAGE; from < (first.count ?? 0); from += PAGE) starts.push(from);
  const rest = await Promise.all(starts.map((from) => page(from, false)));
  return [first, ...rest].flatMap((p) => p.rows);
}

// Make a pack (deckId null) or save the whole list of an existing one. rows: packPayload() in
// packCheck.js. lastSeen: last_seen from fetchSchoolPack(), passed back exactly as it came (if a
// colleague saved in between: pack_changed). { deck_id, last_seen, word_count, new_words, words_left }.
export function saveSchoolPack(deckId, name, rows, lastSeen = null) {
  return callClass('save_school_pack', { p_deck: deckId, p_name: name, p_rows: rows, p_last_seen: lastSeen });
}

// Fix one of the school's own words (saved at once, in every pack that has it). Returns the word.
export function updateSchoolWord(wordId, data) {
  return callClass('update_school_word', { p_word: wordId, p_data: data });
}

// { retired }: true = someone has it in My Deck, so it only left the school's list.
export function deleteSchoolPack(deckId) {
  return callClass('delete_school_pack', { p_deck: deckId });
}

// Teacher: change or remove a 未ログイン row (not one a student already claimed).
export function updateRosterEntry(entryId, realName, studentNumber, email) {
  return callClass('update_roster_entry', { p_entry_id: entryId, p_real_name: realName, p_student_number: studentNumber, p_email: email });
}

export function removeRosterEntry(entryId) {
  return callClass('remove_roster_entry', { p_entry_id: entryId });
}

// Student, once per sign-in: join the classes a teacher's roster put me in (the database uses only
// my own Google email). [{ id, name, needs_nickname }]. Never throws: an error only console.warns
// and gives [] (joining with a code still works).
export async function claimMyRoster() {
  const { data, error } = await supabase.rpc('claim_my_roster');
  if (error) {
    console.warn("Could not check the pre-filled class rosters: " + error.message);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

// ---- Invites (supabase/polyvo-schools-phase2-invites.sql) ----

// Teacher: the class's invites (cancelled ones left out):
// [{ id, email, real_name, student_number, status: pending | expired | declined | accepted,
//    expires_at, created_at, declined_at, claimed_at }]. Never throws ([] before the SQL is run).
export async function fetchClassInvites(classId) {
  const { data, error } = await supabase.rpc('class_invites', { p_class_id: classId });
  if (error) {
    console.warn("Could not load the class invites: " + error.message);
    return [];
  }
  return data || [];
}

// Teacher: today's invites for the class's school: { limit, used, left }, or null (never throws).
export async function fetchInviteQuota(classId) {
  const { data, error } = await supabase.rpc('class_invite_quota', { p_class_id: classId });
  if (error) {
    console.warn("Could not load today's invite count: " + error.message);
    return null;
  }
  return data ?? null;
}

// Teacher: 取り消す (pending, expired or declined) and 再送 (declined or expired; counts toward
// the daily limit, so it can throw invite_limit).
export function cancelClassInvite(entryId) {
  return callClass('cancel_class_invite', { p_entry_id: entryId });
}

export function resendClassInvite(entryId) {
  return callClass('resend_class_invite', { p_entry_id: entryId });
}

// Student, once per sign-in (after claimMyRoster): my open invites,
// [{ id, class_name, school_name, teacher_name (null when the teacher's account is gone) }].
// Never throws: an error only console.warns and gives [].
export async function fetchMyClassInvites() {
  const { data, error } = await supabase.rpc('my_class_invites');
  if (error) {
    console.warn("Could not check class invites: " + error.message);
    return [];
  }
  return Array.isArray(data) ? data : [];
}

// Student: 参加する → { id, name, needs_nickname }; 参加しない. Errors: invite_not_found,
// invite_expired, class_archived (thrown with .code).
export function acceptClassInvite(entryId) {
  return callClass('accept_class_invite', { p_entry_id: entryId });
}

export function declineClassInvite(entryId) {
  return callClass('decline_class_invite', { p_entry_id: entryId });
}

// Student: the classes I'm in (names only): [{ id, name, joined_at }].
export async function fetchMyClasses() {
  return (await callClass('my_classes')) || [];
}

// ---- Teacher area, Phase 2 (supabase/polycards-teacher-phase2.sql) ----

// Teacher: one student's page (only students in a class I teach): { student, last_studied_at, avatar,
// peak_points, bonus_points, player_level, tickets, level_counts (9), days, totals, trouble, packs, awards }.
export async function fetchStudentDetail(classId, studentId) {
  const d = (await callClass('student_detail', { p_class_id: classId, p_student_id: studentId })) || {};
  return {
    ...d,
    days: d.days ?? [],
    trouble: d.trouble ?? [],
    packs: d.packs ?? [],
    awards: d.awards ?? [],
    level_counts: d.level_counts ?? Array(9).fill(0),
    totals: { reviews: 0, spelled_correctly: 0, bonus_points: 0, ...(d.totals || {}) },
  };
}

// Teacher: give 1–10 tickets (and an optional message) to students of this class.
// Returns { batch_id, students, amount }.
export function awardTickets(classId, studentIds, amount, message) {
  return callClass('award_tickets', { p_class_id: classId, p_student_ids: studentIds, p_amount: amount, p_message: message });
}

// Teacher: recent awards in a class, one row per give:
// [{ batch_id, created_at, teacher_name, amount, message, student_count, student_names }].
// limit: how many gives (the database allows up to 100; default 20). The CSV asks for 100.
export async function fetchClassAwards(classId, limit = null) {
  const args = limit ? { p_class_id: classId, p_limit: limit } : { p_class_id: classId };
  return (await callClass('class_awards', args)) || [];
}

// ---- Teacher area, Phase 3 (supabase/polycards-teacher-phase3.sql) ----

// Teacher: the whole class in one call, one row per student: [{ student_id, real_name, student_number,
// display_name, last_studied_at, reviews, study_days (both in the last `days` Japan days), streak,
// player_level, cards, tickets, honesty (counts over honestyDays, see src/lib/honesty.js) }].
export async function fetchClassOverview(classId, days, fastMs, honestyDays) {
  return (await callClass('class_overview', {
    p_class_id: classId, p_days: days, p_fast_ms: fastMs, p_honesty_days: honestyDays,
  })) || [];
}

// Teacher: the words the class missed most in the last `days` Japan days (top 20):
// [{ word_id, english, japanese, pos, student_count, misses, students: [{ student_id, real_name, student_number, misses }] }].
export async function fetchClassTroubleWords(classId, days) {
  return (await callClass('class_trouble_words', { p_class_id: classId, p_days: days })) || [];
}

// Teacher: one student's honesty counts (see src/lib/honesty.js).
export async function fetchStudentHonesty(classId, studentId, days, fastMs) {
  return (await callClass('student_honesty', {
    p_class_id: classId, p_student_id: studentId, p_days: days, p_fast_ms: fastMs,
  })) || {};
}

// Student: awards not seen yet, oldest first: [{ id, teacher_name, amount, message, created_at }].
// Never throws (the pop-up is a bonus): an error → console.warn and [].
export async function fetchUnseenAwards() {
  const { data, error } = await supabase.rpc('my_unseen_awards');
  if (error) {
    console.warn("Could not load awards: " + error.message);
    return [];
  }
  return data || [];
}

// Student: the pop-up showed these awards. Never throws (a failure only means it shows again).
export async function markAwardsSeen(ids) {
  if (!ids?.length) return;
  const { error } = await supabase.rpc('mark_awards_seen', { p_ids: ids });
  if (error) console.error("Could not mark awards seen: " + error.message);
}

// ---- クラス tab (supabase/polycards-class-tab.sql) ----

// Student: one of my classes: { id, name, school_year, leaderboard_enabled, nickname (null = not chosen yet),
// teachers: [display names] }.
export async function fetchMyClassInfo(classId) {
  const d = (await callClass('my_class_info', { p_class_id: classId })) || {};
  return { ...d, teachers: d.teachers ?? [], nickname: d.nickname ?? null };
}

// Student: my nickname in a class. Returns it as saved (cleaned).
export function setMyNickname(classId, nickname) {
  return callClass('set_my_nickname', { p_class_id: classId, p_nickname: nickname });
}

// Student or teacher of the class: this week's leaderboard: { enabled, archived, week_start,
// top: [{ rank, nickname, reviews, is_me, avatar }], me: { nickname, rank, reviews } | null,
// last_week: [same as top], boards } (top / me / last_week = the old reviews board, kept for the
// app before polycards-class-ranking-modes.sql). boards (that file): { typing, handwriting, reviews },
// each { top: [{ rank, nickname, count, is_me, avatar }], more (tied students not shown),
// me: { rank, count } | null, last_week (not on reviews) }; null when the SQL hasn't been run.
// Switched off (students) or archived: { enabled: false } and nothing else.
export async function fetchClassLeaderboard(classId) {
  const d = (await callClass('class_leaderboard', { p_class_id: classId })) || {};
  return {
    ...d, enabled: d.enabled === true, top: d.top ?? [], last_week: d.last_week ?? [], me: d.me ?? null,
    boards: shapeBoards(d.boards),
  };
}

const BOARD_KEYS = ['typing', 'handwriting', 'reviews'];

function shapeBoards(boards) {
  if (!boards || typeof boards !== 'object') return null;
  return Object.fromEntries(BOARD_KEYS.map((key) => {
    const b = boards[key] || {};
    return [key, { top: b.top ?? [], more: Number(b.more) || 0, me: b.me ?? null, last_week: b.last_week ?? [] }];
  }));
}

// Teacher: the class's ランキング switch.
export function setClassLeaderboard(classId, enabled) {
  return callClass('set_class_leaderboard', { p_class_id: classId, p_enabled: enabled });
}

// Teacher: a student's nickname ('' clears it, so the student is asked to choose again).
export function setMemberNickname(classId, studentId, nickname) {
  return callClass('set_member_nickname', { p_class_id: classId, p_student_id: studentId, p_nickname: nickname });
}

// ---- Teacher area, Phase 4: assigned packs (supabase/polycards-teacher-phase4.sql) ----

// Teacher: the class's assignments with every member's progress, in one call:
// [{ id, deck_id, deck_name, source, word_count, due_date ('YYYY-MM-DD' or null), note, created_at,
//    teacher_name, students: [{ student_id, added, owned, learned, total }] }].
export async function fetchClassAssignments(classId) {
  const rows = (await callClass('assignments_for_class', { p_class_id: classId })) || [];
  return rows.map((r) => ({ ...r, students: r.students ?? [] }));
}

// Teacher: assign a pack (dueDate 'YYYY-MM-DD' or null, note or null). Returns the new id.
export function createAssignment(classId, deckId, dueDate, note) {
  return callClass('create_assignment', { p_class_id: classId, p_deck_id: deckId, p_due_date: dueDate || null, p_note: note || null });
}

export function updateAssignment(assignmentId, dueDate, note) {
  return callClass('update_assignment', { p_assignment_id: assignmentId, p_due_date: dueDate || null, p_note: note || null });
}

// Only the assignment goes; students' My Decks are never touched.
export function deleteAssignment(assignmentId) {
  return callClass('delete_assignment', { p_assignment_id: assignmentId });
}

// Student: my own progress on one of my classes' assignments:
// [{ id, deck_id, deck_name, source, word_count, due_date, note, created_at, added, owned, learned, total }].
export async function fetchMyClassAssignments(classId) {
  return (await callClass('my_class_assignments', { p_class_id: classId })) || [];
}

// Student: assignments not in My Deck yet and not done (all my classes), for the dot on the
// クラス tab. Never throws: an error → console.warn and 0.
export async function fetchPendingAssignments() {
  const { data, error } = await supabase.rpc('my_pending_assignments');
  if (error) {
    console.warn("Could not check assignments: " + error.message);
    return 0;
  }
  return typeof data === 'number' ? data : 0;
}

// ---------------------------------------------------------------------------
// Card reports (supabase/polycards-card-reports.sql): a student reports a problem with a card.
// Students can only send reports (submit_card_report) and add their own screenshot once
// (attach_report_screenshot); nobody but Andre can read them back.

// Database error code → i18n key of the message. already_reported isn't really an error: the
// report sheet thanks the student instead (report.alreadyReported).
const REPORT_ERRORS = {
  already_reported: "report.alreadyReported",
  report_limit: "errors.reportLimit",
  not_signed_in: "errors.notSignedIn",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The database's error code (e.g. "report_limit"), or null for anything else.
export function reportErrorCode(error) {
  const text = error?.message || "";
  return Object.keys(REPORT_ERRORS).find((c) => text.includes(c)) || null;
}

export function reportErrorMessage(error) {
  const code = reportErrorCode(error);
  return t(code ? REPORT_ERRORS[code] : "errors.reportFailed");
}

// Sends one report; resolves with the new report's id. Throws an Error whose `code` is the
// database's error code (reportErrorCode) or null.
// report: { wordId, direction (null in the word list), deckId, source ('review' | 'drill' |
// 'word_list'), reason, note, submittedAnswer, answerMode, context }.
export async function submitCardReport(report) {
  const { data, error } = await supabase.rpc('submit_card_report', {
    p_word_id: report.wordId,
    p_direction: report.direction ?? null,
    p_deck_id: UUID_RE.test(report.deckId ?? "") ? report.deckId : null, // never 'review' etc.
    p_source: report.source,
    p_reason: report.reason,
    p_note: report.note || null,
    p_submitted_answer: report.submittedAnswer || null,
    p_answer_mode: report.answerMode ?? null,
    p_context: report.context ?? null,
  });
  if (error) {
    console.error("submit_card_report failed:", error.message);
    const failure = new Error(error.message);
    failure.code = reportErrorCode(error);
    throw failure;
  }
  return data;
}

// The screenshot of a report that was just sent: uploaded (JPEG) to the private bucket as
// {my user id}/{report id}.jpg, then saved on the report. Never throws: the report already
// counts as sent, so a failure is only a console warning. true when both steps worked.
export async function sendReportScreenshot(reportId, blob) {
  try {
    const { data: auth } = await supabase.auth.getSession();
    const userId = auth?.session?.user?.id;
    if (!userId) throw new Error("not signed in");
    const path = `${userId}/${reportId}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from('report-screenshots')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) throw uploadError;
    const { error } = await supabase.rpc('attach_report_screenshot', { p_report_id: reportId, p_path: path });
    if (error) throw error;
    return true;
  } catch (error) {
    console.warn("Report screenshot not saved:", error?.message || error);
    return false;
  }
}

// --- Dictionary (search box in the header) ---

// Every library word, slim fields only (no examples or audio), for the search index. The first
// page also gives the total; the other pages are then read at the same time (faster on a school
// iPad than one after another). No fixed page count, so it keeps working as the library grows.
// Library words only (school_id is empty): the result is kept in sessionStorage, which the next
// student on a shared iPad could get, so school words are read apart (fetchSchoolDictionaryWords).
const DICTIONARY_FIELDS = 'id, english, japanese, reading, pos, alt_answers';
// Before polyvo-school-packs-1.sql is run (or after its rollback) words.school_id doesn't exist
// (error 42703): then every word is a library word.
const noSchoolColumn = (error) => error?.code === '42703';
export async function fetchDictionaryIndex() {
  const PAGE = 1000;
  let libraryOnly = true;
  const page = (from, withCount) => {
    const query = supabase.from('words').select(DICTIONARY_FIELDS, withCount ? { count: 'exact' } : undefined);
    return (libraryOnly ? query.is('school_id', null) : query)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
  };
  let first = await page(0, true);
  if (noSchoolColumn(first.error)) {
    libraryOnly = false;
    first = await page(0, true);
  }
  if (first.error) throw new Error("Could not load the dictionary: " + first.error.message);
  const rows = [...(first.data || [])];
  const total = first.count ?? rows.length;
  const starts = [];
  for (let from = PAGE; from < total; from += PAGE) starts.push(from);
  const rest = await Promise.all(starts.map((from) => page(from, false)));
  for (const r of rest) {
    if (r.error) throw new Error("Could not load the dictionary: " + r.error.message);
    rows.push(...(r.data || []));
  }
  return rows;
}

// The words of the student's own school(s) that are not in the library, same fields (the database
// only gives the ones this person may see). Never stored on the device. Never throws: the search
// then just has the library.
export async function fetchSchoolDictionaryWords() {
  try {
    return await fetchAllPages(
      (withCount) => supabase
        .from('words')
        .select(DICTIONARY_FIELDS, withCount ? { count: 'exact' } : undefined)
        .not('school_id', 'is', null)
        .order('id', { ascending: true }),
      "Could not load the school's words: ",
    );
  } catch (error) {
    console.warn(error?.message || error);
    return [];
  }
}

// One word's example, audio and (dictionary phase 3) countable / plural / verb forms. Before
// polycards-word-details.sql is run those columns don't exist (error 42703): then it asks again
// without them, so the pop-up still works.
const WORD_BASICS = 'id, example_en, example_ja, audio_path';
const WORD_DETAILS = `${WORD_BASICS}, countable, plural, verb_past, verb_pp, verb_ing, verb_third`;
async function fetchWordDetails(wordId) {
  const first = await supabase.from('words').select(WORD_DETAILS).eq('id', wordId).maybeSingle();
  if (first.error?.code !== '42703') return first;
  return supabase.from('words').select(WORD_BASICS).eq('id', wordId).maybeSingle();
}

// The rest of one word for its pop-up: { word: { example_en, example_ja, audio_path, countable,
// plural, verb_past, verb_pp, verb_ing, verb_third }, deckIds,
// cards: [{ direction, level }] (the student's own cards for it, [] when not owned),
// single: true when the student added it on its own (null when that can't be told, e.g. before
// polycards-user-words.sql is run: then the pop-up shows no add / remove button) }.
export async function fetchDictionaryWord(wordId, userId) {
  const none = Promise.resolve({ data: [], error: null });
  const [details, decks, cards, single] = await Promise.all([
    fetchWordDetails(wordId),
    supabase.from('deck_words').select('deck_id').eq('word_id', wordId),
    userId ? supabase.from('user_cards').select('direction, level').eq('user_id', userId).eq('word_id', wordId) : none,
    userId ? supabase.from('user_words').select('word_id').eq('user_id', userId).eq('word_id', wordId) : none,
  ]);
  for (const r of [details, decks, cards]) {
    if (r.error) throw new Error("Could not load this word: " + r.error.message);
  }
  if (single.error) console.warn("Could not check the added words: " + single.error.message);
  return {
    word: details.data || null,
    deckIds: [...new Set((decks.data || []).map((r) => r.deck_id))],
    cards: cards.data || [],
    single: single.error ? null : (single.data || []).length > 0,
  };
}

// --- Single words (added on their own from the dictionary pop-up) ---

// How many words the student added on their own (the 追加した単語 row in My Deck).
export async function fetchSingleWordCount() {
  const { count, error } = await supabase
    .from('user_words')
    .select('word_id', { count: 'exact', head: true });
  if (error) throw new Error("Could not load your added words: " + error.message);
  return count ?? 0;
}

// Adds one word to My Deck (add_word): its two cards (Lv0, due now; a card the student already
// has is kept, same as adding a pack) and the user_words row that says it was added on its own.
export async function addWordToMyCards(wordId) {
  await callStudy('add_word', { p_word: wordId }, "Could not save the word: ");
}

// Removes words added on their own (remove_words): one word (wordId) or all of them (null).
// Progress is only deleted for words that are not in a pack the student still has.
export async function removeSingleWords(wordId = null) {
  await callStudy('remove_words', wordId ? { p_word: wordId } : {}, "Could not remove the words: ");
}

// ---------------------------------------------------------------------------------------------
// Practice games (練習＆ゲーム). Games are practice only: these are the ONLY api functions the game
// screens may use (src/lib/games/gamesGuard.test.js checks it). They never write user_cards,
// answer_log or anything that counts for tickets, EXP or the weekly ranking.
const GAME_WORD_FIELDS = 'id, english, japanese, alt_answers, audio_path, pos, example_en, example_ja, plural, verb_past, verb_pp, verb_ing, verb_third';

// Random from My Deck: every card the student has with its word ({ word_id, level, words }).
// Read in pages (two cards per word).
export async function fetchGameWordsMyDeck() {
  return fetchAllPages(
    (withCount) => supabase
      .from('user_cards')
      .select(`word_id, level, words ( ${GAME_WORD_FIELDS} )`, withCount ? { count: 'exact' } : undefined)
      .order('word_id', { ascending: true })
      .order('direction', { ascending: true }),
    "Could not load your words: ",
  );
}

// The words the student added on their own from the dictionary (追加した単語), as word rows.
export async function fetchGameWordsSingle() {
  const rows = await fetchAllPages(
    (withCount) => supabase
      .from('user_words')
      .select(`word_id, words ( ${GAME_WORD_FIELDS} )`, withCount ? { count: 'exact' } : undefined)
      .order('word_id', { ascending: true }),
    "Could not load your added words: ",
  );
  return rows.map((r) => r.words).filter(Boolean);
}

// The student's saved bests (user_game_bests, supabase/polyvo-game-bests.sql): rows
// { deck_id, game, best_ms, best_score, plays }. Never throws: [] when they can't be read
// (e.g. before the SQL is run).
export async function fetchGameBests() {
  const { data, error } = await supabase.from('user_game_bests').select('deck_id, game, best_ms, best_score, plays');
  if (error) {
    console.warn("Could not load game bests: " + error.message);
    return [];
  }
  return data || [];
}

// Save a finished game on a single pack: { best_ms, best_score, plays, is_new_best }.
// Never throws: null when it couldn't be saved (offline, before the SQL is run, ...), so the game
// just finishes without a New best.
export async function saveGameResult(deckId, game, score, ms) {
  try {
    const { data, error } = await supabase.rpc('save_game_result', {
      p_deck_id: deckId, p_game: game, p_score: Math.round(score), p_ms: Math.round(ms),
    });
    if (error) throw error;
    return data ?? null;
  } catch (e) {
    console.warn("Could not save the game result: " + (e?.message ?? e));
    return null;
  }
}


// ---- ライブクイズ / Live Quiz (supabase/polyvo-live-quiz.sql) ----
// Practice only: these never save answers, card levels, tickets or EXP. The database checks who is
// calling and decides the right option, the score, the lockout and the winner. Errors are thrown
// like the class functions (message for the screen, .code, and .details for not_enough_words).

// Teacher: a new quiz for a class I teach → { id, code }. goalPoints: 10 / 15 / 20 / 30, or null
// with goalMode 'clear'. Finishes the class's other open quiz.
export function liveQuizCreate(classId, deckIds, direction, goalMode, goalPoints = null) {
  return callClass('live_quiz_create', {
    p_class_id: classId, p_deck_ids: deckIds, p_direction: direction, p_goal_mode: goalMode, p_goal_points: goalPoints,
  });
}

// Teacher: { quiz: { id, code, class_id, class_name, status, direction, goal_mode, goal_points, total, … },
// player_count, players: [{ player_id, nickname, avatar, score, progress, place }], winners: [...] }.
// Lobby: every player by join time; later: the top 10. Also the polling fallback.
export function liveQuizHostBoard(quizId) {
  return callClass('live_quiz_host_board', { p_quiz: quizId });
}

export function liveQuizStart(quizId) {
  return callClass('live_quiz_start', { p_quiz: quizId });
}

// 終了する: the highest score wins (ties share). → the board.
export function liveQuizEnd(quizId) {
  return callClass('live_quiz_end', { p_quiz: quizId });
}

export function liveQuizRemovePlayer(quizId, playerId) {
  return callClass('live_quiz_remove_player', { p_quiz: quizId, p_player_id: playerId });
}

// Teacher, for 優勝者にチケットを贈る: [{ student_id, nickname }] ([] until the quiz is finished).
export async function liveQuizWinners(quizId) {
  return (await callClass('live_quiz_winners', { p_quiz: quizId })) || [];
}

// Student: the code typed → { quiz_id, class_id, class_name, status, needs_nickname, joined }.
export function liveQuizCheck(code) {
  return callClass('live_quiz_check', { p_code: code });
}

// Student: join (or come back with the same score) → the same as liveQuizState.
export function liveQuizJoin(code) {
  return callClass('live_quiz_join', { p_code: code });
}

// Student: { quiz_id, status, end_reason, direction, goal_mode, goal_points, total, class_name,
// me: { player_id, score, correct, combo, progress, total, place, winner }, locked_ms,
// question: { seq, direction, prompt, pos, options: [{ id: 0–3, text }] } | null }.
export function liveQuizState(quizId) {
  return callClass('live_quiz_state', { p_quiz: quizId });
}

// Student: answer the question on screen (option 0–3; seq = the question's seq, so a double tap
// can't answer the next one) → the state + { right, correct_option, correct_text } or
// + { locked: true } / { stale: true } (nothing counted).
export function liveQuizAnswer(quizId, option, seq = null) {
  return callClass('live_quiz_answer', { p_quiz: quizId, p_option: option, p_seq: seq });
}

// Listens to one live quiz topic (a private Realtime channel: the database's read policies decide
// who may listen). onEvent(event, payload) for every broadcast; onStatus(status) with
// 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED' (anything but SUBSCRIBED → the screen
// polls). Returns a function that stops listening. Never throws.
export function subscribeLive(topic, onEvent, onStatus = () => {}) {
  let channel = null;
  let stopped = false;
  (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      if (token) await supabase.realtime.setAuth(token);
    } catch (e) {
      console.warn("Live quiz: could not pass the sign-in to Realtime: " + (e?.message || e));
    }
    if (stopped) return;
    try {
      channel = supabase.channel(topic, { config: { private: true } });
      channel.on('broadcast', { event: '*' }, (msg) => onEvent(msg?.event, msg?.payload ?? {}));
      channel.subscribe((status) => { if (!stopped) onStatus(status); });
    } catch (e) {
      console.warn("Live quiz: could not listen: " + (e?.message || e));
      onStatus('CHANNEL_ERROR');
    }
  })();
  return () => {
    stopped = true;
    if (channel) {
      try { supabase.removeChannel(channel); } catch { /* already gone */ }
    }
  };
}


// ---------------------------------------------------------------------
// Course (コース) and the first-run flow (supabase/polyvo-course.sql). The database decides
// readiness, the backlog guard and the next pack; the app only shows them.
// ---------------------------------------------------------------------

// Everything the course card, the offer pop-up and the first-run flow need. Never throws:
// null = no course feature (e.g. the SQL isn't run yet), so nothing course-related shows.
export async function fetchCourseStatus(sessionSize) {
  const { data, error } = await supabase.rpc('course_status', { p_session_size: sessionSize });
  if (error) {
    console.warn("Could not load the course: " + error.message);
    return null;
  }
  return data && typeof data === 'object' ? data : null;
}

// Start (or change to) a Core level, from its first pack. Never removes cards or packs.
export async function startCourse(levelId) {
  await callClass('course_start', { p_level: levelId });
}

// Take the next course pack (or the current one again). The database checks it is the right
// pack; the app adds it afterwards with addDeckToMyCards (nothing to add when in_my_deck).
export async function advanceCourse(deckId, sessionSize) {
  return callClass('course_advance', { p_deck: deckId, p_session_size: sessionSize });
}

export async function setCoursePaused(paused) {
  await callClass('course_set_paused', { p_paused: !!paused });
}

// Remembers that something was shown or done ('onboarding_first_run', 'onboarding_invite',
// 'tour', 'invite_closed', 'offer', 'gacha_hint'). Never throws.
export async function markCourse(what) {
  const { error } = await supabase.rpc('course_mark', { p_what: what });
  if (error) console.error("Could not save the course mark: " + error.message);
}

export async function saveCoursePlacement(result) {
  await callClass('course_save_placement', { p_result: result });
}

// Level check questions: [{ word_id, english, audio_path, pos, options: [4 Japanese], answer }].
export async function fetchPlacementQuestions(levelId, count = 6) {
  const data = await callClass('placement_questions', { p_level: levelId, p_count: count });
  return Array.isArray(data) ? data : [];
}

// Account deletion (Settings → アカウント → アカウントを削除): the Edge Function delete-account
// (supabase/functions/delete-account/index.ts) checks the caller, refuses teachers and admins and
// deletes the account with everything in it. → { ok: true }, or throws an Error with .code:
// 'teacher' (a teacher or admin account: Andre deletes those by email), 'offline' (the request
// never reached the function) or 'failed' (anything else).
export async function deleteMyAccount() {
  const fail = (code, message) => {
    const error = new Error(message || code);
    error.code = code;
    return error;
  };
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw fail('offline');
  let answer;
  try {
    answer = await supabase.functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  } catch (e) {
    console.error("delete-account could not be reached:", e?.message);
    throw fail('offline', e?.message);
  }
  const { data, error } = answer;
  if (!error && data?.ok) return { ok: true };
  if (!error) throw fail('failed');
  if (error.name === 'FunctionsFetchError' || error.name === 'FunctionsRelayError') {
    console.error("delete-account could not be reached:", error.message);
    throw fail('offline', error.message);
  }
  let code = null;
  try { code = (await error.context?.json?.())?.code ?? null; } catch { /* not JSON */ }
  console.error("delete-account failed:", code ?? error.message);
  throw fail(code === 'teacher' ? 'teacher' : 'failed', error.message);
}
