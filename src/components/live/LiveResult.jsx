import { useEffect, useRef } from 'react';
import { colors, fontDisplay, panel, btnPrimary } from '../../styles/theme';
import { sfxFinish, sfxNewBest } from '../../lib/sfx';
import AvatarPicture from '../AvatarPicture';
import { t, tx } from '../../i18n';

// The student's end screen: 優勝！ (winners), my place (only with points: nobody is told they came
// last with 0), my score, right answers and best combo, why it ended, and マイデッキへ.
export default function LiveResult({ state, wide = false, onLeave }) {
  const me = state?.me ?? {};
  // 効果音 once when the end screen appears: the winners get the ベスト更新！ jingle, everyone else the finish.
  const played = useRef(false);
  const winner = !!me.winner;
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    if (winner) sfxNewBest(); else sfxFinish();
  }, [winner]);
  const why = state?.end_reason === "timeout" ? t("live.endedTimeout") : state?.end_reason === "teacher" ? t("live.endedTeacher") : null;
  const stat = (label, value) => (
    <div style={{ display: "grid", gap: 2, justifyItems: "center", minWidth: 90 }}>
      <span style={{ fontSize: 13, color: colors.muted }}>{label}</span>
      <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 26, color: colors.text }}>{value}</span>
    </div>
  );
  return (
    <div style={{ ...panel, display: "grid", gap: 14, justifyItems: "center", textAlign: "center", padding: "24px 16px" }}>
      <div style={{ fontSize: 15, color: colors.muted }}>{t("live.finished")}</div>
      <div className={me.winner ? "live-pop" : undefined}>
        <AvatarPicture avatar={me.avatar ?? null} size={me.winner ? 112 : 80} label={t("leaderboard.avatarAlt")} />
      </div>
      {me.winner && (
        <div className="game-best" role="status" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 48 : 38, color: colors.gold }}>{t("live.winner")}</div>
      )}
      {!me.winner && me.place != null && me.score > 0 && (
        <div role="status" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 30, color: colors.text }}>
          {tx("live.place", { n: <span style={{ color: colors.gold }}>{me.place}</span>, count: me.place })}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 18 }}>
        {stat(t("live.score"), t("live.progress", { n: me.progress ?? 0, total: state?.total ?? 0 }))}
        {stat(t("live.correctLabel"), me.correct ?? 0)}
        {stat(t("live.bestCombo"), me.best_combo ?? 0)}
      </div>
      {why && <div style={{ fontSize: 14, color: colors.muted }}>{why}</div>}
      <button type="button" onClick={onLeave} style={{ ...btnPrimary, minHeight: 52, minWidth: 200, fontSize: 17 }}>{t("live.backToMyDeck")}</button>
    </div>
  );
}
