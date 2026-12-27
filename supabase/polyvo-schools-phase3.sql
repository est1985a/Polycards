-- =====================================================================
-- Polyvo: Schools Phase 3 — class-card summary + the school's student list (2026-12-27)
-- Run AFTER polyvo-test-school.sql (and after polyvo-schools-phase1.sql, phase2-invites,
-- polycards-teacher-phase3.sql and phase4). Safe to run twice. It can be run before the app
-- code: it only adds two new functions and changes no existing function, table, policy or grant.
-- Then run check-schools-phase3.sql: every row should say PASS.
--
-- teacher_home()      For the 先生 → クラス cards: per class I teach (current classes of my school,
--                     the same classes as teacher_classes(false)): how many students, how many
--                     studied in the last 7 Japan days, each student's honesty counts and the
--                     progress of assignments due from 7 days ago to 7 days ahead. Anonymous: no
--                     student ids or names. The app decides the flags (src/lib/honesty.js), so no
--                     thresholds live here.
-- school_students()   For 先生 → 学校 → 生徒: every student in a current class of my school, with
--                     their real name, their classes there and the Japan date they last studied.
--                     Never an email, account name, 出席番号, nickname or study numbers. Teacher
--                     names are never allowed to fall back to an email address.
--
-- Both: signed-in teachers only (not_signed_in, then not_teacher), the school comes only from
-- my_school_id() (never a parameter), and the answer is one jsonb value, so the API's row limit
-- can't cut a big school short. The school-wide view comes ONLY through school_students(): the
-- class_members / classes policies are unchanged.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. teacher_home
--    [{ class_id, students, active,
--       honesty: [ <honesty_counts_for() per member> ],
--       assignments: [{ id, due_date, students: [{ added, owned, learned, total }] }] }]
-- ---------------------------------------------------------------------
create or replace function public.teacher_home(p_days integer default 7, p_due_days integer default 7,
                                               p_fast_ms integer default 1000, p_honesty_days integer default 30)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_school uuid;
  v_from   date;
  v_today  date := (now() at time zone 'Asia/Tokyo')::date;
  v_due    integer := least(greatest(coalesce(p_due_days, 7), 0), 60);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  v_school := public.my_school_id();
  v_from := public.jst_period_start(p_days);   -- the same 7 days as 一覧 (class_overview)

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'class_id', c.id,
             'students', (select count(*)::int from public.class_members m where m.class_id = c.id),
             'active',   (select count(*)::int from public.class_members m
                          where m.class_id = c.id
                            and exists (select 1 from public.user_study_daily d
                                        where d.user_id = m.student_id and d.day >= v_from and d.reviews > 0)),
             'honesty',  coalesce((select jsonb_agg(public.honesty_counts_for(m.student_id, p_honesty_days, p_fast_ms))
                                   from public.class_members m where m.class_id = c.id), '[]'::jsonb),
             'assignments',
               case when exists (select 1 from public.class_assignments ca
                                 where ca.class_id = c.id
                                   and ca.due_date between v_today - v_due and v_today + v_due)
               then (
                 -- assignment_progress_for() once per class: it returns every assignment of the class
                 with p as materialized (select * from public.assignment_progress_for(c.id))
                 select coalesce(jsonb_agg(jsonb_build_object(
                          'id', ca.id, 'due_date', ca.due_date,
                          'students', coalesce((select jsonb_agg(jsonb_build_object(
                                                  'added', p.added, 'owned', p.owned, 'learned', p.learned, 'total', p.total))
                                                from p where p.assignment_id = ca.id), '[]'::jsonb))
                        order by ca.due_date, ca.created_at), '[]'::jsonb)
                 from public.class_assignments ca
                 where ca.class_id = c.id
                   and ca.due_date between v_today - v_due and v_today + v_due)
               else '[]'::jsonb end)
           order by c.school_year desc, c.name)
    from public.classes c
    join public.class_teachers ct on ct.class_id = c.id and ct.teacher_id = auth.uid()
    where not c.archived
      and c.school_id = v_school), '[]'::jsonb);
end;
$$;

revoke execute on function public.teacher_home(integer, integer, integer, integer) from public, anon;
grant execute on function public.teacher_home(integer, integer, integer, integer) to authenticated;

-- ---------------------------------------------------------------------
-- 2. school_students
--    { classes:  [{ id, name, school_year, is_mine, teachers: [text] }],
--      students: [{ student_id, real_name, last_studied_on, class_ids: [uuid] }] }
-- ---------------------------------------------------------------------
create or replace function public.school_students()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_school uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  v_school := public.my_school_id();

  return (
    with cls as (   -- current classes of my school, in the order of the class list
      select c.id, c.name, c.school_year,
             row_number() over (order by c.school_year desc, c.name, c.id) as pos,
             exists (select 1 from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id = auth.uid()) as is_mine
      from public.classes c
      where c.school_id = v_school and not c.archived
    ),
    tch as (        -- the class's teachers who are approved teachers of this school now
      select ct.class_id, n.name
      from cls
      join public.class_teachers ct on ct.class_id = cls.id
      join public.teachers t on t.user_id = ct.teacher_id
      join auth.users u on u.id = ct.teacher_id
      -- Never teacher_name() / user_display_name(): they can fall back to the email address.
      -- Display name, else username / Google name + 先生, else the teacher is left out.
      -- Anything that looks like an email address (contains @) counts as missing.
      cross join lateral (
        select coalesce(
                 (select d from (select nullif(btrim(t.display_name), '') as d) x where position('@' in d) = 0),
                 (select btrim(a.v) || '先生'
                  from unnest(array[u.raw_user_meta_data->>'username', u.raw_user_meta_data->>'full_name',
                                    u.raw_user_meta_data->>'name']) with ordinality as a(v, i)
                  where nullif(btrim(a.v), '') is not null and position('@' in a.v) = 0
                  order by a.i limit 1)) as name
      ) n
      where public.user_is_teacher(ct.teacher_id)
        and public.user_school_id(ct.teacher_id) = v_school
        and n.name is not null
    ),
    mem as (
      select m.student_id, m.real_name, m.student_number, m.joined_at, cls.id as class_id, cls.pos
      from cls join public.class_members m on m.class_id = cls.id
    ),
    st as (         -- one row per student
      select x.student_id,
             (array_agg(x.real_name order by x.joined_at desc, x.pos))[1] as real_name,   -- the most recently joined class
             array_agg(x.class_id order by x.pos) as class_ids,
             min(x.pos) as first_pos,
             (array_agg(x.student_number order by x.pos))[1] as first_number              -- for the order only, never returned
      from mem x
      group by x.student_id
    )
    select jsonb_build_object(
      'classes', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'id', cls.id, 'name', cls.name, 'school_year', cls.school_year, 'is_mine', cls.is_mine,
                 'teachers', coalesce((select jsonb_agg(t.name order by t.name) from tch t where t.class_id = cls.id), '[]'::jsonb))
               order by cls.pos)
        from cls), '[]'::jsonb),
      'students', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'student_id', st.student_id,
                 'real_name', st.real_name,
                 'last_studied_on', ((select max(a.answered_at) from public.answer_log a where a.user_id = st.student_id)
                                     at time zone 'Asia/Tokyo')::date,
                 'class_ids', to_jsonb(st.class_ids))
               order by st.first_pos, st.first_number nulls last, st.real_name, st.student_id)
        from st), '[]'::jsonb))
  );
end;
$$;

revoke execute on function public.school_students() from public, anon;
grant execute on function public.school_students() to authenticated;
