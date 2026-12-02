// Tests for the tour's steps and the bubble's place.
import { describe, it, expect } from 'vitest';
import { tourSteps, nextAvailableStep, spotRect, bubblePlacement, TOUR_STEPS, GACHA_HINT_STEPS } from './tour';

describe('tourSteps', () => {
  it('the seven steps in order, クラス only for students in a class', () => {
    expect(tourSteps({ inClass: true }).map((s) => s.target)).toEqual(['review', 'course', 'cardSets', 'player', 'training', 'class', 'about']);
    expect(tourSteps({ inClass: false }).map((s) => s.target)).toEqual(['review', 'course', 'cardSets', 'player', 'training', 'about']);
  });
  it('the gacha hint is one step on the gacha button', () => {
    expect(GACHA_HINT_STEPS).toEqual([{ target: 'gacha', text: 'tour.gachaHint' }]);
  });
});

describe('nextAvailableStep', () => {
  const on = (...targets) => (target) => targets.includes(target);
  it('skips steps whose element is missing', () => {
    expect(nextAvailableStep(TOUR_STEPS, 0, on('review', 'cardSets'))).toBe(0);
    expect(nextAvailableStep(TOUR_STEPS, 1, on('review', 'cardSets'))).toBe(2); // no course card
    expect(nextAvailableStep(TOUR_STEPS, 3, on('review', 'cardSets'))).toBe(-1); // nothing left: done
  });
  it('nothing on the page at all', () => {
    expect(nextAvailableStep(TOUR_STEPS, 0, () => false)).toBe(-1);
  });
});

describe('the cutout and the bubble', () => {
  const vp = { width: 390, height: 844 };
  it('the cutout has room around the element and stays on screen', () => {
    expect(spotRect({ left: 16, top: 100, width: 358, height: 64 }, vp)).toEqual({ left: 8, top: 92, width: 374, height: 80 });
    expect(spotRect({ left: 0, top: 790, width: 98, height: 54 }, vp)).toEqual({ left: 0, top: 782, width: 106, height: 62 });
  });
  it('below the element when it fits, else above, kept inside the screen', () => {
    const bubble = { width: 340, height: 140 };
    expect(bubblePlacement({ left: 8, top: 92, width: 374, height: 80 }, bubble, vp)).toEqual({ top: 184, left: 25, side: 'below' });
    // a tab at the bottom: above it, pushed in from the left edge
    expect(bubblePlacement({ left: 0, top: 772, width: 98, height: 72 }, bubble, vp)).toEqual({ top: 620, left: 12, side: 'above' });
  });
  it('a very tall element: inside the bottom of the screen', () => {
    expect(bubblePlacement({ left: 0, top: 40, width: 390, height: 780 }, { width: 340, height: 140 }, vp).side).toBe('inside');
  });
});
