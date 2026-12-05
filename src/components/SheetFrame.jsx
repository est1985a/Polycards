import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { colors, fontDisplay } from '../styles/theme';
import { shouldCloseSheet } from '../lib/sheet';
import { closeSheet } from '../lib/transitions';
import { t } from '../i18n';

// The box of a pop-up: a sticky title row with ×, then the content. Without the portal, so tests
// can render it as plain markup.
export function SheetBox({ titleId, title, onClose, closeRef = null, className = "", locked = false, children }) {
  return (
    <div
      className={`review-plan-sheet ${className}`.trim()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      style={{ background: colors.surface, border: `2px solid ${colors.line}`, color: colors.text, textAlign: "left", paddingTop: 0 }}
    >
      <div style={{ position: "sticky", top: 0, zIndex: 1, background: colors.surface, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "12px 0 10px" }}>
        <h2 id={titleId} style={{ margin: 0, fontFamily: fontDisplay, fontSize: 22, fontWeight: 700 }}>{title}</h2>
        <button
          ref={closeRef}
          onClick={onClose}
          disabled={locked}
          aria-label={t("common.close")}
          style={{ width: 44, height: 44, flexShrink: 0, marginRight: -10, background: "transparent", border: "none", color: colors.muted, fontSize: 26, lineHeight: 1, cursor: locked ? "default" : "pointer", opacity: locked ? 0.4 : 1 }}
        >
          ×
        </button>
      </div>
      {children}
    </div>
  );
}

// A pop-up in the same style as the review plan / 品詞 pop-ups, drawn into <body>. Closes with ×,
// Escape or a tap on the backdrop. Focus goes to × when it opens and back to whatever had it
// (the button that opened it) when it closes. locked: ×, Escape and the backdrop do nothing (e.g.
// while an account is being deleted).
export default function SheetFrame({ titleId, title, onClose, className, locked = false, children }) {
  const closeRef = useRef(null);
  const backdropRef = useRef(null);
  const latestClose = useRef(onClose);
  const latestLocked = useRef(locked);
  useEffect(() => { latestClose.current = onClose; latestLocked.current = locked; });

  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    // Escape closes only the top pop-up (e.g. the 品詞 pop-up opened from inside this one).
    const onKey = (e) => {
      const all = document.querySelectorAll('.review-plan-backdrop');
      if (all.length && all[all.length - 1] !== backdropRef.current) return;
      if (shouldCloseSheet(e) && !latestLocked.current) closeSheet(backdropRef.current, () => latestClose.current());
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus?.({ preventScroll: true });
    };
  }, []);

  // ×, Escape and the backdrop: the pop-up fades out where the browser can (closeSheet).
  const close = () => { if (!latestLocked.current) closeSheet(backdropRef.current, () => latestClose.current()); };

  return createPortal(
    <div
      ref={backdropRef}
      className="review-plan-backdrop"
      onClick={(e) => { if (shouldCloseSheet(e)) close(); }}
      style={{ background: `color-mix(in srgb, ${colors.bg} 75%, transparent)` }}
    >
      <SheetBox titleId={titleId} title={title} onClose={close} closeRef={closeRef} className={className} locked={locked}>
        {children}
      </SheetBox>
    </div>,
    document.body,
  );
}
