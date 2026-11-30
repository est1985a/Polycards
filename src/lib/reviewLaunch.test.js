// Tests for the review launch rules (src/lib/reviewLaunch.js). Run with: npm test
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { launchMode, stackLevels, dealTransform, LAUNCH_FULL_MS, LAUNCH_SHORT_MS, STACK_CARD } from './reviewLaunch';

describe('launchMode', () => {
  it('plays only for SRS reviews that App asked for', () => {
    expect(launchMode({ isSrs: false, launch: 'full', reduceMotion: false })).toBe('none'); // drill
    expect(launchMode({ isSrs: true, launch: null, reduceMotion: false })).toBe('none');
    expect(launchMode({ isSrs: true, launch: 'full', reduceMotion: false })).toBe('full');
    expect(launchMode({ isSrs: true, launch: 'short', reduceMotion: false })).toBe('short');
  });
  it('reduce motion is a fade for both', () => {
    expect(launchMode({ isSrs: true, launch: 'full', reduceMotion: true })).toBe('fade');
    expect(launchMode({ isSrs: true, launch: 'short', reduceMotion: true })).toBe('fade');
  });
  it('stays short', () => {
    expect(LAUNCH_FULL_MS).toBeLessThanOrEqual(900);
    expect(LAUNCH_SHORT_MS).toBeLessThanOrEqual(400);
  });
});

describe('stackLevels', () => {
  it('follows the mix of levels, lowest at the bottom', () => {
    const levels = [...Array(14).fill(0), ...Array(6).fill(3)];
    expect(stackLevels(levels, 7)).toEqual([0, 0, 0, 0, 0, 3, 3]);
  });
  it('one layer per card when there are few cards', () => {
    expect(stackLevels([5, 1], 7)).toEqual([1, 5]);
  });
  it('keeps every level of an even spread', () => {
    expect(stackLevels([0, 1, 2, 3, 4, 5, 6], 7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
  it('ignores bad values and clamps to Lv0–Lv7', () => {
    expect(stackLevels([null, undefined, 9, -1], 7)).toEqual([0, 7]);
    expect(stackLevels([], 7)).toEqual([]);
  });
});

describe('dealTransform', () => {
  it('starts at the stack size, centered on the stack', () => {
    const to = { left: 100, top: 200, width: 440, height: 300 };
    const from = { x: 320, y: 350 }; // the card's own center
    expect(dealTransform(from, to)).toBe(`translate(0px, 0px) scale(${STACK_CARD.width / 440}, ${STACK_CARD.height / 300})`);
  });
  it('null without a measured card', () => {
    expect(dealTransform({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 0 })).toBe(null);
  });
});

describe('starting a review never runs a screen transition', () => {
  it('beginSession sets state directly (no navigate)', () => {
    const app = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8');
    const body = app.slice(app.indexOf('function beginSession('), app.indexOf('function startDeck('));
    expect(body).toContain('setView("study")');
    expect(body).not.toContain('navigate(');
  });
});
