import { useEffect, useRef, useState } from 'react';
import { colors, fontDisplay } from '../../styles/theme';
import { speedStart, speedAdvance } from '../../lib/games/speed';
import { SPEED_WRONG_MS } from '../../lib/games/config';
import PosChip from '../PosChip';
import { OptionButton } from './ListeningPick';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong } from '../../lib/sfx';

const TAP_GUARD_MS = 250; // a double tap can't answer the next question by accident

// The question: the English word (with its 品詞 chip) and the 4 Japanese meanings.
// chosen: the option picked after a wrong answer (the right one is then shown), else null.
export function SpeedQuestion({ question, chosen = null, wide = false, onPick }) {
  const { word, options } = question;
  const answered = chosen != null;
  const stateOf = (o) => !answered ? "idle" : o.id === word.id ? "right" : o.id === chosen ? "wrong" : "dim";
  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateRows: "auto 1fr", gap: 16 }}>
      <div style={{ display: "grid", justifyItems: "center", alignContent: "center", gap: 6, minHeight: "clamp(110px, 22vh, 200px)" }}>
        <span lang="en" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: "clamp(34px, 7vh, 60px)", lineHeight: 1.1, color: colors.text, textAlign: "center", overflowWrap: "anywhere" }}>
          {word.en}
        </span>
        <span style={{ minHeight: 24 }}><PosChip pos={word.pos} fontSize={13} /></span>
        <div role="status" aria-live="polite" style={{ minHeight: 26, fontWeight: 700, color: colors.wrong }}>
          {answered ? t("games.wrong") : ""}
        </div>
      </div>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: wide ? "1fr 1fr" : "1fr", alignContent: "start" }}>
        {options.map((o) => (
          <OptionButton key={o.id} text={o.jp} state={stateOf(o)} disabled={answered} onPick={() => onPick(o)} />
        ))}
      </div>
    </div>
  );
}

// スピードクイズ: 60 seconds (GameScreen's clock counts down and ends the game). A right answer is
// +1 and the next word at once; a wrong one shows the right meaning for 2 s while the clock runs on.
// words: every usable word (they go round). onScore(n) keeps GameScreen's count; onProgress(label).
export default function SpeedQuiz({ words, wide = false, onScore, onProgress }) {
  const [state, setState] = useState(() => speedStart(words));
  const [chosen, setChosen] = useState(null);
  const [score, setScore] = useState(0);
  const shownAt = useRef(0);
  const timer = useRef(null);

  useEffect(() => { shownAt.current = performance.now(); }, [state.n]);
  useEffect(() => { onScore(score); onProgress(`${t("games.correct")} ${score}`); }, [score, onScore, onProgress]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function pick(option) {
    if (chosen != null || performance.now() - shownAt.current < TAP_GUARD_MS) return;
    if (option.id === state.question.word.id) {
      sfxCorrect();
      setScore((s) => s + 1);
      setState((s) => speedAdvance(s));
      return;
    }
    sfxWrong();
    setChosen(option.id);
    timer.current = setTimeout(() => {
      setChosen(null);
      setState((s) => speedAdvance(s));
    }, SPEED_WRONG_MS);
  }

  if (!state.question) return null;
  return <SpeedQuestion key={state.n} question={state.question} chosen={chosen} wide={wide} onPick={pick} />;
}
