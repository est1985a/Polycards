-- =====================================================================
-- Polyvo: a made-up test school for the password test accounts (2026-12-27)
-- Run this FIRST, before polyvo-schools-phase3.sql. Safe to run twice.
--
-- Why: from Schools Phase 3 on, every approved teacher sees the names of all students in their
-- school's classes ("学校" → "生徒"). The test teachers test1 and test2 sign in with a password,
-- so they must never be in the real school. This moves them to "Polyvo テスト学校", a school
-- with no domain, and gives them two classes of test students:
--
--   テストクラス1  teacher test1   students test3 (テスト 三郎), test4 (テスト 四郎)
--   テストクラス2  teacher test2   students test4 (テスト 四郎), test5 (テスト 五郎)
--
-- So test1 teaches test3 and test4 but not test5, and test4 is in two classes.
-- test1 becomes the test school's admin, test2 an ordinary teacher.
--
-- What it changes:
--   * creates the school and the two classes (fixed ids, so a second run changes nothing)
--   * moves test1's and test2's one school membership (school_teachers row) to the test school
--   * removes test1's and test2's links to classes of other schools (e.g. Test Class 1).
--     It stops first if that would leave such a class with no approved teacher of its own school.
--   * adds test3, test4 and test5 to the classes with test names and nicknames (test3 …)
-- What it never touches: aiden, amaya, Test Class 1's students, any real account.
--
-- It stops with a message (and changes nothing) if test1 … test5 is missing, if test1 or test2
-- has no teacher profile (public.teachers row), or if test3, test4 or test5 is a teacher.
-- The SELECT at the end shows the result. An undo block is at the very bottom (commented out).
-- =====================================================================

do $$
declare
  v_school uuid := 'f3000000-0000-4000-8000-000000000001';
  v_c1     uuid := 'f3000000-0000-4000-8000-0000000000c1';
  v_c2     uuid := 'f3000000-0000-4000-8000-0000000000c2';
  v_t1 uuid; v_t2 uuid; v_s3 uuid; v_s4 uuid; v_s5 uuid;
  v_who    text;
  v_id     uuid;
  v_bad    text;
begin
  -- 1. The accounts (by email)
  foreach v_who in array array['test1', 'test2', 'test3', 'test4', 'test5'] loop
    select u.id into v_id from auth.users u where lower(u.email) = v_who || '@polycards.test';
    if v_id is null then raise exception 'No account %@polycards.test. Nothing was changed.', v_who; end if;
    case v_who when 'test1' then v_t1 := v_id; when 'test2' then v_t2 := v_id; when 'test3' then v_s3 := v_id;
               when 'test4' then v_s4 := v_id; else v_s5 := v_id; end case;
  end loop;
  if not exists (select 1 from public.teachers t where t.user_id = v_t1)
     or not exists (select 1 from public.teachers t where t.user_id = v_t2) then
    raise exception 'test1 and test2 must both have a teacher profile (public.teachers row). Nothing was changed.';
  end if;
  if exists (select 1 from public.teachers t where t.user_id in (v_s3, v_s4, v_s5))
     or exists (select 1 from public.school_teachers st where st.user_id in (v_s3, v_s4, v_s5) and st.status in ('pending', 'approved')) then
    raise exception 'test3, test4 and test5 must be students, but one of them is a teacher. Nothing was changed.';
  end if;

  -- 2. Guard: every class of another school that test1 / test2 teach must keep an approved
  --    teacher of its own school after they leave it.
  select string_agg(c.name, ', ') into v_bad
  from public.classes c
  where c.school_id <> v_school
    and exists (select 1 from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id in (v_t1, v_t2))
    and not exists (select 1 from public.class_teachers ct
                    where ct.class_id = c.id and ct.teacher_id not in (v_t1, v_t2)
                      and public.user_is_teacher(ct.teacher_id)
                      and public.user_school_id(ct.teacher_id) = c.school_id);
  if v_bad is not null then
    raise exception 'These classes would be left with no teacher: %. Add another teacher to them first. Nothing was changed.', v_bad;
  end if;

  -- 3. The school (no domain, auto-approve off)
  insert into public.schools (id, name, prefecture, school_type, status, auto_approve_domain, decided_at)
  values (v_school, 'Polyvo テスト学校', 'overseas_other', 'other', 'approved', false, now())
  on conflict (id) do update
    set name = excluded.name, prefecture = excluded.prefecture, school_type = excluded.school_type,
        status = 'approved', auto_approve_domain = false;
  delete from public.school_domains d where d.school_id = v_school;

  -- 4. Move test1 (admin) and test2 (teacher). There is at most one pending-or-approved row per person.
  update public.school_teachers st
     set school_id = v_school, role = case when st.user_id = v_t1 then 'admin' else 'teacher' end,
         status = 'approved', decided_at = coalesce(st.decided_at, now())
   where st.user_id in (v_t1, v_t2) and st.status in ('pending', 'approved');
  insert into public.school_teachers (school_id, user_id, role, status, decided_at)
  select v_school, x.id, x.role, 'approved', now()
  from (values (v_t1, 'admin'), (v_t2, 'teacher')) as x(id, role)
  where not exists (select 1 from public.school_teachers st where st.user_id = x.id and st.status in ('pending', 'approved'));

  -- 5. Their links to classes of other schools go (checked in step 2)
  delete from public.class_teachers ct
   using public.classes c
   where c.id = ct.class_id and ct.teacher_id in (v_t1, v_t2) and c.school_id <> v_school;

  -- 6. The two classes, their teachers and students
  insert into public.classes (id, name, school_year, join_code, school_id, created_by)
  values (v_c1, 'テストクラス1', 2026, public.new_join_code(), v_school, v_t1)
  on conflict (id) do nothing;
  insert into public.classes (id, name, school_year, join_code, school_id, created_by)
  values (v_c2, 'テストクラス2', 2026, public.new_join_code(), v_school, v_t2)
  on conflict (id) do nothing;
  insert into public.class_teachers (class_id, teacher_id) values (v_c1, v_t1), (v_c2, v_t2)
  on conflict do nothing;
  insert into public.class_members (class_id, student_id, real_name, student_number, nickname) values
    (v_c1, v_s3, 'テスト 三郎', 1, 'test3'),
    (v_c1, v_s4, 'テスト 四郎', 2, 'test4'),
    (v_c2, v_s4, 'テスト 四郎', 2, 'test4'),
    (v_c2, v_s5, 'テスト 五郎', 3, 'test5')
  on conflict do nothing;
end;
$$;

-- The result: one row per test account, then one row per test class, then Test Class 1
select '1 account' as what, split_part(u.email, '@', 1) as name,
       coalesce((select s.name || ' / ' || st.role from public.school_teachers st join public.schools s on s.id = st.school_id
                 where st.user_id = u.id and st.status = 'approved'), '—') as school_and_role,
       coalesce((select string_agg(c.name, ', ' order by c.name) from public.class_teachers ct join public.classes c on c.id = ct.class_id
                 where ct.teacher_id = u.id), '—') as teaches,
       coalesce((select string_agg(c.name, ', ' order by c.name) from public.class_members m join public.classes c on c.id = m.class_id
                 where m.student_id = u.id), '—') as member_of
from auth.users u
where lower(u.email) in ('test1@polycards.test', 'test2@polycards.test', 'test3@polycards.test', 'test4@polycards.test', 'test5@polycards.test')
union all
select '2 class', c.name, (select s.name from public.schools s where s.id = c.school_id),
       (select string_agg(split_part(u.email, '@', 1), ', ' order by u.email) from public.class_teachers ct join auth.users u on u.id = ct.teacher_id
        where ct.class_id = c.id),
       (select string_agg(m.real_name, ', ' order by m.student_number) from public.class_members m where m.class_id = c.id)
from public.classes c where c.school_id = 'f3000000-0000-4000-8000-000000000001'
union all
select '3 Test Class 1', c.name, (select s.name from public.schools s where s.id = c.school_id),
       (select count(*)::text || ' teacher(s)' from public.class_teachers ct where ct.class_id = c.id
          and public.user_is_teacher(ct.teacher_id) and public.user_school_id(ct.teacher_id) = c.school_id),
       (select count(*)::text || ' student(s)' from public.class_members m where m.class_id = c.id)
from public.classes c where c.name = 'Test Class 1'
order by 1, 2;

-- What you should see:
--   1 account | test1 | Polyvo テスト学校 / admin   | テストクラス1 | —
--   1 account | test2 | Polyvo テスト学校 / teacher | テストクラス2 | —
--   1 account | test3 | —                          | —             | テストクラス1
--   1 account | test4 | —                          | —             | テストクラス1, テストクラス2
--   1 account | test5 | —                          | —             | テストクラス2
--   2 class   | テストクラス1 | Polyvo テスト学校 | test1 | テスト 三郎, テスト 四郎
--   2 class   | テストクラス2 | Polyvo テスト学校 | test2 | テスト 四郎, テスト 五郎
--   3 Test Class 1 | Test Class 1 | (its school) | 1 teacher(s) or more | (its students)

-- =====================================================================
-- UNDO (only if you need to go back): select the lines below and remove the "-- " at the start.
-- It moves test1 and test2 back to Ryukoku as ordinary teachers, links them to Test Class 1
-- again, and deletes the two test classes and the test school.
-- =====================================================================
-- update public.school_teachers st set school_id = 'f0000000-0000-4000-8000-000000000001', role = 'teacher'
--   from auth.users u where u.id = st.user_id and lower(u.email) in ('test1@polycards.test', 'test2@polycards.test')
--   and st.status = 'approved';
-- insert into public.class_teachers (class_id, teacher_id)
--   select c.id, u.id from public.classes c, auth.users u
--   where c.name = 'Test Class 1' and lower(u.email) in ('test1@polycards.test', 'test2@polycards.test')
--   on conflict do nothing;
-- delete from public.classes where id in ('f3000000-0000-4000-8000-0000000000c1', 'f3000000-0000-4000-8000-0000000000c2');
-- delete from public.schools where id = 'f3000000-0000-4000-8000-000000000001';
