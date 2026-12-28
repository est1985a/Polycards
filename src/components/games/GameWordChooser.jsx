import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { colors, fontDisplay, panel, btnPrimary } from '../../styles/theme';
import { MAX_PACKS } from '../../lib/games/config';
import { mergeWords, enoughWords, myDeckWords } from '../../lib/games/words';
import { bestText } from '../../lib/games/play';
import { deckSource } from '../../lib/library';
import { SINGLE_WORDS_DECK } from '../../lib/srs';
import { libraryPlaces, sortPacks, startsGroup } from '../../lib/packSort';
import PackSortSwitch, { PackGroupHeading } from '../PackSortSwitch';
import BackButton from '../BackButton';
import CardSetsTab from '../CardSetsTab';
import SegmentedSwitch from '../SegmentedSwitch';
import { GameIcon } from './GameTiles';
import { t, getLang } from '../../i18n';

// Frosted glass for the sticky bars (the same as the 日本語をかくす bar in WordList): surface at
// 85% plus a blur, so the list scrolling under it stays out of the way.
const frosted = {
  position: "sticky", padding: "8px 12px", margin: "0 -12px", borderRadius: 14,
  background: `color-mix(in srgb, ${colors.surface} 85%, transparent)`,
  backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)",
};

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

// A ticked pack as a chip: the last part of its source (its unit, so "Part 1"s can be told apart),
// its name and × to untick it (so picks from the other tab stay in view).
export function PackChip({ pack, onRemove }) {
  const where = pack.id === SINGLE_WORDS_DECK ? null : pack.source?.split(" · ").pop() || null;
  return (
    <span style={{
      flex: "none", display: "inline-flex", alignItems: "center", gap: 2, minHeight: 44, maxWidth: 260, paddingLeft: 14,
      borderRadius: 999, background: colors.surface2, border: `2px solid ${colors.accent}`, color: colors.text, fontWeight: 700, fontSize: 14,
    }}>
      <span style={{ minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {where && <span style={{ fontWeight: 400, fontSize: 12, color: colors.muted }}>{where} </span>}{pack.name}
      </span>
      <button type="button" aria-label={t("games.choose.untickAria", { name: pack.name })} onClick={() => onRemove(pack)}
        style={{ flex: "none", width: 40, height: 40, border: "none", borderRadius: 999, background: "transparent", color: colors.muted, fontSize: 20, lineHeight: 1, cursor: "pointer" }}>
        ×
      </button>
    </span>
  );
}

// Loads words through the cache: { words, loading, failed }. key: what is loaded ("" = nothing);
// load(): a promise of the words.
function useWords(key, load) {
  const [state, setState] = useState({ key: null, words: [], failed: false });
  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    load().then(
      (words) => { if (live) setState({ key, words, failed: false }); },
      (e) => { console.error(e); if (live) setState({ key, words: [], failed: true }); },
    );
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return { words: [], loading: false, failed: false };
  if (state.key !== key) return { words: [], loading: true, failed: false };
  return { words: state.words, loading: false, failed: state.failed };
}

// The height of an element, kept up to date (0 until measured), so the second sticky bar can sit
// right under the first.
function useHeight(ref) {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return height;
}

// 単語をえらぶ. Top to bottom: back; the sticky header (game, title, N/5 above スタート, and why
// スタート is off); 🎲 Random from My Deck (straight to the game, ticks ignored); the sticky switch
// 追加したパック | 他のパック with chips of the ticked packs; then the tab's list. Ticks are shared by
// both tabs, 5 packs at most in all. 他のパック is the Word Packs library with its own path
// (libPath; back steps inside it), kept while switching tabs.
// ticked: [{ id, name, source }]; tab: 'mine' | 'other'. onStart({ words, source }) with source
// { packs, random }.
export default function GameWordChooser({
  game, myDecks = [], singleWordCount = 0, ticked = [], bests = {}, cache, onToggle, onStart, onBack, wide = false,
  tab = "mine", onTab, libPath, onLibNavigate, textbooks = [], collections = null, loadingLibrary = false,
  packSort = "library", onPackSort = () => {},
}) {
  const headRef = useRef(null);
  const headHeight = useHeight(headRef);
  const tickedIds = ticked.map((p) => p.id);
  const full = ticked.length >= MAX_PACKS;
  const chosen = ticked.length > 0;
  const single = ticked.length === 1 && ticked[0].id !== SINGLE_WORDS_DECK;

  const picked = useWords(tickedIds.join(","), () => Promise.all(ticked.map((p) => cache.pack(p.id))).then(mergeWords));
  const enough = enoughWords(game, picked.words);
  const random = useWords(`random-${game}`, () => cache.myDeck().then((rows) => myDeckWords(game, rows)));
  const randomEnough = enoughWords(game, random.words);

  // 並び順 (packSort.js), shared with My Deck; the 追加した単語 row always stays last.
  const sorted = sortPacks(myDecks, packSort, libraryPlaces(textbooks, collections, getLang()), { ready: collections != null, otherGroup: t("myCards.sort.otherGroup") });
  const own = singleWordCount > 0
    ? [...sorted, { deck: { id: SINGLE_WORDS_DECK, name: t("myCards.singleWords"), source: t("myCards.singleWordsCount", { n: singleWordCount, count: singleWordCount }) }, group: null }]
    : sorted;
  const source = (d) => d.source ?? [d.units?.textbooks?.name, d.units?.name].filter(Boolean).join(" · ");
  const canStart = chosen && !picked.loading && !picked.failed && enough;
  const why = !chosen || picked.loading ? null
    : picked.failed ? <span role="alert" style={{ color: colors.danger }}>{t("games.loadFailed")}</span>
    : !enough ? <span role="status" style={{ color: colors.gold }}>{t("games.notEnough")}</span>
    : null;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, textAlign: "left", width: "100%", maxWidth: 720, margin: "0 auto" }}>
      <div><BackButton label={t("games.title")} onClick={onBack} /></div>

      <div ref={headRef} style={{ ...frosted, top: 0, zIndex: 6, display: "flex", alignItems: "center", gap: 12 }}>
        <span style={{ flex: "none", color: colors.gold }}><GameIcon game={game} size={wide ? 36 : 30} /></span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 13, color: colors.muted }}>{t(`games.${game}.name`)}</div>
          <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: wide ? 24 : 20, fontWeight: 700, color: colors.text }}>{t("games.choose.title")}</h2>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
          {why && <span style={{ fontSize: 13, fontWeight: 700, maxWidth: wide ? 200 : 96, textAlign: "right", lineHeight: 1.3 }}>{why}</span>}
          <div style={{ display: "grid", justifyItems: "center", gap: 2 }}>
            <span style={{ fontSize: 12, color: colors.muted, whiteSpace: "nowrap" }}>
              <span style={{ fontFamily: fontDisplay, fontSize: 15, fontWeight: 700, color: full ? colors.gold : colors.text }}>{t("games.choose.count", { n: ticked.length })}</span>
              {wide && <> {t("games.choose.limit")}</>}
            </span>
            <button
              type="button"
              disabled={!canStart}
              onClick={() => onStart({ words: picked.words, source: { packs: ticked, random: false } })}
              style={{ ...btnPrimary, minHeight: 48, minWidth: wide ? 150 : 108, padding: "0 16px", fontSize: 18, fontFamily: fontDisplay, opacity: canStart ? 1 : 0.5 }}
            >
              {chosen && picked.loading ? t("common.loading") : t("games.start")}
            </button>
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gap: 4 }}>
        <button
          type="button"
          disabled={random.loading || random.failed || !randomEnough}
          onClick={() => onStart({ words: random.words, source: { packs: [], random: true } })}
          style={{
            ...panel, minHeight: 56, padding: "8px 16px", display: "flex", alignItems: "center", gap: 10, width: "100%",
            color: colors.text, fontWeight: 700, fontSize: 16, textAlign: "left",
            cursor: random.loading || !randomEnough ? "default" : "pointer", opacity: random.loading || random.failed || !randomEnough ? 0.5 : 1,
          }}
        >
          <span aria-hidden="true" style={{ fontSize: 22 }}>🎲</span>
          <span style={{ flex: 1 }}>{t("games.choose.randomPlay")}</span>
          {!random.loading && !random.failed && !randomEnough && <span style={{ fontSize: 13, color: colors.gold }}>{t("games.notEnough")}</span>}
          {!random.loading && randomEnough && <span aria-hidden="true" style={{ color: colors.muted, fontSize: 22 }}>›</span>}
        </button>
      </div>

      <div style={{ ...frosted, top: headHeight, zIndex: 5, display: "grid", gap: 8 }}>
        <SegmentedSwitch
          label={t("games.choose.tabsLabel")}
          value={tab}
          onChange={onTab}
          options={[{ value: "mine", label: t("games.choose.myPacks") }, { value: "other", label: t("games.otherPacksTab") }]}
        />
        {chosen && (
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
            {ticked.map((p) => <PackChip key={p.id} pack={p} onRemove={onToggle} />)}
          </div>
        )}
      </div>

      {tab === "mine" ? (
        <section style={{ display: "grid", gap: 8 }}>
          {own.length === 0 && <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("games.choose.noPacks")}</p>}
          {myDecks.length > 1 && <PackSortSwitch value={packSort} onChange={onPackSort} wide={wide} />}
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "1fr" }}>
            {own.map(({ deck: d }, i) => (
              <Fragment key={d.id}>
                {startsGroup(own, i) && <PackGroupHeading>{own[i].group}</PackGroupHeading>}
                <PackChoice pack={d} source={source(d)} ticked={tickedIds.includes(d.id)} disabled={full}
                  best={d.id === SINGLE_WORDS_DECK ? null : bests[d.id]} game={game} onToggle={() => onToggle({ id: d.id, name: d.name, source: source(d) })} />
              </Fragment>
            ))}
          </div>
        </section>
      ) : (
        <CardSetsTab
          textbooks={textbooks}
          loading={loadingLibrary}
          collections={collections}
          path={libPath}
          onNavigate={onLibNavigate}
          onOpenDeck={(deck) => onToggle({ id: deck.id, name: deck.name, source: deckSource(libPath, textbooks, collections) })}
          myDeckIds={tickedIds}
          addedLabel={t("games.choose.selected")}
          hubIntro={false}
          disabled={false}
        />
      )}

      <div style={{ display: "grid", gap: 4, textAlign: "center", padding: "8px 0" }}>
        {chosen && !single && <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.bestNote")}</p>}
        <p style={{ margin: 0, fontSize: 13, color: colors.muted, textWrap: "balance" }}>{t("games.noLevels")}</p>
      </div>
    </div>
  );
}
