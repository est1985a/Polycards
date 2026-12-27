import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { colors } from '../styles/theme';
import { inputStyle, noAutoFix } from '../styles/forms';
import { lastStudiedText } from '../lib/classOverview';
import { prepareStudents, filterStudents, sortStudents, nextStudentSort, myClassFor } from '../lib/schoolStudents';
import { Panel, Field, ErrorText } from './ClassFields';
import SheetFrame from './SheetFrame';
import { t } from '../i18n';

// 先生 → 学校 → 生徒 (Schools Phase 3): every student in a current class of my school, from
// school_students(). Name, classes (担当 on mine) and last studied only: never an email, account
// name, 出席番号, nickname, study numbers or flags. A student I teach opens the full student page;
// anyone else a small pop-up.
//
// Fast with 1,000 students: the search keys and class lookups are built once per load, the search
// runs on a deferred copy of the text, filter + sort are memoized, rows are memo components with a
// few short nodes, and a long list scrolls inside its own box.

// More students than this: the list scrolls inside its card with the header row stuck on top.
const SCROLL_AFTER = 15;
// The search is saved in teacherPath after this pause (no page jump; see App's updateTeacherPath).
export const SEARCH_SAVE_MS = 300;

const COLUMNS = { wide: ["name", "class", "lastStudied"], phone: ["name", "lastStudied"] };
const LABELS = { name: "overview.col.name", class: "school.students.classFilter", lastStudied: "overview.col.lastStudied" };
const cell = (wide) => ({ padding: wide ? "6px 10px" : "6px 8px", background: colors.surface2, verticalAlign: "middle" });

function MinePill() {
  return (
    <span data-mine="" style={{ display: "inline-block", marginLeft: 6, padding: "0 7px", borderRadius: 999, border: `1.5px solid ${colors.accentText}`, color: colors.accentText, fontSize: 11, fontWeight: 700, lineHeight: 1.5, whiteSpace: "nowrap", verticalAlign: "middle" }}>
      {t("school.students.mine")}
    </span>
  );
}

// The classes of one student, in the class-list order, each with 担当 when it is mine.
function ClassNames({ classes }) {
  return classes.map((c, i) => (
    <span key={c.id} style={{ whiteSpace: "nowrap" }}>
      {i > 0 && <span aria-hidden="true" style={{ color: colors.muted }}> · </span>}
      {c.name}
      {c.is_mine && <MinePill />}
    </span>
  ));
}

function HeaderCell({ column, sort, onSort, sticky, wide }) {
  const active = sort?.key === column;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
      style={{ padding: 0, textAlign: column === "lastStudied" ? "right" : "left", ...(sticky ? { position: "sticky", top: 0, zIndex: 1, background: colors.surface } : {}) }}
    >
      <button
        type="button"
        onClick={() => onSort(nextStudentSort(sort, column))}
        style={{
          minHeight: 44, width: "100%", padding: wide ? "0 10px" : "0 8px", border: "none", background: "transparent", cursor: "pointer",
          display: "flex", alignItems: "flex-end", paddingBottom: 6, justifyContent: column === "lastStudied" ? "flex-end" : "flex-start",
          fontSize: 13, fontWeight: 700, color: active ? colors.text : colors.muted,
        }}
      >
        <span>{t(LABELS[column])}</span>
        {active && <span aria-hidden="true" style={{ marginLeft: 3, fontSize: 10, color: colors.accentText }}>{sort.dir === "asc" ? "▲" : "▼"}</span>}
      </button>
    </th>
  );
}

// One student. The whole row is tappable; the name is the real button (focus, Enter / Space).
const StudentRow = memo(function StudentRow({ row, wide, now, onOpen, nameRef }) {
  const c = cell(wide);
  const open = () => onOpen(row);
  const name = (
    <button
      type="button"
      ref={(el) => nameRef(row.student_id, el)}
      onClick={(e) => { e.stopPropagation(); open(); }}
      aria-label={t("school.students.openInfo", { name: row.real_name })}
      style={{ minHeight: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer", textAlign: "left", fontSize: wide ? 16 : 15, fontWeight: 700, color: colors.text, overflowWrap: "anywhere" }}
    >
      {row.real_name}
    </button>
  );
  const last = <span style={{ fontSize: 14, color: row.last_studied_on ? colors.text : colors.muted, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{lastStudiedText(row.last_studied_on, now)}</span>;
  return (
    <tr data-school-student={row.student_id} onClick={open} style={{ cursor: "pointer", color: colors.text }}>
      {wide ? (
        <>
          <td style={{ ...c, borderTopLeftRadius: 12, borderBottomLeftRadius: 12 }}>{name}</td>
          <td style={{ ...c, fontSize: 14 }}><ClassNames classes={row.classes} /></td>
        </>
      ) : (
        <td style={{ ...c, borderTopLeftRadius: 12, borderBottomLeftRadius: 12 }}>
          {name}
          <span style={{ display: "block", fontSize: 13, color: colors.muted, overflowWrap: "anywhere", marginTop: -6, paddingBottom: 4 }}><ClassNames classes={row.classes} /></span>
        </td>
      )}
      <td style={{ ...c, textAlign: "right", borderTopRightRadius: 12, borderBottomRightRadius: 12 }}>{last}</td>
    </tr>
  );
});

// The pop-up's content for a student I don't teach: classes (担当 on mine), last studied, the teachers
// of those classes, and the note. Exported for tests.
export function SchoolStudentInfo({ row, now }) {
  const label = { fontSize: 13, fontWeight: 700, color: colors.muted };
  const several = row.classes.length > 1;
  return (
    <div style={{ display: "grid", gap: 14, paddingBottom: 8 }}>
      <div style={{ display: "grid", gap: 4 }}>
        <span style={label}>{t("school.students.classFilter")}</span>
        <span style={{ fontSize: 16, color: colors.text, display: "flex", flexWrap: "wrap", gap: 4 }}><ClassNames classes={row.classes} /></span>
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <span style={label}>{t("overview.col.lastStudied")}</span>
        <span style={{ fontSize: 16, color: colors.text }}>{lastStudiedText(row.last_studied_on, now)}</span>
      </div>
      <div style={{ display: "grid", gap: 4 }}>
        <span style={label}>{t("school.students.teachers")}</span>
        {row.classes.map((c) => (
          <span key={c.id} data-class-teachers={c.id} style={{ fontSize: 16, color: colors.text, overflowWrap: "anywhere" }}>
            {several && <span style={{ color: colors.muted }}>{c.name} — </span>}
            {(c.teachers || []).length ? c.teachers.join(" · ") : t("overview.never")}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 13, color: colors.muted }}>{t("school.students.popupNote")}</div>
    </div>
  );
}

// data: school_students() (null while loading); error: a load error.
// query / classId / sort: saved in teacherPath (schoolQuery, schoolClass, schoolSort).
// onPathChange(patch): saves them WITHOUT moving the page. onOpenPage(row, query): a student I teach
// (query = the search text right now, which goes into the same move). now: tests only.
export default function SchoolStudents({
  data, error = null, wide = false, query = "", classId = null, sort = null, onPathChange, onOpenPage, now = null, initialOpenId = null,
}) {
  const [text, setText] = useState(query ?? "");
  const [openId, setOpenId] = useState(initialOpenId);
  const [openedAt] = useState(() => Date.now());
  const timer = useRef(null);
  const latestText = useRef(text);
  const nameEls = useRef(new Map());
  const closedId = useRef(null);
  const deferred = useDeferredValue(text);
  const at = now ?? openedAt;

  // The list closed (another view, the 先生 tab tapped again, another screen): an unsaved search is
  // dropped, never saved late (it would bring an old search back after a reset).
  useEffect(() => () => clearTimeout(timer.current), []);

  const prepared = useMemo(() => (data ? prepareStudents(data) : null), [data]);
  const filterClass = prepared?.classById.has(classId) ? classId : null;
  const shown = useMemo(
    () => (prepared ? sortStudents(filterStudents(prepared.rows, deferred, filterClass), sort) : null),
    [prepared, deferred, filterClass, sort],
  );

  const changeText = (value) => {
    setText(value);
    latestText.current = value;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { timer.current = null; onPathChange({ schoolQuery: value }); }, SEARCH_SAVE_MS);
  };
  const latest = useRef({ onPathChange, onOpenPage });
  useEffect(() => { latest.current = { onPathChange, onOpenPage }; });
  const open = useCallback((row) => {
    clearTimeout(timer.current);
    timer.current = null;
    if (myClassFor(row)) {
      latest.current.onOpenPage(row, latestText.current);
    } else {
      latest.current.onPathChange({ schoolQuery: latestText.current });
      setOpenId(row.student_id);
    }
  }, []);
  const nameRef = useCallback((id, el) => {
    if (el) nameEls.current.set(id, el);
    else nameEls.current.delete(id);
  }, []);
  // After the pop-up closes, focus goes back to that student's name (also when the row was tapped).
  useEffect(() => {
    if (openId === null && closedId.current) {
      nameEls.current.get(closedId.current)?.focus({ preventScroll: true });
      closedId.current = null;
    }
  }, [openId]);
  const closeSheet = () => { closedId.current = openId; setOpenId(null); };

  if (!prepared) {
    return error ? <ErrorText>{error}</ErrorText> : <div style={{ fontSize: 15, color: colors.muted }}>{t("common.loading")}</div>;
  }
  const total = prepared.rows.length;
  const columns = COLUMNS[wide ? "wide" : "phone"];
  const scroll = shown.length > SCROLL_AFTER;
  const openRow = openId ? prepared.rows.find((r) => r.student_id === openId) : null;

  return (
    <Panel title={t("school.students.title", { n: total, count: total })}>
      <div style={{ fontSize: 13, color: colors.muted }}>{t("school.students.note")}</div>
      <ErrorText>{error}</ErrorText>
      {total === 0 ? (
        <div style={{ fontSize: 15, color: colors.muted }}>{t("school.students.empty")}</div>
      ) : (
        <>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: wide ? "minmax(0, 1fr) 260px" : "1fr", alignItems: "end" }}>
            <input
              type="search" value={text} onChange={(e) => changeText(e.target.value)}
              placeholder={t("school.students.search")} aria-label={t("school.students.search")}
              {...noAutoFix} style={inputStyle}
            />
            <Field label={t("school.students.classFilter")}>
              <select value={filterClass ?? ""} onChange={(e) => onPathChange({ schoolClass: e.target.value || null })} style={inputStyle}>
                <option value="">{t("school.students.allClasses")}</option>
                {prepared.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
          <div data-school-count="" role="status" style={{ fontSize: 13, color: colors.muted }}>{t("teacher.studentCount", { n: shown.length, count: shown.length })}</div>
          {shown.length === 0 ? (
            <div style={{ fontSize: 15, color: colors.muted }}>{t("teacher.noResults")}</div>
          ) : (
            <div data-school-scroll={scroll ? "" : undefined} style={{ margin: "0 -4px", ...(scroll ? { overflowY: "auto", maxHeight: "70vh" } : {}) }}>
              <table data-school-students="" style={{ width: "100%", tableLayout: "fixed", borderCollapse: "separate", borderSpacing: "0 6px", padding: "0 4px" }}>
                <colgroup>
                  <col />
                  {wide && <col style={{ width: "38%" }} />}
                  <col style={{ width: wide ? 120 : 92 }} />
                </colgroup>
                <thead>
                  <tr>
                    {columns.map((c) => <HeaderCell key={c} column={c} sort={sort} wide={wide} sticky={scroll} onSort={(next) => onPathChange({ schoolSort: next })} />)}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => <StudentRow key={r.student_id} row={r} wide={wide} now={at} onOpen={open} nameRef={nameRef} />)}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {openRow && (
        <SheetFrame titleId="school-student-sheet" title={openRow.real_name} onClose={closeSheet}>
          <SchoolStudentInfo row={openRow} now={at} />
        </SheetFrame>
      )}
    </Panel>
  );
}
