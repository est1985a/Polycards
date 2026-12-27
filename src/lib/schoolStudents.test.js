// Tests for the all-school student list (Schools Phase 3). Run with: npm test
import { describe, it, expect } from 'vitest';
import {
  nameKey, prepareStudents, filterStudents, sortStudents, nextStudentSort, myClassFor, openStudentTarget, schoolListPath,
} from './schoolStudents';
import { TEACHER_START } from './classes';

const DATA = {
  classes: [
    { id: 'c1', name: '1年A組', school_year: 2026, is_mine: false, teachers: ['山田先生'] },
    { id: 'c2', name: '1年B組', school_year: 2026, is_mine: true, teachers: ['アンドレ先生'] },
  ],
  students: [
    { student_id: 's1', real_name: '山田 太郎', last_studied_on: '2027-01-10', class_ids: ['c1'] },
    { student_id: 's2', real_name: 'Aoki Ken', last_studied_on: null, class_ids: ['c1', 'c2'] },
    { student_id: 's3', real_name: '上田 花', last_studied_on: '2027-01-12', class_ids: ['c2'] },
    { student_id: 's4', real_name: '加藤 次郎', last_studied_on: null, class_ids: ['c2'] },
  ],
};
const ids = (rows) => rows.map((r) => r.student_id);

describe('school student list', () => {
  const { rows, classes } = prepareStudents(DATA);

  it('nameKey ignores spaces (full-width too), width and case', () => {
    expect(nameKey('山田　太郎')).toBe('山田太郎');
    expect(nameKey(' ＡＯＫＩ ｋｅｎ ')).toBe('aokiken');
  });

  it('prepares classes in order, with each student\'s classes', () => {
    expect(classes.map((c) => c.pos)).toEqual([0, 1]);
    expect(rows[1].classes.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(rows[1].firstPos).toBe(0);
  });

  it('search: no spaces needed, full-width and case ignored', () => {
    expect(ids(filterStudents(rows, '山田太郎'))).toEqual(['s1']);
    expect(ids(filterStudents(rows, '山田 太'))).toEqual(['s1']);
    expect(ids(filterStudents(rows, 'ａｏｋｉ'))).toEqual(['s2']);
    expect(ids(filterStudents(rows, ''))).toEqual(['s1', 's2', 's3', 's4']);
    expect(ids(filterStudents(rows, 'zzz'))).toEqual([]);
  });

  it('class filter: a student in two classes is in both', () => {
    expect(ids(filterStudents(rows, '', 'c1'))).toEqual(['s1', 's2']);
    expect(ids(filterStudents(rows, '', 'c2'))).toEqual(['s2', 's3', 's4']);
    expect(ids(filterStudents(rows, 'aoki', 'c2'))).toEqual(['s2']);
  });

  it('sorting: server order by default, never-studied last in both directions', () => {
    expect(ids(sortStudents(rows, null))).toEqual(['s1', 's2', 's3', 's4']);
    expect(ids(sortStudents(rows, { key: 'lastStudied', dir: 'desc' }))).toEqual(['s3', 's1', 's2', 's4']);
    expect(ids(sortStudents(rows, { key: 'lastStudied', dir: 'asc' }))).toEqual(['s1', 's3', 's2', 's4']);
    expect(ids(sortStudents(rows, { key: 'class', dir: 'desc' }))).toEqual(['s3', 's4', 's1', 's2']);
    expect(sortStudents(rows, { key: 'name', dir: 'asc' })[0].student_id).toBe('s2'); // Latin before kanji
  });

  it('header taps: a new column starts A→Z (newest first for last studied), the same one flips', () => {
    expect(nextStudentSort(null, 'name')).toEqual({ key: 'name', dir: 'asc' });
    expect(nextStudentSort(null, 'lastStudied')).toEqual({ key: 'lastStudied', dir: 'desc' });
    expect(nextStudentSort({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' });
  });

  it('a student I teach opens the page in my first class; anyone else the pop-up', () => {
    expect(myClassFor(rows[0])).toBeNull();
    expect(openStudentTarget(TEACHER_START, rows[0], '')).toEqual({ sheet: true });
    const { page } = openStudentTarget({ ...TEACHER_START, screen: 'school', schoolView: 'students' }, rows[1], '');
    expect(page).toMatchObject({ screen: 'student', classId: 'c2', studentId: 's2', assignmentId: null, from: 'school' });
  });

  it('the search text typed a moment ago goes into the same move (the saved path may be older)', () => {
    const saved = { ...TEACHER_START, screen: 'school', schoolView: 'students', schoolQuery: 'ao' };
    const { page } = openStudentTarget(saved, rows[1], 'aoki');
    expect(page.schoolQuery).toBe('aoki');
    // …and back on the list it is still there, with the view, filter and sort kept.
    const back = schoolListPath({ ...page, schoolClass: 'c2', schoolSort: { key: 'name', dir: 'asc' } });
    expect(back).toMatchObject({ screen: 'school', schoolView: 'students', schoolQuery: 'aoki', schoolClass: 'c2', schoolSort: { key: 'name', dir: 'asc' }, from: null, studentId: null });
  });

  it('1,000 students: right answers, fast enough', () => {
    const many = {
      classes: Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, name: `${i}組`, school_year: 2026, is_mine: i === 0, teachers: [] })),
      students: Array.from({ length: 1000 }, (_, i) => ({
        student_id: `s${i}`, real_name: `生徒 ${String(i).padStart(4, '0')}`,
        last_studied_on: i % 3 ? `2027-01-${String((i % 28) + 1).padStart(2, '0')}` : null, class_ids: [`c${i % 30}`],
      })),
    };
    const start = performance.now();
    const prepared = prepareStudents(many).rows;
    const hits = filterStudents(prepared, '生徒00', 'c0');
    const sorted = sortStudents(filterStudents(prepared, ''), { key: 'lastStudied', dir: 'desc' });
    expect(performance.now() - start).toBeLessThan(1000);
    expect(ids(hits)).toEqual(['s0', 's30', 's60', 's90']);
    expect(sorted).toHaveLength(1000);
    expect(sorted.slice(-334).every((r) => r.last_studied_on === null)).toBe(true);
  });
});
