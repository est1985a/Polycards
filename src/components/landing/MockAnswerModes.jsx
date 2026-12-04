import { colors, fontBody } from '../../styles/theme';
import { t } from '../../i18n';
import { HW_COLORS } from '../../handwriting/config';
import { pill } from './styles';

// The three answer modes (手書き chosen) and a handwritten "apple": four boxes read right, the
// fourth a look-alike (orange) with its hint, as in a real handwriting answer.
const LETTERS = ["a", "p", "p", "l", "e"];

export default function MockAnswerModes() {
  const modes = ["answerMode.tap", "answerMode.typing", "answerMode.handwriting"];
  return (
    <div style={{ display: "grid", justifyItems: "center", gap: 10 }}>
      <div style={{ display: "flex", gap: 6 }}>
        {modes.map((key, i) => (
          <span key={key} style={pill(i === 2 ? colors.accent : colors.muted, i === 2)}>{t(key)}</span>
        ))}
      </div>
      <span lang="ja" style={{ fontWeight: 700, fontSize: 22, color: colors.text }}>{t("landing.f4.prompt")}</span>
      <div style={{ display: "flex", gap: 6 }}>
        {LETTERS.map((letter, i) => (
          <span
            key={i} lang="en"
            style={{
              width: 38, height: 38, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 8,
              background: HW_COLORS.paper, color: HW_COLORS.ink, fontFamily: fontBody, fontSize: 22,
              border: `3px solid ${i === 3 ? HW_COLORS.lenient : colors.right}`,
            }}
          >
            {letter}
          </span>
        ))}
      </div>
      <span style={{ fontSize: 13, fontWeight: 700, color: HW_COLORS.lenient }}>{t("landing.f4.hint")}</span>
    </div>
  );
}
