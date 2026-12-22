import { useEffect, useState } from 'react';
import { colors, fontBody, fontDisplay, mix } from '../../styles/theme';
import { memoryTap, memoryHide, memoryCardState } from '../../lib/games/memory';
import { MEMORY_FLIP_BACK_MS } from '../../lib/games/config';
import { t } from '../../i18n';
import { sfxCorrect, sfxMiss } from '../../lib/sfx';
import { useCountSound } from './useCountSound';

// The back of a card: a small low-poly pattern in theme colors (decorative).
function CardBack() {
  const tri = [
    ["0,0 60,0 0,50", 30], ["60,0 100,0 100,40", 45], ["60,0 100,40 40,70", 18], ["0,50 60,0 40,70", 38],
    ["0,50 40,70 0,100", 24], ["40,70 100,40 100,100", 32], ["0,100 40,70 100,100", 14],
  ];
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      {tri.map(([points, pct]) => <polygon key={points} points={points} fill={mix(colors.accent, colors.surface2, pct)} />)}
    </svg>
  );
}

// One card. state: 'down' | 'up' | 'matched'. Face down it shows the pattern; turning it shows the
// English or Japanese word (3D turn like the review cards; reduce motion switches faces at once).
export function MemoryCard({ card, state, index, onTap }) {
  const up = state !== "down";
  const matched = state === "matched";
  const en = card.side === "en";
  // English never breaks inside a word: the text shrinks to fit its longest word in the card.
  const longest = en ? Math.max(4, ...card.text.split(/\s+/).map((x) => x.length)) : 0;
  const fontSize = en ? `min(26px, 3.2vh, ${Math.floor(140 / longest)}cqw)` : "clamp(14px, 2.6vh, 21px)";
  return (
    <button
      type="button"
      data-no-press=""
      className="memory-card"
      aria-label={up ? card.text : t("games.memory.cardAria", { n: index + 1 })}
      aria-pressed={up}
      disabled={matched}
      onClick={onTap}
      style={{ position: "relative", minHeight: 0, minWidth: 0, padding: 0, border: "none", background: "none", cursor: matched ? "default" : "pointer", perspective: 900, containerType: "inline-size" }}
    >
      <span className={`memory-card-inner${up ? " is-up" : ""}`} style={{ position: "absolute", inset: 0, display: "block" }}>
        <span className="memory-card-face" style={{
          position: "absolute", inset: 0, borderRadius: 14, overflow: "hidden", border: `2px solid ${colors.line}`, background: colors.surface2,
        }}>
          <CardBack />
        </span>
        <span
          className="memory-card-face memory-card-front"
          lang={en ? "en" : "ja"}
          style={{
            position: "absolute", inset: 0, borderRadius: 14, display: "grid", placeItems: "center", padding: "6px 8px", textAlign: "center",
            overflowWrap: en ? "normal" : "anywhere", lineHeight: 1.2, fontWeight: 700,
            fontFamily: en ? fontDisplay : fontBody, fontSize,
            color: matched ? colors.right : colors.text,
            background: matched ? mix(colors.right, colors.surface, 14) : colors.surface,
            border: `2px solid ${matched ? colors.right : colors.accent}`,
            boxShadow: matched ? `0 0 14px ${mix(colors.right, "transparent", 40)}` : "none",
          }}
        >
          {card.text}
        </span>
      </span>
    </button>
  );
}

// 神経衰弱: 12 face-down cards (6 English + their 6 Japanese meanings). Turn two: a pair stays open,
// otherwise both turn back after MEMORY_FLIP_BACK_MS (taps wait meanwhile). No penalty: the clock
// (GameScreen's) is the score. start: from memoryStart(). onProgress(label), onDone({ score }).
export default function Memory({ start, wide = false, onProgress, onDone }) {
  const [state, setState] = useState(start);
  const pairs = state.cards.length / 2;

  useEffect(() => { onProgress(t("games.memory.pairs", { n: state.matched.length, total: pairs })); }, [state.matched.length, pairs, onProgress]);
  useEffect(() => {
    if (!state.busy) return undefined;
    const id = setTimeout(() => setState((s) => memoryHide(s)), MEMORY_FLIP_BACK_MS);
    return () => clearTimeout(id);
  }, [state.busy]);
  useEffect(() => { if (state.done) onDone({ score: 0 }); }, [state.done, onDone]);
  // 効果音: a pair found; two cards that don't match only get the soft tone (turning cards is the game).
  useCountSound(state.matched.length, sfxCorrect);
  useCountSound(state.busy ? 1 : 0, sfxMiss);

  const cols = wide ? 4 : 3;
  const rows = Math.ceil(state.cards.length / cols);
  return (
    <div style={{
      flex: "1 1 auto", minHeight: 0, display: "grid", gap: wide ? 14 : 10,
      gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(64px, 1fr))`,
    }}>
      {state.cards.map((card, i) => (
        <MemoryCard key={card.key} card={card} index={i} state={memoryCardState(state, card)} onTap={() => setState((s) => memoryTap(s, card.key))} />
      ))}
    </div>
  );
}
