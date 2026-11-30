import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { colors, fontDisplay, fontBody, mix } from '../styles/theme';
import LogoMark from './LogoMark';
import AvatarPicture from './AvatarPicture';
import { t } from '../i18n';
import {
  LAUNCH_FULL_MS, LAUNCH_SHORT_MS, FULL_STEPS, STACK_CARD, LAYER_OFFSET, stackLevels, dealTransform,
} from '../lib/reviewLaunch';

// The review's deal-in (src/lib/reviewLaunch.js has the rules and timings).
// mode 'full': the stack of this session's cards (edges in their level colors) appears with the
// card count, gets a quick riffle / bridge shuffle, the Polyavatar cheers from the left edge, and the
// top card is dealt onto the real first card. mode 'short' (続けて復習する): only the deal.
// The flying card is drawn at the real card's size and place (rect: StudySession measures the card) and
// scaled down to the stack, so it lands exactly on it, looking like the real front (surface + line
// border, radius 24). StudySession keeps the real card hidden until onDone, then shows it in the
// same render that removes this overlay: never two cards, and the flip itself is untouched.
// Transform / opacity only, with the Web Animations API (one timeline: offsets are fractions of it).
// A click anywhere skips (click, not pointerdown, so the finger-up can't land on the card below);
// onDone(true) then, so StudySession can show the card inside the tap (iOS opens the keyboard only then).
// No animate() (tests, very old browsers): onDone at once. aria-hidden: StudySession has the
// status line for screen readers.
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

export default function ReviewLaunch({ mode = "full", rect = null, levels = [], avatar = null, onDone }) {
  const full = mode === "full";
  const total = full ? LAUNCH_FULL_MS : LAUNCH_SHORT_MS;
  const doneRef = useRef(false);
  const animsRef = useRef([]);
  const stackRef = useRef(null);
  const layerRefs = useRef([]);
  const flyRef = useRef(null);
  const flyBackRef = useRef(null);
  const countRef = useRef(null);
  const cameoRef = useRef(null);

  const layerLevels = stackLevels(levels, full ? undefined : 3);
  const shownAvatar = full ? avatar : null;

  const finish = (fromTap = false) => {
    if (doneRef.current) return;
    doneRef.current = true;
    for (const a of animsRef.current) {
      try { a.cancel(); } catch { /* already gone */ }
    }
    animsRef.current = [];
    onDone?.(fromTap);
  };

  useLayoutEffect(() => {
    const fly = flyRef.current;
    if (!rect || !fly || typeof fly.animate !== "function") {
      finish();
      return undefined;
    }
    const at = (ms) => Math.min(1, Math.max(0, ms / total));
    const run = (el, frames) => {
      if (!el) return null;
      const a = el.animate(frames, { duration: total, fill: "both" });
      animsRef.current.push(a);
      return a;
    };
    const deal = full ? FULL_STEPS.deal : 60;
    // From the top layer of the stack (each layer above sits LAYER_OFFSET higher).
    const center = stackCenter(rect);
    const start = dealTransform({ x: center.x, y: center.y - Math.max(0, layerLevels.length - 1) * LAYER_OFFSET }, rect);

    // The stack appears (full: grows in; short: already there).
    run(stackRef.current, full
      ? [{ opacity: 0, transform: "scale(0.85)", easing: EASE }, { opacity: 1, transform: "scale(1)", offset: at(FULL_STEPS.stackIn) }, { opacity: 1, transform: "scale(1)", offset: at(deal + 80) }, { opacity: 0, transform: "scale(1)" }]
      : [{ opacity: 1 }, { opacity: 1, offset: at(deal + 60) }, { opacity: 0 }]);

    // Riffle / bridge: halves split left and right, lift in a small arc and drop back in turn.
    const layers = layerRefs.current.filter(Boolean);
    layers.forEach((el, i) => {
      const top = i === layers.length - 1;
      const base = `translateY(${-(i * LAYER_OFFSET)}px)`;
      const hideTop = top ? [{ opacity: 1, offset: at(deal) - 0.001 }, { opacity: 0, offset: at(deal) }] : [];
      if (!full) {
        run(el, [{ transform: base, opacity: 1 }, ...hideTop.map((f) => ({ ...f, transform: base })), { transform: base, opacity: top ? 0 : 1 }]);
        return;
      }
      const side = i % 2 === 0 ? -1 : 1;
      const split = `${base} translateX(${side * 46}px) rotate(${side * 8}deg)`;
      const lifted = `${base} translateX(${side * 24}px) translateY(-14px) rotate(${side * 4}deg)`;
      const s = FULL_STEPS.stackIn;
      const e = FULL_STEPS.shuffleEnd;
      const back = Math.min(e - 30, s + 200 + i * 22);
      run(el, [
        { transform: base, opacity: 1 },
        { transform: base, opacity: 1, offset: at(s), easing: EASE },
        { transform: split, opacity: 1, offset: at(s + 130), easing: EASE },
        { transform: lifted, opacity: 1, offset: at(back), easing: "ease-in" },
        { transform: base, opacity: 1, offset: at(e) },
        ...hideTop.map((f) => ({ ...f, transform: base })),
        { transform: base, opacity: top ? 0 : 1 },
      ]);
    });

    // The top card flies onto the real card, its back fading into the real front's look.
    const flying = run(fly, [
      { opacity: 0, transform: start },
      { opacity: 0, transform: start, offset: at(deal) - 0.001 },
      { opacity: 1, transform: start, offset: at(deal), easing: EASE },
      { opacity: 1, transform: "none" },
    ]);
    run(flyBackRef.current, [
      { opacity: 1 }, { opacity: 1, offset: at(deal + (total - deal) * 0.2) }, { opacity: 0, offset: at(total - 40) }, { opacity: 0 },
    ]);

    if (full) {
      run(countRef.current, [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none", offset: at(FULL_STEPS.stackIn) },
        { opacity: 1, transform: "none", offset: at(deal) },
        { opacity: 0, transform: "translateY(-6px)", offset: at(deal + 120) },
        { opacity: 0, transform: "translateY(-6px)" },
      ]);
      run(cameoRef.current, [
        { opacity: 0, transform: "translateX(-130%)", easing: EASE },
        { opacity: 1, transform: "none", offset: at(200) },
        { opacity: 1, transform: "none", offset: at(FULL_STEPS.cameoOut), easing: "ease-in" },
        { opacity: 0, transform: "translateX(-130%)", offset: at(total - 60) },
        { opacity: 0, transform: "translateX(-130%)" },
      ]);
    }

    flying?.finished.then(finish, () => {});
    return () => { for (const a of animsRef.current) { try { a.cancel(); } catch { /* gone */ } } };
    // Runs once: the launch plays a single time per session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!rect || typeof document === "undefined") return null;
  const center = stackCenter(rect);
  const cardBack = {
    position: "absolute", inset: 0, borderRadius: "inherit",
    background: `linear-gradient(135deg, ${mix(colors.accent, colors.surface2, 34)}, ${mix(colors.gold, colors.surface2, 22)})`,
    display: "flex", alignItems: "center", justifyContent: "center",
  };

  return createPortal(
    <div
      className="review-launch"
      data-no-press=""
      data-report-ui=""
      aria-hidden="true"
      onClick={() => finish(true)}
      style={{ position: "fixed", inset: 0, zIndex: 26, cursor: "pointer", overflow: "hidden", touchAction: "manipulation" }}
    >
      {/* The stack, centered a little below the middle of the real card. */}
      <div ref={stackRef} style={{ position: "absolute", left: center.x, top: center.y, width: 0, height: 0, opacity: full ? 0 : 1 }}>
        {layerLevels.map((level, i) => (
          <div
            key={i}
            ref={(el) => { layerRefs.current[i] = el; }}
            style={{
              position: "absolute", left: -STACK_CARD.width / 2, top: -STACK_CARD.height / 2,
              width: STACK_CARD.width, height: STACK_CARD.height, boxSizing: "border-box", borderRadius: 14,
              border: `3px solid ${colors.level(level)}`, background: colors.surface2, overflow: "hidden",
              transform: `translateY(${-(i * LAYER_OFFSET)}px)`,
              boxShadow: `0 2px 6px ${mix(colors.bg, "transparent", 60)}`,
            }}
          >
            <div style={cardBack}><LogoMark height={26} /></div>
          </div>
        ))}
        {full && (
          <div
            ref={countRef}
            style={{
              position: "absolute", left: -80, width: 160, top: -STACK_CARD.height / 2 - 52, textAlign: "center", opacity: 0,
              fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.gold,
            }}
          >
            {t("review.launchCount", { n: levels.length, count: levels.length })}
          </div>
        )}
      </div>

      {/* The dealt card: at the real card's size and place, scaled down to the stack by the animation. */}
      <div
        ref={flyRef}
        style={{
          position: "absolute", left: rect.left, top: rect.top, width: rect.width, height: rect.height,
          boxSizing: "border-box", borderRadius: 24, background: colors.surface, border: `2px solid ${colors.line}`,
          opacity: 0, transformOrigin: "50% 50%", overflow: "hidden",
        }}
      >
        <div ref={flyBackRef} style={cardBack}><LogoMark height={40} /></div>
      </div>

      {shownAvatar && (
        <div
          ref={cameoRef}
          style={{
            position: "absolute", left: 12, top: cameoTop(rect, center),
            display: "flex", alignItems: "center", gap: 8, opacity: 0,
          }}
        >
          <AvatarPicture avatar={shownAvatar} size={72} sparkles={false} />
          <div
            style={{
              position: "relative", padding: "8px 14px", borderRadius: 16, background: colors.surface,
              border: `2px solid ${colors.accent}`, color: colors.text, fontFamily: fontBody, fontWeight: 700, fontSize: 16,
              whiteSpace: "nowrap",
            }}
          >
            {t("review.launchCheer")}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

// The Polyavatar: beside the stack when there is room (wide screens), else just under the card, where
// the (still hidden) answer buttons will be, so it never covers the stack on a phone.
const CAMEO_WIDTH = 240;
function cameoTop(rect, center) {
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const beside = center.x - STACK_CARD.width / 2 - 60 > CAMEO_WIDTH + 12;
  const top = beside ? center.y - 48 : rect.top + rect.height + 12;
  return Math.max(12, Math.min(top, vh - 96));
}

// The stack sits on the real card's center, a little lower (so the deal visibly lifts it).
function stackCenter(rect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 + Math.min(40, rect.height * 0.12) };
}
