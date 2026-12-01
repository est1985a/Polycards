// Results and personal bests (pure functions).
import { isScoreGame } from './config.js';

// Is result a better than b? a, b: { score, ms } (b null = no best yet).
// Timed games: lower time. Score games (SCORE_GAMES): more correct, then lower time.
export function isBetter(game, a, b) {
  if (!a) return false;
  if (!b) return true;
  if (isScoreGame(game)) {
    if (a.score !== b.score) return a.score > b.score;
  }
  return a.ms < b.ms;
}

// Seconds with one decimal, for タイム: 42345 → "42.3".
export function seconds(ms) {
  return (Math.max(0, ms || 0) / 1000).toFixed(1);
}

// A saved best row ({ best_ms, best_score }) → { score, ms }, or null.
export function bestOf(row) {
  if (!row || row.best_ms == null) return null;
  return { score: row.best_score ?? 0, ms: row.best_ms };
}

// The best of each pack for one game, from fetched rows: { [deckId]: { score, ms } }.
export function bestsByDeck(rows, game) {
  const out = {};
  for (const r of rows || []) if (r.game === game) out[r.deck_id] = bestOf(r);
  return out;
}
