// The level check (レベルチェック): which level to ask next and the recommendation. Pure; tests in
// placement.test.js. No rewards, nothing saved to the answer log; only the result is kept
// (course_save_placement, see placementResult()).
//
// 6 questions at the first level (from the hand-picked bank, supabase/polyvo-placement-bank.sql).
// 5 or 6 right → 6 questions at the next level. Fewer → stop.
// The last level (Expert) is never asked: its answers could not change the result. Recommendation =
// the first level not passed; every asked level passed → the last level, with no questions from it.
// (With a 5th level, Expert would be asked again and the new last level skipped.)
// わからない and wrong answers both count as wrong. At most 18 questions (3 levels × 6).
//
// Save the result only once per FINISHED check (see placementToSave()): course_save_placement
// also moves the student to the other form (A / B) of the bank, so an extra save skips a form.

export const PLACEMENT = { perLevel: 6, passAt: 5, maxQuestions: 18 };

// What LevelCheck hands to App to save: the result only when the result screen was reached and it
// hasn't been handed over yet; else null (no save: a level picked without finishing the check, or
// a second press after starting the course failed).
export function placementToSave({ finished, alreadySaved }, build) {
  return finished && !alreadySaved ? build() : null;
}

// How many levels the check asks: every level but the last (the last one can't change the result).
// Also used by LevelCheck so it never preloads the last level's questions.
export function askedLevels(levelCount) {
  return Math.max((levelCount || 0) - 1, 0);
}

// results: [{ level (0-based), correct }] in the order answered. levelCount: how many levels.
// → { done: false, level, question (0-based within the level) } or { done: true, recommended }.
export function placementStep(results, levelCount = 4, rules = PLACEMENT) {
  const list = Array.isArray(results) ? results : [];
  if (levelCount <= 0) return { done: true, recommended: null };
  for (let level = 0; level < askedLevels(levelCount); level++) {
    const asked = list.filter((r) => r.level === level);
    if (asked.length < rules.perLevel) {
      if (list.length >= rules.maxQuestions) return { done: true, recommended: level };
      return { done: false, level, question: asked.length };
    }
    const right = asked.filter((r) => r.correct).length;
    if (right < rules.passAt) return { done: true, recommended: level };
  }
  return { done: true, recommended: levelCount - 1 };
}

// Right answers per level asked: [{ level, right, asked }].
export function placementScores(results) {
  const byLevel = new Map();
  for (const r of results || []) {
    const s = byLevel.get(r.level) ?? { level: r.level, right: 0, asked: 0 };
    s.asked += 1;
    if (r.correct) s.right += 1;
    byLevel.set(r.level, s);
  }
  return [...byLevel.values()].sort((a, b) => a.level - b.level);
}

// What is saved (course_save_placement, max 2000 bytes): { v, levels: [{ id, right, asked }],
// recommended, chosen, skipped, at }. levels = courseLevels(); ids, not indexes, so it still reads
// right if a level is ever added.
export function placementResult({ results = [], levels = [], recommended = null, chosen = null, skipped = false, now = new Date() }) {
  return {
    v: 1,
    levels: placementScores(results).map((s) => ({ id: levels[s.level]?.id ?? null, right: s.right, asked: s.asked })),
    recommended: recommended == null ? null : levels[recommended]?.id ?? null,
    chosen,
    skipped,
    at: now.toISOString(),
  };
}
