import { colors, fontDisplay, panel, mix } from '../../styles/theme';
import { raceRows, LIVE_TOP } from '../../lib/liveQuiz';
import AvatarPicture from '../AvatarPicture';
import { t, tx } from '../../i18n';

// Gold, silver and bronze for places 1–3: the same theme-role mixes as the class leaderboard.
const placeFill = (place) => (place === 1 ? colors.gold : place === 2 ? mix(colors.muted, colors.text, 70) : place === 3 ? mix(colors.gold, colors.danger, 55) : colors.surface2);

// One runner: place, Polyavatar, nickname and a bar toward the goal.
export function RaceRow({ row, total, wide }) {
  const top3 = row.place <= 3;
  return (
    <div style={{ display: "grid", gridTemplateColumns: `${wide ? 44 : 34}px ${wide ? 48 : 36}px minmax(0, ${wide ? 200 : 110}px) minmax(0, 1fr) auto`, alignItems: "center", gap: wide ? 12 : 8 }}>
      <span style={{ width: wide ? 40 : 32, height: wide ? 40 : 32, borderRadius: 999, display: "grid", placeItems: "center", fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 20 : 16,
        background: placeFill(row.place), color: top3 ? colors.bg : colors.text }}>{row.place}</span>
      <AvatarPicture avatar={row.avatar} size={wide ? 40 : 34} sparkles={false} label={t("leaderboard.avatarAlt")} />
      <span style={{ fontWeight: 700, fontSize: wide ? 20 : 16, color: colors.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.nickname}</span>
      <div style={{ height: wide ? 18 : 14, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}>
        <div className="live-bar" style={{ width: `${row.pct * 100}%`, height: "100%", borderRadius: 999, background: top3 ? colors.gold : colors.accent }} />
      </div>
      <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 22 : 17, color: colors.gold, minWidth: wide ? 72 : 52, textAlign: "right" }}>
        {t("live.progress", { n: row.score, total })}
      </span>
    </div>
  );
}

// The race on the projector: the top 10 moving toward the goal and how many are playing. Only the
// top 10 are shown, so nobody is ever shown as last.
export default function RaceTrack({ board, wide = false }) {
  const total = board.quiz.total;
  const rows = raceRows(board.players, total);
  const more = Math.max(0, (board.player_count ?? rows.length) - Math.min(rows.length, LIVE_TOP));
  return (
    <section aria-label={t("live.raceLabel")} style={{ ...panel, display: "grid", gap: wide ? 6 : 8, paddingTop: 12, paddingBottom: 12 }}>
      <div role="status" style={{ fontSize: wide ? 22 : 18, fontWeight: 700, color: colors.text }}>
        {tx("live.joined", { n: <span style={{ fontFamily: fontDisplay, color: colors.gold }}>{board.player_count}</span>, count: board.player_count })}
      </div>
      {rows.map((r) => <RaceRow key={r.player_id} row={r} total={total} wide={wide} />)}
      {more > 0 && <div style={{ fontSize: 14, color: colors.muted }}>{t("live.morePlayers", { n: more, count: more })}</div>}
    </section>
  );
}
