// The level check (レベルチェック): which level to ask next and the recommendation. Pure; tests in
// placement.test.js. No rewards, nothing saved to the answer log; only the result is kept
// (course_save_placement, see placementResult()).
//
// 5 questions at the first level. 4 or 5 right → 5 questions at the next level. Fewer → stop.
// Recommendation = the first level not passed; every level passed → the last level (Expert).
// わからない and wrong answers both count as wrong. At most 20 questions.

export const PLACEMENT = { perLevel: 5, passAt: 4, maxQuestions: 20 };

// results: [{ level (0-based), correct }] in the order answered. levelCount: how many levels.
// → { done: false, level, question (0-based within the level) } or { done: true, recommended }.
export function placementStep(results, levelCount = 4, rules = PLACEMENT) {
  const list = Array.isArray(results) ? results : [];
  if (levelCount <= 0) return { done: true, recommended: null };
  for (let level = 0; level < levelCount; level++) {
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
