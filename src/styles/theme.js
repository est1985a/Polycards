// Shared colors, fonts, and button styles.
// Colors are CSS variables filled in by applyTheme() in src/themes.js, so a theme switch
// recolors every screen. Use these role names; never write hex codes in components.

const v = (name) => `var(--${name})`;

export const colors = {
  bg: v("bg"),               // page background
  surface: v("surface"),     // cards
  surface2: v("surface2"),   // raised elements on a card
  line: v("line"),           // borders
  text: v("text"),
  muted: v("muted"),         // labels, hints, links
  accent: v("accent"),       // fills only, never text
  accentInk: v("accentInk"),
  accentText: v("accentText"), // accent color as readable text
  danger: v("danger"),
  dangerInk: v("dangerInk"),
  gold: v("gold"),           // points, levels, big numbers
  right: v("right"),         // correct answer: a green in every theme (not accent)
  rightInk: v("rightInk"),   // text on right
  wrong: v("wrong"),         // wrong answer: a red in every theme (not danger)
  level: (n) => v(`lv${n}`), // Lv0 to Lv7 chart colors
};

// Mix of two colors (usually theme roles), so shades follow the theme without hard-coded colors.
export const mix = (a, b, pct) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;

// Fonts are loaded from Google Fonts in index.html.
// Chakra Petch has no Japanese letters, so Japanese in headings falls back to BIZ UDPGothic.
// Lexend is for English body text; Japanese body text falls back to BIZ UDPGothic (400 and 700 only).
// Plain white and black, only for mixing lighter/darker facet shades (the logo). Not color roles.
export const tintLight = "white";
export const tintDark = "black";

// Special Polyavatar tiers (placeholder pictures and their frames). Fixed metal colors, the same in
// every theme, like the logo's Midnight colors. Keys match the avatar slugs (special-bronze …).
export const metalColors = {
  bronze: "#c27c43",
  silver: "#b9c3cf",
  gold: "#f2c53d",
  platinum: "#d9e8e4",
  diamond: "#7fdcf5",
};

// The Google sign-in button (LoginScreen.jsx): Google's "light" button, the same in every theme, as
// Google's branding guidelines require (white fill, gray border, near-black text; the standard
// four-color G is public/google-g.svg).
export const googleButton = { fill: "#ffffff", border: "#747775", text: "#1f1f1f" };

export const fontDisplay = "'Chakra Petch', 'BIZ UDPGothic', sans-serif"; // headings, numbers
export const fontBody = "'Lexend', 'BIZ UDPGothic', 'Hiragino Sans', 'Yu Gothic', sans-serif"; // body, Japanese

export const gutter = 16; // side padding of the page column
// My Cards header band: the content starts `overlap` px before the band ends, over its faded part.
export const headerBand = { height: 230, overlap: 146 };
export const tabBarHeight = 72; // bottom tab bar (the page needs this much extra bottom padding)

// The page column: 480 px wide on desktop, full width on phones.
export const wrap = {
  maxWidth: 480, width: "100%", margin: "0 auto", minHeight: 500, boxSizing: "border-box",
  fontFamily: fontBody, color: colors.text,
};

// Wide screens (900 px and up, see src/lib/useWide.js): bigger page column and screen widths.
export const wideLayout = {
  maxWidth: 1100,  // page column
  gutter: 32,      // side padding
  readWidth: 720,  // Card Sets, word list, Mastered, login
  studyWidth: 780, // study card and answer buttons
  leftColumn: 440, // My Cards: player card, review button, chart
};

// Dashboard panels (player card, level chart).
export const panel = { background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 20, padding: 16 };

export const cardStyle = { background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 10 };

const btn = { borderRadius: 8, padding: "12px 18px", fontSize: 15, fontWeight: 600, cursor: "pointer" };
export const btnPrimary = { ...btn, background: colors.accent, color: colors.accentInk, border: "none" };
export const btnDanger = { ...btn, background: colors.danger, color: colors.dangerInk, border: "none" };
export const btnGhost = { ...btn, background: "transparent", color: colors.text, border: `1px solid ${colors.line}` };
export const btnLink = { background: "none", border: "none", color: colors.muted, fontSize: 13, cursor: "pointer", textDecoration: "underline", padding: 0 };
