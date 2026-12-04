// Shared styles of the landing page. Theme roles only (the page sets Midnight's variables on its root).
import { colors, mix, fontDisplay, fontBody } from '../../styles/theme';

// The background of the feature mock screens and the teachers band: a shade between bg and surface.
export const mockBg = mix(colors.bg, colors.surface, 62);

// Small English section label above a heading (FEATURES, HOW IT WORKS, FOR TEACHERS).
export const sectionLabel = (color) => ({
  fontFamily: fontDisplay, fontWeight: 700, fontSize: 13, letterSpacing: "0.14em", color, margin: 0,
});

export const sectionTitle = {
  fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(26px, 4.4vw, 34px)", lineHeight: 1.3,
  color: colors.text, margin: "6px 0 0",
};

export const bodyText = { color: colors.muted, fontSize: 15, lineHeight: 1.8, margin: 0 };

// A rounded pill (chips in the mock screens, the ベータ版 badge, the extras).
export const pill = (color, filled = false) => ({
  display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "3px 10px",
  fontSize: 12, fontWeight: 700, lineHeight: 1.4, whiteSpace: "nowrap",
  border: `1.5px solid ${color}`,
  background: filled ? color : "transparent",
  color: filled ? colors.bg : color,
});

// Lv chip in a level's color (Lv1–Lv7), filled with dark text like the app's level colors.
export const levelChip = (n) => ({
  ...pill(colors.level(n), true), fontFamily: fontDisplay, fontSize: 12, padding: "2px 9px",
});
