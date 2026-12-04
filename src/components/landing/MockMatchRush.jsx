import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';

// Match Rush: the timer and a 3 × 2 board with one pair (cat / ねこ) already matched.
export default function MockMatchRush() {
  const tiles = [
    ["cat", "en", true], [t("landing.f6.run"), "ja", false], ["river", "en", false],
    [t("landing.f6.cat"), "ja", true], ["run", "en", false], [t("landing.f6.river"), "ja", false],
  ];
  return (
    <div style={{ width: "100%", maxWidth: 320, display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontWeight: 700, fontSize: 14, color: colors.text }}>{t("landing.f6.game")}</span>
        <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 18, color: colors.gold }}>0:14.2</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
        {tiles.map(([text, lang, matched], i) => (
          <span
            key={i} lang={lang}
            style={{
              minHeight: 50, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12, fontWeight: 700, fontSize: 15,
              background: matched ? colors.accent : colors.surface2, color: matched ? colors.accentInk : colors.text,
              border: `1.5px solid ${matched ? colors.accent : colors.line}`,
            }}
          >
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}
