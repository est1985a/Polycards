// Review launch ("deal-in"): the short animation when a My Deck review starts (ReviewLaunch.jsx).
// Pure rules here, so they can be tested without a browser.
//
// 'full'  (a review first started): the stack shuffles, the top card is dealt onto the real card,
//          the Polyavatar cheers and the card count shows. LAUNCH_FULL_MS in all.
// 'short' (続けて復習する): only the top card is dealt into place, LAUNCH_SHORT_MS.
// Reduce motion: no deal at all, the review fades in over LAUNCH_FADE_MS (CSS .review-launch-fade).

export const LAUNCH_FULL_MS = 880;
export const LAUNCH_SHORT_MS = 350;
export const LAUNCH_FADE_MS = 150;

// The steps of the full launch (ms from the start).
export const FULL_STEPS = {
  stackIn: 150,     // 0 – 150: the stack appears
  shuffleEnd: 500,  // 150 – 500: riffle / bridge shuffle (the stack settles before the deal)
  cameoOut: 620,    // the Polyavatar starts to leave
  deal: 520,        // 520 – LAUNCH_FULL_MS: the top card flies onto the real card
};

export const STACK_LAYERS = 7; // card layers drawn in the stack (the top one is dealt)
export const STACK_CARD = { width: 110, height: 150 }; // a stack card's size (px)
export const LAYER_OFFSET = 3; // each lower layer sits this much lower, so its edge shows

// What to play: 'full' | 'short' | 'fade' | 'none'. launch: App's choice ('full' / 'short' / null).
export function launchMode({ isSrs, launch, reduceMotion }) {
  if (!isSrs || !launch) return "none";
  if (reduceMotion) return "fade";
  return launch === "short" ? "short" : "full";
}

// The level of each stack layer, bottom first, in proportion to the session's levels (lowest level
// at the bottom). E.g. 14 cards at Lv0 and 6 at Lv3 over 7 layers → five Lv0 layers, two Lv3 layers.
export function stackLevels(levels, layers = STACK_LAYERS) {
  const list = (levels || []).filter((n) => Number.isFinite(n)).map((n) => Math.max(0, Math.min(7, n)));
  if (list.length === 0 || layers <= 0) return [];
  const sorted = [...list].sort((a, b) => a - b);
  const count = Math.min(layers, sorted.length);
  const out = [];
  for (let i = 0; i < count; i++) {
    // The middle of each equal slice of the sorted list.
    out.push(sorted[Math.min(sorted.length - 1, Math.floor(((i + 0.5) * sorted.length) / count))]);
  }
  return out;
}

// The flying card is drawn at the real card's size and position (to), so it lands pixel-exact.
// Its start transform puts it at the stack card's size, centered on `from` (a { x, y } center).
export function dealTransform(from, to, card = STACK_CARD) {
  if (!to || !to.width || !to.height) return null;
  const sx = card.width / to.width;
  const sy = card.height / to.height;
  const dx = from.x - (to.left + to.width / 2);
  const dy = from.y - (to.top + to.height / 2);
  return `translate(${round(dx)}px, ${round(dy)}px) scale(${round(sx, 4)}, ${round(sy, 4)})`;
}

function round(n, places = 2) {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}
