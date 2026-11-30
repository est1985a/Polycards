import { colors, fontDisplay, panel, btnPrimary, btnGhost, mix } from '../../styles/theme';
import { podium } from '../../lib/liveQuiz';
import AvatarPicture from '../AvatarPicture';
import { t } from '../../i18n';

const STEP = {
  1: { height: 150, fill: colors.gold },
  2: { height: 110, fill: mix(colors.muted, colors.text, 70) },
  3: { height: 80, fill: mix(colors.gold, colors.danger, 55) },
};

// One step of the podium: the students on it (ties share a step), then the block with the place.
export function PodiumStep({ step, wide }) {
  const s = STEP[step.place] ?? STEP[3];
  return (
    <div className="live-pop" style={{ display: "grid", justifyItems: "center", gap: 8, minWidth: 0, flex: "1 1 0", maxWidth: wide ? 260 : 120 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {step.players.map((p) => (
          <div key={p.player_id} style={{ display: "grid", justifyItems: "center", gap: 4, minWidth: 0, maxWidth: wide ? 120 : 100 }}>
            <AvatarPicture avatar={p.avatar} size={step.place === 1 ? (wide ? 84 : 56) : (wide ? 64 : 44)} label={t("leaderboard.avatarAlt")} />
            <span style={{ fontWeight: 700, fontSize: wide ? 20 : 14, color: colors.text, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.nickname}</span>
            <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 18 : 14, color: colors.gold }}>{t("live.points", { n: p.score, count: p.score })}</span>
          </div>
        ))}
      </div>
      <div style={{ width: "100%", height: wide ? s.height : s.height * 0.6, borderRadius: "14px 14px 0 0", background: s.fill,
        display: "grid", placeItems: "center", fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 48 : 30, color: colors.bg }}>
        {step.place}
      </div>
    </div>
  );
}

// The end of the quiz on the projector: 優勝！ and the podium (places 1–3, ties share a step; only
// students with points), then 優勝者にチケットを贈る and 新しいライブクイズ.
export default function Podium({ board, wide = false, onGiveTicket, onNewQuiz }) {
  const steps = podium(board.players);
  const byPlace = (n) => steps.find((s) => s.place === n);
  const order = [byPlace(2), byPlace(1), byPlace(3)].filter(Boolean);
  const winners = board.winners ?? [];
  const why = board.quiz.end_reason === "timeout" ? t("live.endedTimeout") : null;
  return (
    <section aria-label={t("live.podiumLabel")} style={{ ...panel, display: "grid", gap: 18, justifyItems: "center", textAlign: "center", padding: wide ? "20px 24px 0" : "16px 12px 0" }}>
      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ fontSize: 15, color: colors.muted }}>{t("live.finished")}</div>
        {winners.length > 0 ? (
          <div className="game-best" role="status" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 44 : 32, lineHeight: 1.2, color: colors.gold, overflowWrap: "anywhere" }}>
            {t("live.winner")} {winners.map((w) => w.nickname).join(t("award.nameSeparator"))}
          </div>
        ) : (
          <div role="status" style={{ fontSize: 20, fontWeight: 700, color: colors.text }}>{t("live.noWinner")}</div>
        )}
        {why && <div style={{ fontSize: 14, color: colors.muted }}>{why}</div>}
      </div>
      {order.length > 0 && (
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: wide ? 16 : 8, width: "100%" }}>
          {order.map((s) => <PodiumStep key={s.place} step={s} wide={wide} />)}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 10, padding: "4px 0 18px" }}>
        {winners.length > 0 && onGiveTicket && (
          <button type="button" onClick={onGiveTicket} style={{ ...btnPrimary, minHeight: 52, fontSize: 17 }}>{t("live.giveTicket")}</button>
        )}
        {onNewQuiz && <button type="button" onClick={onNewQuiz} style={{ ...btnGhost, minHeight: 52 }}>{t("live.newQuiz")}</button>}
      </div>
    </section>
  );
}
