import { useEffect, useRef, useState } from 'react';
import { colors, fontDisplay, panel, btnPrimary, tabBarHeight } from '../../styles/theme';
import { inputStyle } from '../../styles/forms';
import { fetchDeckWords } from '../../lib/api';
import { mergeWords } from '../../lib/games/words';
import { loadSchoolLevel, deckSource } from '../../lib/library';
import {
  LIVE_GOALS, LIVE_MAX_PACKS, LIVE_MIN_WORDS, canCreateLive, createArgs, notEnoughWordsInfo,
} from '../../lib/liveQuiz';
import CardSetsTab from '../CardSetsTab';
import SegmentedSwitch from '../SegmentedSwitch';
import { Field, ErrorText } from '../ClassFields';
import { PackChip } from '../games/GameWordChooser';
import { t, tx } from '../../i18n';

// A ticked pack with a ×, as in the games' word chooser (shared component).
function Chips({ packs, onRemove }) {
  if (packs.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {packs.map((p) => <PackChip key={p.id} pack={p} onRemove={onRemove} />)}
    </div>
  );
}

// How many different words the ticked packs have together (a shared word once). null while
// counting; { failed: true } when a pack couldn't be loaded. The word lists are kept per pack.
function useWordCount(ids) {
  const cache = useRef(new Map());
  const key = ids.join(',');
  const [count, setCount] = useState({ key: '', n: 0, failed: false });
  useEffect(() => {
    if (!key) return undefined;
    let current = true;
    const load = (id) => {
      if (!cache.current.has(id)) cache.current.set(id, fetchDeckWords(id).catch((e) => { cache.current.delete(id); throw e; }));
      return cache.current.get(id);
    };
    Promise.all(key.split(',').map(load))
      .then((lists) => { if (current) setCount({ key, n: mergeWords(lists).length, failed: false }); })
      .catch((e) => { console.error(e); if (current) setCount({ key, n: null, failed: true }); });
    return () => { current = false; };
  }, [key]);
  if (!key) return { n: 0, failed: false };
  return count.key === key ? count : { n: null, failed: false };
}

// ライブクイズ (teacher), step 1: the class, up to 5 packs (browsing the same library as Word Packs:
// a tap only ticks a pack, nothing is added anywhere), the direction and the goal, then
// ライブクイズを作る. classes: my non-archived classes ([{ id, name, school_year }]; null while
// loading). onCreate(args) → promise (live_quiz_create); its error shows above the button, with
// the words that can't get 3 fair wrong choices. resumeQuizId: a quiz still running in this tab.
export default function LiveQuizSetup({
  classes, classesError = null, library = [], collections = null, libraryLoading = false, wide = false,
  onCreate, resumeQuizId = null, onResume,
}) {
  const [classId, setClassId] = useState(null);
  const [packs, setPacks] = useState([]);
  const [libPath, setLibPath] = useState(() => ({ screen: "hub", level: loadSchoolLevel() }));
  const [direction, setDirection] = useState("jp2en");
  const [goal, setGoal] = useState(String(LIVE_GOALS[0]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [short, setShort] = useState(null);
  const count = useWordCount(packs.map((p) => p.id));

  const chosenClass = classId ?? classes?.[0]?.id ?? null;
  const ready = canCreateLive({ classId: chosenClass, packs, wordCount: count.n }) && !busy;

  function toggle(pack) {
    setError(null); setShort(null);
    setPacks((list) => (list.some((p) => p.id === pack.id) ? list.filter((p) => p.id !== pack.id)
      : list.length >= LIVE_MAX_PACKS ? list : [...list, pack]));
  }

  async function create() {
    if (!ready) return;
    setBusy(true); setError(null); setShort(null);
    try {
      await onCreate(createArgs({ classId: chosenClass, packs, direction, goal: goal === "clear" ? "clear" : Number(goal) }));
    } catch (e) {
      setError(e.message);
      const info = notEnoughWordsInfo(e);
      if (info?.words?.length) setShort(info.words);
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 16, textAlign: "left", width: "100%", maxWidth: 880, margin: "0 auto" }}>
      <div>
        <h2 style={{ margin: 0, fontFamily: fontDisplay, fontSize: 26, fontWeight: 700, color: colors.text }}>{t("live.title")}</h2>
        <p style={{ margin: "6px 0 0", fontSize: 14, color: colors.muted }}>{t("live.intro")}</p>
        {/* Phones: this note sits here instead of in the sticky bar, so the bar stays small and covers
            less of the switches and the Word Packs list while scrolling. */}
        {!wide && <p style={{ margin: "6px 0 0", fontSize: 12, color: colors.muted }}>{t("live.noStudy")}</p>}
      </div>

      {resumeQuizId && (
        <button type="button" onClick={() => onResume(resumeQuizId)} style={{ ...panel, minHeight: 56, padding: "8px 16px", borderColor: colors.gold, color: colors.text, fontWeight: 700, fontSize: 16, textAlign: "left", cursor: "pointer" }}>
          {t("live.resume")} ›
        </button>
      )}

      <div style={{ ...panel, display: "grid", gap: 14 }}>
        <Field label={t("live.setup.class")}>
          {classes && classes.length === 0 ? (
            <span style={{ fontSize: 14, color: colors.muted }}>{t("live.setup.noClasses")}</span>
          ) : (
            <select value={chosenClass ?? ""} onChange={(e) => setClassId(e.target.value)} disabled={!classes} style={inputStyle}>
              {(classes ?? []).map((c) => <option key={c.id} value={c.id}>{t("live.setup.classOption", { name: c.name, year: c.school_year })}</option>)}
            </select>
          )}
        </Field>
        <ErrorText>{classesError}</ErrorText>

        <div style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: colors.text }}>{t("live.setup.direction")}</span>
          <SegmentedSwitch
            label={t("live.setup.direction")}
            value={direction}
            onChange={setDirection}
            rows={!wide}
            options={["jp2en", "en2jp", "mixed"].map((d) => ({ value: d, label: t(`live.direction.${d}`) }))}
          />
        </div>

        <div style={{ display: "grid", gap: 6 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: colors.text }}>{t("live.setup.goal")}</span>
          <SegmentedSwitch
            label={t("live.setup.goal")}
            value={goal}
            onChange={setGoal}
            rows={!wide}
            options={[
              ...LIVE_GOALS.map((g) => ({ value: String(g), label: t("live.goal.points", { n: g, count: g }) })),
              { value: "clear", label: t("live.goal.clear") },
            ]}
          />
        </div>
      </div>

      <div style={{ display: "grid", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: colors.text }}>{t("live.setup.packs", { n: packs.length })}</h3>
          {packs.length > 0 && (
            <span style={{ fontSize: 14, color: count.failed || (count.n != null && count.n < LIVE_MIN_WORDS) ? colors.gold : colors.muted }}>
              {count.failed ? t("live.setup.countFailed")
                : count.n == null ? t("live.setup.counting")
                : count.n < LIVE_MIN_WORDS ? t("live.setup.tooFew", { n: count.n })
                : tx("live.setup.wordCount", { n: <span style={{ fontFamily: fontDisplay, fontWeight: 700, color: colors.text }}>{count.n}</span>, count: count.n })}
            </span>
          )}
        </div>
        {packs.length === 0 && <p style={{ margin: 0, fontSize: 14, color: colors.muted }}>{t("live.setup.packsHint")}</p>}
        <Chips packs={packs} onRemove={toggle} />
      </div>

      <CardSetsTab
        textbooks={library}
        loading={libraryLoading}
        collections={collections}
        path={libPath}
        onNavigate={setLibPath}
        onOpenDeck={(deck) => toggle({ id: deck.id, name: deck.name, source: deckSource(libPath, library, collections) })}
        myDeckIds={packs.map((p) => p.id)}
        addedLabel={t("live.setup.selected")}
        hubIntro={false}
        disabled={false}
      />

      <div style={{ display: "grid", gap: 8, position: "sticky", bottom: tabBarHeight + 12, zIndex: 5, padding: "10px 12px", borderRadius: 16,
        background: `color-mix(in srgb, ${colors.surface} 88%, transparent)`, backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}>
        <ErrorText>{error}</ErrorText>
        {short && <p style={{ margin: 0, fontSize: 14, color: colors.gold, overflowWrap: "anywhere" }}>{t("live.setup.shortWords", { list: short.join(", ") })}</p>}
        <button type="button" onClick={create} disabled={!ready}
          style={{ ...btnPrimary, minHeight: 52, fontSize: 18, fontFamily: fontDisplay, opacity: ready ? 1 : 0.5 }}>
          {busy ? t("live.creating") : t("live.create")}
        </button>
        {wide && <p style={{ margin: 0, fontSize: 12, color: colors.muted, textAlign: "center" }}>{t("live.noStudy")}</p>}
      </div>
    </div>
  );
}
