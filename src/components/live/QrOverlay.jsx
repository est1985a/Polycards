import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { colors, mix, fontDisplay, tintDark } from '../../styles/theme';
import { themes, themeVars } from '../../themes';
import { splitJoinCode } from '../../lib/classes';
import LiveQr from './LiveQr';
import { t } from '../../i18n';

// The screen itself (without the portal, so tests can render it): the QR code on its white plate as
// big as the screen allows, the join code under it. A tap on the dark backdrop closes it; a tap on
// the QR code or the code does not. Always in Midnight colors (dark in every theme, gold code readable).
export function QrOverlayScreen({ url, code, onClose, closeRef = null }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("live.qrLabel")}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        ...themeVars(themes.midnight),
        position: "fixed", inset: 0, zIndex: 30, background: mix(colors.bg, tintDark, 85),
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2vh",
        padding: "16px 16px calc(16px + env(safe-area-inset-bottom))", boxSizing: "border-box",
      }}
    >
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={t("live.qrClose")}
        style={{
          position: "absolute", top: 12, right: 12, width: 52, height: 52, borderRadius: 999,
          background: colors.surface2, border: `2px solid ${colors.line}`, color: colors.text, fontSize: 28, lineHeight: 1, cursor: "pointer",
        }}
      >×</button>
      {/* The smaller of the screen's width and height, leaving room for the code line. */}
      <div style={{ width: "min(92vw, calc(92vh - 150px))", minWidth: 200 }}>
        <LiveQr text={url} size={1000} label={t("live.qrLabel")} />
      </div>
      <div
        data-live-code=""
        lang="en"
        style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: "clamp(32px, min(9vh, 12vw), 96px)", letterSpacing: "0.12em", color: colors.gold, lineHeight: 1.1, textAlign: "center", whiteSpace: "nowrap" }}
      >
        {splitJoinCode(code).join(" ")}
      </div>
    </div>
  );
}

// タップで拡大: the lobby's QR code across the whole screen, for the projector. Closes with ×, a tap
// on the backdrop or Escape; focus goes to × and back to the opener.
export default function QrOverlay({ url, code, onClose }) {
  const closeRef = useRef(null);
  const latestClose = useRef(onClose);
  useEffect(() => { latestClose.current = onClose; });
  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') latestClose.current(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(<QrOverlayScreen url={url} code={code} onClose={onClose} closeRef={closeRef} />, document.body);
}
