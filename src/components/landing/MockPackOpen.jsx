import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import PackIcon from '../PackIcon';
import { pill } from './styles';

// A torn pink pack beside the words it holds: new ones and one the student already owns.
const WORDS = [["borrow", false], ["library", false], ["book", true], ["return", false]];

export default function MockPackOpen() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, width: "100%", maxWidth: 340, justifyContent: "center" }}>
      <div style={{ display: "grid", justifyItems: "center", gap: 6, flexShrink: 0 }}>
        <div style={{ transform: "rotate(-8deg)" }}>
          <PackIcon tint={colors.danger} strip={colors.gold} emblem="logo" width={78} height={104} style={{ clipPath: "polygon(0 14%, 18% 9%, 36% 15%, 56% 8%, 76% 14%, 100% 9%, 100% 100%, 0 100%)" }} />
        </div>
        <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 13, color: colors.text }}>Beginner 12</span>
      </div>
      <div style={{ display: "grid", gap: 7, flex: 1, minWidth: 0 }}>
        {WORDS.map(([word, owned]) => (
          <div key={word} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 10, padding: "5px 10px" }}>
            <span lang="en" style={{ fontWeight: 600, fontSize: 14, color: owned ? colors.muted : colors.text }}>{word}</span>
            {owned
              ? <span style={pill(colors.muted)}>{t("landing.f2.owned")}</span>
              : <span style={{ ...pill(colors.accent, true), fontFamily: fontDisplay }}>{t("landing.f2.new")}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
