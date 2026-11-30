import { colors } from '../../styles/theme';
import { raceRows } from '../../lib/liveQuiz';
import { t, tx } from '../../i18n';

// The race on the projector (filled in by the play step): the top 10 and how many are playing.
export default function RaceTrack({ board }) {
  const rows = raceRows(board.players, board.quiz.total);
  return (
    <section aria-label={t("live.raceLabel")} style={{ display: "grid", gap: 8 }}>
      <div role="status" style={{ fontSize: 18, fontWeight: 700, color: colors.text }}>{tx("live.joined", { n: board.player_count, count: board.player_count })}</div>
      {rows.map((r) => (
        <div key={r.player_id} style={{ color: colors.text }}>{r.place}. {r.nickname} — {r.score}</div>
      ))}
    </section>
  );
}
