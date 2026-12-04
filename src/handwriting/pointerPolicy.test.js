// Tests for who may write in a letter box, the device's "pen seen" flag and the tap-to-select rule.
// Run with: npm test
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  PEN_SEEN_KEY, canDrawWith, clearPenSeen, isSelectTap, loadPenSeen, markPenSeen,
  onPenStart, penStarted, resetPenSeenForTests,
} from './pointerPolicy.js';

function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

const throwing = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
  removeItem: () => { throw new Error('blocked'); },
};

describe('canDrawWith', () => {
  it('lets a pen write, always', () => {
    expect(canDrawWith({ pointerType: 'pen', penSeen: false })).toEqual({ draw: true, reason: 'pen' });
    expect(canDrawWith({ pointerType: 'pen', penSeen: true }).draw).toBe(true);
  });

  it('lets a mouse write, even after a pen was seen', () => {
    expect(canDrawWith({ pointerType: 'mouse', penSeen: false }).draw).toBe(true);
    expect(canDrawWith({ pointerType: 'mouse', penSeen: true })).toEqual({ draw: true, reason: 'mouse draws (a mouse is never a palm)' });
  });

  it('lets a finger write until a pen has been seen, then it only selects', () => {
    expect(canDrawWith({ pointerType: 'touch', penSeen: false })).toEqual({ draw: true, reason: 'touch draws: no pen seen yet' });
    expect(canDrawWith({ pointerType: 'touch', penSeen: true })).toEqual({ draw: false, reason: 'pen seen on this device: touch selects' });
  });

  it('treats an unknown pointer like a finger', () => {
    expect(canDrawWith({ pointerType: '', penSeen: false }).draw).toBe(true);
    expect(canDrawWith({ pointerType: undefined, penSeen: true }).draw).toBe(false);
  });

  it('lets anything write with allowAnyPointer (test page)', () => {
    expect(canDrawWith({ pointerType: 'touch', penSeen: true, allowAnyPointer: true }))
      .toEqual({ draw: true, reason: 'any pointer allowed (test page)' });
  });
});

describe('pen seen flag', () => {
  beforeEach(() => resetPenSeenForTests());
  afterEach(() => {
    vi.unstubAllGlobals();
    resetPenSeenForTests();
  });

  it('starts off and reads "1" from storage', () => {
    vi.stubGlobal('localStorage', fakeStorage());
    expect(loadPenSeen()).toBe(false);
    resetPenSeenForTests();
    vi.stubGlobal('localStorage', fakeStorage({ [PEN_SEEN_KEY]: '1' }));
    expect(loadPenSeen()).toBe(true);
  });

  it('uses the polycards. storage key', () => {
    expect(PEN_SEEN_KEY).toBe('polycards.penSeen');
  });

  it('is saved by markPenSeen and seen at once', () => {
    const store = fakeStorage();
    vi.stubGlobal('localStorage', store);
    expect(loadPenSeen()).toBe(false);
    markPenSeen();
    expect(loadPenSeen()).toBe(true);
    expect(store.data[PEN_SEEN_KEY]).toBe('1');
  });

  it('is removed by clearPenSeen (Settings: let fingers write again)', () => {
    const store = fakeStorage({ [PEN_SEEN_KEY]: '1' });
    vi.stubGlobal('localStorage', store);
    expect(loadPenSeen()).toBe(true);
    clearPenSeen();
    expect(loadPenSeen()).toBe(false);
    expect(PEN_SEEN_KEY in store.data).toBe(false);
  });

  it('still works for the visit when storage throws', () => {
    vi.stubGlobal('localStorage', throwing);
    expect(loadPenSeen()).toBe(false);
    expect(() => markPenSeen()).not.toThrow();
    expect(loadPenSeen()).toBe(true);
    expect(() => clearPenSeen()).not.toThrow();
    expect(loadPenSeen()).toBe(false);
  });
});

describe('isSelectTap', () => {
  const dot = [{ x: 10, y: 10 }];
  const wiggle = [{ x: 10, y: 10 }, { x: 12, y: 11 }, { x: 13, y: 13 }];
  const line = [{ x: 10, y: 10 }, { x: 10, y: 20 }, { x: 10, y: 30 }];

  it('a finger or mouse tap on a box that is not selected only selects it', () => {
    expect(isSelectTap({ pointerType: 'touch', wasSelected: false, stroke: dot })).toBe(true);
    expect(isSelectTap({ pointerType: 'mouse', wasSelected: false, stroke: wiggle })).toBe(true);
  });

  it('a tap on the selected box draws (i / j dots)', () => {
    expect(isSelectTap({ pointerType: 'touch', wasSelected: true, stroke: dot })).toBe(false);
  });

  it('a real stroke always draws', () => {
    expect(isSelectTap({ pointerType: 'touch', wasSelected: false, stroke: line })).toBe(false);
    const many = Array.from({ length: 6 }, () => ({ x: 10, y: 10 }));
    expect(isSelectTap({ pointerType: 'touch', wasSelected: false, stroke: many })).toBe(false);
  });

  it('a pen always draws', () => {
    expect(isSelectTap({ pointerType: 'pen', wasSelected: false, stroke: dot })).toBe(false);
  });

  it('an empty stroke is not a tap', () => {
    expect(isSelectTap({ pointerType: 'touch', wasSelected: false, stroke: [] })).toBe(false);
  });
});

describe('pen start drops touch strokes in other boxes', () => {
  it('calls every other box, not the one the pen is in, until unregistered', () => {
    const a = vi.fn(), b = vi.fn();
    const stopA = onPenStart(a);
    const stopB = onPenStart(b);
    penStarted(b);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
    stopA();
    penStarted(null);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    stopB();
  });
});
