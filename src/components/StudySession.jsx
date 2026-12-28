import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { colors, fontDisplay, fontBody, cardStyle, btnPrimary, btnGhost, btnDanger } from '../styles/theme';
import { shuffle, reinsert } from '../lib/drill';
import { srsAnswer, newSessionId, saveErrorReporter, answerTiming, DEFAULT_SESSION_SIZE } from '../lib/srs';
import { checkSpelling, ignoreNextKey, isAlternateAnswer, needsOtherMeaningCheck, cardAnswerMode } from '../lib/spelling';
import { reduceMotionOn } from '../lib/settings';
import { speakWord } from '../lib/speech';
import { sfxCorrect, sfxMiss, sfxSpelling } from '../lib/sfx';
import { launchMode } from '../lib/reviewLaunch';
import ReviewLaunch from './ReviewLaunch';
import {
  KEY_HINTS, ARIA_KEYS, backspaceUndoes, reviewPhase, reviewBlocked, targetKind, dispatchReviewKey,
  isPhysicalKey, initialKeyHints, rememberKeyHints, scheduleFocus,
} from '../lib/reviewKeys';
import KeyHint from './KeyHint';
import { recordAnswer, checkOtherMeaning, holdAnswer, flushHeldAnswer, dropHeldAnswer } from '../lib/api';
import { takeSnapshot, makeUndo, restoreState, chipLabelKey, questionShowing, pileWithout, undoWithout } from '../lib/undo';
import AddDeckButton from './AddDeckButton';
import { ownedCounts } from '../lib/library';
import FlipCard from './FlipCard';
import BackButton from './BackButton';
import ReviewModeToggle from './ReviewModeToggle';
import SoundToggles from './SoundToggles';
import { useCardReport } from './useCardReport';
import { reportedAnswer } from '../lib/cardReports';
import HandwritingInput from '../handwriting/HandwritingInput.jsx';
import { loadModel } from '../handwriting/model.js';
import { fittingAlternates, writtenAnswer } from '../handwriting/answerLayout.js';
import { HANDWRITING_ENABLED, LENIENT_GIVES_BONUS } from '../handwriting/config.js';
import { t, tx } from '../i18n';

// Visually hidden but read by screen readers.
const srOnly = { position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

// An answer button's text: the English line, then the Japanese line under it. English mode has
// no Japanese line ("" in en.js), so the button shows English only.
function answerLabel(prefix) {
  const ja = t(`${prefix}.ja`);
  return <>{t(`${prefix}.en`)}{ja && <><br />{ja}</>}</>;
}

// 答えを見る before the flip; after it, the まだ / わかった buttons with a reassuring note below them
// (below, so the buttons themselves never move). hints: show the keyboard keycaps (src/lib/reviewKeys.js).
export function AnswerArea({ revealed, onReveal, onAnswer, answerSize, wide = false, hints = false }) {
  if (!revealed) {
    return (
      <button
        style={{ ...btnPrimary, position: "relative", width: "100%", minHeight: 52, fontSize: 17, ...answerSize }}
        aria-keyshortcuts={ARIA_KEYS.flip}
        onClick={onReveal}
      >
        {t("review.showAnswer")}
        {hints && <KeyHint glyph={KEY_HINTS.flip} />}
      </button>
    );
  }
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", gap: 10 }}>
        <button style={{ ...btnDanger, position: "relative", flex: 1, ...answerSize }} aria-keyshortcuts={ARIA_KEYS.notYet} onClick={() => onAnswer(false)}>
          {answerLabel("review.notYet")}
          {hints && <KeyHint glyph={KEY_HINTS.notYet} />}
        </button>
        <button style={{ ...btnPrimary, position: "relative", flex: 1, ...answerSize }} aria-keyshortcuts={ARIA_KEYS.gotIt} onClick={() => onAnswer(true)}>
          {answerLabel("review.gotIt")}
          {hints && <KeyHint glyph={KEY_HINTS.gotIt} />}
        </button>
      </div>
      <p style={{ fontSize: wide ? 15 : 13, color: colors.muted, margin: 0, textAlign: "center" }}>
        {t("review.notYetNote")}
      </p>
    </div>
  );
}

// The "previous card" chip: the last card's front word, the button pressed, and 元に戻す.
// side: beside the card (wide screens with room, see SIDE_CHIP_QUERY), one centered column with a
// fixed-width button (same size in Japanese and English); otherwise a slim row above the card.
// The word is cut to 3 lines beside the card, 1 in the row, ending with "…"; a long word with no
// spaces breaks anywhere, so nothing sticks out. Small and muted, with no animation.
// backspace: Backspace undoes in this phase (⌘Z / Ctrl+Z always do); hints: show the ⌫ keycap then.
export function PreviousCardChip({ undo, onUndo, side = false, backspace = true, hints = false }) {
  const prefix = chipLabelKey(undo.knew);
  const pressed = t(`${prefix}.ja`) || t(`${prefix}.en`); // English mode has no Japanese line
  const pressedColor = undo.knew ? colors.accentText : colors.danger;
  const align = side ? "center" : "baseline";
  return (
    <div
      style={{
        display: "flex", alignItems: "center", gap: side ? 6 : 10, flexDirection: side ? "column" : "row",
        fontSize: 13, color: colors.muted, minWidth: 0, textAlign: side ? "center" : "left",
      }}
    >
      <div style={{ display: "flex", flexDirection: side ? "column" : "row", gap: side ? 2 : 8, alignItems: align, minWidth: 0, maxWidth: "100%" }}>
        <span style={{ flexShrink: 0 }}>{t("review.previousCard")}</span>
        <span
          style={{
            fontWeight: 700, color: colors.text, overflowWrap: "anywhere", minWidth: 0, flex: "0 1 auto",
            display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: side ? 3 : 1, overflow: "hidden",
          }}
        >
          {undo.front}
        </span>
        <span style={{ fontWeight: 700, color: pressedColor, flexShrink: 0 }}>{undo.knew ? "✓ " : ""}{pressed}</span>
      </div>
      <button
        style={{
          ...btnGhost, position: "relative", minHeight: 44, fontSize: 13, color: colors.muted, flexShrink: 0,
          ...(side ? { width: 96, padding: 0 } : { padding: "0 14px" }),
        }}
        aria-label={t("review.undoAria")}
        aria-keyshortcuts={backspace ? ARIA_KEYS.undo : ARIA_KEYS.undoNoBackspace}
        onClick={onUndo}
      >
        {t("review.undo")}
        {hints && backspace && <KeyHint glyph={KEY_HINTS.undo} outside />}
      </button>
    </div>
  );
}

// Typing mode (Japanese → English cards in SRS review), shown instead of AnswerArea.
// phase 'typing': the text box, わからない and 答える (Enter also answers; disabled while empty).
// phase 'next': answered (correct spelling, or わからない); ✓ 正解！ when correct, then 次へ.
// phase 'choose': one letter off (close) or wrong: what they typed, the right answer, then まだ / わかった.
// checking: waiting to hear if a wrong answer is another word with the same meaning (答える shows 確認中…).
// retryNote: it was, so the student tries again (a calm gold line under the box).
// textbookAnswer: an alternate answer was accepted; the textbook's word, shown under ✓ 正解！.
// alternateAnswer: that alternate as the student gave it, shown (lighter) before ✓ 正解！.
// Give it a new `key` per card so the box is focused when each card appears.
export function TypingArea({
  phase, typed, spelling = null, answer, onTypedChange, onSubmit, onDontKnow, onNext, onAnswer, answerSize,
  checking = false, retryNote = false, textbookAnswer = null, alternateAnswer = null, wide = false, hints = false,
}) {
  const inputRef = useRef(null);
  const nextRef = useRef(null);
  const nextShownAt = useRef(0);

  // Focus the box during the tap that showed the card (iOS only opens the keyboard then),
  // and again when the retry note appears.
  useLayoutEffect(() => {
    if (phase === "typing") inputRef.current?.focus({ preventScroll: true });
  }, [phase, retryNote]);

  // A plain effect, so it runs after FlipCard moves focus to the answer: 次へ gets focus (Enter works).
  useEffect(() => {
    if (phase !== "next") return;
    nextShownAt.current = Date.now();
    nextRef.current?.focus({ preventScroll: true });
  }, [phase]);

  const fontSize = wide ? 18 : 16;
  const empty = typed.trim() === "";
  const submitOff = empty || checking;

  if (phase === "typing") {
    return (
      <form
        onSubmit={(e) => { e.preventDefault(); if (!submitOff) onSubmit(); }}
        style={{ display: "grid", gap: 10 }}
      >
        <input
          ref={inputRef}
          type="text"
          value={typed}
          onChange={(e) => onTypedChange(e.target.value)}
          onKeyDown={(e) => {
            // An Enter that only confirms Japanese-keyboard input must not answer yet.
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
          autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} lang="en"
          aria-label={t("review.typingLabel")}
          placeholder={t("review.typingPlaceholder")}
          style={{
            width: "100%", boxSizing: "border-box", minHeight: 52, padding: "0 16px", borderRadius: 14,
            fontFamily: fontBody, fontSize: wide ? 24 : 20, color: colors.text, background: colors.surface,
            border: `2px solid ${colors.line}`,
          }}
        />
        {retryNote && (
          <p role="status" style={{ margin: 0, textAlign: "center", fontSize: wide ? 17 : 15, color: colors.gold }}>
            {t("review.otherMeaning")}
          </p>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button" disabled={checking} onClick={onDontKnow}
            style={{ ...btnGhost, flex: 1, fontSize, ...answerSize, opacity: checking ? 0.5 : 1 }}
          >
            {t("review.dontKnow")}
          </button>
          {/* Tapping 答える must not take focus from the box, so the keyboard stays open for a retry. */}
          <button
            type="submit" disabled={submitOff} onPointerDown={(e) => e.preventDefault()}
            style={{ ...btnPrimary, flex: 2, fontSize, ...answerSize, opacity: submitOff ? 0.5 : 1 }}
          >
            {checking ? t("review.checking") : t("review.submit")}
          </button>
        </div>
      </form>
    );
  }

  if (phase === "next") {
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {spelling === "exact" && (
          <div style={{ textAlign: "center", fontSize: wide ? 22 : 19, fontWeight: 700, color: colors.right }}>
            {alternateAnswer && <><span lang="en" style={{ fontWeight: 400 }}>{alternateAnswer}</span>{" "}</>}
            {t("review.correct")}
          </div>
        )}
        {spelling === "exact" && textbookAnswer && (
          <div style={{ textAlign: "center", fontSize: wide ? 16 : 14, color: colors.gold }}>
            {tx("review.textbookAnswer", { answer: <span lang="en" style={{ fontWeight: 700 }}>{textbookAnswer}</span> })}
          </div>
        )}
        <button
          ref={nextRef}
          style={{ ...btnPrimary, position: "relative", width: "100%", fontSize: 17, ...answerSize }}
          aria-keyshortcuts={ARIA_KEYS.next}
          onKeyDown={(e) => { if (ignoreNextKey(e, nextShownAt.current)) e.preventDefault(); }}
          onClick={onNext}
        >
          {t("review.next")}
          {hints && <KeyHint glyph={KEY_HINTS.next} />}
        </button>
      </div>
    );
  }

  // phase 'choose'
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "grid", gap: 4, textAlign: "center", fontSize: wide ? 17 : 15, color: colors.text }}>
        {spelling === "close" && <div style={{ fontSize: wide ? 22 : 19, fontWeight: 700, color: colors.gold }}>{t("review.close")}</div>}
        <div>{tx("review.yourAnswer", { answer: <span lang="en" style={{ fontWeight: 700 }}>{typed}</span> })}</div>
        <div>{tx("review.rightAnswer", { answer: <span lang="en" style={{ fontWeight: 700, color: colors.right }}>{answer}</span> })}</div>
      </div>
      <AnswerArea revealed onReveal={() => {}} onAnswer={onAnswer} answerSize={answerSize} wide={wide} hints={hints} />
    </div>
  );
}

// One study session: either the Card Sets drill or an SRS review (activeSet.mode === 'srs').
// Give it a new `key` to start a fresh session. wide: bigger card text and taller answer buttons.
// answerMode: how Japanese → English cards in an SRS review are answered: "off" (buttons), "typing"
// or "handwriting" (Apple Pencil, src/handwriting/). The drill always uses the buttons.
// sideChip: there is room for the "previous card" chip beside the card (else it goes above it).
// onAnswerModeChange: the 答え方 toggle in the top row (SRS only) changes App's answerMode, the same
// setting as My Cards and settings. A card not answered yet switches at once; an answered card keeps
// its mode (modeLock) and the next card uses the new one. Nothing else in the session changes.
// fit: the review fills the screen height (App's .study-page): the card shrinks so the answer buttons
// always fit. short: a short screen (landscape iPad), so tighter spacing, buttons and handwriting boxes.
// onTypingOpen(open): the typing box is open (App then lets the page grow, for the on-screen keyboard).
// onQuestionShowing(showing): the card on screen shows its question (questionShowing() in undo.js);
// App switches the header's dictionary search off then, so it can't give the answer away.
//
// Undo: the last まだ / わかった answer is held (holdAnswer in api.js), not sent, so 元に戻す can throw
// it away and put the session back as it was (src/lib/undo.js). It is sent when the next answer is
// given, when this screen closes, and when the app goes to the background. A correct spelling and
// わからない are not undoable: they are sent at once, after the held answer.
//
// 全部クリア panel of an SRS review: how many cards are due now and 続けて復習する（N枚）, the next set
// (at most the session size). moreDue: undefined while counting (the same height, so nothing jumps),
// null if counting failed (nothing shown; the back button at the top still works), 0 = nothing due.
// focusOnShow: a keyboard is in use, so 続けて復習する gets focus (Enter starts the next set), after a short
// delay so a double Enter on the last 次へ can't press it (scheduleFocus in src/lib/reviewKeys.js).
export function ContinueReview({ moreDue, sessionSize, onContinue, busy = false, focusOnShow = false }) {
  const buttonRef = useRef(null);
  const ready = typeof moreDue === "number" && moreDue > 0;
  useEffect(
    () => scheduleFocus(focusOnShow && ready, () => buttonRef.current?.focus({ preventScroll: true })),
    [focusOnShow, ready],
  );
  if (moreDue === null) return null;
  if (moreDue === undefined) return <div aria-hidden="true" style={{ minHeight: 82 }} />;
  if (moreDue === 0) {
    return <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("review.nothingMoreDue")}</p>;
  }
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <p style={{ margin: 0, fontSize: 14, color: colors.text }}>{t("review.moreDue", { n: moreDue })}</p>
      <button
        ref={buttonRef}
        style={{ ...btnPrimary, width: "100%", minHeight: 52, fontSize: 17, opacity: busy ? 0.6 : 1 }}
        onClick={onContinue}
        disabled={busy}
      >
        {t("review.continue", { n: Math.min(moreDue, sessionSize) })}
      </button>
    </div>
  );
}

// Report flag: on the back of the card (FlipCard onReport), so only once the answer shows. The report
// sheet's state lives in useCardReport, apart from the session's: opening and closing it changes
// nothing here. If choosing a photo puts the page in the background, the held answer is sent as
// usual (the undo chip goes away); the card on screen and the rest of the session stay.
export default function StudySession({
  activeSet, isAdded, saving, onAddDeck, onBack, answerMode = "off", onAnswerModeChange = null,
  countMoreDue = null, onContinue = null, continuing = false, sessionSize = DEFAULT_SESSION_SIZE,
  wide = false, sideChip = false, speech = null, onAutoPlayChange = null, sfx = true, onSfxChange = null, fit = false, short = false, onTypingOpen = null,
  onQuestionShowing = null, launch = null, launchAvatar = null,
}) {
  const isSrs = activeSet.mode === 'srs';
  const [pile, setPile] = useState(() => shuffle(activeSet.cards.map((c) => c.id)));
  const [wrongCounts, setWrongCounts] = useState({}); // SRS: misses per card this session
  const [clearedCount, setClearedCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [turn, setTurn] = useState(0); // goes up with every answer
  const [levelUp, setLevelUp] = useState(null); // SRS: { id, label, mastered } of the level-up float
  const [sessionId] = useState(newSessionId); // SRS: made once, when the session starts
  const [reportSaveError] = useState(() => saveErrorReporter()); // SRS: one save-error pop-up per session
  const removedWords = useRef(new Set()); // SRS: word ids the student no longer has (skipRemovedWord)
  const [typed, setTyped] = useState("");          // typing mode: what the student typed
  const [typedResult, setTypedResult] = useState(null); // typing mode: { spelling, next, again } once answered
  const [spellBonus, setSpellBonus] = useState(null);   // typing mode: { id } of the "+1 スペル" float
  const [checking, setChecking] = useState(false);      // typing mode: waiting for other_meaning_check
  const [retryUsed, setRetryUsed] = useState(false);    // typing mode: this showing of the card had its retry
  const [handwritingFailed, setHandwritingFailed] = useState(false); // the letter model couldn't run: typing instead
  const [undo, setUndo] = useState(null); // the held まだ / わかった answer that can be undone (makeUndo)
  const [answeredOnce, setAnsweredOnce] = useState(false); // keeps the chip's row reserved after the first answer
  const [modeLock, setModeLock] = useState(null); // the answer mode of the card on screen once it is answered
  const [keyHints, setKeyHints] = useState(initialKeyHints); // show the keyboard keycaps on the buttons
  const { openReport, reportUi } = useCardReport();
  const rootRef = useRef(null); // the whole review (hidden while settings / stats is open over it)
  const promptRef = useRef(null);
  const actionsRef = useRef(null); // the input and answer buttons under the card
  const turnRef = useRef(turn); // the current turn, for answers that arrive after a wait
  useEffect(() => { turnRef.current = turn; }, [turn]);
  // When the card on screen appeared and was flipped (performance.now() ms), sent with each answer for
  // the teachers' honesty hint. A card put back by 元に戻す comes back already flipped: not timed.
  const timingRef = useRef({ shownAt: null, revealAt: null });
  const untimedTurnRef = useRef(null);
  useEffect(() => {
    timingRef.current = { shownAt: untimedTurnRef.current === turn ? null : performance.now(), revealAt: null };
  }, [turn]);

  // Review launch (ReviewLaunch.jsx, src/lib/reviewLaunch.js): App asks for 'full' (a review first
  // started) or 'short' (続けて復習する); reduce motion = a 150 ms fade of the whole review. While the
  // deal plays, the real first card and the input are laid out but hidden (visibility), so the deal
  // lands exactly on them and nothing can be tapped, focused or read aloud early; their keys change
  // when it ends, so they mount then (auto-play and the typing box's focus happen as the card lands).
  // Answer timing and the key guard start again at that moment.
  // When the phase last changed (by a key, a tap or a click): keys wait PHASE_GUARD_MS after it
  // (used by the keyboard shortcuts below; the end of the deal-in counts as a change too).
  const phaseAtRef = useRef(0);
  const [launchKind] = useState(() => (activeSet.cards.length > 0
    ? launchMode({ isSrs, launch, reduceMotion: reduceMotionOn() }) : "none"));
  const [launching, setLaunching] = useState(launchKind === "full" || launchKind === "short");
  const launchingRef = useRef(launching);
  const [launchRect, setLaunchRect] = useState(null);
  const cardSlotRef = useRef(null);
  const endLaunch = (fromTap = false) => {
    if (!launchingRef.current) return;
    launchingRef.current = false;
    timingRef.current = { shownAt: performance.now(), revealAt: null };
    phaseAtRef.current = performance.now();
    // A skipping tap shows the card inside the tap, so a typing box can still open the iPad keyboard.
    if (fromTap) flushSync(() => setLaunching(false));
    else setLaunching(false);
  };
  useLayoutEffect(() => {
    if (!launchingRef.current) return;
    const r = cardSlotRef.current?.getBoundingClientRect?.();
    if (!r || !r.width || !r.height) endLaunch();
    else setLaunchRect({ left: r.left, top: r.top, width: r.width, height: r.height });
    // Once, when the session starts.
  }, []);
  const ls = launching ? "-launch" : ""; // key suffix: remount the card and input when the deal ends
  // visibility for layout + opacity (the 品詞 chip's own layer sets visibility: visible) + inert below.
  const hideWhileLaunching = launching ? { visibility: "hidden", opacity: 0 } : null;

  // Leaving the review in any way sends the held answer. A layout-effect cleanup runs while React
  // is still updating the screen, before App's effects wait for pending saves and recount points.
  useLayoutEffect(() => () => { flushHeldAnswer(); }, []);

  // The app going to the background (or the page closing) sends it too; then there is nothing to undo.
  useEffect(() => {
    const onHide = (e) => {
      if (e.type === "visibilitychange" && document.visibilityState !== "hidden") return;
      flushHeldAnswer();
      setUndo(null);
      endLaunch();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  const done = pile.length === 0;
  const card = done ? null : activeSet.cards.find((c) => c.id === pile[0]) || null;

  // SRS: cards due now besides this session's (undefined while counting, null if the count failed).
  // Counted once, the first time the pile runs out; an undo and the same last answer don't change it.
  const [moreDue, setMoreDue] = useState(undefined);
  const countStarted = useRef(false);
  useEffect(() => {
    if (!done || !isSrs || !countMoreDue || countStarted.current) return;
    countStarted.current = true;
    countMoreDue().then(setMoreDue, (e) => { console.error(e); setMoreDue(null); });
  }, [done, isSrs, countMoreDue]);
  const mode = cardAnswerMode(modeLock, answerMode); // the mode for the card on screen
  const typingCard = Boolean(card) && isSrs && mode !== "off" && card.direction === "jp2en";
  // Handwriting goes through the same typing-mode answers, only the input differs.
  // The model loads as soon as 手書き is chosen (at the start or during the review).
  const handwritingSession = HANDWRITING_ENABLED && isSrs && (answerMode === "handwriting" || mode === "handwriting")
    && activeSet.cards.some((c) => c.direction === "jp2en");
  const handwritingCard = typingCard && handwritingSession && !handwritingFailed;

  // 手書き: start loading (and warming up) the letter model as soon as the review starts, so the
  // first card doesn't wait. If it can't load, this session uses typing instead.
  useEffect(() => {
    if (!handwritingSession) return;
    loadModel().catch((error) => {
      console.warn("Handwriting model could not be loaded:", error);
      setHandwritingFailed(true);
    });
  }, [handwritingSession]);
  const answerModeName = handwritingCard ? "handwriting" : typingCard ? "typing" : "tap"; // recorded with the answer
  const typingPhase = !typingCard ? null : !typedResult ? "typing" : typedResult.next ? "next" : "choose";

  // The card is answered (flipped, 答える / こたえる pressed, or わからない): it keeps the mode it has now.
  function lockMode() {
    setModeLock(mode);
  }

  // Tell App while the typing box is open (and that it closed when the review ends).
  useEffect(() => {
    onTypingOpen?.(typingPhase === "typing");
  }, [typingPhase, onTypingOpen]);
  useEffect(() => () => onTypingOpen?.(false), [onTypingOpen]);

  // Tell App while the question is showing (and that it isn't when the review ends). Undo puts a
  // card back on its answer side, so the search comes back on with it.
  const asking = questionShowing({ done, revealed, typedResult });
  useEffect(() => {
    onQuestionShowing?.(asking);
  }, [asking, onQuestionShowing]);
  useEffect(() => () => onQuestionShowing?.(false), [onQuestionShowing]);

  // Safety net: after a flip, an answer or a mode change, if the input / answer buttons aren't fully on
  // screen (a very short screen or a long handwriting answer), scroll just enough to show them. Not
  // while typing: the keyboard handler below takes care of that.
  useEffect(() => {
    if (!fit || typingPhase === "typing") return;
    const frame = requestAnimationFrame(() => {
      const el = actionsRef.current;
      if (!el || !el.getClientRects().length) return; // hidden while settings is open
      const box = el.getBoundingClientRect();
      const height = window.visualViewport?.height ?? window.innerHeight;
      if (box.bottom > height || box.top < 0) {
        el.scrollIntoView({ block: "nearest", behavior: reduceMotionOn() ? "auto" : "smooth" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [fit, turn, revealed, typingPhase, typedResult, mode]);

  // While typing, keep the question, the card, the box and the buttons above the on-screen keyboard
  // (on a landscape iPad it covers about half the screen): when the visible area changes size,
  // scroll so the question line is at the top.
  useEffect(() => {
    if (typingPhase !== "typing") return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const keepVisible = () => {
      const el = promptRef.current;
      if (!el || !el.getClientRects().length) return; // hidden while settings is open
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 8 });
    };
    viewport.addEventListener("resize", keepVisible);
    return () => viewport.removeEventListener("resize", keepVisible);
  }, [typingPhase]);

  function finishAnswer(nextPile, clearedDelta) {
    setPile(nextPile);
    setClearedCount((c) => c + clearedDelta);
    setRevealed(false);
    setTyped("");
    setTypedResult(null);
    setChecking(false);
    setRetryUsed(false); // a card that comes back later gets a fresh retry
    setModeLock(null); // the next card follows the setting
    setTurn((t) => t + 1);
    setAnsweredOnce(true);
  }

  // The session as it is now, before an answer changes it (for Undo).
  function snapshotNow() {
    return takeSnapshot({ pile, wrongCounts, clearedCount, typed, typedResult, retryUsed, mode });
  }

  // A まだ / わかった answer: held (sent later, see the top of StudySession) so it can be undone.
  // sendIt sends it; the drill saves nothing, so there it does nothing.
  function holdForUndo(snapshot, knew, sendIt) {
    holdAnswer(sendIt);
    setUndo(makeUndo(snapshot, card, knew));
  }

  // Before an answer that is sent at once (correct spelling, わからない): send the held one first.
  function sendHeld() {
    flushHeldAnswer();
    setUndo(null);
  }

  // 元に戻す: forget the held answer and put the session back as it was, with the card on top and
  // its まだ / わかった showing again (a new turn key, so it appears already flipped, no animation).
  function handleUndo() {
    if (!undo) return;
    dropHeldAnswer();
    const state = restoreState(undo);
    setPile(state.pile);
    setWrongCounts(state.wrongCounts);
    setClearedCount(state.clearedCount);
    setTyped(state.typed);
    setTypedResult(state.typedResult);
    setRetryUsed(state.retryUsed);
    setChecking(state.checking);
    setRevealed(state.revealed);
    setModeLock(state.mode ?? null); // back in the mode it was answered in
    setLevelUp(null);
    setSpellBonus(null);
    setUndo(null);
    untimedTurnRef.current = turn + 1;
    setTurn((t) => t + 1);
  }

  // How this card is being answered and how long it took, taken at the moment of the answer
  // (so a held answer keeps its own times).
  function answerExtra() {
    return { mode: answerModeName, ...answerTiming(timingRef.current, performance.now()) };
  }

  // Sends one SRS answer. typedText / localSpelling: typing mode only. The database checks the
  // spelling itself and decides the bonus; if it disagrees with the app, only warn.
  // extra: answerExtra(), taken when the student answered.
  function send(result, typedText = null, localSpelling = null, extra = answerExtra()) {
    recordAnswer(card, result, sessionId, typedText, extra)
      .then((saved) => {
        if (saved?.removed) {
          skipRemovedWord(card.wordId);
          return;
        }
        if (typedText !== null && saved && saved.spelling !== localSpelling) {
          console.warn("Spelling check differs from the database:", { typed: typedText, app: localSpelling, database: saved.spelling });
        }
      })
      .catch(reportSaveError);
  }

  // The student no longer has this word (e.g. a teacher took it out of a school pack during the
  // review): both its cards leave the rest of the session with no message. A card of that word already
  // on screen stays until it is answered; its answer isn't saved either, and it doesn't come back.
  function skipRemovedWord(wordId) {
    removedWords.current.add(wordId);
    const ids = new Set(activeSet.cards.filter((c) => c.wordId === wordId).map((c) => c.id));
    setPile((p) => pileWithout(p, ids));
    setUndo((u) => undoWithout(u, ids));
  }

  // A missed card goes back into the pile, unless its word is gone.
  function putBack(nextPile) {
    return removedWords.current.has(card.wordId) ? nextPile : reinsert(nextPile, card.id);
  }

  // 効果音 for an answer (played inside the tap, before the next card's word starts; sfx.js skips
  // or fades it when a word plays). Undo plays nothing.
  function answerSound(knew, answer = null) {
    if (!knew) sfxMiss();
    else if (answer?.spellingBonus) sfxSpelling();
    else sfxCorrect();
  }

  function showFloats(answer) {
    if (answer.label) setLevelUp({ id: turn, label: answer.label, mastered: answer.mastered });
    if (answer.spellingBonus) setSpellBonus({ id: turn });
  }

  function handleSrsAnswer(knew) {
    // card.level is the level the card had when the session started; the database works out
    // and saves the new level itself (same rules as src/lib/srs.js).
    const snapshot = snapshotNow();
    const answer = srsAnswer(card.level, knew ? "got_it" : "not_yet", wrongCounts[card.id] || 0);
    const extra = answerExtra();
    // Typing mode, one letter off or wrong: the student's choice goes with what they typed.
    if (typedResult) {
      const typedText = typed, spelling = typedResult.spelling;
      holdForUndo(snapshot, knew, () => send(answer.result, typedText, spelling, extra));
    } else {
      holdForUndo(snapshot, knew, () => send(answer.result, null, null, extra));
    }

    answerSound(knew);
    showFloats(answer);
    let nextPile = pile.slice(1);
    if (answer.again) {
      setWrongCounts({ ...wrongCounts, [card.id]: answer.wrongs });
      nextPile = putBack(nextPile);
    }
    finishAnswer(nextPile, knew ? 1 : 0);
  }

  // Typing mode: 答える. A correct spelling counts as わかった and is saved straight away;
  // otherwise the card flips and the student chooses まだ / わかった.
  // A wrong answer that is another word with the same meaning (once per showing of the card):
  // no flip and nothing saved; the box is cleared for one more try, which is still the first answer.
  function handleTypedAnswer() {
    if (!card || typedResult || checking || typed.trim() === "") return;
    // An alternate answer (card.altAnswers) spelled right is exact, so it never gets the retry.
    const spelling = checkSpelling(typed, card.en, card.altAnswers);
    if (!needsOtherMeaningCheck(spelling, retryUsed)) {
      lockMode();
      showTypedResult(spelling);
      return;
    }
    lockMode();
    const askedTurn = turn;
    setChecking(true);
    checkOtherMeaning(card.wordId, typed).then((otherMeaning) => {
      if (turnRef.current !== askedTurn) return; // the card has moved on
      setChecking(false);
      if (otherMeaning) {
        setRetryUsed(true);
        setTyped("");
      } else {
        showTypedResult(spelling);
      }
    });
  }

  function showTypedResult(spelling) {
    setRevealed(true);
    if (spelling === "exact") {
      const answer = srsAnswer(card.level, "got_it", wrongCounts[card.id] || 0, spelling);
      sendHeld();
      send(answer.result, typed, spelling);
      answerSound(true, answer);
      showFloats(answer);
      setTypedResult({ spelling, next: true, again: false, alternate: isAlternateAnswer(typed, card.en, card.altAnswers) ? typed.trim() : null });
    } else {
      setTypedResult({ spelling, next: false, again: false });
    }
  }

  // 手書き: こたえる, once the model has read the boxes. All boxes right (look-alikes included) is a
  // correct spelling: the target word goes as the typed answer, so the database gives the bonus
  // (unless LENIENT_GIVES_BONUS is off and a box was only lenient: then nothing typed is sent).
  // Otherwise the card flips and the student chooses まだ / わかった, sent with what was read.
  // An alternate that fits the boxes may be accepted instead (read.accepted): it is sent instead of
  // the textbook word, and 教科書の答え shows the textbook word.
  // readTurn: the turn the boxes were written on; a read that finishes after an Undo is ignored.
  function handleHandwritingResult(read, readTurn) {
    if (!card || typedResult || turnRef.current !== readTurn) return;
    setRevealed(true);
    if (read.allCorrect) {
      const bonus = !read.hasLenient || LENIENT_GIVES_BONUS;
      const answer = srsAnswer(card.level, "got_it", wrongCounts[card.id] || 0, bonus ? "exact" : null);
      sendHeld();
      send(answer.result, bonus ? read.accepted ?? writtenAnswer(card.en) : null, bonus ? "exact" : null);
      answerSound(true, answer);
      showFloats(answer);
      setTypedResult({ spelling: "exact", next: true, again: false, alternate: read.accepted ?? null, handwriting: read });
    } else {
      setTyped(read.text);
      setTypedResult({ spelling: checkSpelling(read.text, card.en, card.altAnswers), next: false, again: false, handwriting: read });
    }
  }

  // Typing mode: わからない. Saved straight away as a miss (the card comes back, like まだ).
  function handleDontKnow() {
    if (!card || typedResult || checking) return;
    lockMode();
    const answer = srsAnswer(card.level, "dont_know", wrongCounts[card.id] || 0);
    sendHeld();
    send(answer.result);
    answerSound(false);
    setWrongCounts({ ...wrongCounts, [card.id]: answer.wrongs });
    setRevealed(true);
    setTypedResult({ spelling: null, next: true, again: true });
  }

  // Typing mode: 次へ after a correct spelling or わからない (already saved).
  function handleNext() {
    if (!card || !typedResult?.next) return;
    let nextPile = pile.slice(1);
    if (typedResult.again) nextPile = putBack(nextPile);
    finishAnswer(nextPile, typedResult.again ? 0 : 1);
  }

  // Drill: わかった clears the card; まだ puts it back into the pile for later.
  function handleDrillAnswer(knew) {
    holdForUndo(snapshotNow(), knew, () => {}); // the drill saves nothing, but can be undone
    answerSound(knew);
    const nextPile = pile.slice(1);
    if (knew) finishAnswer(nextPile, 1);
    else finishAnswer(reinsert(nextPile, card.id), 0);
  }

  function handleAnswer(knew) {
    if (!card) return;
    if (isSrs) handleSrsAnswer(knew);
    else handleDrillAnswer(knew);
  }

  // The flag on the card on screen: what the report sheet needs (the general review has no deck).
  function reportCard() {
    if (!card) return;
    openReport({
      wordId: card.wordId, english: card.en, direction: card.direction,
      deckId: activeSet.id === "review" ? null : activeSet.id,
      source: isSrs ? "review" : "drill",
      answerMode: answerModeName,
      answer: reportedAnswer(typedResult, typed, writtenAnswer(card.en)),
    });
  }

  // Level-up float over the next card (or the finish panel), see src/index.css. It can't be tapped,
  // so the answer buttons keep working underneath.
  // Mastered!: big and gold, rising from the card's top edge (1 s).
  // Lv N!: small, rising from just above the level chip in the top-right corner (0.8 s).
  const levelUpFloat = levelUp && (levelUp.mastered ? (
    <div
      key={`levelup-${levelUp.id}`}
      className="level-up-float"
      aria-hidden="true"
      onAnimationEnd={() => setLevelUp(null)}
      style={{
        position: "absolute", left: 0, right: 0, top: -18, textAlign: "center", pointerEvents: "none",
        fontFamily: fontDisplay, fontWeight: 700, fontSize: 28, color: colors.gold, zIndex: 2,
        textShadow: `0 2px 10px ${colors.bg}, 0 0 4px ${colors.bg}`,
      }}
    >
      {levelUp.label}
    </div>
  ) : (
    <div
      key={`levelup-${levelUp.id}`}
      className="level-up-tick"
      aria-hidden="true"
      onAnimationEnd={() => setLevelUp(null)}
      style={{
        position: "absolute", right: 22, top: 2, whiteSpace: "nowrap", pointerEvents: "none", zIndex: 2,
        fontFamily: fontDisplay, fontWeight: 700, fontSize: 15, lineHeight: 1.2, color: colors.accentText,
        textShadow: `0 2px 10px ${colors.bg}, 0 0 4px ${colors.bg}`,
      }}
    >
      {levelUp.label}
    </div>
  ));

  // "+1 スペル": a correct spelling on a card not missed this session (gold, top-left corner,
  // mirroring the Lv tick on the right). Can't be tapped; only fades with reduce motion.
  const spellBonusFloat = spellBonus && (
    <div
      key={`spell-${spellBonus.id}`}
      className="spell-bonus-float"
      aria-hidden="true"
      onAnimationEnd={() => setSpellBonus(null)}
      style={{
        position: "absolute", left: 22, top: 2, whiteSpace: "nowrap", pointerEvents: "none", zIndex: 2,
        fontFamily: fontDisplay, fontWeight: 700, fontSize: 15, lineHeight: 1.2, color: colors.gold,
        textShadow: `0 2px 10px ${colors.bg}, 0 0 4px ${colors.bg}`,
      }}
    >
      {t("review.spellBonus")}
    </div>
  );

  const addDeckControl = isSrs ? null : <AddDeckButton isAdded={isAdded} saving={saving} onAdd={onAddDeck} counts={ownedCounts(activeSet.cards, activeSet.ownedWordIds)} />;
  const answerSize = wide ? { minHeight: short ? 60 : 76, fontSize: 18 } : { minHeight: 52 };
  const reveal = () => {
    if (timingRef.current.revealAt == null) timingRef.current.revealAt = performance.now();
    lockMode();
    setRevealed(true);
  };
  // Keyboard shortcuts (src/lib/reviewKeys.js). The phase of the card on screen; busy while a typing
  // answer is being checked or a handwriting answer read (their わからない is disabled then too).
  const busy = checking || (handwritingCard && modeLock !== null && !typedResult);
  const phase = reviewPhase({ done, typingPhase, revealed, busy });
  const backspace = backspaceUndoes(phase);
  useEffect(() => { phaseAtRef.current = performance.now(); }, [phase, turn]);
  // The latest state and handlers, read by the one window listener below.
  const keyRef = useRef(null);
  useEffect(() => {
    keyRef.current = {
      phase,
      canUndo: Boolean(undo),
      canSpeak: Boolean(speech && card && (card.direction === "en2jp" || revealed)),
      handlers: {
        flip: reveal,
        notYet: () => handleAnswer(false),
        gotIt: () => handleAnswer(true),
        next: handleNext,
        dontKnow: handleDontKnow,
        undo: handleUndo,
        speak: () => speakWord(card.en, { slow: speech?.slow, audioPath: card.audioPath }),
      },
    };
  });
  useEffect(() => {
    let remembered = false;
    const onKey = (event) => {
      const now = keyRef.current;
      const root = rootRef.current;
      if (!now || !root) return;
      const hidden = root.getClientRects().length === 0; // settings / stats open over the review
      const target = targetKind(event.target);
      if (!hidden && !remembered && isPhysicalKey(event, target)) {
        remembered = true;
        setKeyHints(true);
        rememberKeyHints();
      }
      // Any key during the deal-in only skips it (never flips or answers too).
      if (launchingRef.current) {
        if (hidden || reviewBlocked() || event.repeat) return;
        event.preventDefault();
        endLaunch();
        return;
      }
      dispatchReviewKey(
        event,
        { phase: now.phase, canUndo: now.canUndo, canSpeak: now.canSpeak, sincePhaseChangeMs: performance.now() - phaseAtRef.current, target },
        now.handlers,
        hidden || reviewBlocked(),
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const compactCard = typingPhase === "typing";
  // fit: the card takes the room left between the question and the buttons, between these heights.
  // After a handwriting answer (boxes, result lines and buttons under it) it may get smaller still.
  const cardSlot = !fit || compactCard ? null : {
    flex: "1 1 0", maxHeight: wide ? 420 : 320,
    minHeight: !short ? 240 : handwritingCard && typedResult ? 140 : 200,
  };
  const gap = fit && short ? 10 : 20;

  return (
    <div ref={rootRef} className={launchKind === "fade" ? "review-launch-fade" : undefined} style={fit ? { flex: "1 1 auto", minHeight: 0, display: "flex", flexDirection: "column", gap } : { display: "grid", gap }}>
      {/* Top row (.review-top in src/index.css): back, the session name and progress, the sound */}
      {/* switches (自動再生 when the browser can speak, 効果音) and (SRS) the 答え方 toggle. On phones */}
      {/* the name and progress go onto a second line, with the sound switches at its right. */}
      <div className="review-top-box">
        <div className="review-top">
          <div style={{ gridArea: "back", minWidth: 0, display: "flex" }}>
            <BackButton label={t("common.backToDashboard")} onClick={onBack} />
          </div>
          <div style={{ gridArea: "name", minWidth: 0, display: "grid", gap: 2, fontSize: 13, color: colors.text, textAlign: "left" }}>
            <span style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeSet.name}</span>
            <span style={{ color: colors.muted }}>{t("review.progress", { cleared: clearedCount, left: pile.length })}</span>
          </div>
          {((speech && onAutoPlayChange) || onSfxChange) && (
            <div style={{ gridArea: "sound", justifySelf: "end" }}>
              <SoundToggles speech={speech} onAutoPlayChange={onAutoPlayChange} sfx={sfx} onSfxChange={onSfxChange} />
            </div>
          )}
          {isSrs && onAnswerModeChange && (
            <div style={{ gridArea: "mode", justifySelf: "end" }}>
              <ReviewModeToggle mode={answerMode} onChange={onAnswerModeChange} handwritingEnabled={HANDWRITING_ENABLED} />
            </div>
          )}
        </div>
      </div>

      {addDeckControl}

      {isSrs && <div role="status" style={srOnly}>{[levelUp?.label, spellBonus && t("review.spellBonus")].filter(Boolean).join(" ")}</div>}
      {launchKind === "full" && (
        <div role="status" style={srOnly}>{launching ? t("review.launchCount", { n: activeSet.cards.length, count: activeSet.cards.length }) : ""}</div>
      )}
      {launching && launchRect && (
        <ReviewLaunch
          mode={launchKind}
          rect={launchRect}
          levels={activeSet.cards.map((c) => c.level)}
          avatar={launchAvatar}
          onDone={endLaunch}
        />
      )}

      {/* No room beside the card: a row above the question. After the first answer it keeps its */}
      {/* height even when there is nothing to undo, so the card doesn't jump between cards. */}
      {card && !sideChip && answeredOnce && (
        <div style={{ minHeight: 44, display: "flex", alignItems: "center" }}>
          {undo && <PreviousCardChip undo={undo} onUndo={handleUndo} backspace={backspace} hints={keyHints} />}
        </div>
      )}

      {card && (
        <>
          <p ref={promptRef} style={{ fontSize: wide ? 17 : 14, color: colors.text, margin: 0, textAlign: "center" }}>
            {card.direction === "en2jp" ? t("review.questionEn2jp") : t("review.questionJp2en")}
          </p>
          <div ref={cardSlotRef} inert={launching || undefined} style={{ position: "relative", ...cardSlot, ...hideWhileLaunching }}>
            {/* Room beside the card: the chip is centered in the space between the screen edge and the */}
            {/* card, vertically centered on the card. The column is centered, so that space is */}
            {/* 50vw - half the card's width (% here = the card's width). */}
            {sideChip && undo && (
              <div style={{ position: "absolute", right: "100%", width: "calc(50vw - 50%)", top: "50%", transform: "translateY(-50%)", display: "flex", justifyContent: "center" }}>
                <div style={{ maxWidth: 150 }}>
                  <PreviousCardChip undo={undo} onUndo={handleUndo} side backspace={backspace} hints={keyHints} />
                </div>
              </div>
            )}
            {/* A new key per turn: the next card starts on its front without flipping back on screen. */}
            {/* Prefixed keys (card-, levelup-, spell-): the floats below share this div, and a float made on */}
            {/* the same turn would otherwise have the same key as the card, leaving the old card on screen. */}
            {/* compact while typing: a short card, so the box and buttons fit above the keyboard. */}
            <FlipCard
              key={`card-${turn}${ls}`} card={card} showLevel={isSrs} revealed={revealed} onFlip={reveal}
              compact={compactCard} wide={wide} speech={launching ? null : speech} fill={Boolean(cardSlot)} short={fit && short}
              onReport={reportCard}
            />
            {levelUpFloat}
            {spellBonusFloat}
          </div>
          <div ref={actionsRef} inert={launching || undefined} style={{ display: "grid", gap, ...hideWhileLaunching }}>
            {handwritingCard ? (
              <>
                <HandwritingInput
                  key={`hw-${turn}${ls}`}
                  answer={writtenAnswer(card.en)}
                  alternates={fittingAlternates(card.en, card.altAnswers)}
                  result={typedResult?.handwriting ?? null}
                  answered={Boolean(typedResult)}
                  onResult={(read) => handleHandwritingResult(read, turn)}
                  onDontKnow={handleDontKnow}
                  onError={() => setHandwritingFailed(true)}
                  onReadingStart={lockMode}
                  answerSize={answerSize}
                  wide={wide}
                  boxMax={fit && short ? 72 : 96}
                  short={fit && short}
                />
                {typingPhase === "next" && (
                  <TypingArea
                    key={`${turn}${ls}`} phase="next" typed="" spelling={typedResult.spelling} answer={card.back}
                    textbookAnswer={typedResult.alternate ? card.en : null}
                    alternateAnswer={typedResult.alternate}
                    onNext={handleNext} answerSize={answerSize} wide={wide} hints={keyHints}
                  />
                )}
                {typingPhase === "choose" && (
                  <AnswerArea revealed onReveal={() => {}} onAnswer={handleAnswer} answerSize={answerSize} wide={wide} hints={keyHints} />
                )}
              </>
            ) : typingPhase ? (
              <>
                {handwritingSession && handwritingFailed && (
                  <p role="status" style={{ margin: 0, textAlign: "center", fontSize: wide ? 15 : 13, color: colors.gold }}>
                    {t("handwriting.unavailable")}
                  </p>
                )}
                <TypingArea
                  key={`${turn}${ls}`}
                  phase={typingPhase}
                  typed={typed}
                  spelling={typedResult?.spelling ?? null}
                  answer={card.back}
                  onTypedChange={(text) => { if (!checking) setTyped(text); }}
                  onSubmit={handleTypedAnswer}
                  onDontKnow={handleDontKnow}
                  onNext={handleNext}
                  onAnswer={handleAnswer}
                  answerSize={answerSize}
                  checking={checking}
                  retryNote={retryUsed}
                  textbookAnswer={typedResult?.alternate ? card.en : null}
                  alternateAnswer={typedResult?.alternate ?? null}
                  wide={wide}
                  hints={keyHints}
                />
              </>
            ) : (
              <AnswerArea
                revealed={revealed}
                onReveal={reveal}
                onAnswer={handleAnswer}
                answerSize={answerSize}
                wide={wide}
                hints={keyHints}
              />
            )}
          </div>
        </>
      )}

      {done && (
        <div style={{ ...cardStyle, position: "relative", padding: 28, textAlign: "center", display: "grid", gap: 10 }}>
          {levelUpFloat}
          {spellBonusFloat}
          <div style={{ fontFamily: fontDisplay, fontSize: 22, color: colors.text }}>{t("review.allCleared")}</div>
          {undo && (
            <div style={{ display: "flex", justifyContent: "center" }}>
              <PreviousCardChip undo={undo} onUndo={handleUndo} backspace={backspace} hints={keyHints} />
            </div>
          )}
          {addDeckControl}
          {isSrs && onContinue && (
            <ContinueReview moreDue={moreDue} sessionSize={sessionSize} onContinue={onContinue} busy={continuing} focusOnShow={keyHints} />
          )}
        </div>
      )}
      {reportUi}
    </div>
  );
}
