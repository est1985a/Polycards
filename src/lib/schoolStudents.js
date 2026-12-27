// Schools Phase 3: the all-school student list (先生 → 学校 → 生徒). Pure functions.
// Data comes from school_students() (supabase/polyvo-schools-phase3.sql):
//   classes:  [{ id, name, school_year, is_mine, teachers: [name] }]   (in the class-list order)
//   students: [{ student_id, real_name, last_studied_on, class_ids }]   (in the server's order)
// The list never shows an email, account name, 出席番号, nickname, study numbers or flags.

// For the name search: NFKC (full-width → half-width), lower case, every space removed, so
// 山田太郎 finds 山田 太郎 and ＹＡＭＡＤＡ finds Yamada.
export function nameKey(text) {
  return String(text ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
}

// Builds what the screen needs once per load (search keys, class lookups), so typing never redoes it.
// → { classes: [class + pos], classById: Map, rows: [student + { key, index, classes, firstPos }] }
export function prepareStudents(data) {
  const classes = (data?.classes || []).map((c, pos) => ({ ...c, pos }));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const rows = (data?.students || []).map((s, index) => {
    const mine = (s.class_ids || []).map((id) => classById.get(id)).filter(Boolean);
    return {
      ...s,
      key: nameKey(s.real_name),
      index,
      classes: mine,
      firstPos: mine.length ? mine[0].pos : Number.MAX_SAFE_INTEGER,
    };
  });
  return { classes, classById, rows };
}

// Rows whose name contains the search text (nameKey on both sides) and, with classId, who are in
// that class. An empty search keeps everyone.
export function filterStudents(rows, query = '', classId = null) {
  const q = nameKey(query);
  return (rows || []).filter((r) => (!q || r.key.includes(q)) && (!classId || (r.class_ids || []).includes(classId)));
}

// Sort keys: name (A→Z, あ→ん), class (the class-list order), lastStudied (newest first by default).
// null = the server's order. Never-studied students always go last, in either direction.
// Ties keep the server's order.
const VALUES = {
  name: (r) => r.real_name ?? '',
  class: (r) => r.firstPos,
  lastStudied: (r) => r.last_studied_on ?? null,
};
export const STUDENT_SORT_KEYS = Object.keys(VALUES);

export function sortStudents(rows, sort = null) {
  const list = [...(rows || [])];
  const value = VALUES[sort?.key];
  if (!value) return list.sort((a, b) => a.index - b.index);
  const sign = sort.dir === 'desc' ? -1 : 1;
  return list.sort((a, b) => {
    const av = value(a);
    const bv = value(b);
    if (av === null || bv === null) {
      if (av !== bv) return av === null ? 1 : -1;
    } else if (av !== bv) {
      const diff = typeof av === 'string' ? av.localeCompare(bv, 'ja') : av - bv;
      if (diff) return sign * diff;
    }
    return a.index - b.index;
  });
}

// Tapping a column header: the same column flips the order; a new one starts A→Z for name and class,
// newest first for last studied.
export function nextStudentSort(current, key) {
  if (current?.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' };
  return { key, dir: key === 'lastStudied' ? 'desc' : 'asc' };
}

// Is this student in one of my classes? → the first such class (class-list order), else null.
export function myClassFor(row) {
  return (row?.classes || []).find((c) => c.is_mine) ?? null;
}

// Tapping a student: { page: teacherPath } for a student I teach (the full student page, in the first
// of their classes I teach), else { sheet: true } (the small pop-up).
// query: the search text as typed right now. It goes into the SAME path as the move, because the
// saved path may still be an older copy (the search is saved after a short pause).
export function openStudentTarget(path, row, query) {
  const mine = myClassFor(row);
  if (!mine) return { sheet: true };
  return {
    page: {
      ...path, schoolQuery: query ?? path.schoolQuery ?? '', screen: 'student', classId: mine.id,
      studentId: row.student_id, assignmentId: null, from: 'school',
    },
  };
}

// The student page's 戻る when it was opened from the school list: back to the list as it was.
export function schoolListPath(path) {
  return { ...path, screen: 'school', schoolView: 'students', classId: null, studentId: null, assignmentId: null, from: null };
}
