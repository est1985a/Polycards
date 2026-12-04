import { colors, mix, tintDark, fontDisplay, fontBody } from '../../styles/theme';
import { t } from '../../i18n';
import { SpeakerIcon } from '../SpeakerButton';
import { pill, levelChip } from './styles';

// The hero picture: an iPad (4:3, very dark rounded frame) showing a review in Midnight colors, with a
// small Polyavatar card and a "Lv 4!" chip floating on it. A made-up example, read aloud as one picture.
export default function IpadMock() {
  return (
    <div style={{ position: "relative", width: "100%", maxWidth: 600, margin: "0 auto", padding: "8px 8px 28px" }}>
      <div
        role="img" aria-label={t("landing.mock.label")}
        style={{
          aspectRatio: "4 / 3", background: mix(tintDark, colors.bg, 72), borderRadius: 32, padding: 14,
          boxShadow: `0 30px 60px ${mix(tintDark, colors.bg, 55)}`, border: `1px solid ${colors.line}`,
        }}
      >
        <div style={{ height: "100%", boxSizing: "border-box", background: colors.bg, borderRadius: 20, padding: "4% 6%", display: "flex", flexDirection: "column", gap: "4%" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: colors.muted }}>
            <span style={{ fontWeight: 700 }}>{t("landing.mock.reviewBar")}</span>
            <span style={{ fontFamily: fontDisplay, fontWeight: 700, color: colors.text }}>7 / 20</span>
          </div>
          <div style={{ flex: 1, background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 18, padding: "5% 6%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "4%", position: "relative" }}>
            <div style={{ position: "absolute", top: 12, left: 14, right: 14, display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ ...pill(colors.accentText), fontFamily: fontDisplay }}>{t("landing.mock.direction")}</span>
              <span style={pill(colors.muted)}>{t("pos.label.verb")}</span>
              <span style={{ ...levelChip(3), marginLeft: "auto" }}>Lv3</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 18 }}>
              <span lang="en" style={{ fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(24px, 4vw, 38px)", color: colors.text }}>remember</span>
              <SpeakerIcon size={26} />
            </div>
            <div style={{ width: "70%", borderTop: `2px dashed ${colors.line}` }} />
            <span lang="ja" style={{ fontWeight: 700, fontSize: "clamp(16px, 2.6vw, 24px)", color: colors.gold }}>{t("landing.mock.answer")}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4%" }}>
            <span style={{ background: colors.danger, color: colors.dangerInk, borderRadius: 12, padding: "3% 0", textAlign: "center", fontWeight: 700, fontSize: 15 }}>{t("landing.mock.notYet")}</span>
            <span style={{ background: colors.accent, color: colors.accentInk, borderRadius: 12, padding: "3% 0", textAlign: "center", fontWeight: 700, fontSize: 15 }}>{t("landing.mock.gotIt")}</span>
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
          position: "absolute", left: 0, bottom: 0, display: "flex", alignItems: "center", gap: 10, padding: "8px 14px 8px 8px",
          background: colors.surface, border: `1px solid ${colors.line}`, borderRadius: 16, boxShadow: `0 12px 28px ${mix(tintDark, colors.bg, 50)}`,
        }}
      >
        <img src="/avatars/fox.svg" alt="" width={44} height={44} style={{ borderRadius: 12, background: colors.surface2 }} />
        <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 16, color: colors.gold }}>{t("landing.mock.rank", { n: 24 })}</span>
      </div>
      <span aria-hidden="true" style={{ ...levelChip(4), position: "absolute", top: 0, right: 0, fontSize: 16, padding: "6px 14px", boxShadow: `0 10px 24px ${mix(tintDark, colors.bg, 50)}` }}>Lv 4!</span>
    </div>
  );
}
