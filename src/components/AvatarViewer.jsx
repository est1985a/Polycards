import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { closeSheet } from '../lib/transitions';
import { colors, fontBody, fontDisplay } from '../styles/theme';
import { rarityInfo, rarityGlow, obtainedDate, eventSeries, eventColor } from '../lib/gacha';
import { shouldCloseSheet } from '../lib/sheet';
import AvatarShowcase from './AvatarShowcase';
import { EventIcon } from './GachaIcons';
import { t } from '../i18n';

// The card itself (without the portal, so tests can render it as plain markup).
// Same card as the gacha reveal's finished look, plus 入手日 and ×.
export function AvatarViewerBox({ avatar, onClose, closeRef = null }) {
  const info = rarityInfo(avatar.rarity);
  const date = obtainedDate(avatar.obtained_at);
  const event = eventSeries(avatar);
  return (
    <div
      className="gacha-reveal-in"
      role="dialog"
      aria-modal="true"
      aria-label={t("collection.viewerLabel")}
      style={{
        position: "relative", width: "100%", maxWidth: 380, boxSizing: "border-box", textAlign: "center",
        background: colors.surface, border: `2px solid ${info.color}`, borderRadius: 24, padding: 24,
        boxShadow: rarityGlow(avatar.rarity), display: "grid", gap: 14, margin: "auto",
      }}
    >
      <button
        ref={closeRef}
        onClick={onClose}
        aria-label={t("common.close")}
        style={{
          position: "absolute", top: 6, right: 6, width: 44, height: 44, background: "transparent", border: "none",
          color: colors.muted, fontSize: 26, lineHeight: 1, cursor: "pointer",
        }}
      >
        ×
      </button>
      <AvatarShowcase avatar={avatar} />
      {(date || event) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8 }}>
          {date && <span style={{ fontSize: 14, color: colors.muted }}>{t("collection.obtainedOn", date)}</span>}
          {/* Event Polyavatars: a small mark with the event's icon and year. */}
          {event && (
            <span
              data-event-mark=""
              role="img"
              aria-label={t(`collection.eventMarkLabel.${event.key}`)}
              style={{
                display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px 2px 4px", borderRadius: 10,
                border: `2px solid ${eventColor(avatar)}`, background: colors.surface2,
                fontFamily: fontDisplay, fontWeight: 700, fontSize: 13, color: colors.text,
              }}
            >
              <EventIcon series={avatar.series} size={16} />
              {event.mark}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// ポリアバター図鑑: the worn Polyavatar shown large (opened by tapping it in the summary panel).
// Drawn into <body> over a dimmed backdrop; closes with ×, Escape or a tap on the backdrop.
// Focus goes to × when it opens; GachaCollection puts it back on the avatar when it closes.
export default function AvatarViewer({ avatar, onClose }) {
  const closeRef = useRef(null);
  const backdropRef = useRef(null);
  const latestClose = useRef(onClose);
  useEffect(() => { latestClose.current = onClose; });
  // ×, Escape and the backdrop: the pop-up fades out where the browser can (closeSheet).
  const close = () => closeSheet(backdropRef.current, () => latestClose.current());

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (shouldCloseSheet(e)) closeSheet(backdropRef.current, () => latestClose.current()); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return createPortal(
    <div
      ref={backdropRef}
      className="sheet-backdrop-in"
      onClick={(e) => { if (shouldCloseSheet(e)) close(); }}
      style={{
        position: "fixed", inset: 0, zIndex: 30, overflowY: "auto", display: "flex", padding: 16, boxSizing: "border-box",
        background: `color-mix(in srgb, ${colors.bg} 75%, transparent)`, fontFamily: fontBody, color: colors.text,
      }}
    >
      <AvatarViewerBox avatar={avatar} onClose={close} closeRef={closeRef} />
    </div>,
    document.body,
  );
}
