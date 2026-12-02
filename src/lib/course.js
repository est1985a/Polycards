// The course (コース): display helpers only. The rules (readiness, the backlog guard, which pack
// comes next, skipping owned packs) live in the database (supabase/polyvo-course.sql,
// course_status() / course_advance()); this file only turns course_status() into what the
// card and pop-ups show. Pure; tests in course.test.js.

import { findCollection } from './library';

// The same numbers as course_setting() in polyvo-course.sql (a test checks they match). Used
// only for wording (the bar's "次のパックまで NN%").
export const COURSE = { readyLevel: 3, readyShare: 0.8 };

// コア単語 / Core: its child collections are the course levels (= course_setting('core_root')).
export const CORE_ROOT_ID = "e73c50a0-b598-411e-aee2-dd2b5f78fae7";

// The course levels from the library tree App already loads (shapeCollections, children already
// sorted by sort_order then name): [{ id, name, index (1-based), packCount }]. [] until loaded.
export function courseLevels(collections) {
  const root = findCollection(collections, CORE_ROOT_ID);
  return (root?.children ?? []).map((c, i) => ({ id: c.id, name: c.name, index: i + 1, packCount: c.deckCount }));
}

// The four Core levels by their place in the course (level.index, 1-based) → i18n key part.
export const LEVEL_KEYS = ["beginner", "intermediate", "advanced", "expert"];
export function levelKey(index) {
  return LEVEL_KEYS[(index ?? 0) - 1] ?? null;
}

// What the course card on My Deck shows (one state):
//   hidden   nothing (no status yet, or a teacher without a course, or the student closed it)
//   invite   "新機能：コース" (existing students who have no course yet)
//   none     "コースを選ぼう" (no course)
//   paused   一時停止中 + 再開
//   readd    the current pack isn't in My Deck (removed, or adding it failed): add it again
//   complete コース完了！
//   blocked  ready, but too many cards are waiting: review first
//   ready    次のパックが届きました！ + ＋ 追加する
//   progress the level, the pack number and the bar to the next pack
export function cardState(status) {
  if (!status) return "hidden";
  if (!status.level) {
    if (status.is_teacher) return "hidden";
    if (status.invite) return "invite";
    if (status.course_invite_closed_at) return "hidden";
    return "none";
  }
  if (status.paused) return "paused";
  if (status.current && !status.current.in_my_deck) return "readd";
  if (status.complete) return "complete";
  if (status.ready) return status.blocked_by_backlog && !status.next?.in_my_deck ? "blocked" : "ready";
  return "progress";
}

// "次のパックまで NN%": the share of cards at the ready level, against the share needed.
export function nextPackPercent(share, readyShare = COURSE.readyShare) {
  const s = Number(share);
  if (!Number.isFinite(s) || s <= 0 || !(readyShare > 0)) return 0;
  return Math.min(100, Math.floor((s / readyShare) * 100 + 1e-9));
}

// The next pack is already in My Deck (e.g. a 課題) and the current one is done: the app takes it
// silently (nothing to add, no pop-up). Also when there is no current pack yet.
export function shouldAutoAdvance(status) {
  return !!(status?.level && !status.paused && status.ready && status.next?.in_my_deck
    && !(status.current && !status.current.in_my_deck));
}

// The next-pack pop-up: ready, not blocked, a pack to add, not shown today for this pack.
// Never for the very first pack (the student starts a course themselves).
export function shouldOffer(status) {
  return cardState(status) === "ready" && !!status.current && !!status.next && !status.next.in_my_deck
    && !status.offer_shown_today;
}

// The "skipped" note after taking a pack: one pack → its name; two or more → the first two
// names and how many more. Returns { names: [..], more } or null when nothing was skipped.
export function skipNote(skipped) {
  const list = Array.isArray(skipped) ? skipped.filter(Boolean) : [];
  if (list.length === 0) return null;
  if (list.length === 1) return { names: list, more: 0 };
  return { names: list.slice(0, 2), more: Math.max(0, list.length - 2) };
}

// The first-run flow starts by itself only for a brand-new student: course_status() says first_run
// (no packs, no cards, not done before, not a teacher), the app doesn't think it's a teacher either,
// and it wasn't finished / closed in this sign-in or already running.
export function firstRunDue({ status, isTeacher = false, closed = false, running = false }) {
  return !!status?.first_run && !status.is_teacher && !isTeacher && !closed && !running;
}

// A first review has happened: at least one card at Lv1 or higher (levelCounts from App's stats).
export function hasReviewed(levelCounts) {
  return Array.isArray(levelCounts) && levelCounts.slice(1).some((n) => n > 0);
}

// The one-time gacha hint: students who came through the first-run flow, after their first review,
// once a ticket is waiting, never twice.
export function gachaHintDue({ status, tickets = 0, levelCounts = null, done = false }) {
  return status?.onboarding_kind === "first_run" && !status.gacha_hint_at && !done && tickets > 0 && hasReviewed(levelCounts);
}
