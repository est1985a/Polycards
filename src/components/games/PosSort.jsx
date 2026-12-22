import { useEffect, useState } from 'react';
import { colors, fontBody, fontDisplay, panel, mix } from '../../styles/theme';
import { posSortTap } from '../../lib/games/possort';
import { POSSORT_PENALTY_MS } from '../../lib/games/config';
import PosSheet from '../PosSheet';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong } from '../../lib/sfx';
import { useCountSound } from './useCountSound';

// One bin. state: 'idle' | 'wrong' (shakes) | 'hint' (the right bin after 2 wrong tries).
export function PosBin({ pos, state, shakeKey, onTap }) {
  const hint = state === "hint";
  const wrong = state === "wrong";
  return (
    <button
      type="button"
      key={wrong ? `w${shakeKey}` : "b"}
      className={wrong ? "game-shake" : undefined}
      onClick={onTap}
      style={{
        minHeight: 72, height: "100%", width: "100%", borderRadius: 18, cursor: "pointer", padding: "10px 8px",
        display: "grid", placeItems: "center", fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(16px, min(3.4vh, 5vw), 28px)",
        color: wrong ? colors.wrong : colors.text,
        background: hint ? mix(colors.gold, colors.surface, 22) : colors.surface2,
        border: `3px ${hint ? "solid" : "dashed"} ${hint ? colors.gold : wrong ? colors.wrong : colors.line}`,
        boxShadow: hint ? `0 0 16px ${mix(colors.gold, "transparent", 45)}` : "none",
      }}
    >
      {t(`pos.label.${pos}`)}
    </button>
  );
}

// The word to sort: English and its Japanese meaning (the meaning decides the part of speech).
export function PosSortWord({ word, onHelp }) {
  return (
    <div style={{ ...panel, position: "relative", display: "grid", justifyItems: "center", alignContent: "center", gap: 6, padding: "18px 56px", minHeight: "clamp(120px, 24vh, 220px)", textAlign: "center" }}>
      <button type="button" onClick={onHelp} aria-label={t("games.possort.help")} aria-haspopup="dialog"
        style={{ position: "absolute", top: 6, right: 6, width: 44, height: 44, borderRadius: 999, border: `2px solid ${colors.line}`, background: colors.surface2, color: colors.muted, fontWeight: 700, fontSize: 18, cursor: "pointer" }}>
        ?
      </button>
      <span lang="en" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: "clamp(32px, 6.5vh, 56px)", lineHeight: 1.1, color: colors.text, overflowWrap: "anywhere" }}>{word.en}</span>
      <span lang="ja" style={{ fontSize: "clamp(17px, 2.8vh, 24px)", fontWeight: 700, color: colors.muted }}>{word.jp}</span>
    </div>
  );
}

// 品詞ソート: a word with its meaning, tap the bin of its part of speech. A wrong bin shakes and adds
// 2 seconds ("+2秒") and the word stays; after the 2nd wrong try the right bin lights up. The (?)
// opens the 品詞 pop-up (nothing highlighted, so it never gives the answer away).
// start: from posSortStart(). onPenalty(totalMs), onProgress(label), onDone({ score }).
export default function PosSort({ start, wide = false, onPenalty, onProgress, onDone }) {
  const [state, setState] = useState(start);
  const [help, setHelp] = useState(false);
  // 効果音: a word in the right bin, a wrong bin.
  useCountSound(state.index, sfxCorrect);
  useCountSound(state.mistakes, sfxWrong);

  useEffect(() => { onPenalty(state.penaltyMs); }, [state.penaltyMs, onPenalty]);
  useEffect(() => { onProgress(t("games.question", { n: Math.min(state.index + 1, state.words.length), total: state.words.length })); }, [state.index, state.words.length, onProgress]);
  useEffect(() => { if (state.done) onDone({ score: 0 }); }, [state.done, onDone]);

  if (state.done) return null;
  const word = state.words[state.index];
  const bins = state.bins;
  const cols = wide ? bins.length : Math.min(2, bins.length);
  const binState = (pos) => state.highlight === pos ? "hint" : state.wrong?.bin === pos ? "wrong" : "idle";
  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateRows: "auto 1fr", gap: wide ? 24 : 16, position: "relative" }}>
      {state.wrong && (
        <span key={state.mistakes} className="game-float" aria-hidden="true"
          style={{ position: "absolute", top: -6, left: "50%", transform: "translateX(-50%)", zIndex: 2, fontFamily: fontDisplay, fontWeight: 700, fontSize: 22, color: colors.wrong }}>
          {t("games.penalty", { n: POSSORT_PENALTY_MS / 1000 })}
        </span>
      )}
      <PosSortWord key={state.index} word={word} onHelp={() => setHelp(true)} />
      <div role="group" aria-label={t("games.possort.binsLabel")} style={{
        display: "grid", gap: wide ? 16 : 12, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridAutoRows: "minmax(72px, 1fr)", maxHeight: wide ? 220 : "none", minHeight: 0,
      }}>
        {bins.map((pos) => <PosBin key={pos} pos={pos} state={binState(pos)} shakeKey={state.mistakes} onTap={() => setState((s) => posSortTap(s, pos))} />)}
      </div>
      {help && <PosSheet highlight={null} onClose={() => setHelp(false)} />}
    </div>
  );
}
