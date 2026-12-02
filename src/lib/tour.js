// The spotlight tour of the dashboard (SpotlightTour.jsx): its steps and where the bubble goes.
// Pure except tourTarget(), which looks the element up on the page; tests in tour.test.js.
// Each step points at an element marked data-tour="<target>".

export const TOUR_STEPS = [
  { target: "review", text: "tour.review" },
  { target: "course", text: "tour.course" },
  { target: "cardSets", text: "tour.cardSets" },
  { target: "player", text: "tour.player" },
  { target: "training", text: "tour.training" },
  { target: "class", text: "tour.class", needsClass: true },
  { target: "about", text: "tour.about" },
];

// The one-step hint after the first review (a free gacha ticket).
export const GACHA_HINT_STEPS = [{ target: "gacha", text: "tour.gachaHint" }];

// The element a step points at, if it is on the page and has a size.
export function tourTarget(target) {
  if (typeof document === "undefined") return null;
  const el = document.querySelector(`[data-tour="${target}"]`);
  return el && el.getClientRects().length > 0 ? el : null;
}

// The steps for this student: クラス only when they are in a class.
export function tourSteps({ inClass = false } = {}) {
  return TOUR_STEPS.filter((s) => !s.needsClass || inClass);
}

// The first step from `from` on whose element is on the page (exists(target) says), or -1 when
// none is left. A missing element (e.g. no course card) is simply skipped.
export function nextAvailableStep(steps, from, exists) {
  for (let i = Math.max(0, from); i < steps.length; i++) {
    if (exists(steps[i].target)) return i;
  }
  return -1;
}

export const SPOT_PAD = 8; // space around the highlighted element
export const BUBBLE_GAP = 12; // between the cutout and the bubble
const EDGE = 12; // the bubble keeps this far from the screen edges

// The cutout: the element's box with a little room around it, kept on screen.
export function spotRect(rect, viewport, pad = SPOT_PAD) {
  const left = Math.max(0, rect.left - pad);
  const top = Math.max(0, rect.top - pad);
  const right = Math.min(viewport.width, rect.left + rect.width + pad);
  const bottom = Math.min(viewport.height, rect.top + rect.height + pad);
  return { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
}

// Where the bubble goes: below the cutout when it fits, else above, else (a very tall element)
// inside the bottom of the screen; centered on the element and kept inside the screen.
// → { top, left, side: 'below' | 'above' | 'inside' }.
export function bubblePlacement(spot, bubble, viewport) {
  const width = Math.min(bubble.width, viewport.width - EDGE * 2);
  const center = spot.left + spot.width / 2;
  const left = Math.round(Math.min(Math.max(EDGE, center - width / 2), viewport.width - EDGE - width));
  const below = spot.top + spot.height + BUBBLE_GAP;
  if (below + bubble.height <= viewport.height - EDGE) return { top: Math.round(below), left, side: "below" };
  const above = spot.top - BUBBLE_GAP - bubble.height;
  if (above >= EDGE) return { top: Math.round(above), left, side: "above" };
  return { top: Math.round(Math.max(EDGE, viewport.height - EDGE - bubble.height)), left, side: "inside" };
}
