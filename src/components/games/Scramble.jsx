import { useCallback, useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, btnGhost, btnPrimary, mix } from '../../styles/theme';
import { scrambleStart, placeTile, returnTile, hint, isSolved, isFullWrong } from '../../lib/games/scramble';
import { SCRAMBLE_HINT_MS } from '../../lib/games/config';
import { speakWord, stopSpeaking } from '../../lib/speech';
import PosChip from '../PosChip';
import { t } from '../../i18n';
import { sfxCorrect, sfxWrong } from '../../lib/sfx';
import { useCountSound } from './useCountSound';

const NEXT_AFTER_MS = 1100; // a solved word stays this long (its audio plays), then the next one

function LetterTile({ ch, onTap, placed = false, locked = false, size, solved = false, label }) {
  return (
    <button
      type="button"
      lang="en"
      aria-label={label}
      disabled={locked || solved || !onTap}
      onClick={onTap}
      style={{
        width: size, height: size + 6, flex: "none", padding: 0, borderRadius: 12, cursor: onTap && !locked ? "pointer" : "default",
        fontFamily: fontDisplay, fontWeight: 700, fontSize: Math.round(size * 0.55), lineHeight: 1,
        color: solved ? colors.rightInk : locked ? colors.gold : colors.text,
        background: solved ? colors.right : placed ? colors.surface2 : colors.surface,
        border: `2px solid ${solved ? colors.right : locked ? colors.gold : placed ? colors.accent : colors.line}`,
      }}
    >
      {ch}
    </button>
  );
}

// The answer row: letter slots (empty = dashed), gaps, printed characters. Words never break.
export function AnswerRow({ state, size, solved, onReturn }) {
  const words = [[]];
  let k = 0;
  state.slots.forEach((s, i) => {
    if (s.type === "gap") { words.push([]); return; }
    if (s.type === "fixed") { words[words.length - 1].push(<span key={i} aria-hidden="true" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: Math.round(size * 0.55), color: colors.text, alignSelf: "flex-end", padding: "0 2px" }}>{s.ch}</span>); return; }
    const slot = k++;
    const id = state.placed[slot];
    const tile = id == null ? null : state.tiles.find((x) => x.id === id);
    words[words.length - 1].push(tile
      ? <LetterTile key={i} ch={tile.ch} size={size} placed locked={state.locked[slot]} solved={solved} onTap={() => onReturn(slot)} label={tile.ch} />
      : <span key={i} aria-hidden="true" style={{ width: size, height: size + 6, flex: "none", borderRadius: 12, border: `2px dashed ${mix(colors.muted, "transparent", 70)}` }} />);
  });
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `10px ${Math.round(size * 0.6)}px` }}>
      {words.map((w, i) => <span key={i} style={{ display: "flex", gap: 6 }}>{w}</span>)}
    </div>
  );
}

// 並べかえ: the Japanese (+ 品詞 chip) and the English word's letters as shuffled tiles. Tap a tile
// to place it, tap a placed tile to send it back; ヒント places the next right letter (+3秒).
// Solved → the word's audio, then the next word. onPenalty(totalMs), onProgress(label), onDone().
export default function Scramble({ words, slow = false, wide = false, onPenalty, onProgress, onDone }) {
  const [index, setIndex] = useState(0);
  const [state, setState] = useState(() => scrambleStart(words[0].en));
  const [hints, setHints] = useState(0);
  const timer = useRef(null);
  const word = words[index];
  const solved = isSolved(state);
  const fullWrong = isFullWrong(state);
  const letters = state.target.length;
  const size = wide ? (letters > 11 ? 50 : 60) : (letters > 8 ? 36 : 44);

  useEffect(() => { onProgress(t("games.question", { n: index + 1, total: words.length })); }, [index, words.length, onProgress]);
  useEffect(() => { onPenalty(hints * SCRAMBLE_HINT_MS); }, [hints, onPenalty]);
  useEffect(() => () => { clearTimeout(timer.current); stopSpeaking(); }, []);

  // The latest props, read by the timer. The solved effect below depends only on [solved, index]:
  // GameScreen re-renders every 100 ms (the clock), and a dependency that changes then would
  // clear the timeout before it fires (the game never moved on).
  const latest = useRef({ words, slow, onDone });
  useEffect(() => { latest.current = { words, slow, onDone }; });

  // Next word (or the result after the last). Shared by the timeout and 次へ; runs once per word.
  const advanced = useRef(-1);
  const goNext = useCallback(() => {
    clearTimeout(timer.current);
    if (advanced.current === index) return;
    advanced.current = index;
    const { words: list, onDone: done } = latest.current;
    const n = index + 1;
    if (n >= list.length) { done({ score: 0 }); return; }
    setIndex(n);
    setState(scrambleStart(list[n].en));
  }, [index]);

  useEffect(() => {
    if (!solved) return undefined;
    const { words: list, slow: slowNow } = latest.current;
    speakWord(list[index].en, { slow: slowNow, audioPath: list[index].audioPath });
    timer.current = setTimeout(goNext, NEXT_AFTER_MS);
    return () => clearTimeout(timer.current);
  }, [solved, index, goNext]);

  // 効果音: solved (the word's audio follows and fades it), and a full row that is wrong.
  useCountSound(solved ? index + 1 : index, sfxCorrect);
  useCountSound(fullWrong ? 1 : 0, sfxWrong);

  function giveHint() {
    if (solved) return;
    setState((s) => hint(s));
    setHints((h) => h + 1);
  }

  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "grid", gridTemplateRows: "auto auto auto 1fr", gap: wide ? 22 : 16, justifyItems: "center", alignContent: "start" }}>
      <div style={{ display: "grid", justifyItems: "center", gap: 6, textAlign: "center" }}>
        <PosChip pos={word.pos} />
        <span lang="ja" style={{ fontWeight: 700, fontSize: wide ? 34 : 26, lineHeight: 1.3, color: colors.text, overflowWrap: "anywhere" }}>{word.jp}</span>
      </div>
      <AnswerRow state={state} size={size} solved={solved} onReturn={(slot) => setState((s) => returnTile(s, slot))} />
      <div role="status" aria-live="polite" style={{ minHeight: 24, fontWeight: 700, color: solved ? colors.right : colors.gold }}>
        {solved ? `✓ ${t("games.right")}` : fullWrong ? t("games.scrambleWrong") : ""}
      </div>
      <div style={{ display: "grid", gap: 16, justifyItems: "center", alignContent: "start" }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, minHeight: size + 6 }}>
          {state.tiles.map((tile) => state.placed.includes(tile.id)
            ? <span key={tile.id} aria-hidden="true" style={{ width: size, height: size + 6, flex: "none" }} />
            : <LetterTile key={tile.id} ch={tile.ch} size={size} label={tile.ch} onTap={() => setState((s) => placeTile(s, tile.id))} />)}
        </div>
        {solved ? (
          <button type="button" onClick={goNext} style={{ ...btnPrimary, minHeight: 52, minWidth: 200 }}>
            {t("games.next")}
          </button>
        ) : (
          <button type="button" onClick={giveHint}
            style={{ ...btnGhost, minHeight: 48, padding: "6px 22px", fontWeight: 700, color: colors.gold, borderColor: colors.gold }}>
            {t("games.hint")} <span style={{ fontSize: 13 }}>{t("games.penalty", { n: SCRAMBLE_HINT_MS / 1000 })}</span>
          </button>
        )}
      </div>
    </div>
  );
}
