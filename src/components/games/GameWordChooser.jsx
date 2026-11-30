import { useEffect, useState } from 'react';
import { colors, fontDisplay, panel, btnPrimary } from '../../styles/theme';
import { MAX_PACKS } from '../../lib/games/config';
import { mergeWords, usableWords, myDeckWords } from '../../lib/games/words';
import { bestText } from '../../lib/games/play';
import { SINGLE_WORDS_DECK } from '../../lib/srs';
import BackButton from '../BackButton';
import { GameIcon } from './GameTiles';
import { t } from '../../i18n';

function Check({ on }) {
  return (
    <span aria-hidden="true" style={{
      flex: "none", width: 26, height: 26, borderRadius: 8, display: "grid", placeItems: "center",
      border: `2px solid ${on ? colors.accent : colors.line}`, background: on ? colors.accent : "transparent", color: colors.accentInk,
      fontWeight: 700, fontSize: 16, lineHeight: 1,
    }}>{on ? "✓" : ""}</span>
  );
}

// One pack with its checkbox and best. disabled: 5 packs are already ticked.
export function PackChoice({ pack, source = null, ticked, disabled, best, game, onToggle }) {
  const line = bestText(game, best);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={ticked}
      aria-label={t("games.choose.tickAria", { name: pack.name })}
      disabled={disabled && !ticked}
      onClick={() => onToggle(pack)}
      style={{
        display: "flex", alignItems: "center", gap: 12, minHeight: 56, width: "100%", padding: "8px 14px", textAlign: "left",
        background: colors.surface, color: colors.text, border: `2px solid ${ticked ? colors.accent : colors.line}`, borderRadius: 16,
        cursor: disabled && !ticked ? "default" : "pointer", opacity: disabled && !ticked ? 0.5 : 1,
      }}
    >
      <Check on={ticked} />
      <span style={{ minWidth: 0, flex: 1 }}>
        {source && <span style={{ display: "block", fontSize: 12, color: colors.muted }}>{source}</span>}
        <span style={{ display: "block", fontSize: 16, fontWeight: 700 }}>{pack.name}</span>
      </span>
      {line && <span style={{ flexShrink: 0, fontSize: 13, fontWeight: 700, color: colors.gold, whiteSpace: "nowrap" }}>{line}</span>}
    </button>
  );
}

// The words of the current choice, loaded through the cache: { words, loading, failed }.
// ticked: [{ id, name }]; random: Random from My Deck.
function useChoiceWords(game, ticked, random, cache) {
  const key = random ? "random" : ticked.map((p) => p.id).join(",");
  const [state, setState] = useState({ key: null, words: [], failed: false });
  useEffect(() => {
    if (!random && ticked.length === 0) return undefined;
    let live = true;
    const load = random
      ? cache.myDeck().then((rows) => myDeckWords(game, rows))
      : Promise.all(ticked.map((p) => cache.pack(p.id))).then(mergeWords);
    load.then(
      (words) => { if (live) setState({ key, words, failed: false }); },
      (e) => { console.error(e); if (live) setState({ key, words: [], failed: true }); },
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, game]);
  if (!random && ticked.length === 0) return { words: [], loading: false, failed: false };
  if (state.key !== key) return { words: [], loading: true, failed: false };
  return { words: state.words, loading: false, failed: state.failed };
}

// 単語をえらぶ: the student's packs first (追加したパック, plus 追加した単語), packs ticked while
// browsing, 他のパックから選ぶ, and マイデッキからランダム. Up to 5 packs in all (N/5).
// choice: { ticked: [{ id, name }], random }; onToggle(pack), onRandom(), onBrowse().
// onStart({ words, source }) with source { packs, random } once there are enough words.
export default function GameWordChooser({ game, myDecks = [], singleWordCount = 0, choice, bests = {}, cache, onToggle, onRandom, onBrowse, onStart, onBack, wide = false }) {
  const { ticked, random } = choice;
  const { words, loading, failed } = useChoiceWords(game, ticked, random, cache);
  const enough = usableWords(game, words).length >= 4;
  const tickedIds = ticked.map((p) => p.id);
  const full = ticked.length >= MAX_PACKS;
  const myIds = new Set(myDecks.map((d) => d.id));
  const own = singleWordCount > 0
    ? [...myDecks, { id: SINGLE_WORDS_DECK, name: t("myCards.singleWords"), source: t("myCards.singleWordsCount", { n: singleWordCount, count: singleWordCount }) }]
    : myDecks;
  const others = ticked.filter((p) => !myIds.has(p.id) && p.id !== SINGLE_WORDS_DECK);
  const chosen = random || ticked.length > 0;
  const single = !random && ticked.length === 1 && ticked[0].id !== SINGLE_WORDS_DECK;
  const source = (d) => d.source ?? [d.units?.textbooks?.name, d.units?.name].filter(Boolean).join(" · ");
  const choiceRow = (pack, src) => (
    <PackChoice key={pack.id} pack={pack} source={src} ticked={!random && tickedIds.includes(pack.id)} disabled={full}
      best={pack.id === SINGLE_WORDS_DECK ? null : bests[pack.id]} game={game} onToggle={onToggle} />
  );

  return (
    <div style={{ display: "grid", gap: 16, textAlign: "left", width: "100%", maxWidth: 720, margin: "0 auto" }}>
      <div><BackButton label={t("games.title")} onClick={onBack} /></div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ color: colors.gold }}><GameIcon game={game} size={36} /></span>
        <div>
          <div style={{ fontSize: 13, color: colors.muted }}>{t(`games.${game}.name`)}</div>
          <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 24, fontWeight: 700, color: colors.text }}>{t("games.choose.title")}</h2>
        </div>
        <span style={{ marginLeft: "auto", textAlign: "right", fontSize: 13, color: colors.muted }}>
          <span style={{ display: "block", fontFamily: fontDisplay, fontSize: 20, fontWeight: 700, color: full ? colors.gold : colors.text }}>
            {t("games.choose.count", { n: random ? 0 : ticked.length })}
          </span>
          {t("games.choose.limit")}
        </span>
      </div>

      <section style={{ display: "grid", gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 16, color: colors.text }}>{t("games.choose.myPacks")}</h3>
        {own.length === 0 && <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("games.choose.noPacks")}</p>}
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "1fr" }}>
          {own.map((d) => choiceRow(d, source(d)))}
        </div>
      </section>

      {others.length > 0 && !random && (
        <section style={{ display: "grid", gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, color: colors.text }}>{t("games.choose.otherTicked")}</h3>
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "1fr" }}>
            {others.map((p) => choiceRow(p, p.source ?? null))}
          </div>
        </section>
      )}

      <div style={{ display: "grid", gap: 8, gridTemplateColumns: wide ? "1fr 1fr" : "1fr" }}>
        <button type="button" onClick={onBrowse} style={{ ...panel, minHeight: 56, padding: "8px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", color: colors.text, cursor: "pointer", fontWeight: 700, fontSize: 16 }}>
          {t("games.choose.other")}<span aria-hidden="true" style={{ color: colors.muted, fontSize: 22 }}>›</span>
        </button>
        <button type="button" role="checkbox" aria-checked={random} onClick={onRandom}
          style={{ ...panel, minHeight: 56, padding: "8px 16px", display: "flex", alignItems: "center", gap: 12, color: colors.text, cursor: "pointer", fontWeight: 700, fontSize: 16, borderColor: random ? colors.accent : colors.line, textAlign: "left" }}>
          <Check on={random} />{t("games.choose.random")}
        </button>
      </div>

      <div style={{ ...panel, display: "grid", gap: 8, justifyItems: "center", textAlign: "center" }}>
        {chosen && !loading && (failed ? <p role="alert" style={{ margin: 0, color: colors.danger, fontWeight: 700 }}>{t("games.loadFailed")}</p>
          : !enough && <p role="status" style={{ margin: 0, color: colors.gold, fontWeight: 700 }}>{t("games.notEnough")}</p>)}
        <button
          type="button"
          disabled={!chosen || loading || !enough}
          onClick={() => onStart({ words, source: { packs: random ? [] : ticked, random } })}
          style={{ ...btnPrimary, minHeight: 56, minWidth: 220, fontSize: 20, fontFamily: fontDisplay, opacity: !chosen || loading || !enough ? 0.5 : 1 }}
        >
          {chosen && loading ? t("common.loading") : t("games.start")}
        </button>
        {chosen && !single && <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.bestNote")}</p>}
        <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.noLevels")}</p>
      </div>
    </div>
  );
}
