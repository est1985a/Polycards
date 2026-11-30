// ライブクイズ / Live Quiz: the teacher-led race (pure functions and settings).
// The database decides everything that matters (supabase/polyvo-live-quiz.sql): the right option,
// the score, the lockout and the winner. A live quiz never touches study data: no record_answer,
// no card levels, no answer log, no tickets (the winner's ticket is the teacher's normal award).
import { normalizeJoinCode, isJoinCodeShaped } from './classes';

export const LIVE_GOALS = [10, 15, 20, 30];       // = the goal_points CHECK in the SQL
export const LIVE_DIRECTIONS = ['jp2en', 'en2jp', 'mixed'];
export const LIVE_MAX_PACKS = 5;
export const LIVE_MIN_WORDS = 8;                    // = live_quiz_create's not_enough_words
export const LIVE_LOCK_MS = 2000;                   // the lockout after a wrong answer (the server measures it)
export const LIVE_POLL_MS = 3000;                   // polling while Realtime isn't connected
export const LIVE_TOP = 10;                         // players on the projector's race track
export const LIVE_RIGHT_PAUSE_MS = 700;             // how long ✓ stays before the next question
export const LIVE_CODE_KEY = 'polycards.liveCode';  // sessionStorage: a /live/CODE link kept through sign-in

// QR code colors: always dark on a white plate (in every theme), so any camera reads it. Fixed
// colors live here, not in a component (like the handwriting paper in src/handwriting/config.js).
export const QR_COLORS = { dark: '#000000', light: '#ffffff' };

// /live/ABC234 (any case, full-width, a hyphen) → 'ABC234'; anything else → null.
export function liveCodeFromPath(pathname) {
  const m = /^\/live\/([^/]+)\/?$/.exec(String(pathname ?? ''));
  if (!m) return null;
  let raw = m[1];
  try { raw = decodeURIComponent(raw); } catch { /* keep it as it is */ }
  return isJoinCodeShaped(raw) ? normalizeJoinCode(raw) : null;
}

// The address on the QR code and under it.
export function liveUrl(code, origin) {
  return `${String(origin ?? '').replace(/\/+$/, '')}/live/${code}`;
}

// The code from a /live/CODE link, kept in sessionStorage while the student signs in (Google
// sign-in comes back to the site's front page, in the same tab). Never throws.
export function saveLiveCode(storage, code) {
  try { if (code) storage?.setItem(LIVE_CODE_KEY, code); } catch { /* storage blocked */ }
}
// The kept code without forgetting it (the sign-in page reloads the app before the student is in),
// and forgetting it once the join pop-up has used it.
export function peekLiveCode(storage) {
  try {
    const code = storage?.getItem(LIVE_CODE_KEY) ?? null;
    return code && isJoinCodeShaped(code) ? normalizeJoinCode(code) : null;
  } catch {
    return null;
  }
}
export function clearLiveCode(storage) {
  try { storage?.removeItem(LIVE_CODE_KEY); } catch { /* storage blocked */ }
}
export function takeLiveCode(storage) {
  try {
    const code = storage?.getItem(LIVE_CODE_KEY) ?? null;
    storage?.removeItem(LIVE_CODE_KEY);
    return code && isJoinCodeShaped(code) ? normalizeJoinCode(code) : null;
  } catch {
    return null;
  }
}

// Realtime topics (the read policies on realtime.messages decide who may listen).
export const hostTopic = (quizId) => `live:${quizId}:host`;
export const statusTopic = (quizId) => `live:${quizId}:status`;

// The goal shown to everyone: { key, n } for live.goalPoints / live.goalClear.
export function goalLine(quiz) {
  if (!quiz) return null;
  return quiz.goal_mode === 'clear' ? { key: 'live.goalClear', n: quiz.total } : { key: 'live.goalPoints', n: quiz.goal_points };
}

// A Realtime 'player' message → the host's player list ({ player_id, nickname, avatar, score }).
// A removed player leaves the list; a new one joins at the end; the list stays ordered by score
// (highest first; equal scores keep their order, so whoever got there first stays ahead).
export function applyPlayerEvent(players, payload) {
  const list = Array.isArray(players) ? players : [];
  if (!payload?.player_id) return list;
  if (payload.removed) return list.filter((p) => p.player_id !== payload.player_id);
  const i = list.findIndex((p) => p.player_id === payload.player_id);
  const row = { player_id: payload.player_id, nickname: payload.nickname, avatar: payload.avatar ?? null, score: payload.score ?? 0 };
  const next = i < 0 ? [...list, row] : list.map((p, k) => (k === i ? { ...p, ...row } : p));
  return sortRace(next);
}

// Highest score first; equal scores keep their order (Array.prototype.sort is stable).
export function sortRace(players) {
  return [...(players || [])].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

// The race track: the top `limit` players with their place (ties share: 1, 2, 2, 4) and how far
// they are toward the goal (0–1).
export function raceRows(players, total, limit = LIVE_TOP) {
  const sorted = sortRace(players);
  const goal = Math.max(1, Number(total) || 1);
  return sorted.slice(0, limit).map((p) => ({
    ...p,
    place: 1 + sorted.filter((o) => (o.score ?? 0) > (p.score ?? 0)).length,
    pct: Math.max(0, Math.min(1, (p.score ?? 0) / goal)),
  }));
}

// The podium: places 1–3 (ties share a step), each { place, players }. Nobody with 0 points.
export function podium(players) {
  const rows = raceRows((players || []).filter((p) => (p.score ?? 0) > 0), 1, Infinity);
  const steps = [];
  for (const r of rows) {
    if (r.place > 3) break;
    const step = steps.find((s) => s.place === r.place);
    if (step) step.players.push(r);
    else steps.push({ place: r.place, players: [r] });
  }
  return steps;
}

// The words of a not_enough_words error ({ count, words }), from the error's details (the
// database's DETAIL), or null.
export function notEnoughWordsInfo(error) {
  if (error?.code !== 'not_enough_words') return null;
  try {
    const d = typeof error.details === 'string' ? JSON.parse(error.details) : error.details;
    return { count: Number(d?.count) || 0, words: Array.isArray(d?.words) ? d.words : [] };
  } catch {
    return { count: 0, words: [] };
  }
}

// Ready to create: a class, 1–5 packs and enough words (null = still counting: not ready).
export function canCreateLive({ classId, packs, wordCount }) {
  return !!classId && Array.isArray(packs) && packs.length >= 1 && packs.length <= LIVE_MAX_PACKS
    && wordCount != null && wordCount >= LIVE_MIN_WORDS;
}

// The settings sent to live_quiz_create: goal 'clear' or a number of points.
export function createArgs({ classId, packs, direction, goal }) {
  const clear = goal === 'clear';
  return {
    classId,
    deckIds: (packs || []).map((p) => p.id),
    direction: LIVE_DIRECTIONS.includes(direction) ? direction : 'jp2en',
    goalMode: clear ? 'clear' : 'points',
    goalPoints: clear ? null : (LIVE_GOALS.includes(Number(goal)) ? Number(goal) : LIVE_GOALS[0]),
  };
}

// What the student's screen shows: 'lobby' | 'question' | 'finished' (from live_quiz_state).
export function playPhase(state) {
  if (!state) return 'loading';
  if (state.status === 'finished') return 'finished';
  if (state.status === 'playing' && state.question) return 'question';
  return 'lobby';
}

// The quiz this teacher is running in this tab (sessionStorage), so the setup screen can offer
// 進行中のライブクイズを開く after the 先生 tab was left. Never throws.
export const LIVE_HOST_KEY = 'polycards.liveHost';
export function saveHostedQuiz(storage, quizId) {
  try { if (quizId) storage?.setItem(LIVE_HOST_KEY, quizId); else storage?.removeItem(LIVE_HOST_KEY); } catch { /* storage blocked */ }
}
export function loadHostedQuiz(storage) {
  try { return storage?.getItem(LIVE_HOST_KEY) || null; } catch { return null; }
}

// The lobby list: a join adds the player at the end, a removal takes them out, other messages
// only update the row (the lobby keeps join order).
export function applyLobbyEvent(players, payload) {
  const list = Array.isArray(players) ? players : [];
  if (!payload?.player_id) return list;
  if (payload.removed) return list.filter((p) => p.player_id !== payload.player_id);
  const row = { player_id: payload.player_id, nickname: payload.nickname, avatar: payload.avatar ?? null, score: payload.score ?? 0 };
  return list.some((p) => p.player_id === payload.player_id)
    ? list.map((p) => (p.player_id === payload.player_id ? { ...p, ...row } : p))
    : [...list, row];
}

// The host's player count after a Realtime 'player' message (the board's count is the server's;
// this keeps it right between refreshes).
export function playerCountAfter(board, payload) {
  const n = board?.player_count ?? 0;
  const known = (board?.players ?? []).some((p) => p.player_id === payload?.player_id);
  if (payload?.removed) return known ? Math.max(0, n - 1) : n;
  if (payload?.joined && !known) return n + 1;
  return n;
}
