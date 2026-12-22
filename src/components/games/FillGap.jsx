import { Fragment, useEffect, useRef, useState } from 'react';
import { colors, fontBody, fontDisplay, btnGhost, mix } from '../../styles/theme';
import { gapPick, gapTyped, gapGiveUp, gapAdvance, gapCheck } from '../../lib/games/gap';
import { GAP_REVEAL_MS, GAP_TYPING_REVEAL_MS } from '../../lib/games/config';
import PosChip from '../PosChip';
import { OptionButton } from './ListeningPick';
import TypingBox from './TypingBox';
import { shakeElement } from '../../lib/games/shake';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong, sfxMiss } from '../../lib/sfx';
import { useCountSound } from './useCountSound';

const TAP_GUARD_MS = 250; // a double tap can't answer the next question by accident

// The sentence with its gap(s). filled: the answer shown in the gap (after answering), else empty.
// The dictionary form (hint, e.g. "(run)") sits small under the first gap.
export function GapSentence({ question, filled = null, wide = false }) {
  const width = `${Math.max(4, question.answer.length + 1)}ch`;
  const firstGap = question.parts.findIndex((p) => p.gap);
  return (
    <p lang="en" style={{
      margin: 0, fontFamily: fontDisplay, fontWeight: 600, color: colors.text, textAlign: "center", textWrap: "balance",
      fontSize: wide ? "clamp(24px, 4vh, 36px)" : "clamp(21px, 3.4vh, 30px)", lineHeight: question.hint ? 2.1 : 1.6, overflowWrap: "anywhere",
    }}>
      {question.parts.map((p, i) => {
        if (!p.gap) return <Fragment key={i}>{p.text}</Fragment>;
        const hint = i === firstGap ? question.hint : null;
        return (
          <span key={i} data-gap="" aria-label={filled ?? t("games.gap.blank")} style={{
            position: "relative", display: "inline-block", minWidth: width, padding: "0 4px", textAlign: "center", lineHeight: 1.25,
            borderBottom: `3px solid ${filled ? colors.right : colors.accent}`, color: colors.right,
            background: filled ? mix(colors.right, "transparent", 12) : mix(colors.accent, "transparent", 10), borderRadius: "6px 6px 0 0",
          }}>
            <span aria-hidden={!filled}>{filled ?? " "}</span>
            {hint && (
              <span aria-label={t("games.gap.hint", { word: hint })} style={{
                position: "absolute", top: "100%", left: "50%", transform: "translateX(-50%)", marginTop: 2, whiteSpace: "nowrap",
                fontFamily: fontBody, fontWeight: 400, fontSize: "max(13px, 0.5em)", lineHeight: 1.2, color: colors.muted,
              }}>({hint})</span>
            )}
          </span>
        );
      })}
    </p>
  );
}

// 穴うめ: 10 sentences, each with its word blanked out and the Japanese translation under it.
// タップ: 4 English choices in the answer's form (right = +1 and the next at once; wrong = the right
// one shows, then the next). タイピング: one box (exact = right; close = おしい, one more try; wrong,
// a 2nd miss or わからない = the answer shows, then the next).
// start: from gapStart(). inputRef: the typing box (GameScreen focuses it inside the スタート tap, so
// the iPad keyboard opens; the box is never re-created, so it stays open). onProgress(label), onDone({ score }).
export default function FillGap({ start, wide = false, inputRef, onProgress, onDone }) {
  const [state, setState] = useState(start);
  const [typed, setTyped] = useState("");
  const [lastRight, setLastRight] = useState(false);
  // 効果音: right; おしい (soft, one more try); wrong / わからない (the answer shows).
  useCountSound(state.correct, sfxCorrect);
  useCountSound(state.close ? 1 : 0, sfxMiss);
  useCountSound(state.reveal ? 1 : 0, sfxWrong);
  const shownAt = useRef(0);
  const boxRef = useRef(null);
  const typing = state.mode === "typing";
  const item = state.done ? null : state.items[state.index];
  const total = state.items.length;

  useEffect(() => { onProgress(t("games.question", { n: Math.min(state.index + 1, total), total })); }, [state.index, total, onProgress]);
  useEffect(() => { if (state.done) onDone({ score: state.correct }); }, [state.done, state.correct, onDone]);
  useEffect(() => { shownAt.current = performance.now(); }, [state.index]);

  // A shown answer stays for a moment, then the next question.
  useEffect(() => {
    if (!state.reveal) return undefined;
    const id = setTimeout(() => { setTyped(""); setState((s) => gapAdvance(s)); }, typing ? GAP_TYPING_REVEAL_MS : GAP_REVEAL_MS);
    return () => clearTimeout(id);
  }, [state.reveal, typing]);

  // Typing: when the iPad keyboard opens, keep the page at the top (the sentence and the box are
  // at the top of the game, so they stay above the keyboard).
  useEffect(() => {
    if (!typing) return undefined;
    const vv = window.visualViewport;
    const onResize = () => { if (window.scrollY > 0) window.scrollTo(0, 0); };
    vv?.addEventListener("resize", onResize);
    return () => vv?.removeEventListener("resize", onResize);
  }, [typing]);

  function answered(next) {
    setLastRight(next.correct > state.correct);
    setState(next);
  }

  function pick(option, e) {
    if (!item || state.reveal || e.timeStamp - shownAt.current < TAP_GUARD_MS) return;
    answered(gapPick(state, option.id));
  }

  function onEnter() {
    if (!item || state.reveal || !typed.trim()) return;
    const verdict = gapCheck(typed, item);
    const next = gapTyped(state, verdict);
    if (next.close && !state.close) shakeElement(boxRef.current); // おしい: the text stays to fix
    else if (!next.reveal) setTyped("");
    answered(next);
  }

  function giveUp() {
    if (!item || state.reveal) return;
    answered(gapGiveUp(state));
  }

  if (!item) return null;
  const reveal = state.reveal;
  const optionState = (o) => !reveal ? "idle" : o.id === item.word.id ? "right" : o.id === reveal.picked ? "wrong" : "dim";
  const status = reveal ? t("games.wrong") : state.close ? t("games.gap.close") : lastRight ? t("games.right") : "";
  const statusColor = reveal ? colors.wrong : state.close ? colors.gold : colors.right;

  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{
        flex: typing ? "none" : "1 1 auto", display: "grid", alignContent: "center", justifyItems: "center", gap: 10,
        padding: wide ? "20px 28px" : "16px 18px", borderRadius: 20, background: colors.surface, border: `2px solid ${colors.line}`,
      }}>
        <GapSentence key={state.index} question={item.question} filled={reveal ? item.question.answer : null} wide={wide} />
        <p lang="ja" style={{ margin: 0, fontSize: wide ? 18 : 16, color: colors.muted, textAlign: "center", textWrap: "balance" }}>{item.word.exampleJa}</p>
        <span style={{ minHeight: 24 }}><PosChip pos={item.word.pos} fontSize={12} /></span>
      </div>
      <div role="status" aria-live="polite" style={{ minHeight: 24, textAlign: "center", fontWeight: 700, color: statusColor }}>{status}</div>
      {typing ? (
        <div ref={boxRef} style={{ display: "flex", gap: 10, alignItems: "stretch" }}>
          <div style={{ flex: "1 1 auto", minWidth: 0 }}>
            <TypingBox inputRef={inputRef} value={typed} onChange={(v) => { if (!reveal) setTyped(v); }} onEnter={onEnter}
              placeholder={t("games.gap.typeHere")} readOnly={!!reveal} />
          </div>
          <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={giveUp} disabled={!!reveal}
            style={{ ...btnGhost, minHeight: 56, padding: "0 16px", fontWeight: 700, whiteSpace: "nowrap" }}>
            {t("review.dontKnow")}
          </button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
          {item.options.map((o) => (
            <OptionButton key={`${state.index}-${o.id}`} lang="en" text={o.text} state={optionState(o)} disabled={!!reveal} onPick={(e) => pick(o, e)} />
          ))}
        </div>
      )}
    </div>
  );
}
