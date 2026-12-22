import { useCallback, useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, panel } from '../../styles/theme';
import { liveQuizState, liveQuizAnswer } from '../../lib/api';
import { statusTopic, goalLine, playPhase, LIVE_RIGHT_PAUSE_MS } from '../../lib/liveQuiz';
import useLiveSync from './useLiveSync';
import LiveResult from './LiveResult';
import AvatarPicture from '../AvatarPicture';
import BackButton from '../BackButton';
import PosChip from '../PosChip';
import { t, tx } from '../../i18n';
import { sfxCorrect, sfxMiss } from '../../lib/sfx';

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

// My score toward the goal (points: 7 / 10; clear: cards cleared / all cards) and the combo.
export function ScoreBar({ me, total, combo }) {
  const pct = Math.max(0, Math.min(1, (me?.progress ?? 0) / Math.max(1, total || 1)));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ flex: 1, height: 14, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}>
        <div className="live-bar" style={{ width: `${pct * 100}%`, height: "100%", borderRadius: 999, background: colors.accent }} />
      </div>
      <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 20, color: colors.gold, whiteSpace: "nowrap" }}>
        {t("live.progress", { n: me?.progress ?? 0, total })}
      </span>
      {combo >= 2 && (
        <span key={combo} className="live-pop" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 16, color: colors.accentInk, background: colors.accent, borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap" }}>
          {t("live.combo")} ×{combo}
        </span>
      )}
    </div>
  );
}

// One question: the prompt (with its part of speech) and the 4 options in a 2 × 2 grid.
// feedback: { chosen, right, correct } after answering (colors the options); locked: the lockout
// bar runs for lockMs. Taps are ignored while busy, after answering or while locked.
export function QuestionView({ question, feedback = null, lockMs = 0, lockKey = 0, busy = false, wide = false, onAnswer }) {
  const toEnglish = question.direction === "jp2en";
  const stopped = busy || !!feedback || lockMs > 0;
  return (
    <div className="study-fill" style={{ gap: 14 }}>
      <div style={{ ...panel, flex: "1 1 auto", minHeight: 140, display: "grid", alignContent: "center", justifyItems: "center", gap: 10, textAlign: "center", padding: "16px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: colors.accentText }}>{t(`live.direction.${question.direction}`)}</span>
          {question.pos && <PosChip pos={question.pos} />}
        </div>
        <div lang={toEnglish ? "ja" : "en"} style={{ fontFamily: toEnglish ? undefined : fontDisplay, fontWeight: 700, fontSize: "clamp(28px, 6vh, 52px)", color: colors.text, overflowWrap: "anywhere", lineHeight: 1.2 }}>
          {question.prompt}
        </div>
        {feedback && (
          <div role="status" style={{ fontSize: 20, fontWeight: 700, color: feedback.right ? colors.right : colors.wrong }}>
            {feedback.right ? t("live.right") : t("live.wrong")}
          </div>
        )}
      </div>
      {lockMs > 0 && (
        <div aria-label={t("live.lockedAria")} role="progressbar" style={{ height: 8, borderRadius: 999, background: colors.surface2, overflow: "hidden" }}>
          <div key={lockKey} className="live-lock" style={{ height: "100%", background: colors.wrong, animationDuration: `${lockMs}ms` }} />
        </div>
      )}
      <div role="group" aria-label={t("live.optionsLabel")} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {question.options.map((o) => {
          const isCorrect = feedback && o.id === feedback.correct;
          const isWrongPick = feedback && !feedback.right && o.id === feedback.chosen;
          return (
            <button
              key={o.id} type="button" disabled={stopped} onClick={() => onAnswer(o.id)} lang={toEnglish ? "en" : "ja"}
              style={{
                minHeight: wide ? 88 : 72, padding: "10px 12px", borderRadius: 18, cursor: stopped ? "default" : "pointer",
                border: `${isWrongPick ? 3 : 2}px solid ${isCorrect ? colors.right : isWrongPick ? colors.wrong : colors.line}`,
                background: isCorrect ? colors.right : colors.surface,
                color: isCorrect ? colors.rightInk : isWrongPick ? colors.wrong : colors.text,
                fontFamily: toEnglish ? fontDisplay : undefined, fontWeight: 700, fontSize: wide ? 24 : 19, lineHeight: 1.25,
                overflowWrap: "anywhere", opacity: stopped && !isCorrect && !isWrongPick ? 0.7 : 1,
              }}
            >
              {o.text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ライブクイズ (student, App view 'live'). Listens to the class's status topic (start, end, removed)
// and polls every 3 s while Realtime isn't connected. initial: the state live_quiz_join returned.
// After an answer the answered question stays for a moment (✓ for 0.7 s; a wrong answer until the
// server's lockout ends), then the next one, which already came with the answer.
export default function LivePlay({ quizId, initial, wide = false, onLeave }) {
  const [state, setState] = useState(initial ?? null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null); // { question, chosen, right, correct, ms, key }
  const [locked, setLocked] = useState(null); // { ms, key }: answered while still locked out
  const timer = useRef(null);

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

  useEffect(() => () => clearTimeout(timer.current), []);
  const later = (ms, fn) => { clearTimeout(timer.current); timer.current = setTimeout(fn, ms); };

  async function answer(option) {
    const question = state?.question;
    if (!question || busy || feedback) return;
    setBusy(true);
    try {
      const reply = await liveQuizAnswer(quizId, option, question.seq);
      if (reply.locked) {
        const key = Date.now();
        setLocked({ ms: reply.locked_ms, key });
        later(reply.locked_ms, () => setLocked(null));
        setState(reply);
      } else if (reply.stale) {
        setState(reply);
      } else {
        // 効果音: a wrong answer gets only the soft tone (as まだ), never a buzz: 30 iPads answer at
        // about the same moment, and a buzz would tell the room who was wrong.
        if (reply.right) sfxCorrect(); else sfxMiss();
        const ms = reply.right ? LIVE_RIGHT_PAUSE_MS : Math.max(LIVE_RIGHT_PAUSE_MS, reply.locked_ms || 0);
        setFeedback({ question, chosen: option, right: reply.right, correct: reply.correct_option, ms, key: Date.now() });
        setState(reply);
        later(ms, () => setFeedback(null));
      }
      setError(null);
    } catch (e) {
      console.error(e);
      if (e.code === "quiz_not_playing") refresh();
      else setError(e);
    } finally {
      setBusy(false);
    }
  }

  const showFinished = phase === "finished" && !feedback;
  const question = feedback?.question ?? state?.question;
  const lockMs = feedback && !feedback.right ? feedback.ms : locked?.ms ?? 0;
  const lockKey = feedback?.key ?? locked?.key ?? 0;

  return (
    <div className="study-fill" style={{ gap: 12, textAlign: "left" }}>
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
      {(phase === "question" || (phase === "finished" && feedback)) && question && (
        <>
          <ScoreBar me={state.me} total={state.total} combo={state.me?.combo ?? 0} />
          <QuestionView question={question} feedback={feedback} lockMs={lockMs} lockKey={lockKey} busy={busy} wide={wide} onAnswer={answer} />
        </>
      )}
      {showFinished && <LiveResult state={state} wide={wide} onLeave={onLeave} />}
      {phase === "question" && (
        <div aria-hidden="true" style={{ fontSize: 13, color: colors.muted, textAlign: "center" }}>
          {tx("live.correctCount", { n: <span style={{ fontFamily: fontDisplay, fontWeight: 700 }}>{state.me?.correct ?? 0}</span>, count: state.me?.correct ?? 0 })}
        </div>
      )}
    </div>
  );
}
