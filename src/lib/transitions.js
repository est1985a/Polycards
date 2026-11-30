import { flushSync } from 'react-dom';
import { findCollection } from './library';
import { reduceMotionOn } from './settings';

// Screen transitions with the browser's View Transitions API (Safari / iPadOS 18+, Chrome 111+).
// navigate(kind, update) runs the state change inside document.startViewTransition, with
// <html data-nav="kind"> set while it runs, so the CSS in index.css ("Screen transitions") can pick
// the animation: 'tab-left' / 'tab-right' (crossfade + small slide), 'push' / 'pop' (iOS-style),
// 'fade' (plain crossfade, leaving a review), 'sheet-close' (a pop-up closing).
// Without the API, update() simply runs at once (the old instant behavior).
//
// Rules for callers:
// - window.scrollTo(0, 0) goes INSIDE update, so the old picture keeps its scroll position.
// - update runs a frame later. Code that sets more state after an await should first
//   `await navigate(...)`, so its result can't be overwritten by the later update.
// - A second navigate() while one is still running skips the first one to its end (its update
//   still runs), so fast double taps never queue up animations.

let running = null;

export function canTransition(doc = typeof document !== "undefined" ? document : undefined) {
  return typeof doc?.startViewTransition === "function";
}

// shared: optional { from, to, name }: CSS selectors of an element in the old screen and one in the
// new screen that morph into each other (e.g. a pack row's title → the word list's title). Named only
// for this transition, and not with reduce motion.
export function navigate(kind, update, { shared = null } = {}, doc = typeof document !== "undefined" ? document : undefined) {
  if (!canTransition(doc)) {
    update();
    return Promise.resolve();
  }
  const named = [];
  const name = (el) => {
    if (!el || !shared) return;
    el.style.viewTransitionName = shared.name;
    named.push(el);
  };
  const unname = () => { for (const el of named.splice(0)) el.style.viewTransitionName = ""; };
  if (shared && reduceMotionOn(doc.defaultView)) shared = null;
  if (running) {
    try { running.skipTransition(); } catch { /* already finished */ }
  }
  const root = doc.documentElement;
  let ran = false;
  const run = () => {
    if (ran) return;
    ran = true;
    flushSync(update);
    if (shared) {
      unname(); // the old element may still be on the page
      name(doc.querySelector(shared.to));
    }
  };
  let vt;
  try {
    root.setAttribute("data-nav", kind);
    if (shared) name(doc.querySelector(shared.from));
    vt = doc.startViewTransition(run);
  } catch (e) {
    console.warn(e);
    root.removeAttribute("data-nav");
    run();
    unname();
    return Promise.resolve();
  }
  running = vt;
  const done = () => {
    unname();
    if (running !== vt) return;
    running = null;
    root.removeAttribute("data-nav");
  };
  // A transition that can't run (e.g. two elements with the same name) still calls update; the
  // rejected promises are only logged here, never shown.
  vt.finished.then(done, done);
  vt.ready?.catch?.(() => {});
  return Promise.resolve(vt.updateCallbackDone).catch((e) => {
    console.warn(e);
    run(); // make sure the state change happened even if the update callback threw
  });
}

// A pop-up closing: only this pop-up's backdrop and panel get names (a pop-up opened inside another
// one must never share them), then the old picture fades / drops out while the page stays.
export function closeSheet(backdrop, onClose, doc = typeof document !== "undefined" ? document : undefined) {
  if (!canTransition(doc) || !backdrop) {
    onClose();
    return;
  }
  backdrop.style.viewTransitionName = "sheet-backdrop";
  const panel = backdrop.firstElementChild;
  if (panel) panel.style.viewTransitionName = "sheet-panel";
  navigate("sheet-close", onClose, {}, doc);
}

// Bottom tabs: slide toward the tab chosen (by its place in the tab bar).
export function tabDirection(tabs, from, to) {
  const a = tabs.findIndex((tab) => tab.id === from);
  const b = tabs.findIndex((tab) => tab.id === to);
  if (a < 0 || b < 0 || a === b) return null;
  return b > a ? "tab-right" : "tab-left";
}

// How deep a Word Packs screen is: deeper = push, shallower = pop.
const CARD_SETS_DEPTH = { hub: 0, tests: 1, textbooks: 1, collection: 2, units: 2, decks: 3 };
export function cardSetsDepth(path) {
  return CARD_SETS_DEPTH[path?.screen] ?? 0;
}

// How many parents a collection has (0 = top level).
export function collectionDepth(roots, id) {
  let depth = 0;
  let node = findCollection(roots, id);
  while (node?.parentId && depth < 10) {
    depth += 1;
    node = findCollection(roots, node.parentId);
  }
  return depth;
}

// Collections nest: a deeper collection is a push too (its parent chain is longer).
export function cardSetsMove(from, to, roots = null) {
  const depth = (p) => cardSetsDepth(p) + (p?.screen === "collection" ? collectionDepth(roots, p.collectionId) : 0);
  const a = depth(from);
  const b = depth(to);
  if (a === b) return null;
  return b > a ? "push" : "pop";
}

const TRAINING_DEPTH = { menu: 0, abc: 1, "games-choose": 1, letter: 2 };
export function trainingMove(from, to) {
  const a = TRAINING_DEPTH[from?.screen] ?? 0;
  const b = TRAINING_DEPTH[to?.screen] ?? 0;
  if (a === b) return null;
  return b > a ? "push" : "pop";
}
