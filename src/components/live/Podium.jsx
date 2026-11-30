import { colors, btnPrimary } from '../../styles/theme';
import { t } from '../../i18n';

// The end of the quiz on the projector (filled in by the end step).
export default function Podium({ board, onNewQuiz }) {
  return (
    <section aria-label={t("live.podiumLabel")} style={{ display: "grid", gap: 8 }}>
      <div style={{ fontSize: 24, fontWeight: 700, color: colors.text }}>{t("live.finished")}</div>
      {(board.winners ?? []).map((w) => <div key={w.player_id} style={{ color: colors.gold }}>{t("live.winner")} {w.nickname}</div>)}
      {onNewQuiz && <button type="button" onClick={onNewQuiz} style={btnPrimary}>{t("live.newQuiz")}</button>}
    </section>
  );
}
