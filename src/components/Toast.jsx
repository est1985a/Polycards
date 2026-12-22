import { colors } from '../styles/theme';

export const TOAST_MS = 2500;

// A short message at the top of the screen (the card-report thank-you, the personal-best toast).
// border: a theme role for the outline (accent by default, gold for a personal best). Fixed,
// above the pages and below nothing that matters (z 45), no animation, never takes taps.
export default function Toast({ text, border = colors.accent }) {
  return (
    <div
      data-report-ui="" role="status"
      style={{
        position: "fixed", left: "50%", transform: "translateX(-50%)", top: "calc(16px + env(safe-area-inset-top))", zIndex: 45,
        // max-content: at left 50% the box would otherwise only get half the screen and wrap early.
        width: "max-content", maxWidth: "calc(100vw - 32px)", boxSizing: "border-box", padding: "10px 18px", borderRadius: 999,
        background: colors.surface2, border: `2px solid ${border}`, color: colors.text,
        fontSize: 15, fontWeight: 700, textAlign: "center", pointerEvents: "none",
        boxShadow: `0 4px 18px color-mix(in srgb, ${colors.bg} 60%, transparent)`,
      }}
    >
      {text}
    </div>
  );
}
