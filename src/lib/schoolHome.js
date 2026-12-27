// Schools Phase 3: the summary under each class card in 先生 → クラス. Pure functions.
// Data comes from teacher_home() (supabase/polyvo-schools-phase3.sql), one item per current class:
//   { class_id, students, active, honesty: [counts per student], assignments: [{ id, due_date, students }] }
// The database only counts. Every rule (the honesty flag, 完了) lives in the app's existing helpers,
// so the card always agrees with 一覧 and 課題 inside the class.
import { honestyView } from './honesty';
import { assignmentSummary, dueInfo } from './assignments';

// item → null (no summary: nothing loaded for this class, or no students) or
// { active, total, flags, assignment: { dueDate, key, done, total } | null, more }.
//   active: students with a review in the last 7 Japan days (the same rule as 一覧's 7日間).
//   flags: students honestyView() flags.
//   assignment: the earliest-due one someone hasn't finished (assignments where everyone is 完了 are
//   left out); more: how many others are left. key: dueInfo()'s 'today' | 'soon' | 'later' | 'overdue'.
// now: a time in ms (Japan dates).
export function classCardSummary(item, now) {
  const total = Number(item?.students) || 0;
  if (!item || total === 0) return null;
  const flags = (item.honesty || []).filter((c) => honestyView(c).flagged).length;
  const open = (item.assignments || [])
    .filter((a) => a?.due_date)
    .map((a, i) => ({ a, i, ...assignmentSummary(a.students) }))
    .filter((x) => x.done < x.total)
    .sort((x, y) => (x.a.due_date === y.a.due_date ? x.i - y.i : x.a.due_date < y.a.due_date ? -1 : 1));
  const first = open[0];
  return {
    active: Math.min(Number(item.active) || 0, total),
    total,
    flags,
    assignment: first ? { dueDate: first.a.due_date, key: dueInfo(first.a.due_date, now).key, done: first.done, total: first.total } : null,
    more: Math.max(open.length - 1, 0),
  };
}
