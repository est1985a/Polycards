import { colors, fontDisplay } from '../styles/theme';

// The ‹ back button used on every screen that goes back up a level (Card Sets lists, ABCを書こう,
// settings, stats, the ポリアバター図鑑, the word list, Mastered and the review).
// A pill with a chevron, left-aligned, 44 px tall. Hover / press / focus looks: .back-button in
// src/index.css. label: the text (already translated). The chevron is drawn, not a "←" character.
// href: render a link instead of a button (the legal pages: a real link to "/" that still works
// without JavaScript, on long-press or middle-click; onClick may take over a plain click).
export default function BackButton({ label, onClick, ariaLabel, href }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" })}
      className="back-button"
      onClick={onClick}
      aria-label={ariaLabel}
      style={{
        boxSizing: "border-box", textDecoration: "none",
        alignSelf: "start", justifySelf: "start", flexShrink: 0, minHeight: 44, maxWidth: "100%",
        display: "inline-flex", alignItems: "center", gap: 6, padding: "0 16px 0 10px", borderRadius: 999,
        background: colors.surface2, border: `2px solid ${colors.line}`, color: colors.text,
        fontFamily: fontDisplay, fontWeight: 700, fontSize: 15, cursor: "pointer",
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
    </Tag>
  );
}

// The back button pinned to the top of the screen while the page scrolls (settings, stats), so it
// can be reached without scrolling back up. The row lets taps through; only the button takes them.
// style: extra styles for the sticky row (the legal pages give it their 760 px centered column).
export function StickyBackButton({ style, ...props }) {
  return (
    <div
      data-sticky-back=""
      style={{ position: "sticky", top: "calc(8px + env(safe-area-inset-top))", zIndex: 6, pointerEvents: "none", ...style }}
    >
      <div style={{ display: "inline-flex", maxWidth: "100%", pointerEvents: "auto" }}>
        <BackButton {...props} />
      </div>
    </div>
  );
}
