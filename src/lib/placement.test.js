// Tests for the level check's adaptive rules.
import { describe, it, expect } from 'vitest';
import { placementStep, placementScores, placementResult } from './placement';

const answers = (level, rights, total = 5) => Array.from({ length: total }, (_, i) => ({ level, correct: i < rights }));

describe('placementStep', () => {
  it('starts with question 1 of the first level', () => {
    expect(placementStep([])).toEqual({ done: false, level: 0, question: 0 });
    expect(placementStep(answers(0, 2, 3))).toEqual({ done: false, level: 0, question: 3 });
  });
  it('4 or 5 right → the next level; fewer → stop and recommend this level', () => {
    expect(placementStep(answers(0, 4))).toEqual({ done: false, level: 1, question: 0 });
    expect(placementStep(answers(0, 5))).toEqual({ done: false, level: 1, question: 0 });
    expect(placementStep(answers(0, 3))).toEqual({ done: true, recommended: 0 });
    expect(placementStep([...answers(0, 5), ...answers(1, 1)])).toEqual({ done: true, recommended: 1 });
    expect(placementStep([...answers(0, 5), ...answers(1, 4), ...answers(2, 3)])).toEqual({ done: true, recommended: 2 });
  });
  it('every level passed → the last level (Expert), after at most 20 questions', () => {
    const all = [...answers(0, 5), ...answers(1, 4), ...answers(2, 5), ...answers(3, 4)];
    expect(all).toHaveLength(20);
    expect(placementStep(all)).toEqual({ done: true, recommended: 3 });
  });
  it('わからない counts as wrong (it is just a wrong answer)', () => {
    const results = [true, true, true, false, false].map((correct) => ({ level: 0, correct }));
    expect(placementStep(results)).toEqual({ done: true, recommended: 0 });
  });
  it('fewer levels', () => {
    expect(placementStep(answers(0, 5), 1)).toEqual({ done: true, recommended: 0 });
    expect(placementStep([], 0)).toEqual({ done: true, recommended: null });
  });
});

describe('the saved result', () => {
  it('scores per level and level ids, never indexes', () => {
    const results = [...answers(0, 5), ...answers(1, 2)];
    expect(placementScores(results)).toEqual([{ level: 0, right: 5, asked: 5 }, { level: 1, right: 2, asked: 5 }]);
    const levels = [{ id: 'B' }, { id: 'I' }, { id: 'A' }, { id: 'E' }];
    const saved = placementResult({ results, levels, recommended: 1, chosen: 'I', now: new Date('2026-12-02T01:00:00Z') });
    expect(saved).toEqual({
      v: 1, levels: [{ id: 'B', right: 5, asked: 5 }, { id: 'I', right: 2, asked: 5 }],
      recommended: 'I', chosen: 'I', skipped: false, at: '2026-12-02T01:00:00.000Z',
    });
    expect(JSON.stringify(saved).length).toBeLessThan(2000);
  });
});
