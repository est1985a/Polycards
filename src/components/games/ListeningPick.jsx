import { useCallback, useEffect, useRef, useState } from 'react';
import { colors, fontBody, fontDisplay, btnPrimary, mix } from '../../styles/theme';
import { stopSpeaking } from '../../lib/speech';
import { playRound } from '../../lib/games/play';
import SpeakerButton from '../SpeakerButton';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong } from '../../lib/sfx';

const NEXT_AFTER_MS = 1600; // the result stays this long, then the next question (or tap 次へ)

// One option button. state: 'idle' | 'right' (the answer, after answering) | 'wrong' (the chosen
// wrong one) | 'dim' (the others after answering). lang: "en" for English options (Word Rain).
export function OptionButton({ text, state, disabled, onPick, lang = "ja" }) {
  const right = state === "right";
  const wrong = state === "wrong";
  return (
    <button
      type="button"
      lang={lang}
      disabled={disabled}
      onClick={onPick}
      className={wrong ? "game-shake" : undefined}
      style={{
        minHeight: 64, padding: "8px 14px", borderRadius: 16, cursor: disabled ? "default" : "pointer",
        fontFamily: lang === "en" ? fontDisplay : fontBody, fontWeight: 700, fontSize: "clamp(17px, 2.8vh, 22px)", lineHeight: 1.25, overflowWrap: "anywhere",
        color: right ? colors.right : wrong ? colors.wrong : colors.text,
        background: right ? mix(colors.right, colors.surface, 14) : wrong ? mix(colors.wrong, colors.surface, 10) : colors.surface,
        border: `2px solid ${right ? colors.right : wrong ? colors.wrong : colors.line}`,
        opacity: state === "dim" ? 0.55 : 1,
      }}
    >
      {right && <span aria-hidden="true">✓ </span>}{text}
    </button>
  );
}

// リスニング: the recording plays, choose the Japanese meaning from 4. After answering: ✓ / ✗ and
// the English word, then the next one. rounds: from buildListening(); the first word was already
// played by the スタート tap (GameScreen). onProgress(label), onDone({ score }).
export default function ListeningPick({ rounds, slow = false, wide = false, onProgress, onDone }) {
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState(null);
  const [score, setScore] = useState(0);
  const timer = useRef(null);
  const round = rounds[index];

  useEffect(() => { onProgress(t("games.question", { n: index + 1, total: rounds.length })); }, [index, rounds.length, onProgress]);
  useEffect(() => () => { clearTimeout(timer.current); stopSpeaking(); }, []);

  const next = useCallback(() => {
    clearTimeout(timer.current);
    const n = index + 1;
    if (n >= rounds.length) { onDone({ score }); return; }
    setIndex(n);
    setChosen(null);
    playRound(rounds[n], slow);
  }, [index, rounds, score, slow, onDone]);

  function pick(option) {
    if (chosen) return;
    setChosen(option.id);
    const right = option.id === round.word.id;
    if (right) setScore((s) => s + 1);
    if (right) sfxCorrect(); else sfxWrong(); // skipped while the word is still being read
    timer.current = setTimeout(() => { nextRef.current(); }, NEXT_AFTER_MS);
  }
  const nextRef = useRef(next);
  useEffect(() => { nextRef.current = next; }, [next]);

  if (!round) return null;
  const answered = chosen != null;
  const right = chosen === round.word.id;
  const stateOf = (o) => !answered ? "idle" : o.id === round.word.id ? "right" : o.id === chosen ? "wrong" : "dim";

  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateRows: "auto 1fr", gap: 16 }}>
      <div style={{ display: "grid", justifyItems: "center", gap: 8, minHeight: 120, alignContent: "center" }}>
        <SpeakerButton text={round.word.en} audioPath={round.word.audioPath} slow={slow} size={88} style={{ borderWidth: 3 }} />
        <span style={{ fontSize: 13, color: colors.muted }}>{t("games.replay")}</span>
        <div role="status" aria-live="polite" style={{ minHeight: 40, display: "flex", alignItems: "center", gap: 12 }}>
          {answered && (
            <>
              <span style={{ fontWeight: 700, fontSize: 18, color: right ? colors.right : colors.wrong }}>{right ? t("games.right") : t("games.wrong")}</span>
              <span lang="en" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.text }}>{round.word.en}</span>
            </>
          )}
        </div>
      </div>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: wide ? "1fr 1fr" : "1fr", alignContent: "start" }}>
        {round.options.map((o) => (
          <OptionButton key={`${index}-${o.id}`} text={o.jp} state={stateOf(o)} disabled={answered} onPick={() => pick(o)} />
        ))}
        {answered && (
          <button type="button" onClick={next} style={{ ...btnPrimary, minHeight: 52, gridColumn: "1 / -1", justifySelf: "center", minWidth: 200 }}>
            {t("games.next")}
          </button>
        )}
      </div>
    </div>
  );
}
