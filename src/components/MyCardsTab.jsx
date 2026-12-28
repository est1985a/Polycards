import { Fragment } from 'react';
import { colors, fontBody, fontDisplay, panel, wideLayout, btnPrimary } from '../styles/theme';
import { DEFAULT_SESSION_SIZE, MASTERED, SINGLE_WORDS_DECK, extraDueTotal, dueByDeck as countDueByDeck } from '../lib/srs';
import PlayerStats from './PlayerStats';
import LevelChart from './LevelChart';
import StarIcon from './StarIcon';
import { ControllerIcon } from './games/GameTiles';
import { t, tx, getLang } from '../i18n';
import { collectionSourceFor } from '../lib/library';
import { libraryPlaces, sortPacks, startsGroup } from '../lib/packSort';
import PackSortSwitch, { PackGroupHeading } from './PackSortSwitch';

// Big "start review" button. The pill shows how many cards the session will have
// (all due cards, up to sessionSize, the student's 1回の枚数); a small line under the label shows the full total when there are more.
// When nothing is due, nextReview (from nextReviewSummary) adds the 次の復習 line; if that review is
// today or tomorrow, the button opens the review plan pop-up instead. wide: a taller button.
export function ReviewButton({ dueCount, loading, onReview, nextReview = null, onOpenPlan, sessionSize = DEFAULT_SESSION_SIZE, wide = false }) {
  const ready = dueCount > 0;
  const showsPlan = !ready && !!nextReview?.tappable;
  const total = extraDueTotal(dueCount, sessionSize);
  return (
    <button
      data-tour="review"
      onClick={ready ? onReview : onOpenPlan}
      disabled={loading || !(ready || showsPlan)}
      aria-haspopup={showsPlan ? "dialog" : undefined}
      style={{
        width: "100%", minHeight: wide ? 76 : 64, borderRadius: 16, border: "none", padding: "10px 20px",
        display: "flex", alignItems: "center", justifyContent: ready ? "space-between" : "center", gap: 12,
        background: ready ? colors.accent : colors.surface2, color: ready ? colors.accentInk : colors.muted,
        cursor: (ready || showsPlan) && !loading ? "pointer" : "default", opacity: loading ? 0.7 : 1,
      }}
    >
      {ready ? (
        <>
          <span style={{ minWidth: 0, display: "grid", gap: 2, textAlign: "left" }}>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{t("myCards.startReview")}</span>
            {total !== null && (
              <span style={{ fontSize: 13, fontWeight: 700, color: `color-mix(in srgb, ${colors.accentInk} 75%, transparent)` }}>
                {tx("myCards.dueTotal", { n: <span style={{ fontFamily: fontDisplay }}>{total.toLocaleString('en-US')}</span>, count: total })}
              </span>
            )}
          </span>
          <span
            style={{
              flexShrink: 0, whiteSpace: "nowrap",
              fontFamily: fontDisplay, fontWeight: 700, fontSize: 16, padding: "4px 14px", borderRadius: 999,
              background: `color-mix(in srgb, ${colors.accentInk} 15%, transparent)`,
            }}
          >
            {t("myCards.sessionCount", { n: Math.min(dueCount, sessionSize) })}
          </span>
        </>
      ) : (
        <span style={{ display: "grid", gap: 2 }}>
          <span style={{ fontSize: 16, fontWeight: 700 }}>{t("myCards.nothingDue")}</span>
          {nextReview && (
            <span style={{ fontSize: 14, fontWeight: 700, color: colors.text }}>
              {nextReview.text}
              {showsPlan && <span aria-hidden="true" style={{ marginLeft: 6, color: colors.muted }}>›</span>}
            </span>
          )}
        </span>
      )}
    </button>
  );
}

// 答え方 switch: how Japanese → English cards are answered in reviews (saved on the device).
// タップ (buttons) / タイピング / 手書き (Apple Pencil, only when handwritingEnabled). label / note are i18n keys.
const ANSWER_MODE_OPTIONS = [
  { mode: "off", label: "answerMode.tap", note: "answerMode.tap.note" },
  { mode: "typing", label: "answerMode.typing", note: "answerMode.typing.note" },
  { mode: "handwriting", label: "answerMode.handwriting", note: "answerMode.handwriting.note" },
];

export function AnswerModeSwitch({ mode = "off", onChange, handwritingEnabled = false, wide = false }) {
  const options = ANSWER_MODE_OPTIONS.filter((o) => o.mode !== "handwriting" || handwritingEnabled);
  const current = options.find((o) => o.mode === mode) ?? options[0];
  return (
    <div style={{ display: "grid", gap: 8, padding: "4px 4px" }}>
      <span style={{ fontSize: wide ? 16 : 15, fontWeight: 700, color: colors.text }}>{t("answerMode.title")}</span>
      <div
        role="group"
        aria-label={t("answerMode.label")}
        style={{
          display: "flex", gap: 4, padding: 4, borderRadius: 999,
          background: colors.surface, border: `2px solid ${colors.line}`,
        }}
      >
        {options.map((o) => {
          const selected = o.mode === current.mode;
          return (
            <button
              key={o.mode}
              onClick={() => onChange(o.mode)}
              aria-pressed={selected}
              style={{
                flex: 1, minWidth: 0, minHeight: 44, padding: "0 4px", borderRadius: 999, border: "none",
                background: selected ? colors.accent : "transparent", color: selected ? colors.accentInk : colors.muted,
                // Lexend is wide: "Handwriting" needs 12 px to fit a 320 px phone; 15 px from about 395 px.
                fontFamily: fontBody, fontWeight: 700, fontSize: "clamp(12px, 3.8vw, 15px)", whiteSpace: "nowrap", cursor: "pointer",
              }}
            >
              {t(o.label)}
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 12, color: colors.muted }}>{t(current.note)}</span>
    </div>
  );
}

// Small pill at the top right of My Cards: opens the "What is Polyvo?" pop-up (AboutSheet).
// Also the 先生用ガイド pill on the teacher class list (labelKey / ariaKey = its i18n keys).
export function AboutButton({ onOpen, labelKey = "about.button", ariaKey = "about.buttonLabel" }) {
  return (
    <button
      data-tour="about"
      onClick={onOpen}
      aria-label={t(ariaKey)}
      aria-haspopup="dialog"
      style={{
        minHeight: 44, display: "inline-flex", alignItems: "center", gap: 6, padding: "0 14px",
        background: "transparent", border: `2px solid ${colors.accent}`, borderRadius: 999,
        color: colors.accentText, fontFamily: fontDisplay, fontSize: 14, fontWeight: 700, cursor: "pointer",
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
        <circle cx="12" cy="17" r="0.6" fill="currentColor" />
      </svg>
      {t(labelKey)}
    </button>
  );
}

// Opens the Mastered list. Shows how many cards are Mastered.
function MasteredButton({ count, loading, onOpen }) {
  return (
    <button
      onClick={onOpen}
      disabled={loading}
      style={{
        width: "100%", minHeight: 52, display: "flex", alignItems: "center", gap: 10, padding: "0 16px",
        background: colors.surface, border: `2px solid ${colors.gold}`, borderRadius: 16,
        color: colors.text, cursor: loading ? "default" : "pointer", opacity: loading ? 0.7 : 1, textAlign: "left",
      }}
    >
      <StarIcon size={22} />
      <span style={{ flex: 1, fontFamily: fontDisplay, fontSize: 17, fontWeight: 700 }}>
        {tx("myCards.mastered", { n: <span style={{ color: colors.gold }}>{count.toLocaleString('en-US')}</span>, count })}
      </span>
      <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1, color: colors.muted }}>›</span>
    </button>
  );
}

// One deck in マイデッキ. Tapping the row reviews this deck's due cards; × removes it.
// onGames: the game-controller button (the game picker for this pack). It sits at the LEFT of the
// row, far from ×, so it can't be mis-tapped as remove. null = no button (追加した単語).
// index: its place in the list; rows come in 30 ms apart (.deck-row-in), the 9th and later together.
function DeckRow({ deck, due, loading, removing, onReview, onRemove, onGames = null, index = 0 }) {
  const source = deck.source ?? [deck.units?.textbooks?.name, deck.units?.name].filter(Boolean).join(" · ");
  return (
    <div className="deck-row-in" style={{ animationDelay: `${Math.min(index, 7) * 30}ms`, display: "flex", alignItems: "stretch", minHeight: 60, background: colors.surface, border: `2px solid ${colors.line}`, borderRadius: 16 }}>
      {onGames && (
        <button
          type="button"
          onClick={() => onGames(deck)}
          aria-label={t("games.openFor", { name: deck.name })}
          title={t("games.button")}
          style={{
            width: 48, flexShrink: 0, marginLeft: 4, display: "grid", placeItems: "center", background: "transparent",
            border: "none", borderRight: `2px solid ${colors.line}`, borderRadius: 0, color: colors.gold, cursor: "pointer",
          }}
        >
          <ControllerIcon size={24} />
        </button>
      )}
      <button
        onClick={() => onReview(deck)}
        disabled={loading || due === 0}
        style={{
          flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "6px 12px",
          padding: "14px 4px 14px 16px", background: "transparent", border: "none", borderRadius: 16,
          textAlign: "left", color: colors.text, cursor: due > 0 && !loading ? "pointer" : "default",
        }}
      >
        {/* flexWrap: when the pack name and the due pill don't both fit on one line (a long name, a big
            count, a narrow phone), the pill moves onto its own line under the name (marginLeft auto keeps
            it on the right), so the row never gets wider than the screen and the name never breaks inside
            a word. The source line has width min-content + minWidth 100%: it fills the name's width, but
            only its longest word counts when the row decides whether name + pill fit, so a long
            textbook name wraps between words instead of pushing the pill down. */}
        <span style={{ flex: "1 1 auto", minWidth: 0 }}>
          {source && <span style={{ display: "block", width: "min-content", minWidth: "100%", fontSize: 12, color: colors.muted }}>{source}</span>}
          <span style={{ display: "block", fontSize: 18, fontWeight: 700, overflowWrap: "break-word" }}>{deck.name}</span>
        </span>
        {due > 0 ? (
          <span className="deck-due" style={{ flexShrink: 0, marginLeft: "auto", fontSize: 14, fontWeight: 700, padding: "4px 12px", borderRadius: 999, background: colors.surface2, whiteSpace: "nowrap" }}>
            {tx("myCards.deckDue", { n: <span style={{ fontFamily: fontDisplay }}>{due}</span>, count: due })}
          </span>
        ) : (
          <span className="deck-due" style={{ flexShrink: 0, marginLeft: "auto", fontSize: 12, color: colors.muted, whiteSpace: "nowrap" }}>{t("myCards.deckNothingDue")}</span>
        )}
      </button>
      <button
        onClick={() => onRemove(deck)}
        disabled={removing}
        aria-label={removing ? t("myCards.removing") : t("myCards.remove")}
        title={t("myCards.remove")}
        style={{
          width: 44, flexShrink: 0, marginRight: 4, background: "transparent", border: "none",
          color: colors.muted, fontSize: 22, lineHeight: 1, cursor: removing ? "default" : "pointer",
        }}
      >
        {removing ? "…" : "×"}
      </button>
    </div>
  );
}

// streak: dashboardStreak() for the player card's streak strip (null while loading).
// wide: two columns (player card, review button, chart, Mastered | course card, マイデッキ in a 2-column grid).
// courseCard: the course card (App's CourseCard); under the review button on phones, at the top of
// the right column on wide screens.
export default function MyCardsTab({ decks, dueRows, nextReview, stats, avatar = null, answerMode = "off", onAnswerModeChange = () => {}, handwritingEnabled = false, sessionSize = DEFAULT_SESSION_SIZE, onReview, onOpenPlan, onOpenAbout = () => {}, onOpenCardSets = () => {}, onRemove, onOpenMastered, onOpenCollection, onOpenStats, loading, removingDeckId, wide = false, singleWordCount = 0, onGames = null, collections = null, courseCard = null, textbooks = [], packSort = "library", onPackSort = () => {}, streak }) {
  // A word can be in several decks, so a due card counts toward each of them.
  const dueByDeck = countDueByDeck(dueRows);
  // Words added on their own from the dictionary: one more row after the packs, reviewed like a pack.
  // Select Packs have no unit: their source line is the collection path (already loaded with the library).
  const lang = getLang();
  const packs = decks.map((deck) => (deck.units || deck.source ? deck : { ...deck, source: collectionSourceFor(deck.id, collections, lang) }));
  // 並び順 (packSort.js); the 追加した単語 row always stays last, outside any group.
  const sorted = sortPacks(packs, packSort, libraryPlaces(textbooks, collections, lang), { ready: collections != null, otherGroup: t("myCards.sort.otherGroup") });
  const rows = singleWordCount > 0
    ? [...sorted, { deck: { id: SINGLE_WORDS_DECK, name: t("myCards.singleWords"), source: t("myCards.singleWordsCount", { n: singleWordCount, count: singleWordCount }), wordCount: singleWordCount }, group: null }]
    : sorted;

  const overview = (
    <>
      <PlayerStats stats={stats} avatar={avatar} wide={wide} onOpenCollection={onOpenCollection} onOpenStats={onOpenStats} streak={streak} />
      <ReviewButton dueCount={dueRows.length} loading={loading} onReview={() => onReview()} nextReview={nextReview} onOpenPlan={onOpenPlan} sessionSize={sessionSize} wide={wide} />
      {!wide && courseCard}
      <AnswerModeSwitch mode={answerMode} onChange={onAnswerModeChange} handwritingEnabled={handwritingEnabled} wide={wide} />
      {stats && <LevelChart counts={stats.levelCounts} />}
      {stats && <MasteredButton count={stats.levelCounts[MASTERED]} loading={loading} onOpen={onOpenMastered} />}
    </>
  );

  const myDecks = (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, alignContent: "start" }}>
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: wide ? 0 : "8px 0 0", color: colors.text, gridColumn: "1 / -1" }}>{t("myCards.myDecks")}</h2>
      {rows.length === 0 ? (
        <div style={{ ...panel, padding: 24, textAlign: "center", gridColumn: "1 / -1" }}>
          <h3 style={{ margin: "0 0 10px", color: colors.text }}>{t("myCards.empty.heading")}</h3>
          <p style={{ fontSize: 14, color: colors.text }}>{t("myCards.empty.body")}</p>
          <button onClick={onOpenCardSets} style={{ ...btnPrimary, minHeight: 48, padding: "0 20px", fontSize: 16 }}>
            {t("myCards.empty.button")}
          </button>
        </div>
      ) : (
        <>
          {decks.length > 1 && <PackSortSwitch value={packSort} onChange={onPackSort} wide={wide} />}
          {rows.map(({ deck, group }, i) => (
            <Fragment key={deck.id}>
              {startsGroup(rows, i) && <PackGroupHeading>{group}</PackGroupHeading>}
              <DeckRow
                index={i}
                deck={deck}
                due={dueByDeck[deck.id] || 0}
                loading={loading}
                removing={removingDeckId === deck.id}
                onReview={onReview}
                onRemove={onRemove}
                onGames={onGames && deck.id !== SINGLE_WORDS_DECK ? onGames : null}
              />
            </Fragment>
          ))}
        </>
      )}
    </div>
  );

  const about = (
    <div style={{ display: "flex", justifyContent: "flex-end", gridColumn: "1 / -1" }}>
      <AboutButton onOpen={onOpenAbout} />
    </div>
  );

  if (!wide) {
    return (
      // minmax(0, 1fr): the one column is exactly as wide as the screen allows. Without it the column
      // grows to the widest card's minimum width, and one card that can't shrink (e.g. a pack row with a
      // long name and a big due count) made every card wider than a 360 px phone.
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, textAlign: "left" }}>
        {about}
        {overview}
        {myDecks}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: `${wideLayout.leftColumn}px minmax(0, 1fr)`, gap: 32, rowGap: 16, alignItems: "start", textAlign: "left" }}>
      {about}
      <div style={{ display: "grid", gap: 16 }}>{overview}</div>
      <div style={{ display: "grid", gap: 16, alignContent: "start", minWidth: 0 }}>
        {courseCard}
        {myDecks}
      </div>
    </div>
  );
}
