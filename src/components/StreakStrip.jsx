import { colors, fontDisplay } from '../styles/theme';
import FlameIcon from './FlameIcon';
import { t, tx } from '../i18n';

// The streak strip at the bottom of the player card on My Deck: a flame + N日連続 · 今日 N 復習.
// streak: dashboardStreak() in studyStats.js ({ state: 'lit' | 'waiting' | 'none', count, today }).
// waiting = the streak is alive but nothing is done today (gray flame, 今日まだ); none = a start line.
// id: so the player card can point aria-describedby at it.
export default function StreakStrip({ streak, id }) {
  const num = (n) => <span style={{ fontFamily: fontDisplay, fontWeight: 700, color: colors.gold }}>{n.toLocaleString('en-US')}</span>;
  return (
    <span id={id} data-streak={streak.state} style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0, fontSize: 13, color: colors.text }}>
      <FlameIcon lit={streak.state === "lit"} />
      {streak.state === "none" ? (
        <span style={{ color: colors.muted, fontWeight: 700 }}>{t("dashStats.start")}</span>
      ) : (
        <span style={{ fontWeight: 700 }}>
          {tx("dashStats.streak", { n: num(streak.count), count: streak.count })}
          <span aria-hidden="true" style={{ color: colors.muted }}> · </span>
          {streak.state === "lit"
            ? tx("dashStats.today", { n: num(streak.today), count: streak.today })
            : <span style={{ color: colors.muted }}>{t("dashStats.notYetToday")}</span>}
        </span>
      )}
    </span>
  );
}
