import { useEffect, useState } from 'react';
import { colors, fontBody, fontDisplay, mix } from '../../styles/theme';
import { matchTap } from '../../lib/games/match';
import { MATCH_PENALTY_MS } from '../../lib/games/config';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong } from '../../lib/sfx';
import { useCountSound } from './useCountSound';

// One tile. state: 'idle' | 'selected' | 'matched' | 'wrong'. wrongKey restarts the shake.
export function MatchTile({ text, lang, state, wrongKey, onTap }) {
  const selected = state === "selected";
  return (
    <button
      type="button"
      lang={lang}
      key={state === "wrong" ? `w${wrongKey}` : "t"}
      className={state === "matched" ? "game-pop" : state === "wrong" ? "game-shake" : undefined}
      aria-pressed={selected}
      disabled={state === "matched"}
      onClick={onTap}
      style={{
        minHeight: 56, height: "100%", width: "100%", padding: "6px 10px", borderRadius: 14, cursor: "pointer",
        display: "grid", placeItems: "center", textAlign: "center", overflowWrap: "anywhere",
        fontFamily: lang === "en" ? fontDisplay : fontBody, fontWeight: 700, fontSize: "clamp(15px, 2.4vh, 20px)", lineHeight: 1.2,
        color: state === "wrong" ? colors.wrong : state === "matched" ? colors.right : colors.text,
        background: selected ? mix(colors.accent, colors.surface, 28) : state === "matched" ? mix(colors.right, colors.surface, 14) : colors.surface,
        border: `2px solid ${selected ? colors.accent : state === "matched" ? colors.right : state === "wrong" ? colors.wrong : colors.line}`,
        boxShadow: selected ? `0 0 0 3px ${mix(colors.accent, "transparent", 35)}` : "none",
      }}
    >
      {text}
    </button>
  );
}

// マッチラッシュ: tap an English tile and its Japanese tile. A right pair pops away, a wrong pair
// shakes and adds 2 seconds ("+2秒"). Board after board; the clock (GameScreen's) runs across them.
// boards: from buildBoards(). onPenalty(totalMs) and onDone() report to GameScreen.
export function MatchBoard({ state, wide, onTap }) {
  const board = state.boards[state.board];
  const byId = new Map(board.words.map((w) => [w.id, w]));
  const cols = wide ? 2 : 1;
  const rows = Math.ceil(board.words.length / cols);
  const tileState = (side, id) => {
    if (state.matched.includes(id)) return "matched";
    if (state.selected[side] === id) return "selected";
    if (state.wrong && state.wrong[side] === id) return "wrong";
    return "idle";
  };
  const column = (side) => (
    <div style={{ display: "grid", gap: 10, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(56px, 1fr))`, minHeight: 0 }}>
      {board[side].map((id) => (
        <MatchTile
          key={`${state.board}-${side}-${id}`}
          text={side === "en" ? byId.get(id).en : byId.get(id).jp}
          lang={side === "en" ? "en" : "ja"}
          state={tileState(side, id)}
          wrongKey={state.mistakes}
          onTap={() => onTap(side, id)}
        />
      ))}
    </div>
  );
  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateColumns: "1fr 1fr", gap: wide ? 24 : 10 }}>
      {column("en")}
      {column("jp")}
    </div>
  );
}

export default function MatchRush({ start, wide = false, onPenalty, onProgress, onDone }) {
  const [state, setState] = useState(start);

  useEffect(() => { onPenalty(state.penaltyMs); }, [state.penaltyMs, onPenalty]);
  useEffect(() => { onProgress(t("games.board", { n: state.board + 1, total: state.boards.length })); }, [state.board, state.boards.length, onProgress]);
  useEffect(() => { if (state.done) onDone({ score: 0 }); }, [state.done, onDone]);
  // 効果音: every pair found (across boards) and every wrong pair.
  const pairsFound = state.boards.slice(0, state.board).reduce((n, b) => n + b.words.length, 0) + state.matched.length;
  useCountSound(pairsFound, sfxCorrect);
  useCountSound(state.mistakes, sfxWrong);

  if (state.done) return null;
  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", position: "relative" }}>
      {state.wrong && (
        <span key={state.mistakes} className="game-float" aria-hidden="true"
          style={{ position: "absolute", top: -6, left: "50%", transform: "translateX(-50%)", zIndex: 2, fontFamily: fontDisplay, fontWeight: 700, fontSize: 22, color: colors.wrong }}>
          {t("games.penalty", { n: MATCH_PENALTY_MS / 1000 })}
        </span>
      )}
      <MatchBoard state={state} wide={wide} onTap={(side, id) => setState((s) => matchTap(s, side, id))} />
    </div>
  );
}
