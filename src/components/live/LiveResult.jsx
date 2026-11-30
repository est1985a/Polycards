import { colors, fontDisplay, panel } from '../../styles/theme';
import { t } from '../../i18n';

// The student's end screen (filled in by the end step).
export default function LiveResult({ state }) {
  return (
    <div style={{ ...panel, display: "grid", gap: 8, justifyItems: "center", textAlign: "center" }}>
      <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.text }}>{t("live.finished")}</div>
      {state?.me?.place != null && <div style={{ fontSize: 20, color: colors.gold }}>{t("live.place", { n: state.me.place, count: state.me.place })}</div>}
    </div>
  );
}
