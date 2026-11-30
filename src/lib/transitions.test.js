import { describe, it, expect, vi } from 'vitest';
import { navigate, closeSheet, canTransition, tabDirection, cardSetsDepth, cardSetsMove, collectionDepth, trainingMove } from './transitions';

// A stand-in for document with startViewTransition: the update runs a tick later, like the browser.
function fakeDoc({ throws = false } = {}) {
  const attrs = {};
  const transitions = [];
  const doc = {
    documentElement: {
      setAttribute: (k, v) => { attrs[k] = v; },
      removeAttribute: (k) => { delete attrs[k]; },
    },
    startViewTransition(update) {
      if (throws) throw new Error('nope');
      let finish;
      const finished = new Promise((r) => { finish = r; });
      const vt = {
        skipped: false,
        updateCallbackDone: Promise.resolve().then(() => update()),
        finished,
        ready: Promise.resolve(),
        skipTransition() { vt.skipped = true; finish(); },
        end: () => finish(),
      };
      transitions.push(vt);
      return vt;
    },
  };
  return { doc, attrs, transitions };
}

describe('navigate', () => {
  it('runs the update at once without View Transitions', async () => {
    const update = vi.fn();
    await navigate('push', update, {}, {});
    expect(update).toHaveBeenCalledTimes(1);
    expect(canTransition({})).toBe(false);
    expect(canTransition(undefined)).toBe(false);
  });

  it('runs the update once inside a transition and marks <html> while it runs', async () => {
    const { doc, attrs, transitions } = fakeDoc();
    const update = vi.fn();
    const done = navigate('tab-right', update, {}, doc);
    expect(attrs['data-nav']).toBe('tab-right');
    expect(update).not.toHaveBeenCalled(); // a frame later, like the browser
    await done;
    expect(update).toHaveBeenCalledTimes(1);
    transitions[0].end();
    await transitions[0].finished;
    await Promise.resolve();
    expect(attrs).not.toHaveProperty('data-nav');
  });

  it('a second tap skips the running transition (both updates still run)', async () => {
    const { doc, attrs, transitions } = fakeDoc();
    const first = vi.fn();
    const second = vi.fn();
    const a = navigate('push', first, {}, doc);
    const b = navigate('pop', second, {}, doc);
    expect(transitions[0].skipped).toBe(true);
    await Promise.all([a, b]);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(attrs['data-nav']).toBe('pop'); // the skipped one doesn't clear the new mark
  });

  it('still updates when the browser refuses to start a transition', async () => {
    const { doc, attrs } = fakeDoc({ throws: true });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const update = vi.fn();
    await navigate('push', update, {}, doc);
    expect(update).toHaveBeenCalledTimes(1);
    expect(attrs).not.toHaveProperty('data-nav');
    warn.mockRestore();
  });
});

describe('closeSheet', () => {
  it('closes at once without View Transitions', () => {
    const onClose = vi.fn();
    closeSheet({ style: {}, firstElementChild: null }, onClose, {});
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('names only this pop-up, then closes inside a transition', async () => {
    const { doc, attrs } = fakeDoc();
    const panel = { style: {} };
    const backdrop = { style: {}, firstElementChild: panel };
    const onClose = vi.fn();
    closeSheet(backdrop, onClose, doc);
    expect(backdrop.style.viewTransitionName).toBe('sheet-backdrop');
    expect(panel.style.viewTransitionName).toBe('sheet-panel');
    expect(attrs['data-nav']).toBe('sheet-close');
    await Promise.resolve();
    await Promise.resolve();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('directions', () => {
  const tabs = [{ id: 'myCards' }, { id: 'cardSets' }, { id: 'training' }, { id: 'class' }];

  it('tabs slide toward the tab chosen', () => {
    expect(tabDirection(tabs, 'myCards', 'class')).toBe('tab-right');
    expect(tabDirection(tabs, 'training', 'cardSets')).toBe('tab-left');
    expect(tabDirection(tabs, 'class', 'class')).toBe(null);
    expect(tabDirection(tabs, 'myCards', 'teacher')).toBe(null);
  });

  it('Word Packs: deeper is a push, shallower a pop, the same depth nothing', () => {
    expect(cardSetsDepth({ screen: 'hub' })).toBe(0);
    expect(cardSetsDepth({ screen: 'decks' })).toBe(3);
    expect(cardSetsMove({ screen: 'hub' }, { screen: 'textbooks' })).toBe('push');
    expect(cardSetsMove({ screen: 'decks' }, { screen: 'units' })).toBe('pop');
    expect(cardSetsMove({ screen: 'textbooks', level: 'JHS' }, { screen: 'textbooks', level: 'HS' })).toBe(null);
  });

  it('nested collections count their parents', () => {
    const roots = [{ id: 'a', parentId: null, children: [{ id: 'b', parentId: 'a', children: [{ id: 'c', parentId: 'b', children: [] }] }] }];
    expect(collectionDepth(roots, 'a')).toBe(0);
    expect(collectionDepth(roots, 'c')).toBe(2);
    expect(cardSetsMove({ screen: 'collection', collectionId: 'a' }, { screen: 'collection', collectionId: 'b' }, roots)).toBe('push');
    expect(cardSetsMove({ screen: 'collection', collectionId: 'c' }, { screen: 'collection', collectionId: 'b' }, roots)).toBe('pop');
    expect(cardSetsMove({ screen: 'collection', collectionId: 'a' }, { screen: 'tests' }, roots)).toBe('pop');
  });

  it('Training: menu → ABC → letter and back', () => {
    expect(trainingMove({ screen: 'menu' }, { screen: 'abc' })).toBe('push');
    expect(trainingMove({ screen: 'abc' }, { screen: 'letter' })).toBe('push');
    expect(trainingMove({ screen: 'letter' }, { screen: 'menu' })).toBe('pop');
    expect(trainingMove({ screen: 'letter', letter: 'a' }, { screen: 'letter', letter: 'b' })).toBe(null);
  });
});
