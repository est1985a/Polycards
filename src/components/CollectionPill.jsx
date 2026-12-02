import { colors, fontDisplay, mix } from '../styles/theme';
import { themes, themeVars } from '../themes';
import { t } from '../i18n';

// Low-poly hexagon emblem: 6 triangles around the center, lighter on the upper left.
const HEX_FACETS = [
  ["12,2 20.7,7 12,12", mix(colors.accent, colors.text, 65)],
  ["20.7,7 20.7,17 12,12", mix(colors.accent, colors.bg, 80)],
  ["20.7,17 12,22 12,12", mix(colors.accent, colors.bg, 60)],
  ["12,22 3.3,17 12,12", mix(colors.accent, colors.bg, 72)],
  ["3.3,17 3.3,7 12,12", colors.accent],
  ["3.3,7 12,2 12,12", mix(colors.accent, colors.text, 80)],
];

function HexEmblem() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flexShrink: 0, display: "block" }}>
      {HEX_FACETS.map(([points, fill]) => <polygon key={points} points={points} fill={fill} />)}
    </svg>
  );
}

// "Midnight arcade pill" on the gacha screen: opens the ポリアバター図鑑 (owned / total badge).
// Always in Midnight colors whatever the theme (Midnight's CSS variables are set on the button
// itself, like GachaMachine and LogoMark). Look, press, hover, focus and the shine sweep are the
// .collection-pill rules in index.css; data-no-press keeps the global press-scale off it.
export default function CollectionPill({ owned, total, onClick }) {
  return (
    <button
      type="button"
      className="collection-pill"
      data-no-press=""
      data-collection-pill=""
      onClick={onClick}
      aria-label={t("gacha.collectionButtonAria", { owned, total })}
      style={{
        ...themeVars(themes.midnight),
        display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44,
        padding: "6px 8px 6px 12px", borderRadius: 999, border: "none",
        background: colors.surface2, color: colors.text, cursor: "pointer",
        fontSize: 14, fontWeight: 700, lineHeight: 1.2, whiteSpace: "nowrap",
      }}
    >
      <HexEmblem />
      <span className="collection-pill-label">{t("collection.title")}</span>
      <span
        style={{
          fontFamily: fontDisplay, fontWeight: 700, fontSize: 14, padding: "3px 10px", borderRadius: 999,
          background: colors.gold, color: colors.accentInk, fontVariantNumeric: "tabular-nums",
        }}
      >
        {owned}/{total}
      </span>
    </button>
  );
}
