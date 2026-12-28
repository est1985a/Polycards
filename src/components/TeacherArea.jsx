import { useCallback, useEffect, useState } from 'react';
import * as api from '../lib/api';
import { defaultSchoolYear } from '../lib/classes';
import TeacherTab from './TeacherTab';
import ClassPage from './ClassPage';
import UserSearchSheet from './UserSearchSheet';
import JoinCodeDisplay from './JoinCodeDisplay';
import StudentPage from './StudentPage';
import AwardSheet from './AwardSheet';
import AssignPackPage from './AssignPackPage';
import AssignmentPage from './AssignmentPage';
import RosterPasteSheet from './RosterPasteSheet';
import SchoolPage, { TeacherAreaSwitch } from './SchoolPage';
import SchoolStudents from './SchoolStudents';
import SchoolPacks from './SchoolPacks';
import PackEditor from './PackEditor';
import { ErrorText } from './ClassFields';
import BackButton from './BackButton';
import { colors } from '../styles/theme';
import { openStudentTarget, schoolListPath } from '../lib/schoolStudents';
import LiveQuizSetup from './live/LiveQuizSetup';
import LiveHost from './live/LiveHost';
import { saveHostedQuiz, loadHostedQuiz } from '../lib/liveQuiz';
import { downloadCsv } from '../lib/csv';
import { overviewCsv, assignmentCsv, awardsCsv, classCsvName } from '../lib/classCsv';
import { t } from '../i18n';
import { jstDateKey } from '../lib/schedule';
import { HONESTY } from '../lib/honesty';
import { TEACHER_START } from '../lib/classes';

// sessionStorage, or null when the browser blocks it (the live quiz helpers never throw).
function sessionStore() {
  try { return window.sessionStorage; } catch { return null; }
}

// The 先生 tab (teacher accounts only): loads the class list or one class and runs every teacher
// action through the database functions in api.js (which check that the caller teaches the class).
// path: { screen: 'classes' | 'school' | 'class' | 'student' | 'assignNew' | 'assignment' | 'packEdit', classId, studentId,
// assignmentId, packId (null = a new pack), archived } (kept in App, so tapping the tab again can go back to the list).
// onNavigate(path): move to another screen (and to the top of the page). onPathChange(patch): change
// part of the path without moving the page (the school list's search, filter and sort). library / collections / libraryLoading: the Word Packs
// data App already loaded (for choosing a pack to assign).
export default function TeacherArea({ path, onNavigate, onPathChange = () => {}, wide = false, library = [], collections = null, libraryLoading = false, onOpenGuide }) {
  // What was loaded, and for which list / class: a screen only shows data that matches it
  // (so another list or class never flashes up while the new one loads).
  const [list, setList] = useState(null); // { archived, rows, error }
  const [loaded, setLoaded] = useState(null); // { classId, detail, error }
  const [searchMode, setSearchMode] = useState(null); // 'student' | 'teacher' | null
  const [showLarge, setShowLarge] = useState(false);
  const [awards, setAwards] = useState(null); // { classId, rows }: the class's recent awards
  const [leavers, setLeavers] = useState(null); // { classId, rows }: students who left (class_leavers())
  const [student, setStudent] = useState(null); // { key, detail, error }: one student's page
  const [giveTo, setGiveTo] = useState(null); // students the award pop-up is open for
  const [overview, setOverview] = useState(null); // { key, rows, error }: class_overview() for classId|days
  const [trouble, setTrouble] = useState(null); // { key, rows }: class_trouble_words() for classId|days
  const [honesty, setHonesty] = useState(null); // { key, counts, error }: student_honesty() for one student
  const [board, setBoard] = useState(null); // { classId, data, error }: class_leaderboard() (ランキング view)
  const [assign, setAssign] = useState(null); // { classId, rows, error }: assignments_for_class() (課題)
  const [pending, setPending] = useState(null); // { classId, rows }: class_roster_pending() (未ログイン rows)
  const [invites, setInvites] = useState(null); // { classId, rows }: class_invites() (招待, Schools Phase 2)
  const [pendingCounts, setPendingCounts] = useState({}); // { [classId]: n } for the class list
  const [home, setHome] = useState(null); // teacher_home() by class id (class-card summaries); null = loading
  const [pasteOpen, setPasteOpen] = useState(false); // ＋ 名簿を貼り付け
  const [schoolDomains, setSchoolDomains] = useState([]); // my_school().domains (roster paste)
  const [school, setSchool] = useState(null); // { data, error }: my_school() (学校 page, request count)
  const [packs, setPacks] = useState(null); // school_packs() (学校 → パック); null = loading
  const [packNote, setPackNote] = useState(null); // 「…」を保存しました。 over the pack list
  const [packEdit, setPackEdit] = useState(null); // { key, data: { pack, words, wordsLeft }, error }: the open editor
  const [schoolStudents, setSchoolStudents] = useState(null); // { data, error }: school_students() (学校 → 生徒)
  const [defaultYear] = useState(() => defaultSchoolYear(Date.now()));
  const [liveClasses, setLiveClasses] = useState(null); // { rows, error }: my classes for ライブクイズ
  const [hostedQuiz, setHostedQuiz] = useState(() => loadHostedQuiz(sessionStore())); // running in this tab
  const [liveAward, setLiveAward] = useState(null); // { classId, students } for 優勝者にチケットを贈る
  const classId = ["class", "student", "assignNew", "assignment"].includes(path.screen) ? path.classId : null;
  const studentId = path.screen === "student" ? path.studentId : null;
  const studentKey = studentId ? `${classId}|${studentId}` : null;
  const days = path.days ?? TEACHER_START.days;
  const periodKey = classId ? `${classId}|${days}` : null;

  const loadClasses = useCallback(async (archived) => {
    try {
      setList({ archived, rows: await api.fetchTeacherClasses(archived), error: null });
    } catch (e) {
      console.error(e);
      setList({ archived, rows: null, error: e.message });
    }
  }, []);

  // A failed reload keeps the class on screen with the error above it.
  const loadDetail = useCallback(async (id) => {
    try {
      const detail = await api.fetchClassDetail(id);
      setLoaded({ classId: id, detail, error: null });
    } catch (e) {
      console.error(e);
      setLoaded((old) => ({ classId: id, detail: old?.classId === id ? old.detail : null, error: e.message }));
    }
  }, []);

  const loadAwards = useCallback(async (id) => {
    try {
      setAwards({ classId: id, rows: await api.fetchClassAwards(id) });
    } catch (e) {
      console.error(e);
      setAwards({ classId: id, rows: [] });
    }
  }, []);

  const loadStudent = useCallback(async (cls, id) => {
    const key = `${cls}|${id}`;
    try {
      setStudent({ key, detail: await api.fetchStudentDetail(cls, id), error: null });
    } catch (e) {
      console.error(e);
      setStudent((old) => ({ key, detail: old?.key === key ? old.detail : null, error: e.message }));
    }
  }, []);

  // 一覧: the overview table and the class trouble words for this class and period.
  const loadOverview = useCallback(async (cls, n) => {
    const key = `${cls}|${n}`;
    try {
      setOverview({ key, rows: await api.fetchClassOverview(cls, n, HONESTY.fastMs, HONESTY.days), error: null });
    } catch (e) {
      console.error(e);
      setOverview((old) => ({ key, rows: old?.key === key ? old.rows : null, error: e.message }));
    }
  }, []);

  const loadTrouble = useCallback(async (cls, n) => {
    const key = `${cls}|${n}`;
    try {
      setTrouble({ key, rows: await api.fetchClassTroubleWords(cls, n) });
    } catch (e) {
      console.error(e);
      setTrouble({ key, rows: [] });
    }
  }, []);

  const loadHonesty = useCallback(async (cls, id) => {
    const key = `${cls}|${id}`;
    try {
      setHonesty({ key, counts: await api.fetchStudentHonesty(cls, id, HONESTY.days, HONESTY.fastMs), error: null });
    } catch (e) {
      console.error(e);
      setHonesty({ key, counts: null, error: e.message });
    }
  }, []);

  const loadBoard = useCallback(async (cls) => {
    try {
      setBoard({ classId: cls, data: await api.fetchClassLeaderboard(cls), error: null });
    } catch (e) {
      console.error(e);
      setBoard((old) => ({ classId: cls, data: old?.classId === cls ? old.data : null, error: e.message }));
    }
  }, []);

  const loadAssignments = useCallback(async (cls) => {
    try {
      setAssign({ classId: cls, rows: await api.fetchClassAssignments(cls), error: null });
    } catch (e) {
      console.error(e);
      setAssign((old) => ({ classId: cls, rows: old?.classId === cls ? old.rows : null, error: e.message }));
    }
  }, []);

  // 未ログイン rows of a pre-filled roster (never throws; [] before the SQL is run).
  const loadPending = useCallback(async (id) => {
    setPending({ classId: id, rows: await api.fetchRosterPending(id) });
  }, []);

  // The class's invites (never throws; [] before the SQL is run).
  const loadInvites = useCallback(async (id) => {
    setInvites({ classId: id, rows: await api.fetchClassInvites(id) });
  }, []);

  useEffect(() => {
    if (path.screen !== "classes") return;
    loadClasses(path.archived);
    let current = true;
    api.fetchRosterPendingCounts().then((counts) => { if (current) setPendingCounts(counts); });
    // The card summaries (current classes only; never throws). The last ones stay while reloading.
    if (!path.archived) api.fetchTeacherHome().then((rows) => { if (current) setHome(rows); });
    return () => { current = false; };
  }, [path.screen, path.archived, loadClasses]);

  useEffect(() => {
    if (classId && path.screen === "class") { loadPending(classId); loadInvites(classId); }
  }, [classId, path.screen, loadPending, loadInvites]);

  // My school (my_school()): loaded on the class list (for the 学校（N） request count) and the
  // 学校 page. A failed reload keeps what was shown, with the error.
  const loadSchool = useCallback(async () => {
    try {
      setSchool({ data: await api.fetchMySchool(), error: null });
    } catch (e) {
      console.error(e);
      setSchool((old) => ({ data: old?.data ?? null, error: e.message }));
    }
  }, []);
  useEffect(() => {
    if (path.screen === "classes" || path.screen === "school") loadSchool();
  }, [path.screen, loadSchool]);
  const after = (fn) => async (...args) => { try { await fn(...args); } finally { await loadSchool(); } };

  // 学校 → 生徒: loaded only when that view opens (again each time; the last list stays meanwhile).
  const schoolView = path.schoolView ?? TEACHER_START.schoolView;
  const onSchoolStudents = path.screen === "school" && schoolView === "students";
  useEffect(() => {
    if (!onSchoolStudents) return undefined;
    let current = true;
    api.fetchSchoolStudents()
      .then((data) => { if (current) setSchoolStudents({ data, error: null }); })
      .catch((e) => { console.error(e); if (current) setSchoolStudents((old) => ({ data: old?.data ?? null, error: e.message })); });
    return () => { current = false; };
  }, [onSchoolStudents]);

  // 学校 → パック: the school's packs. can_edit is false (no パック choice, nothing new to see) for every
  // school that isn't switched on yet. Loaded with the 学校 page and again after a change.
  useEffect(() => {
    if (path.screen !== "school") return undefined;
    let current = true;
    api.fetchSchoolPacks().then((data) => { if (current) setPacks(data); });
    return () => { current = false; };
  }, [path.screen]);
  // Coming back from the editor the list may still be loading: the choice stays meanwhile.
  const showPacks = packs ? packs.can_edit : schoolView === "packs";

  // The pack editor: the pack (nothing for a new one), the words it may use and today's places left.
  const packKey = path.screen === "packEdit" ? path.packId ?? "new" : null;
  useEffect(() => {
    if (!packKey) return undefined;
    let current = true;
    const load = async () => {
      const [list, pack] = await Promise.all([api.fetchSchoolPacks(), packKey === "new" ? null : api.fetchSchoolPack(packKey)]);
      if (!list.can_edit) throw new Error(t("errors.schoolPacksOff"));
      return { pack, words: await api.fetchPackWords(list.school_id), wordsLeft: list.words_left };
    };
    load()
      .then((data) => { if (current) setPackEdit({ key: packKey, data, error: null }); })
      .catch((e) => { console.error(e); if (current) setPackEdit({ key: packKey, data: null, error: e.message }); });
    return () => { current = false; setPackEdit(null); };
  }, [packKey]);
  const leavePack = (note = null) => {
    setPackNote(note);
    onNavigate({ ...path, screen: "school", schoolView: "packs", packId: null });
  };
  const openPack = (packId) => { setPackNote(null); onNavigate({ ...path, screen: "packEdit", schoolView: "packs", packId }); };

  // ライブクイズ: my non-archived classes for the setup screen.
  useEffect(() => {
    if (path.screen !== "live") return undefined;
    let current = true;
    api.fetchTeacherClasses(false)
      .then((rows) => { if (current) setLiveClasses({ rows, error: null }); })
      .catch((e) => { console.error(e); if (current) setLiveClasses({ rows: [], error: e.message }); });
    return () => { current = false; };
  }, [path.screen]);
  const hostQuiz = (id) => { saveHostedQuiz(sessionStore(), id); setHostedQuiz(id); onNavigate({ ...path, screen: "liveHost", liveQuizId: id, classId: null }); };
  const forgetHostedQuiz = () => { saveHostedQuiz(sessionStore(), null); setHostedQuiz(null); };

  // The school's verified domains, for the roster paste's "not a school address" reason.
  // Loaded when the paste opens; a failure (e.g. before the SQL is run) just leaves [].
  useEffect(() => {
    if (!pasteOpen) return;
    let current = true;
    api.fetchMySchool()
      .then((s) => { if (current) setSchoolDomains(s.domains); })
      .catch((e) => console.warn("Could not load the school: " + e.message));
    return () => { current = false; };
  }, [pasteOpen]);

  useEffect(() => {
    if (classId && path.screen === "class") loadAwards(classId);
  }, [classId, path.screen, loadAwards]);

  // 名簿: students who left the class themselves (never throws; [] before the SQL is run).
  useEffect(() => {
    if (!classId || path.screen !== "class") return;
    let current = true;
    api.fetchClassLeavers(classId).then((rows) => { if (current) setLeavers({ classId, rows }); });
    return () => { current = false; };
  }, [classId, path.screen]);

  useEffect(() => {
    if (studentKey) loadStudent(classId, studentId);
  }, [studentKey, classId, studentId, loadStudent]);

  useEffect(() => {
    if (studentKey) loadHonesty(classId, studentId);
  }, [studentKey, classId, studentId, loadHonesty]);

  const onOverview = path.screen === "class" && (path.classView ?? "overview") === "overview";
  useEffect(() => {
    if (periodKey && onOverview) {
      loadOverview(classId, days);
      loadTrouble(classId, days);
    }
  }, [periodKey, onOverview, classId, days, loadOverview, loadTrouble]);

  useEffect(() => {
    if (classId) loadDetail(classId);
  }, [classId, loadDetail]);

  const onBoard = path.screen === "class" && path.classView === "leaderboard";
  useEffect(() => {
    if (classId && onBoard) loadBoard(classId);
  }, [classId, onBoard, loadBoard]);

  // 課題: the list, the pack picker (which packs are already assigned) and one assignment's page.
  const onAssign = (path.screen === "class" && path.classView === "assignments") || path.screen === "assignNew" || path.screen === "assignment";
  useEffect(() => {
    if (classId && onAssign) loadAssignments(classId);
  }, [classId, onAssign, loadAssignments]);

  const current = list?.archived === path.archived ? list : null;
  const classes = current ? current.rows : null;
  const listError = current?.error ?? null;
  const mine = loaded?.classId === classId ? loaded : null;
  const detail = mine?.detail ?? null;
  const detailError = mine?.error ?? null;

  const classAwards = awards?.classId === classId ? awards.rows : null;
  const classLeavers = leavers?.classId === classId ? leavers.rows : null;
  const classPending = pending?.classId === classId ? pending.rows : [];
  const classInvites = invites?.classId === classId ? invites.rows : null;
  const shown = student?.key === studentKey ? student : null;
  const shownHonesty = honesty?.key === studentKey ? honesty : null;
  const shownOverview = overview?.key === periodKey ? overview : null;
  const shownTrouble = trouble?.key === periodKey ? trouble.rows : null;
  const shownBoard = board?.classId === classId ? board : null;
  const shownAssign = assign?.classId === classId ? assign : null;
  const className = detail?.class?.name ?? "";
  const toAssignments = { ...path, screen: "class", classView: "assignments", assignmentId: null, studentId: null };

  // CSV files are built here from data already on screen (the awards: up to 100 gives).
  const saveOverviewCsv = (rows) => downloadCsv(classCsvName(className, "overview", Date.now()), overviewCsv(rows, days));
  const saveAwardsCsv = async () => {
    try {
      const rows = await api.fetchClassAwards(classId, 100);
      downloadCsv(classCsvName(className, "awards", Date.now()), awardsCsv(rows));
    } catch (e) {
      console.error(e);
      window.alert(`${t("csv.failed")}\n${e.message}`);
    }
  };

  // After a change: reload the class (its errors are shown by the button that made the change),
  // and the overview (a new or removed student, a new name or number).
  const reload = async () => {
    await Promise.all([loadDetail(classId), loadPending(classId), loadInvites(classId)]);
    if (onOverview) loadOverview(classId, days);
    if (onBoard) loadBoard(classId);
    if (onAssign) loadAssignments(classId); // a new or removed student
  };

  // チケットを贈る: from the roster (checked students) or a student page (one student).
  const award = async (amount, message) => {
    await api.awardTickets(classId, giveTo.map((s) => s.student_id), amount, message);
    loadAwards(classId);
    if (studentId) loadStudent(classId, studentId);
    else loadOverview(classId, days); // the ガチャ券 column
  };
  const awardSheet = giveTo && (
    <AwardSheet students={giveTo} onAward={award} onClose={() => setGiveTo(null)} />
  );

  if (path.screen === "student") {
    const member = detail?.students?.find((s) => s.student_id === studentId);
    const fromSchool = path.from === "school";
    return (
      <>
        <StudentPage
          detail={shown?.detail ?? null}
          error={shown?.error ?? null}
          classTitle={detail?.class?.name ?? ""}
          today={jstDateKey(Date.now())}
          wide={wide}
          backLabel={fromSchool ? t("school.students.back") : null}
          onBack={() => onNavigate(fromSchool ? schoolListPath(path)
            : path.assignmentId ? { ...path, screen: "assignment", studentId: null } : { ...path, screen: "class", studentId: null })}
          onGive={detail?.class && !detail.class.archived ? () => setGiveTo([member ?? { student_id: studentId, real_name: shown?.detail?.student?.real_name ?? "" }]) : null}
          honesty={shownHonesty?.counts ?? null}
          honestyError={shownHonesty?.error ?? null}
        />
        {awardSheet}
      </>
    );
  }

  if (path.screen === "assignNew") {
    return (
      <AssignPackPage
        className={className}
        library={library}
        collections={collections}
        libraryLoading={libraryLoading}
        assignedDeckIds={(shownAssign?.rows ?? []).map((a) => a.deck_id)}
        onBack={() => onNavigate(toAssignments)}
        onCreate={async (deckId, dueDate, note) => { await api.createAssignment(classId, deckId, dueDate, note); }}
        onDone={() => { loadAssignments(classId); onNavigate(toAssignments); }}
      />
    );
  }

  if (path.screen === "assignment") {
    const rows = shownAssign?.rows ?? null;
    const assignment = rows?.find((a) => a.id === path.assignmentId) ?? null;
    const missing = rows !== null && !assignment ? t("errors.assignmentNotFound") : null;
    return (
      <AssignmentPage
        key={path.assignmentId}
        assignment={assignment}
        roster={detail?.students ?? []}
        className={className}
        archived={!!detail?.class?.archived}
        error={shownAssign?.error ?? missing}
        wide={wide}
        onBack={() => onNavigate(toAssignments)}
        onOpenStudent={(id) => onNavigate({ ...path, screen: "student", studentId: id, from: null })}
        onUpdate={async (dueDate, note) => { await api.updateAssignment(path.assignmentId, dueDate, note); await loadAssignments(classId); }}
        onDelete={async () => { await api.deleteAssignment(path.assignmentId); await loadAssignments(classId); onNavigate(toAssignments); }}
        onCsv={(shown) => downloadCsv(classCsvName(className, "assignment", Date.now(), assignment?.deck_name), assignmentCsv(shown))}
      />
    );
  }

  if (path.screen === "class") {
    const existing = new Set([
      ...(detail?.students ?? []).map((s) => s.student_id),
      ...(searchMode === "teacher" ? (detail?.teachers ?? []).map((tc) => tc.teacher_id) : []),
    ]);
    return (
      <>
        <ClassPage
          detail={detail}
          error={detailError}
          wide={wide}
          onBack={() => onNavigate({ ...path, screen: "classes", classId: null })}
          onUpdateClass={async (name, year) => { await api.updateClass(classId, name, year); await reload(); }}
          onSetArchived={async (archived) => { await api.setClassArchived(classId, archived); await reload(); }}
          onRegenerate={async () => { await api.regenerateJoinCode(classId); await reload(); }}
          onUpdateMember={async (studentId, name, number) => { await api.updateClassMember(classId, studentId, name, number); await reload(); }}
          onRemoveMember={async (studentId) => { await api.removeStudentFromClass(classId, studentId); await reload(); }}
          onOpenSearch={setSearchMode}
          onShowLarge={() => setShowLarge(true)}
          awards={classAwards}
          leavers={classLeavers}
          pending={classPending}
          onPasteRoster={() => setPasteOpen(true)}
          onUpdatePending={async (entryId, name, number, email) => { await api.updateRosterEntry(entryId, name, number, email); await reload(); }}
          onRemovePending={async (entryId) => { await api.removeRosterEntry(entryId); await reload(); }}
          invites={classInvites}
          onCancelInvite={async (entryId) => { await api.cancelClassInvite(entryId); await reload(); }}
          onResendInvite={async (entryId) => { await api.resendClassInvite(entryId); await reload(); }}
          onOpenStudent={(id) => onNavigate({ ...path, screen: "student", studentId: id, assignmentId: null, from: null })}
          onGive={setGiveTo}
          view={path.classView ?? "overview"}
          onView={(classView) => onNavigate({ ...path, classView })}
          days={days}
          onDays={(n) => onNavigate({ ...path, days: n })}
          sort={path.sort ?? TEACHER_START.sort}
          onSort={(sort) => onNavigate({ ...path, sort })}
          overview={shownOverview?.rows ?? null}
          overviewError={shownOverview?.error ?? null}
          troubleWords={shownTrouble}
          onUpdateNickname={async (studentId, nickname) => { await api.setMemberNickname(classId, studentId, nickname); await reload(); }}
          leaderboard={shownBoard?.data ?? null}
          leaderboardError={shownBoard?.error ?? null}
          onSetLeaderboard={async (enabled) => { await api.setClassLeaderboard(classId, enabled); await reload(); }}
          assignments={shownAssign?.rows ?? null}
          assignmentsError={shownAssign?.error ?? null}
          onNewAssignment={() => onNavigate({ ...path, screen: "assignNew", assignmentId: null })}
          onOpenAssignment={(id) => onNavigate({ ...path, screen: "assignment", assignmentId: id })}
          onOverviewCsv={saveOverviewCsv}
          onAwardsCsv={saveAwardsCsv}
          onRemoveTeacher={async (teacherId, isMe) => {
            try {
              await api.removeCoTeacher(classId, teacherId);
            } catch (e) {
              // Someone already removed them: reload so the list is right, and still show the message.
              if (e.code === "teacher_not_in_class") await reload().catch(() => {});
              throw e;
            }
            // Removing myself: the class can't be opened any more, so back to the class list.
            if (isMe) onNavigate({ ...path, screen: "classes", classId: null });
            else await reload();
          }}
        />
        {awardSheet}
        {searchMode && (
          <UserSearchSheet
            mode={searchMode}
            existingIds={existing}
            students={[...(detail?.students ?? []), ...classPending.map((p) => ({ ...p, student_id: `pending:${p.id}` }))]}
            onSearch={api.searchUsers}
            onAdd={async (user, name, number) => {
              if (searchMode === "teacher") await api.addCoTeacher(classId, user.id);
              else await api.addStudentToClass(classId, user.id, name, number);
              await reload();
            }}
            onClose={() => setSearchMode(null)}
          />
        )}
        {pasteOpen && (
          <RosterPasteSheet
            members={detail?.students ?? []}
            pending={classPending}
            domains={schoolDomains}
            onCheck={(rows) => api.addRosterEntries(classId, rows, true)}
            loadQuota={() => api.fetchInviteQuota(classId)}
            onSave={async (rows) => {
              const results = await api.addRosterEntries(classId, rows);
              await reload();
              return results;
            }}
            onClose={() => setPasteOpen(false)}
          />
        )}
        {showLarge && detail?.class && (
          <JoinCodeDisplay classTitle={detail.class.name} code={detail.class.join_code} onClose={() => setShowLarge(false)} />
        )}
      </>
    );
  }

  const requestCount = school?.data?.is_admin ? school.data.requests.length : 0;
  const areaSwitch = (
    <TeacherAreaSwitch
      value={path.screen === "school" || path.screen === "live" ? path.screen : "classes"}
      requests={requestCount}
      onChange={(v) => { setPackNote(null); onNavigate({ ...path, screen: v === "school" || v === "live" ? v : "classes", classId: null }); }}
    />
  );

  // ライブクイズ on the projector (no switch: the screen is for the class).
  if (path.screen === "liveHost" && path.liveQuizId) {
    return (
      <>
        <LiveHost
          key={path.liveQuizId}
          quizId={path.liveQuizId}
          wide={wide}
          onBack={() => onNavigate({ ...path, screen: "live", liveQuizId: null })}
          onNewQuiz={() => { forgetHostedQuiz(); onNavigate({ ...path, screen: "live", liveQuizId: null }); }}
          onGiveTicket={async (quiz) => {
            try {
              const winners = await api.liveQuizWinners(quiz.id);
              setLiveAward({ classId: quiz.class_id, students: winners.map((w) => ({ student_id: w.student_id, real_name: w.nickname })) });
            } catch (e) {
              console.error(e);
            }
          }}
        />
        {liveAward && liveAward.students.length > 0 && (
          <AwardSheet
            students={liveAward.students}
            initialMessage={t("live.awardMessage")}
            onAward={(amount, message) => api.awardTickets(liveAward.classId, liveAward.students.map((s) => s.student_id), amount, message)}
            onClose={() => setLiveAward(null)}
          />
        )}
      </>
    );
  }

  if (path.screen === "live") {
    return (
      <div style={{ display: "grid", gap: 16, paddingTop: 8, paddingBottom: 24 }}>
        {areaSwitch}
        <LiveQuizSetup
          classes={liveClasses?.rows ?? null}
          classesError={liveClasses?.error ?? null}
          library={library}
          collections={collections}
          libraryLoading={libraryLoading}
          wide={wide}
          resumeQuizId={hostedQuiz}
          onResume={hostQuiz}
          onCreate={async (a) => {
            const created = await api.liveQuizCreate(a.classId, a.deckIds, a.direction, a.goalMode, a.goalPoints);
            hostQuiz(created.id);
          }}
        />
      </div>
    );
  }

  if (path.screen === "packEdit") {
    const loadedPack = packEdit?.key === packKey ? packEdit : null;
    if (!loadedPack?.data) {
      return (
        <div style={{ display: "grid", gap: 16, paddingTop: 8, textAlign: "left" }}>
          <BackButton label={t("schoolPacks.back")} onClick={() => leavePack()} />
          {loadedPack?.error ? <ErrorText>{loadedPack.error}</ErrorText> : <div style={{ fontSize: 15, color: colors.muted }}>{t("common.loading")}</div>}
        </div>
      );
    }
    const { pack, words, wordsLeft } = loadedPack.data;
    return (
      <PackEditor
        key={packKey}
        pack={pack}
        words={words}
        wordsLeft={wordsLeft}
        wide={wide}
        onSave={async (name, rows, lastSeen) => {
          await api.saveSchoolPack(pack?.deck_id ?? null, name, rows, lastSeen);
          leavePack(t("schoolPacks.saved", { name: name.trim() }));
        }}
        onDelete={async () => {
          await api.deleteSchoolPack(pack.deck_id);
          leavePack(t("schoolPacks.deleted", { name: pack.name }));
        }}
        onUpdateWord={api.updateSchoolWord}
        onBack={() => leavePack()}
      />
    );
  }

  if (path.screen === "school") {
    return (
      <div style={{ display: "grid", gap: 16, paddingTop: 8 }}>
        {areaSwitch}
        <SchoolPage
          data={school?.data ?? null}
          error={school?.error ?? null}
          wide={wide}
          onDecide={after(api.decideSchoolRequest)}
          onSetAdmin={after(api.setSchoolAdmin)}
          onRemove={after(api.removeSchoolTeacher)}
          onAutoApprove={after((on) => api.setSchoolAutoApprove(school.data.school.id, on))}
          view={schoolView}
          onView={(v) => { setPackNote(null); onPathChange({ schoolView: v }); }}
          showPacks={showPacks}
          packs={<SchoolPacks data={packs} note={packNote} wide={wide} onOpen={openPack} onMake={() => openPack(null)} />}
          students={onSchoolStudents && (
            <SchoolStudents
              data={schoolStudents?.data ?? null}
              error={schoolStudents?.error ?? null}
              wide={wide}
              query={path.schoolQuery ?? ""}
              classId={path.schoolClass ?? null}
              sort={path.schoolSort ?? null}
              onPathChange={onPathChange}
              onOpenPage={(row, query) => { const { page } = openStudentTarget(path, row, query); if (page) onNavigate(page); }}
            />
          )}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 8, paddingTop: 8 }}>
      {areaSwitch}
      <TeacherTab
        classes={classes}
        error={listError}
        archived={path.archived}
        wide={wide}
        defaultYear={defaultYear}
        onOpenGuide={onOpenGuide}
        pendingCounts={pendingCounts}
        summaries={path.archived ? {} : home}
        onToggleArchived={(archived) => onNavigate({ ...path, archived })}
        onOpen={(id) => onNavigate({ ...path, screen: "class", classId: id, classView: TEACHER_START.classView, sort: TEACHER_START.sort })}
        onCreate={async (name, year) => {
          const created = await api.createClass(name, year);
          onNavigate({ ...path, screen: "class", classId: created.id, classView: TEACHER_START.classView, sort: TEACHER_START.sort });
        }}
      />
    </div>
  );
}
