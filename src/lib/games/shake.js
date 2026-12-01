import { reduceMotionOn } from '../settings';

// A short shake for a wrong typed answer. A Web Animation, so the box is never re-created (that
// would close the iPad keyboard). Nothing with reduce motion.
export function shakeElement(el) {
  if (!el || reduceMotionOn()) return;
  el.animate?.([
    { transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" },
    { transform: "translateX(-5px)" }, { transform: "translateX(0)" },
  ], { duration: 350, easing: "ease-in-out" });
}
