import { useState } from 'react';
import { colors, fontDisplay, panel, btnPrimary } from '../styles/theme';
import { classNameValid, parseSchoolYear } from '../lib/classes';
import { classCardSummary } from '../lib/schoolHome';
import { dueWarm } from '../lib/assignments';
import NavRow from './NavRow';
import { FlagIcon } from './ClassOverview';
import ToggleSwitch from './ToggleSwitch';
import { AboutButton } from './MyCardsTab';
import { Field, ErrorText } from './ClassFields';
import { inputStyle, ghostSmall, primarySmall, noAutoFix } from '../styles/forms';
import { t } from '../i18n';

// The join code as a small gold pill on a class row.
function CodePill({ code }) {
  return (
    <span style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 14, letterSpacing: "0.12em", padding: "4px 10px", borderRadius: 999, border: `2px solid ${colors.gold}`, color: colors.gold, whiteSpace: "nowrap" }}>
      {code}
    </span>
  );
}

const lineStyle = { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6, fontSize: 13, lineHeight: 1.4, color: colors.muted };

// 'YYYY-MM-DD' → 1月14日 (the date as written in the summary lines).
function shortDate(dueDate) {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(dueDate || '');
  return m ? t("stats.date", { month: Number(m[1]), day: Number(m[2]) }) : '';
}

// The lines under a class card (Schools Phase 3): who studied in the last 7 days, the nearest
// assignment someone hasn't finished (gold when due today or soon, never the danger color) and how
// many students have the honesty flag. Plain text only: the card stays one button.
// summary: classCardSummary() (null = nothing to show); loading: keep the first line's room.
export function ClassCardSummary({ summary, loading = false }) {
  if (loading) return <span data-card-summary="loading" aria-hidden="true" style={{ ...lineStyle, minHeight: 18 }} />;
  if (!summary) return null;
  const a = summary.assignment;
  const dueKey = a && (a.key === "today" ? "teacher.card.dueToday" : a.key === "overdue" ? "teacher.card.overdue" : "teacher.card.due");
  return (
    <span data-card-summary="" style={{ display: "grid", gap: 2 }}>
      <span style={{ ...lineStyle, color: colors.text }}>{t("teacher.card.active", { a: summary.active, n: summary.total })}</span>
      {a && (
        <span style={lineStyle}>
          <span data-card-due={a.key} style={{ color: dueWarm(a.key) ? colors.gold : colors.muted, fontWeight: dueWarm(a.key) ? 700 : 400 }}>
            {t(dueKey, { date: shortDate(a.dueDate), done: a.done, total: a.total })}
          </span>
          {summary.more > 0 && <span>{t("teacher.card.more", { n: summary.more, count: summary.more })}</span>}
        </span>
      )}
      {summary.flags > 0 && (
        <span data-card-flags="" style={lineStyle}>
          <FlagIcon size={14} />
          <span>{t("teacher.card.flags", { n: summary.flags, count: summary.flags })}</span>
        </span>
      )}
    </span>
  );
}

// ＋ クラスを作る: class name + 年度 (prefilled with this school year). onCreate(name, year) returns a
// promise; a failure stays in the form.
export function CreateClassForm({ defaultYear, onCreate, onCancel }) {
  const [name, setName] = useState("");
  const [year, setYear] = useState(String(defaultYear));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const ok = classNameValid(name) && !Number.isNaN(parseSchoolYear(year));

  async function submit(e) {
    e.preventDefault();
    if (!ok || busy) return;
    setBusy(true); setError(null);
    try {
      await onCreate(name.trim(), parseSchoolYear(year));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ ...panel, display: "grid", gap: 12, borderColor: colors.accent }}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 120px", gap: 10 }}>
        <Field label={t("teacher.className")}>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={t("teacher.classNamePlaceholder")} autoFocus {...noAutoFix} style={inputStyle} />
        </Field>
        <Field label={t("teacher.schoolYear")}>
          <input type="text" inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} maxLength={4} {...noAutoFix} style={inputStyle} />
        </Field>
      </div>
      <ErrorText>{error}</ErrorText>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button type="button" onClick={onCancel} disabled={busy} style={ghostSmall}>{t("common.cancel")}</button>
        <button type="submit" disabled={!ok || busy} style={{ ...primarySmall, opacity: !ok || busy ? 0.6 : 1 }}>
          {busy ? t("teacher.creating") : t("teacher.create")}
        </button>
      </div>
    </form>
  );
}

// 先生 tab, first screen: the teacher's classes (name, 年度, students, join code), ＋ クラスを作る and
// a switch to show the archived ones instead.
// classes: rows from teacher_classes() (null while loading); error: a load error.
// onOpen(id): a class was tapped. onCreate(name, year) → promise. defaultYear: for the form.
// onOpenGuide: opens the help pop-up at the 先生用ガイド (the pill is hidden without it).
// pendingCounts: { [classId]: n } 未ログイン rows of a pre-filled roster (the pill becomes 28人 + 未ログイン 4).
// summaries: teacher_home() by class id (Schools Phase 3): null = still loading (the first line's
// room is kept), {} = none (the cards look as before). The archived list gets none. now: tests only.
export default function TeacherTab({
  classes, error = null, archived = false, onToggleArchived, onOpen, onCreate, defaultYear, wide = false, initialCreating = false, onOpenGuide, pendingCounts = {},
  summaries = {}, now = null,
}) {
  const [creating, setCreating] = useState(initialCreating);
  const [openedAt] = useState(() => Date.now());
  const cardFor = (c) => {
    if (archived) return null;
    if (summaries === null) return c.student_count > 0 ? <ClassCardSummary loading /> : null;
    const summary = classCardSummary(summaries[c.id], now ?? openedAt);
    return summary ? <ClassCardSummary summary={summary} /> : null;
  };
  const anySummary = !archived && !!summaries && (classes || []).some((c) => classCardSummary(summaries[c.id], now ?? openedAt));

  return (
    <div style={{ display: "grid", gap: 16, paddingTop: 8, textAlign: "left" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
        <h2 style={{ fontFamily: fontDisplay, fontWeight: 700, fontSize: 24, margin: 0, color: colors.text }}>{t("teacher.title")}</h2>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          {onOpenGuide && <AboutButton onOpen={onOpenGuide} labelKey="teacherGuide.open" ariaKey="teacherGuide.open" />}
          {!archived && !creating && (
            <button onClick={() => setCreating(true)} style={{ ...btnPrimary, minHeight: 44 }}>{t("teacher.createClass")}</button>
          )}
        </div>
      </div>

      {creating && !archived && (
        <CreateClassForm
          defaultYear={defaultYear}
          onCancel={() => setCreating(false)}
          onCreate={async (name, year) => { await onCreate(name, year); setCreating(false); }}
        />
      )}

      <button
        role="switch"
        aria-checked={archived}
        onClick={() => onToggleArchived(!archived)}
        style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44,
          padding: "0 4px", background: "transparent", border: "none", cursor: "pointer",
          fontSize: 15, fontWeight: 700, color: colors.text, textAlign: "left",
        }}
      >
        <span>{t("teacher.showArchived")}</span>
        <ToggleSwitch on={archived} />
      </button>

      <ErrorText>{error}</ErrorText>
      {classes === null && !error ? (
        <div style={{ fontSize: 15, color: colors.muted }}>{t("common.loading")}</div>
      ) : classes && classes.length === 0 ? (
        <div style={{ ...panel, padding: 24, textAlign: "center", fontSize: 15, color: colors.text }}>
          {archived ? t("teacher.noArchived") : t("teacher.noClasses")}
        </div>
      ) : classes ? (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10, gridTemplateColumns: wide ? "repeat(2, minmax(0, 1fr))" : "1fr" }}>
          {classes.map((c) => (
            <li key={c.id}>
              <NavRow
                title={c.name}
                subtitle={t("teacher.schoolYearValue", { n: c.school_year })}
                pill={pendingCounts[c.id] > 0
                  ? t("teacher.studentCountPending", { n: c.student_count, p: pendingCounts[c.id], count: c.student_count })
                  : t("teacher.studentCount", { n: c.student_count })}
                badge={c.archived ? <span style={{ fontSize: 13, color: colors.muted }}>{t("teacher.archivedBadge")}</span> : <CodePill code={c.join_code} />}
                onClick={() => onOpen(c.id)}
                footer={cardFor(c)}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {anySummary && <div data-card-note="" style={{ fontSize: 12, color: colors.muted }}>{t("teacher.card.note")}</div>}
    </div>
  );
}
