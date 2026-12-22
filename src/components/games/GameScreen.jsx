import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { colors, fontDisplay, panel, btnPrimary, btnGhost } from '../../styles/theme';
import { gameWords } from '../../lib/games/words';
import { setupGame, playRound, bestText, MODE_GAMES } from '../../lib/games/play';
import { seconds } from '../../lib/games/scoring';
import { isScoreGame, SPEED_MS, ROUND_SIZE } from '../../lib/games/config';
import { useGameClock } from '../../lib/games/useGameClock';
import { saveGameResult } from '../../lib/api';
import BackButton from '../BackButton';
import { GameIcon } from './GameTiles';
import MatchRush from './MatchRush';
import ListeningPick from './ListeningPick';
import Scramble from './Scramble';
import Memory from './Memory';
import SpeedQuiz from './SpeedQuiz';
import PosSort from './PosSort';
import WordRain, { GameModeSwitch } from './WordRain';
import FillGap from './FillGap';
import { saveRainMode } from '../../lib/games/rain';
import { saveGapMode } from '../../lib/games/gap';
import { HANDWRITING_ENABLED } from '../../handwriting/config';
import { t } from '../../i18n';
import { sfxFinish, sfxNewBest } from '../../lib/sfx';
import SoundToggles from '../SoundToggles';


// localStorage, or null when the browser blocks it.
function storage() {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
}

// The ready screen (every way into a game ends here): the game, the words, the best, スタート.
// bestGame: the id the best is kept under (Word Rain's and 穴うめ's typing modes have their own);
// extra: a control shown above スタート (their タップ / タイピング switch).
export function ReadyPanel({ game, bestGame = game, title, count, best, singlePack, extra = null, onStart }) {
  const line = singlePack ? bestText(bestGame, best) : null;
  return (
    <div style={{ ...panel, display: "grid", gap: 14, justifyItems: "center", textAlign: "center", padding: 28, width: "100%", maxWidth: 560, margin: "auto", boxSizing: "border-box" }}>
      <span style={{ color: colors.gold }}><GameIcon game={game} size={64} /></span>
      <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 30, fontWeight: 700, color: colors.text }}>{t(`games.${game}.name`)}</h2>
      <p style={{ margin: 0, fontSize: 16, color: colors.text }}>{t(`games.${game}.description`)}</p>
      <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{title} · {t("games.wordCount", { n: count, count })}</p>
      {extra}
      {line && <p style={{ margin: 0, fontWeight: 700, color: colors.gold }}>{line}</p>}
      <button type="button" onClick={onStart} style={{ ...btnPrimary, minHeight: 64, minWidth: 240, fontSize: 24, fontFamily: fontDisplay }}>
        {t("games.start")}
      </button>
      {!singlePack && <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.bestNote")}</p>}
      <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.noLevels")}</p>
    </div>
  );
}

// The result: the time (or correct count), and for a single pack the best and ベスト更新！.
// saved: what save_game_result answered (null = not saved / still saving / a mix).
// bestGame: the id the best is kept under. Speed Quiz shows only the count (its time is always 60 s).
export function GameResult({ game, bestGame = game, result, total, singlePack, best, saved, onAgain, onBack }) {
  const scored = isScoreGame(bestGame);
  const timed = game !== "speed";
  const newBest = !!saved?.is_new_best;
  const shownBest = saved ? { score: saved.best_score, ms: saved.best_ms } : best;
  return (
    <div style={{ ...panel, display: "grid", gap: 14, justifyItems: "center", textAlign: "center", padding: 28, width: "100%", maxWidth: 560, margin: "auto", boxSizing: "border-box" }}>
      <span style={{ color: colors.gold }}><GameIcon game={game} size={48} /></span>
      <div style={{ fontSize: 15, color: colors.muted }}>{scored ? t("games.correct") : t("games.time")}</div>
      <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 56, lineHeight: 1, color: colors.gold }}>
        {!scored ? t("games.seconds", { n: seconds(result.ms) }) : timed ? t("games.score", { n: result.score, total }) : result.score}
      </div>
      {scored && timed && <div style={{ fontSize: 15, color: colors.muted }}>{t("games.time")} {t("games.seconds", { n: seconds(result.ms) })}</div>}
      {newBest && <div className="game-best" role="status" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.gold }}>{t("games.newBest")}</div>}
      {singlePack && shownBest && !newBest && <div style={{ fontWeight: 700, color: colors.text }}>{bestText(bestGame, shownBest)}</div>}
      {!singlePack && <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.bestNote")}</p>}
      <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.noLevels")}</p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
        <button type="button" onClick={onBack} style={{ ...btnGhost, minHeight: 52, minWidth: 140, fontWeight: 700 }}>{t("games.back")}</button>
        <button type="button" onClick={onAgain} style={{ ...btnPrimary, minHeight: 52, minWidth: 160, fontWeight: 700 }}>{t("games.again")}</button>
      </div>
    </div>
  );
}

// A whole game: ready (スタート) → play → result → もう一度 (ready again, new random words) / もどる.
// baseWords: every word of the chosen source; deckId: the single pack (bests saved), else null.
// bestFor(id): the saved best for this pack under that best id ({ score, ms } or null).
// onSaved(row): a result was saved.
export default function GameScreen({ game, title, baseWords, deckId = null, bestFor = () => null, speech = null, wide = false, sfx = true, onSfxChange = null, onBack, onSaved = () => {} }) {
  const singlePack = deckId != null;
  // Word Rain and 穴うめ: タップ / タイピング, chosen on the ready screen and remembered on this device
  // only, each under its own key (never the review answer mode). Each mode keeps its own best.
  const modeGame = MODE_GAMES[game] ?? null;
  const [mode, setMode] = useState(() => (modeGame ? modeGame.load(storage(), HANDWRITING_ENABLED) : "tap"));
  const bestGame = modeGame ? modeGame.bestId(mode) : game;
  const best = bestFor(bestGame);
  const inputRef = useRef(null); // the typing box (Word Rain, 穴うめ)
  const [phase, setPhase] = useState("ready");
  const [setup, setSetup] = useState(null);
  const [round, setRound] = useState(0);
  const [progress, setProgress] = useState("");
  const [penalty, setPenalty] = useState(0);
  const [result, setResult] = useState(null);
  const [saved, setSaved] = useState(null);
  const clock = useGameClock();
  const penaltyRef = useRef(0);
  const scoreRef = useRef(0); // Speed Quiz's count, read when the time is up
  const slow = !!speech?.slow;
  const usableCount = gameWords(game, baseWords, { singlePack }).length;
  const preview = game === "gap" ? Math.min(ROUND_SIZE, usableCount) : usableCount; // 穴うめ asks 10 at most

  function chooseMode(next) {
    setMode(next);
    if (game === "rain") saveRainMode(storage(), next);
    if (game === "gap") saveGapMode(storage(), next);
  }

  function start() {
    const s = setupGame(game, baseWords, singlePack, Math.random, { mode });
    // The first recording plays inside this tap, so iPad Safari allows it (and the ones after).
    if (game === "listening") playRound(s.rounds[0], slow);
    penaltyRef.current = 0;
    scoreRef.current = 0;
    // Typing (Word Rain, 穴うめ): the box must get focus inside this tap, or the iPad keyboard won't open.
    // flushSync draws the game now, so the box exists before the tap ends.
    flushSync(() => {
      setPenalty(0);
      setSetup(s);
      setResult(null);
      setSaved(null);
      setRound((r) => r + 1);
      setPhase("play");
    });
    inputRef.current?.focus({ preventScroll: true });
    clock.start();
  }

  const onPenalty = useCallback((ms) => { penaltyRef.current = ms; setPenalty(ms); }, []);
  // stopClock is stable (the clock object itself is new on every tick), so onDone stays the same
  // function for the whole game and never restarts a child's timers.
  const stopClock = clock.stop;
  // fixedMs: Speed Quiz always lasts SPEED_MS.
  const onDone = useCallback(({ score, fixedMs = null }) => {
    const ms = fixedMs ?? stopClock() + penaltyRef.current;
    if (fixedMs != null) stopClock();
    const res = { score, ms };
    setResult(res);
    setPhase("result");
    sfxFinish();
    if (singlePack) {
      saveGameResult(deckId, bestGame, score, ms).then((row) => {
        if (!row) return;
        if (row.is_new_best) sfxNewBest(); // the same jingle as 自己ベスト更新！ (it stops the finish sound)
        setSaved(row);
        onSaved({ deck_id: deckId, game: bestGame, best_ms: row.best_ms, best_score: row.best_score, plays: row.plays });
      });
    }
  }, [stopClock, singlePack, deckId, bestGame, onSaved]);

  // Speed Quiz: the clock counts down from 60 s and ends the game.
  const onScore = useCallback((n) => { scoreRef.current = n; }, []);
  const countdown = game === "speed";
  const timeUp = countdown && phase === "play" && clock.elapsed >= SPEED_MS;
  useEffect(() => {
    if (timeUp) onDone({ score: scoreRef.current, fixedMs: SPEED_MS });
  }, [timeUp, onDone]);

  const time = countdown ? Math.max(0, SPEED_MS - clock.elapsed) : clock.elapsed + penalty;
  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 12, textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <BackButton label={phase === "play" ? t("games.quit") : t("games.back")} onClick={onBack} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 18, color: colors.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t(`games.${game}.name`)}</div>
          <div style={{ fontSize: 13, color: colors.muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {title}{phase === "play" && progress ? ` · ${progress}` : ""}
          </div>
        </div>
        {phase === "play" && (
          <div aria-label={countdown ? t("games.timeLeft") : t("games.time")} style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.gold, fontVariantNumeric: "tabular-nums" }}>
            {t("games.seconds", { n: seconds(time) })}
          </div>
        )}
        {/* 効果音 only: in the games the voice is part of the game (Listening), not auto-play. */}
        {onSfxChange && <SoundToggles sfx={sfx} onSfxChange={onSfxChange} />}
      </div>
      {phase === "ready" && (
        <ReadyPanel game={game} bestGame={bestGame} title={title} count={preview} best={best} singlePack={singlePack} onStart={start}
          extra={modeGame ? <GameModeSwitch mode={mode} onChange={chooseMode} labelKey={`games.${game}.modeLabel`} /> : null} />
      )}
      {phase === "play" && setup?.game === "match" && <MatchRush key={round} start={setup.start} wide={wide} onPenalty={onPenalty} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "listening" && <ListeningPick key={round} rounds={setup.rounds} slow={slow} wide={wide} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "rain" && <WordRain key={round} start={setup.start} wide={wide} inputRef={inputRef} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "gap" && <FillGap key={round} start={setup.start} wide={wide} inputRef={inputRef} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "possort" && <PosSort key={round} start={setup.start} wide={wide} onPenalty={onPenalty} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "speed" && <SpeedQuiz key={round} words={setup.words} wide={wide} onScore={onScore} onProgress={setProgress} />}
      {phase === "play" && setup?.game === "memory" && <Memory key={round} start={setup.start} wide={wide} onProgress={setProgress} onDone={onDone} />}
      {phase === "play" && setup?.game === "scramble" && <Scramble key={round} words={setup.words} slow={slow} wide={wide} onPenalty={onPenalty} onProgress={setProgress} onDone={onDone} />}
      {phase === "result" && result && (
        <GameResult game={game} bestGame={bestGame} result={result} total={setup?.count ?? 0} singlePack={singlePack} best={best} saved={saved}
          onAgain={() => setPhase("ready")} onBack={onBack} />
      )}
    </div>
  );
}
