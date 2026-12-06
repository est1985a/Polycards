// Tests for the level check's adaptive rules.
import { describe, it, expect } from 'vitest';
import { placementStep, placementScores, placementResult, placementToSave, PLACEMENT } from './placement';

const answers = (level, rights, total = 6) => Array.from({ length: total }, (_, i) => ({ level, correct: i < rights }));

describe('placementStep', () => {
  it('starts with question 1 of the first level', () => {
    expect(placementStep([])).toEqual({ done: false, level: 0, question: 0 });
    expect(placementStep(answers(0, 2, 3))).toEqual({ done: false, level: 0, question: 3 });
  });
  it('6 questions per level, pass with 5, at most 24', () => {
    expect(PLACEMENT).toEqual({ perLevel: 6, passAt: 5, maxQuestions: 24 });
  });
  it('5 or 6 right → the next level; fewer → stop and recommend this level', () => {
    expect(placementStep(answers(0, 5, 5))).toEqual({ done: false, level: 0, question: 5 });
    expect(placementStep(answers(0, 5))).toEqual({ done: false, level: 1, question: 0 });
    expect(placementStep(answers(0, 6))).toEqual({ done: false, level: 1, question: 0 });
    expect(placementStep(answers(0, 4))).toEqual({ done: true, recommended: 0 });
    expect(placementStep([...answers(0, 6), ...answers(1, 1)])).toEqual({ done: true, recommended: 1 });
    expect(placementStep([...answers(0, 6), ...answers(1, 5), ...answers(2, 4)])).toEqual({ done: true, recommended: 2 });
  });
  it('every level passed → the last level (Expert), after at most 24 questions', () => {
    const all = [...answers(0, 6), ...answers(1, 5), ...answers(2, 6), ...answers(3, 5)];
    expect(all).toHaveLength(24);
    expect(placementStep(all)).toEqual({ done: true, recommended: 3 });
  });
  it('わからない counts as wrong (it is just a wrong answer)', () => {
    const results = [true, true, true, true, true, false].map((correct) => ({ level: 0, correct }));
    expect(placementStep(results)).toEqual({ done: false, level: 1, question: 0 });
    const twoMissed = [true, true, true, true, false, false].map((correct) => ({ level: 0, correct }));
    expect(placementStep(twoMissed)).toEqual({ done: true, recommended: 0 });
  });
  it('fewer levels', () => {
    expect(placementStep(answers(0, 6), 1)).toEqual({ done: true, recommended: 0 });
    expect(placementStep([], 0)).toEqual({ done: true, recommended: null });
  });
});

describe('the saved result', () => {
  it('scores per level and level ids, never indexes', () => {
    const results = [...answers(0, 6), ...answers(1, 2)];
    expect(placementScores(results)).toEqual([{ level: 0, right: 6, asked: 6 }, { level: 1, right: 2, asked: 6 }]);
    const levels = [{ id: 'B' }, { id: 'I' }, { id: 'A' }, { id: 'E' }];
    const saved = placementResult({ results, levels, recommended: 1, chosen: 'I', now: new Date('2026-12-02T01:00:00Z') });
    expect(saved).toEqual({
      v: 1, levels: [{ id: 'B', right: 6, asked: 6 }, { id: 'I', right: 2, asked: 6 }],
      recommended: 'I', chosen: 'I', skipped: false, at: '2026-12-02T01:00:00.000Z',
    });
    expect(JSON.stringify(saved).length).toBeLessThan(2000);
  });
});

describe('placementToSave (each save moves the student to the other form A / B)', () => {
  const build = () => ({ v: 1 });
  it('saves a finished check once', () => {
    expect(placementToSave({ finished: true, alreadySaved: false }, build)).toEqual({ v: 1 });
    expect(placementToSave({ finished: true, alreadySaved: true }, build)).toBeNull();
  });
  it('never saves a check that was not finished (a level picked by hand, × part-way)', () => {
    expect(placementToSave({ finished: false, alreadySaved: false }, build)).toBeNull();
  });
});
