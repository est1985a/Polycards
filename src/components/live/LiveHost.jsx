import { useCallback, useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, panel, btnPrimary, btnGhost } from '../../styles/theme';
import { liveQuizHostBoard, liveQuizStart, liveQuizEnd, liveQuizRemovePlayer } from '../../lib/api';
import { hostTopic, liveUrl, goalLine, applyLobbyEvent, applyPlayerEvent, playerCountAfter } from '../../lib/liveQuiz';
import { splitJoinCode } from '../../lib/classes';
import useLiveSync from './useLiveSync';
import LiveQr from './LiveQr';
import QrOverlay from './QrOverlay';
import RaceTrack from './RaceTrack';
import Podium from './Podium';
import AvatarPicture from '../AvatarPicture';
import BackButton from '../BackButton';
import { ErrorText } from '../ClassFields';
import { t, tx } from '../../i18n';

const bigNumber = (n) => <span style={{ fontFamily: fontDisplay, fontWeight: 700, color: colors.gold }}>{n}</span>;

// One student in the lobby: Polyavatar, nickname and × (asks once: a second tap removes).
export function LobbyPlayer({ player, asking, onAsk, onRemove, small = false }) {
  return (
    <div className="live-pop" style={{ ...panel, padding: small ? "6px 4px 6px 8px" : "8px 8px 8px 10px", display: "flex", alignItems: "center", gap: small ? 6 : 10, minWidth: 0 }}>
      <AvatarPicture avatar={player.avatar} size={small ? 32 : 44} label={t("leaderboard.avatarAlt")} />
      <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 17, color: colors.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{player.nickname}</span>
      {asking ? (
        <button type="button" onClick={onRemove} style={{ ...btnGhost, minHeight: 44, padding: "0 12px", fontSize: 14, color: colors.danger, borderColor: colors.danger }}>{t("live.removeConfirm")}</button>
      ) : (
        <button type="button" onClick={onAsk} aria-label={t("live.removeAria", { name: player.nickname })}
          style={{ flex: "none", width: small ? 36 : 44, height: 44, border: "none", borderRadius: 999, background: "transparent", color: colors.muted, fontSize: 22, cursor: "pointer" }}>×</button>
      )}
    </div>
  );
}

// Copy icon (two overlapping sheets), in the current text color.
function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

// The join address as a button: one tap copies the full https:// link. コピーしました for 2 s, or
// コピーできませんでした with the text selected so it can be copied by hand.
export function CopyLink({ url }) {
  const [state, setState] = useState(null); // 'copied' | 'failed' | null
  const textRef = useRef(null);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      timer.current = setTimeout(() => setState(null), 2000);
    } catch (e) {
      console.warn(e);
      setState("failed");
      const sel = window.getSelection?.();
      if (sel && textRef.current) sel.selectAllChildren(textRef.current);
    }
  }
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: 8 }}>
      <button type="button" onClick={copy} aria-label={t("live.copyLink")} title={t("live.copyLink")}
        style={{
          display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: "4px 12px", borderRadius: 12,
          background: "transparent", border: `2px solid ${colors.line}`, color: colors.text, fontSize: 15, cursor: "pointer", maxWidth: "100%",
        }}>
        <span ref={textRef} style={{ overflowWrap: "anywhere", textAlign: "left", userSelect: "text", WebkitUserSelect: "text" }}>{url.replace(/^https?:\/\//, "")}</span>
        <CopyIcon />
      </button>
      <span role="status" style={{ fontSize: 13, fontWeight: 700, color: state === "failed" ? colors.danger : colors.accentText }}>
        {state === "copied" ? t("live.copied") : state === "failed" ? t("live.copyFailed") : ""}
      </span>
    </div>
  );
}

// The lobby on the projector: the QR code, the big code and the address on one side; who has
// joined (popping in) and スタート on the other.
export function Lobby({ board, wide, origin, asking, onAsk, onRemove, onStart, busy, onEnlarge = () => {} }) {
  const quiz = board.quiz;
  const url = liveUrl(quiz.code, origin);
  const players = board.players ?? [];
  return (
    <div style={{ display: "grid", gap: 20, gridTemplateColumns: wide ? "minmax(300px, 400px) minmax(0, 1fr)" : "1fr", alignItems: "start" }}>
      <div style={{ ...panel, display: "grid", gap: 12, justifyItems: "center", textAlign: "center" }}>
        <button type="button" data-qr-button="" onClick={onEnlarge} aria-label={t("live.qrEnlarge")}
          style={{ display: "grid", justifyItems: "center", gap: 6, padding: 0, background: "transparent", border: "none", cursor: "zoom-in", color: colors.muted }}>
          <LiveQr text={url} size={wide ? 280 : 240} label={t("live.qrLabel")} />
          <span style={{ fontSize: 13 }}>{t("live.qrTapHint")}</span>
        </button>
        <div>
          <div style={{ fontSize: 13, color: colors.muted }}>{t("live.codeLabel")}</div>
          <div data-live-code="" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 64 : 48, letterSpacing: "0.12em", color: colors.gold, lineHeight: 1.1 }}>
            {splitJoinCode(quiz.code).join(" ")}
          </div>
        </div>
        <CopyLink url={url} />
        <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("live.scanOrType")}</p>
      </div>
      <div style={{ display: "grid", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div role="status" style={{ fontSize: wide ? 28 : 22, fontWeight: 700, color: colors.text }}>
            {tx("live.joined", { n: bigNumber(board.player_count), count: board.player_count })}
          </div>
          <button type="button" onClick={onStart} disabled={busy || board.player_count === 0}
            style={{ ...btnPrimary, minHeight: 56, minWidth: 180, fontSize: 22, fontFamily: fontDisplay, opacity: busy || board.player_count === 0 ? 0.5 : 1 }}>
            {busy ? t("live.starting") : t("live.start")}
          </button>
        </div>
        {players.length === 0 ? (
          <p style={{ margin: 0, fontSize: 16, color: colors.muted }}>{t("live.noPlayersYet")}</p>
        ) : (
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: `repeat(auto-fill, minmax(${wide ? 200 : 150}px, 1fr))` }}>
            {players.map((p) => (
              <LobbyPlayer key={p.player_id} player={p} small={!wide} asking={asking === p.player_id}
                onAsk={() => onAsk(p.player_id)} onRemove={() => onRemove(p.player_id)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ライブクイズ on the projector (teacher): lobby → race → podium. Listens to the host topic
// (joins, scores, status) and polls every 3 s while Realtime isn't connected.
// onBack: to the setup screen (the quiz keeps running). onGiveTicket(quiz): 優勝者にチケットを贈る.
// onNewQuiz: 新しいライブクイズ.
export default function LiveHost({ quizId, wide = false, onBack, onGiveTicket, onNewQuiz }) {
  const [board, setBoard] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'start' | 'end' | null
  const [asking, setAsking] = useState(null); // player id whose × was tapped once
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [qrOpen, setQrOpen] = useState(false); // タップで拡大 (lobby only)

  const load = useCallback(async () => {
    try {
      setBoard(await liveQuizHostBoard(quizId));
      setError(null);
    } catch (e) {
      console.error(e);
      setError(e.message);
    }
  }, [quizId]);

  const onEvent = useCallback((event, payload) => {
    if (event === "player") {
      setBoard((b) => (b ? {
        ...b,
        player_count: playerCountAfter(b, payload),
        players: b.quiz.status === "lobby" ? applyLobbyEvent(b.players, payload) : applyPlayerEvent(b.players, payload),
      } : b));
    } else if (event === "status") {
      load();
    }
  }, [load]);
  const connected = useLiveSync(hostTopic(quizId), onEvent, load);

  async function run(kind, fn) {
    setBusy(kind); setError(null);
    try {
      setBoard(await fn());
    } catch (e) {
      setError(e.message);
      load();
    } finally {
      setBusy(null);
    }
  }

  async function remove(playerId) {
    setAsking(null);
    await run(null, () => liveQuizRemovePlayer(quizId, playerId));
  }

  const quiz = board?.quiz;
  const goal = goalLine(quiz);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const inLobby = quiz?.status === "lobby";
  // The big QR code is drawn only in the lobby, so it closes by itself when the quiz starts.

  return (
    <div style={{ display: "grid", gap: 12, textAlign: "left", paddingTop: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <BackButton label={t("live.title")} onClick={onBack} />
        {quiz && (
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, color: colors.muted }}>{quiz.class_name}</div>
            <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: wide ? 24 : 19, color: colors.text }}>{goal && t(goal.key, { n: goal.n })}</div>
          </div>
        )}
        {quiz && quiz.status === "playing" && (
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {confirmEnd ? (
              <>
                <span style={{ fontSize: 14, color: colors.text, maxWidth: 320 }}>{t("live.endConfirm")}</span>
                <button type="button" onClick={() => setConfirmEnd(false)} style={{ ...btnGhost, minHeight: 44 }}>{t("common.cancel")}</button>
                <button type="button" onClick={() => { setConfirmEnd(false); run("end", () => liveQuizEnd(quizId)); }} disabled={!!busy}
                  style={{ ...btnGhost, minHeight: 44, color: colors.danger, borderColor: colors.danger }}>{busy === "end" ? t("live.ending") : t("live.end")}</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmEnd(true)} style={{ ...btnGhost, minHeight: 44 }}>{t("live.end")}</button>
            )}
          </div>
        )}
      </div>

      <ErrorText>{error}</ErrorText>
      {!board && !error && <p style={{ margin: 0, color: colors.muted }}>{t("common.loading")}</p>}

      {quiz?.status === "lobby" && (
        <Lobby board={board} wide={wide} origin={origin} asking={asking} onAsk={setAsking} onRemove={remove}
          onStart={() => run("start", () => liveQuizStart(quizId))} busy={busy === "start"} onEnlarge={() => setQrOpen(true)} />
      )}
      {inLobby && qrOpen && <QrOverlay url={liveUrl(quiz.code, origin)} code={quiz.code} onClose={() => setQrOpen(false)} />}
      {quiz?.status === "playing" && <RaceTrack board={board} wide={wide} />}
      {quiz?.status === "finished" && <Podium board={board} wide={wide} onGiveTicket={() => onGiveTicket?.(quiz)} onNewQuiz={onNewQuiz} />}

      {board && !connected && quiz?.status !== "finished" && (
        <p style={{ margin: 0, fontSize: 12, color: colors.muted }}>{t("live.polling")}</p>
      )}
    </div>
  );
}
