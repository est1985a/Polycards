import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { colors, fontBody, fontDisplay, mix } from '../../styles/theme';
import { fallMs, rainCatch, rainMiss, rainAdvance, typedCatches } from '../../lib/games/rain';
import { RAIN_LIVES, RAIN_REVEAL_MS } from '../../lib/games/config';
import { isImeKey } from '../../lib/dictionary';
import { reduceMotionOn } from '../../lib/settings';
import { TapIcon, KeyboardIcon } from '../ReviewModeToggle';
import PosChip from '../PosChip';
import { OptionButton } from './ListeningPick';
import { t } from '../../i18n';

const STEPS = 5; // reduce motion: the word moves down in this many steps, fading in at each one

// タップ / タイピング on the Word Rain ready screen (the same look as the review's 答え方 toggle).
// It only changes Word Rain's own setting, never the review answer mode.
export function RainModeSwitch({ mode, onChange }) {
  const options = [
    { mode: "tap", label: "answerMode.tap", Icon: TapIcon },
    { mode: "typing", label: "answerMode.typing", Icon: KeyboardIcon },
  ];
  return (
    <div role="group" aria-label={t("games.rain.modeLabel")}
      style={{ display: "inline-flex", gap: 2, padding: 2, borderRadius: 999, background: colors.surface, border: `2px solid ${colors.line}` }}>
      {options.map(({ mode: m, label, Icon }) => {
        const selected = m === mode;
        return (
          <button key={m} type="button" aria-pressed={selected} onClick={() => { if (!selected) onChange(m); }}
            style={{
              minHeight: 44, padding: "0 16px", borderRadius: 999, border: "none", display: "inline-flex", alignItems: "center", gap: 6,
              background: selected ? colors.accent : "transparent", color: selected ? colors.accentInk : colors.muted,
              fontFamily: fontBody, fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", cursor: "pointer",
            }}>
            <Icon />{t(label)}
          </button>
        );
      })}
    </div>
  );
}

// ♥♥♥ (lost lives faded).
export function Lives({ lives }) {
  return (
    <span role="img" aria-label={t("games.rain.lives", { n: lives, count: lives })} style={{ display: "inline-flex", gap: 4, fontSize: 24, lineHeight: 1 }}>
      {Array.from({ length: RAIN_LIVES }, (_, i) => (
        <span key={i} aria-hidden="true" style={{ color: i < lives ? colors.wrong : colors.line }}>♥</span>
      ))}
    </span>
  );
}

// The falling meaning (Japanese + 品詞 chip).
function FallingWord({ word, innerRef }) {
  return (
    <div ref={innerRef} style={{
      position: "absolute", top: 0, left: "50%", transform: "translate(-50%, 0px)", willChange: "transform",
      display: "grid", justifyItems: "center", gap: 4, maxWidth: "90%", padding: "10px 18px", borderRadius: 16, textAlign: "center",
      background: colors.surface2, border: `2px solid ${colors.accent}`, boxShadow: `0 6px 18px ${mix(colors.accent, "transparent", 30)}`,
    }}>
      <span lang="ja" style={{ fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(19px, 3.2vh, 28px)", color: colors.text, lineHeight: 1.25 }}>{word.jp}</span>
      <PosChip pos={word.pos} fontSize={12} />
    </div>
  );
}

// ワードレイン: one Japanese meaning at a time falls from the top; answer with its English word before
// it lands. Caught = it pops and the next one falls (a bit faster). Landed (or a wrong button) = a
// life is lost and the answer shows for a moment. Ends at 0 lives or after 20 words.
// start: from rainStart(). inputRef: the typing box (GameScreen focuses it inside the スタート tap, so
// the iPad keyboard opens). onProgress(label), onDone({ score }).
export default function WordRain({ start, wide = false, inputRef, onProgress, onDone }) {
  const [state, setState] = useState(start);
  const [typed, setTyped] = useState("");
  const [popped, setPopped] = useState(null); // { text, y, key } the word just caught
  const [fieldHeight, setFieldHeight] = useState(null); // typing mode: sized to the visible area
  const fieldRef = useRef(null);
  const wordRef = useRef(null);
  const belowRef = useRef(null);
  const yRef = useRef(0);
  const typing = state.mode === "typing";
  const item = state.done ? null : state.items[state.index];
  const total = state.items.length;

  useEffect(() => { onProgress(t("games.question", { n: Math.min(state.index + 1, total), total })); }, [state.index, total, onProgress]);
  useEffect(() => { if (state.done) onDone({ score: state.caught }); }, [state.done, state.caught, onDone]);

  // The fall: requestAnimationFrame moves the word (no re-render per frame). The time only runs
  // while the page is visible, so switching apps pauses it.
  useEffect(() => {
    if (state.done || state.reveal) return undefined;
    const field = fieldRef.current;
    const el = wordRef.current;
    if (!field || !el) return undefined;
    const reduced = reduceMotionOn();
    const duration = fallMs(state.mode, state.index);
    let elapsed = 0;
    let last = performance.now();
    let step = -1;
    let raf = 0;
    const place = (p) => {
      const room = Math.max(0, field.clientHeight - el.offsetHeight);
      let shown = p;
      if (reduced) {
        const s = Math.min(STEPS - 1, Math.floor(p * STEPS));
        if (s !== step) {
          step = s;
          el.animate?.([{ opacity: 0.15 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
        }
        shown = s / (STEPS - 1);
      }
      yRef.current = shown * room;
      el.style.transform = `translate(-50%, ${yRef.current}px)`;
    };
    const frame = (now) => {
      const dt = Math.min(now - last, 100);
      last = now;
      if (document.visibilityState !== "hidden") elapsed += dt;
      const p = Math.min(1, elapsed / duration);
      place(p);
      if (p >= 1) setState((s) => rainMiss(s));
      else raf = requestAnimationFrame(frame);
    };
    const onVisible = () => { last = performance.now(); };
    document.addEventListener("visibilitychange", onVisible);
    place(0);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onVisible); };
  }, [state.index, state.reveal, state.done, state.mode]);

  // A missed word's answer shows for a moment, then the next word.
  useEffect(() => {
    if (!state.reveal) return undefined;
    const id = setTimeout(() => setState((s) => rainAdvance(s)), RAIN_REVEAL_MS);
    return () => clearTimeout(id);
  }, [state.reveal]);

  // Typing mode: keep the falling area, the box and the top row above the iPad keyboard. The page
  // is 100dvh tall, which doesn't shrink for the keyboard, so the area gets a fixed height that ends
  // where the visible part of the screen (visualViewport) ends.
  useLayoutEffect(() => {
    if (!typing) return undefined;
    const vv = window.visualViewport;
    const measure = () => {
      const field = fieldRef.current;
      if (!field) return;
      const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      const below = (belowRef.current?.offsetHeight ?? 64) + 12 + 12;
      setFieldHeight(Math.max(140, Math.floor(visibleBottom - field.getBoundingClientRect().top - below)));
    };
    const onResize = () => { if (window.scrollY > 0) window.scrollTo(0, 0); measure(); };
    measure();
    vv?.addEventListener("resize", onResize);
    vv?.addEventListener("scroll", measure);
    window.addEventListener("resize", onResize);
    return () => {
      vv?.removeEventListener("resize", onResize);
      vv?.removeEventListener("scroll", measure);
      window.removeEventListener("resize", onResize);
    };
  }, [typing]);

  function caught() {
    setPopped({ text: item.word.en, y: yRef.current, key: state.index });
    setState((s) => rainCatch(s));
  }

  function pick(option) {
    if (!item || state.reveal) return;
    if (option.id === item.word.id) caught();
    else setState((s) => rainMiss(s, option.id));
  }

  function onType(value) {
    if (item && !state.reveal && typedCatches(value, item.word)) {
      setTyped("");
      caught();
      return;
    }
    setTyped(value);
  }

  function onKeyDown(e) {
    if (e.key !== "Enter" || isImeKey(e.nativeEvent ?? e)) return;
    e.preventDefault();
    if (!typed.trim()) return;
    // Enter on anything but the exact answer: the box shakes and clears (no life is lost). The box
    // is never re-created (that would close the iPad keyboard), so the shake is a Web Animation.
    if (!reduceMotionOn()) {
      belowRef.current?.animate?.([
        { transform: "translateX(0)" }, { transform: "translateX(-8px)" }, { transform: "translateX(8px)" },
        { transform: "translateX(-5px)" }, { transform: "translateX(0)" },
      ], { duration: 350, easing: "ease-in-out" });
    }
    setTyped("");
  }

  if (state.done) return null;
  const reveal = state.reveal;
  const optionState = (o) => !reveal ? "idle" : o.id === reveal.word.id ? "right" : o.id === reveal.picked ? "wrong" : "dim";

  return (
    <div style={{ flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 12 }}>
      <div
        ref={fieldRef}
        data-rain-field=""
        onPointerDown={typing ? (e) => e.preventDefault() : undefined}
        style={{
          position: "relative", overflow: "hidden", borderRadius: 20, minHeight: 140,
          ...(typing && fieldHeight ? { flex: "none", height: fieldHeight } : { flex: "1 1 auto" }),
          background: `linear-gradient(${colors.surface}, ${mix(colors.accent, colors.surface, 10)})`,
          border: `2px solid ${colors.line}`, borderBottom: `4px dashed ${mix(colors.wrong, colors.line, 55)}`,
        }}
      >
        <div style={{ position: "absolute", top: 10, right: 14, zIndex: 2 }}><Lives lives={state.lives} /></div>
        {item && !reveal && <FallingWord key={state.index} word={item.word} innerRef={wordRef} />}
        {popped && (
          <span key={popped.key} className="game-pop" aria-hidden="true" lang="en" style={{
            position: "absolute", top: popped.y, left: "50%", marginLeft: -100, width: 200, textAlign: "center",
            fontFamily: fontDisplay, fontWeight: 700, fontSize: "clamp(24px, 4vh, 34px)", color: colors.right,
          }}>
            {popped.text}
          </span>
        )}
        <div role="status" aria-live="polite" style={{ position: "absolute", inset: "auto 0 14px 0", display: "grid", justifyItems: "center", gap: 2, textAlign: "center" }}>
          {reveal && (
            <>
              <span lang="ja" style={{ fontWeight: 700, fontSize: 18, color: colors.muted }}>{reveal.word.jp}</span>
              <span lang="en" style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: "clamp(28px, 5vh, 42px)", color: colors.right }}>{reveal.word.en}</span>
            </>
          )}
        </div>
      </div>
      <div ref={belowRef}>
        {typing ? (
          <input
            ref={inputRef}
            value={typed}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t("games.rain.typeHere")}
            aria-label={t("games.rain.typeHere")}
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} lang="en" enterKeyHint="enter"
            style={{
              width: "100%", boxSizing: "border-box", minHeight: 56, padding: "10px 16px", borderRadius: 16,
              fontFamily: fontDisplay, fontSize: 22, fontWeight: 700, color: colors.text, background: colors.surface,
              border: `2px solid ${colors.accent}`, outline: "none",
            }}
          />
        ) : (
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: wide ? "repeat(4, minmax(0, 1fr))" : "1fr 1fr" }}>
            {(item?.options ?? []).map((o) => (
              <OptionButton key={`${state.index}-${o.id}`} lang="en" text={o.en} state={optionState(o)} disabled={!!reveal} onPick={() => pick(o)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
