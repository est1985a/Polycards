import { colors } from '../styles/theme';

// One tappable row in the Card Sets lists (textbooks, units, decks).
// Same look as the deck rows in マイデッキ: small subtitle, bold title, a pill on the right, then ›.
// badge: optional extra pill before it (e.g. 追加済み); on a narrow screen the two stack.
// packId: a pack row's deck id; its title morphs into the word list's title (transitions.js).
// footer: optional extra lines under a thin line, inside the same button (plain text only: never a
// button or link, so the row stays one button). Without it the row is exactly as before.
export default function NavRow({ title, subtitle, pill, badge, onClick, disabled, packId = null, footer = null }) {
  const row = footer ? { display: "flex", alignItems: "center", gap: 12 } : null;
  const top = (
    <>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
        {subtitle && <span style={{ display: "block", fontSize: 12, color: colors.muted }}>{subtitle}</span>}
        <span style={{ display: "block", fontSize: 17, fontWeight: 700 }}>
          {packId ? <span data-vt-pack={packId} style={{ display: "inline-block" }}>{title}</span> : title}
        </span>
      </span>
      {(pill != null || badge) && (
        <span style={{ flexShrink: 0, maxWidth: "50%", display: "flex", flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center", gap: 6 }}>
          {badge}
          {pill != null && (
            <span style={{ fontSize: 13, fontWeight: 700, padding: "4px 12px", borderRadius: 999, background: colors.surface2, whiteSpace: "nowrap" }}>
              {pill}
            </span>
          )}
        </span>
      )}
      <span aria-hidden="true" style={{ flexShrink: 0, fontSize: 22, lineHeight: 1, color: colors.muted }}>›</span>
    </>
  );
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: "100%", minHeight: 44, boxSizing: "border-box",
        display: footer ? "grid" : "flex", alignItems: "center", gap: footer ? 10 : 12, padding: "14px 12px 14px 16px",
        background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 16,
        textAlign: "left", color: colors.text, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.7 : 1,
      }}
    >
      {footer ? (
        <>
          <span style={row}>{top}</span>
          <span data-nav-footer="" style={{ display: "block", borderTop: `1px solid ${colors.line}`, paddingTop: 8 }}>{footer}</span>
        </>
      ) : top}
    </button>
  );
}
