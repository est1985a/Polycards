import { useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, btnPrimary, btnGhost, btnLink } from '../styles/theme';
import { placementStep, placementResult, placementToSave, askedLevels, PLACEMENT } from '../lib/placement';
import { levelKey } from '../lib/course';
import { localName } from '../lib/library';
import SheetFrame from './SheetFrame';
import LogoMark from './LogoMark';
import SpeakerButton from './SpeakerButton';
import PosChip from './PosChip';
import { LevelList } from './CourseLevelSheet';
import { t, getLang } from '../i18n';

const bigButton = { ...btnPrimary, minHeight: 52, padding: "0 22px", fontSize: 17, fontWeight: 700, borderRadius: 999 };
const plainButton = { ...btnGhost, minHeight: 48, padding: "0 18px", fontSize: 15, borderRadius: 999 };
const linkButton = { ...btnLink, minHeight: 44, padding: "0 4px", fontSize: 14 };
// Taps right after a new question are ignored, so a double tap can't answer two questions.
export const QUESTION_GUARD_MS = 300;

// Polyvoへようこそ！ The first step for a brand-new student.
export function WelcomeSheet({ onStart, onClose }) {
  return (
    <SheetFrame titleId="welcome-title" title={t("onboarding.welcomeTitle")} onClose={onClose}>
      <div style={{ display: "grid", gap: 18, justifyItems: "center", textAlign: "center", padding: "4px 0 12px" }}>
        <LogoMark height={64} />
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.7, color: colors.text }}>{t("onboarding.welcomeBody")}</p>
        <button onClick={onStart} style={bigButton}>{t("onboarding.begin")}</button>
      </div>
    </SheetFrame>
  );
}

// さっそく最初の復習をしよう！ The last step: 復習する starts the normal review.
export function FirstReviewSheet({ onReview, onLater }) {
  return (
    <SheetFrame titleId="first-review-title" title={t("onboarding.endTitle")} onClose={onLater}>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, flexWrap: "wrap", padding: "8px 0 12px" }}>
        <button onClick={onLater} style={plainButton}>{t("onboarding.later")}</button>
        <button onClick={onReview} style={bigButton}>{t("onboarding.review")}</button>
      </div>
    </SheetFrame>
  );
}

// One question: the English word (with its audio) and four Japanese meanings + わからない.
// No right / wrong is shown: the next question just comes.
export function PlacementQuestion({ question, levelName, number, total, onAnswer, disabled = false }) {
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: colors.muted }}>{t("placement.question")}</span>
        <span style={{ fontFamily: fontDisplay, fontSize: 14, color: colors.muted }}>
          {t("placement.progress", { level: levelName, n: number, total })}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexWrap: "wrap", padding: "6px 0" }}>
        <span lang="en" style={{ fontFamily: fontDisplay, fontSize: 34, fontWeight: 700, color: colors.text, overflowWrap: "anywhere", textAlign: "center" }}>
          {question.english}
        </span>
        <SpeakerButton text={question.english} audioPath={question.audio_path ?? null} />
        {question.pos && <PosChip pos={question.pos} />}
      </div>
      <div role="group" aria-label={t("placement.optionsLabel")}
        style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
        {question.options.map((text, i) => (
          <button
            key={`${question.word_id}-${i}`}
            onClick={() => onAnswer(i)}
            disabled={disabled}
            style={{
              minHeight: 56, padding: "8px 14px", borderRadius: 14, fontSize: 16, fontWeight: 700,
              background: colors.surface2, color: colors.text, border: `2px solid ${colors.line}`, cursor: "pointer",
            }}
          >
            {text}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <button onClick={() => onAnswer(null)} disabled={disabled} style={plainButton}>{t("placement.dontKnow")}</button>
      </div>
    </div>
  );
}

// レベルチェック in one pop-up: intro → questions → result (or 自分でレベルを選ぶ / ほかのレベルにする
// → the level list). levels = courseLevels(); loadQuestions(levelId) → [{ word_id, english, audio_path,
// pos, options, answer }]. onChoose(levelId, placement) starts the course (returns a promise; a
// failure shows here). onLater(placement): no course for now. onClose: × / Escape.
// placement is null when there is nothing to save (see placementToSave() in placement.js): only a
// finished check is saved, and only once, because each save moves the student to the other form.
export default function LevelCheck({ levels, loadQuestions, onChoose, onLater, onClose }) {
  const [step, setStep] = useState("intro"); // intro | quiz | result | pick
  const [results, setResults] = useState([]);
  const [questions, setQuestions] = useState({}); // level index → array | "loading" | "error"
  const [recommended, setRecommended] = useState(null);
  const [finished, setFinished] = useState(false); // the result screen was reached
  const savedRef = useRef(false); // the finished result was already handed to App
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const loading = useRef(new Set()); // levels being loaded or loaded (each is asked for once)
  const lang = getLang();

  const fetchLevel = (index) => {
    const level = levels[index];
    if (!level || loading.current.has(index)) return;
    loading.current.add(index);
    setQuestions((q) => ({ ...q, [index]: "loading" }));
    const failed = () => {
      loading.current.delete(index); // もう一度 can ask again
      setQuestions((q) => ({ ...q, [index]: "error" }));
    };
    loadQuestions(level.id)
      .then((list) => (list.length >= PLACEMENT.perLevel ? setQuestions((q) => ({ ...q, [index]: list })) : failed()))
      .catch(failed);
  };

  const now = placementStep(results, levels.length);
  const pool = now.done ? null : questions[now.level];
  const question = Array.isArray(pool) ? pool[now.question] : null;

  // Taps in the first moment after a new question are ignored (a double tap can't answer two).
  const shownAt = useRef(0);
  useEffect(() => { shownAt.current = Date.now(); }, [question]);

  // Questions are loaded ahead only for levels the check asks (never the last level: see askedLevels()).
  const preload = (index) => { if (index < askedLevels(levels.length)) fetchLevel(index); };

  function start() {
    const first = placementStep([], levels.length);
    if (first.done) { // only one level: nothing to ask
      setRecommended(first.recommended);
      setFinished(true);
      setStep("result");
      return;
    }
    setStep("quiz");
    fetchLevel(0);
    preload(1); // ready in time if level 1 is passed
  }

  function answer(choice) {
    if (!question || Date.now() - shownAt.current < QUESTION_GUARD_MS) return;
    const next = [...results, { level: now.level, correct: choice === question.answer }];
    setResults(next);
    const after = placementStep(next, levels.length);
    if (after.done) {
      setRecommended(after.recommended);
      setFinished(true);
      setStep("result");
    } else if (after.level !== now.level) {
      fetchLevel(after.level);
      preload(after.level + 1);
    }
  }

  const placement = (chosen, skipped = false) => {
    const result = placementToSave({ finished, alreadySaved: savedRef.current },
      () => placementResult({ results, levels, recommended, chosen, skipped }));
    if (result) savedRef.current = true;
    return result;
  };

  async function choose(levelId) {
    setBusy(true); setError("");
    try {
      await onChoose(levelId, placement(levelId, step === "pick" && recommended == null));
    } catch (e) {
      setError(e.message || t("errors.courseFailed"));
      setBusy(false);
    }
  }

  const title = step === "result" ? t("placement.resultTitle") : step === "pick" ? t("course.levelSheetTitle") : t("placement.title");
  const rec = recommended == null ? null : levels[recommended];
  const recKey = rec ? levelKey(rec.index) : null;

  return (
    <SheetFrame titleId="level-check-title" title={title} onClose={onClose} className="about-sheet">
      <div style={{ display: "grid", gap: 16, paddingBottom: 12 }}>
        {step === "intro" && (
          <>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.7, color: colors.text }}>{t("placement.intro")}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <button onClick={start} disabled={levels.length === 0} style={bigButton}>{t("placement.start")}</button>
              <button onClick={() => setStep("pick")} style={linkButton}>{t("placement.pickSelf")}</button>
            </div>
          </>
        )}

        {step === "quiz" && (
          question ? (
            <PlacementQuestion
              question={question}
              levelName={localName(levels[now.level].name, lang)}
              number={now.question + 1}
              total={PLACEMENT.perLevel}
              onAnswer={answer}
            />
          ) : pool === "error" ? (
            <div style={{ display: "grid", gap: 12 }}>
              <p role="alert" style={{ margin: 0, fontSize: 15, color: colors.danger }}>{t("placement.loadFailed")}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button onClick={() => fetchLevel(now.level)} style={plainButton}>{t("placement.retry")}</button>
                <button onClick={() => setStep("pick")} style={linkButton}>{t("placement.pickSelf")}</button>
              </div>
            </div>
          ) : (
            <p role="status" style={{ margin: 0, fontSize: 15, color: colors.muted }}>{t("placement.loading")}</p>
          )
        )}

        {step === "result" && rec && (
          <>
            <div style={{ display: "grid", gap: 6, padding: 16, borderRadius: 16, background: colors.surface2, border: `2px solid ${colors.accent}` }}>
              <span style={{ fontFamily: fontDisplay, fontSize: 24, fontWeight: 700, color: colors.text }}>{localName(rec.name, lang)}</span>
              {recKey && <span style={{ fontSize: 15, color: colors.text }}>{t(`course.levelDesc.${recKey}`)}</span>}
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              <button onClick={() => choose(rec.id)} disabled={busy} style={bigButton}>{busy ? t("course.adding") : t("placement.startCourse")}</button>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <button onClick={() => setStep("pick")} disabled={busy} style={linkButton}>{t("placement.otherLevel")}</button>
                <button onClick={() => onLater(placement(null))} disabled={busy} style={linkButton}>{t("placement.later")}</button>
              </div>
            </div>
          </>
        )}

        {step === "pick" && (
          <LevelList levels={levels} recommendedId={rec?.id ?? null} disabled={busy} onPick={(level) => choose(level.id)} />
        )}

        {error && <p role="alert" style={{ margin: 0, fontSize: 14, color: colors.danger }}>{error}</p>}
      </div>
    </SheetFrame>
  );
}
