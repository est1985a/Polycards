import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { colors, mix, btnPrimary, btnGhost, tintLight, tintDark } from '../styles/theme';
import { nextAvailableStep, spotRect, bubblePlacement, tourTarget } from '../lib/tour';
import { t } from '../i18n';

const BUBBLE_WIDTH = 340;

// The bubble: the step's text, the dots, スキップ and 次へ (はじめよう！ on the last step; one
// step only = a single finishLabel button). Without the portal, so tests can render it.
export function TourBubble({ text, index, total, onNext, onSkip, finishLabel, nextRef = null, style = null }) {
  const last = index === total - 1;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("tour.label")}
      aria-describedby="tour-text"
      style={{
        position: "absolute", boxSizing: "border-box", display: "grid", gap: 12, padding: 16, borderRadius: 18,
        background: colors.surface, color: colors.text, border: `2px solid ${colors.accent}`,
        boxShadow: `0 8px 28px ${mix(colors.bg, "transparent", 70)}`, textAlign: "left", ...style,
      }}
    >
      <p id="tour-text" aria-live="polite" style={{ margin: 0, fontSize: 16, lineHeight: 1.6, fontWeight: 700 }}>{text}</p>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {total > 1 ? (
          <span role="img" aria-label={t("tour.stepOf", { n: index + 1, total })} style={{ display: "flex", gap: 6 }}>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} style={{ width: 8, height: 8, borderRadius: 999, background: i === index ? colors.accent : colors.line }} />
            ))}
          </span>
        ) : <span />}
        <span style={{ display: "flex", gap: 8 }}>
          {total > 1 && !last && (
            <button onClick={onSkip} style={{ ...btnGhost, minHeight: 44, padding: "0 14px", borderRadius: 999 }}>{t("tour.skip")}</button>
          )}
          <button ref={nextRef} onClick={onNext} style={{ ...btnPrimary, minHeight: 44, padding: "0 18px", borderRadius: 999, fontWeight: 700 }}>
            {total === 1 ? finishLabel ?? t("tour.ok") : last ? t("tour.finish") : t("tour.next")}
          </button>
        </span>
      </div>
    </div>
  );
}

// Dims the screen, cuts out the element of each step (a rounded box from getBoundingClientRect,
// kept in place on resize / rotation / scroll) and shows one bubble next to it. Steps whose element
// is missing are skipped. Escape = スキップ. Focus goes into the bubble and back afterwards.
// The page under it can't be tapped while it runs. No animation (so nothing to switch off for
// カードの動きを減らす). onDone(finished: boolean) when the last step is done or it is skipped.
export default function SpotlightTour({ steps, onDone, finishLabel = null }) {
  const [index, setIndex] = useState(() => nextAvailableStep(steps, 0, (target) => !!tourTarget(target)));
  const [spot, setSpot] = useState(null);
  const [size, setSize] = useState({ width: BUBBLE_WIDTH, height: 140 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const bubbleRef = useRef(null);
  const nextRef = useRef(null);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; });

  const step = index >= 0 ? steps[index] : null;

  // Nothing to show at all: done straight away.
  useEffect(() => {
    if (index >= 0) return undefined;
    const frame = requestAnimationFrame(() => doneRef.current(false));
    return () => cancelAnimationFrame(frame);
  }, [index]);

  // Bring the element into view, then keep the cutout on it (resize, rotation, scroll, keyboard).
  useEffect(() => {
    if (!step) return undefined;
    const first = tourTarget(step.target);
    first?.scrollIntoView({ block: "center", inline: "nearest" });
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = tourTarget(step.target);
        const vv = window.visualViewport;
        const vp = { width: vv?.width ?? window.innerWidth, height: vv?.height ?? window.innerHeight };
        setViewport(vp);
        if (el) setSpot(spotRect(el.getBoundingClientRect(), vp));
      });
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    window.addEventListener("scroll", measure, true);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      window.removeEventListener("orientationchange", measure);
      window.removeEventListener("scroll", measure, true);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [step]);

  // The bubble's real size (its text wraps differently per step and screen).
  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el) return undefined;
    const frame = requestAnimationFrame(() => {
      const next = { width: el.offsetWidth, height: el.offsetHeight };
      setSize((old) => (old.width === next.width && old.height === next.height ? old : next));
    });
    return () => cancelAnimationFrame(frame);
  });

  // Focus into the bubble on every step; back to where it was at the end.
  useEffect(() => {
    if (spot) nextRef.current?.focus({ preventScroll: true });
  }, [index, spot]);
  useEffect(() => {
    const opener = document.activeElement;
    return () => { if (opener && document.contains(opener)) opener.focus?.({ preventScroll: true }); };
  }, []);

  const next = () => {
    const at = nextAvailableStep(steps, index + 1, (target) => !!tourTarget(target));
    if (at < 0) onDone(true);
    else { setSpot(null); setIndex(at); }
  };
  const skip = () => onDone(false);

  // Escape = スキップ; Tab stays inside the bubble.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") { e.preventDefault(); doneRef.current(false); return; }
      if (e.key !== "Tab" || !bubbleRef.current) return;
      const buttons = [...bubbleRef.current.querySelectorAll("button")];
      if (buttons.length === 0) return;
      const at = buttons.indexOf(document.activeElement);
      e.preventDefault();
      buttons[(at + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  if (!step || typeof document === "undefined") return null;
  const width = Math.min(BUBBLE_WIDTH, Math.max(0, (viewport.width || BUBBLE_WIDTH + 24) - 24));
  const place = spot ? bubblePlacement(spot, { width, height: size.height }, viewport) : null;
  const shade = mix(colors.bg, "transparent", 80);

  return createPortal(
    <div data-report-ui="" data-no-press="" style={{ position: "fixed", inset: 0, zIndex: 45 }}>
      <svg aria-hidden="true" width="100%" height="100%" style={{ position: "absolute", inset: 0, display: "block" }}>
        <defs>
          <mask id="tour-cutout">
            <rect x="0" y="0" width="100%" height="100%" fill={tintLight} />
            {spot && <rect x={spot.left} y={spot.top} width={spot.width} height={spot.height} rx="16" fill={tintDark} />}
          </mask>
        </defs>
        <rect x="0" y="0" width="100%" height="100%" fill={shade} mask="url(#tour-cutout)" />
        {spot && (
          <rect x={spot.left} y={spot.top} width={spot.width} height={spot.height} rx="16"
            fill="none" stroke={colors.accent} strokeWidth="3" />
        )}
      </svg>
      <div ref={bubbleRef} style={{ position: "absolute", top: place?.top ?? 0, left: place?.left ?? 0, width, visibility: place ? "visible" : "hidden" }}>
        <TourBubble
          text={t(step.text)}
          index={steps.slice(0, index).filter((s) => !!tourTarget(s.target)).length}
          total={steps.filter((s) => !!tourTarget(s.target)).length}
          onNext={next}
          onSkip={skip}
          finishLabel={finishLabel}
          nextRef={nextRef}
          style={{ position: "relative", width: "100%" }}
        />
      </div>
    </div>,
    document.body,
  );
}
