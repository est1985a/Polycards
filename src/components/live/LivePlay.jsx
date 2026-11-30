import { useCallback, useState } from 'react';
import { colors, fontDisplay, panel } from '../../styles/theme';
import { liveQuizState } from '../../lib/api';
import { statusTopic, goalLine, playPhase } from '../../lib/liveQuiz';
import useLiveSync from './useLiveSync';
import AvatarPicture from '../AvatarPicture';
import BackButton from '../BackButton';
import { t } from '../../i18n';

// Waiting for the teacher's スタート: my Polyavatar and nickname, the goal, 先生がスタートするまで待ってね.
export function LobbyWait({ state }) {
  const goal = goalLine({ goal_mode: state.goal_mode, goal_points: state.goal_points, total: state.total });
  return (
    <div style={{ ...panel, display: "grid", gap: 14, justifyItems: "center", textAlign: "center", padding: "28px 20px" }}>
      <div className="live-pop"><AvatarPicture avatar={state.me?.avatar ?? null} size={96} label={t("leaderboard.avatarAlt")} /></div>
      <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 26, color: colors.text, overflowWrap: "anywhere" }}>{state.me?.nickname}</div>
      <div role="status" style={{ fontSize: 18, fontWeight: 700, color: colors.accentText }}>{t("live.waiting")}</div>
      {goal && <div style={{ fontSize: 15, color: colors.muted }}>{t(goal.key, { n: goal.n })}</div>}
    </div>
  );
}

// ライブクイズ (student, App view 'live'). Listens to the class's status topic (start, end, removed)
// and polls every 3 s while Realtime isn't connected. initial: the state live_quiz_join returned.
export default function LivePlay({ quizId, initial, onLeave }) {
  const [state, setState] = useState(initial ?? null);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setState(await liveQuizState(quizId));
      setError(null);
    } catch (e) {
      console.error(e);
      setError(e);
    }
  }, [quizId]);

  const phase = error?.code === "removed_from_quiz" ? "removed" : playPhase(state);
  const onEvent = useCallback((event, payload) => {
    if (event === "status") refresh();
    if (event === "removed" && payload?.player_id && payload.player_id === state?.me?.player_id) refresh();
  }, [refresh, state?.me?.player_id]);
  useLiveSync(statusTopic(quizId), onEvent, refresh, phase !== "finished" && phase !== "removed");

  return (
    <div style={{ display: "grid", gap: 14, alignContent: "start", textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BackButton label={t("live.leave")} onClick={onLeave} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: colors.muted }}>{state?.class_name}</div>
          <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 19, color: colors.text }}>{t("live.title")}</div>
        </div>
      </div>
      {phase === "removed" && <div role="alert" style={{ ...panel, color: colors.text }}>{t("errors.liveRemoved")}</div>}
      {error && phase !== "removed" && <div role="alert" style={{ fontSize: 14, color: colors.danger }}>{error.message}</div>}
      {phase === "lobby" && <LobbyWait state={state} />}
      {phase === "question" && <div style={{ ...panel, color: colors.text }}>{state.question.prompt}</div>}
      {phase === "finished" && <div style={{ ...panel, color: colors.text }}>{t("live.finished")}</div>}
    </div>
  );
}
