import { colors, fontDisplay } from '../../styles/theme';
import { t } from '../../i18n';
import { pill } from './styles';

// The course card: level, pack and the bar to the next pack.
export default function MockCourse() {
  return (
    <div style={{ width: "100%", maxWidth: 320, background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 16, padding: 16, boxSizing: "border-box", display: "grid", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontWeight: 700, fontSize: 14, color: colors.text }}>{t("landing.f3.course")}</span>
        <span style={pill(colors.accent, true)}>{t("landing.f3.checked")}</span>
      </div>
      <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 20, color: colors.text }}>Intermediate 7 / 56</span>
      <span style={{ height: 12, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}>
        <span style={{ display: "block", height: "100%", width: "64%", borderRadius: 999, background: colors.accent }} />
      </span>
      <span style={{ fontSize: 13, color: colors.muted }}>{t("landing.f3.toNext", { n: 64 })}</span>
    </div>
  );
}
