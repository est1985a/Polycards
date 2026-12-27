-- =====================================================================
-- Polycards: check that a TEACHER only reaches students in their own classes (2026-10-30)
-- Run AFTER polycards-teacher-phase2.sql (and polycards-teacher-phase3.sql, polycards-class-tab.sql, polycards-teacher-phase4.sql, polycards-teacher-followups.sql, polycards-class-leave-and-join-limit.sql, polyvo-schools-phase3.sql). Read-only: every check that could write
-- something is undone straight away, so nothing in the database changes.
--
-- 1. Put a teacher's username (or full email) on the line marked  <-- TEACHER
--    (an account in public.teachers that teaches at least one class, e.g. test1).
-- 2. Run the whole file. The result is one row per check: PASS or FAIL.
--    Every row should say PASS.
--
-- It picks one class the teacher teaches (not archived) and one "outsider": an account that
-- is in none of the teacher's classes. Then, pretending to be the teacher,
-- it tries to read and award the outsider.
-- =====================================================================

do $$
declare
  v_who      text := 'test1';   -- <-- TEACHER
  v_teacher  uuid;
  v_class    uuid;   -- a class the teacher teaches
  v_other    uuid;   -- a class the teacher does NOT teach (or a made-up id)
  v_outsider uuid;   -- an account in none of the teacher's classes
  v_assign   uuid;   -- Phase 4: an assignment of a class the teacher does NOT teach (if any)
  v_assign_expect text;
  v_other_teacher uuid; -- follow-ups: a teacher of v_other (else the outsider)
  v_co       uuid[];   -- follow-ups: the other teachers of v_class
  v_t        uuid;
  v_stranger uuid;   -- schools: an account in no class of the teacher's school and not a teacher there
  v_school_classes uuid[];  -- Schools Phase 3: the current classes of the teacher's school
  v_my_classes text;        -- Schools Phase 3: teacher_classes(false), in its order
  v_out      text := '';
  v_n        int;
  v_check    record;
begin
  select u.id into v_teacher from auth.users u
  where lower(u.raw_user_meta_data->>'username') = lower(v_who) or lower(u.email) = lower(v_who);
  if v_teacher is null then raise exception 'No account found for "%"', v_who; end if;
  if not public.user_is_teacher(v_teacher) then
    raise exception '"%" is not an approved teacher of a school. Use a teacher account for this check.', v_who;
  end if;
  -- Schools (polyvo-schools-phase1.sql): someone the teacher's school doesn't know; else a made-up id
  select u.id into v_stranger from auth.users u
  where not public.student_in_school(u.id, public.user_school_id(v_teacher))
    and public.user_school_id(u.id) is distinct from public.user_school_id(v_teacher)
  limit 1;
  v_stranger := coalesce(v_stranger, gen_random_uuid());
  select ct.class_id into v_class from public.class_teachers ct
  join public.classes c on c.id = ct.class_id
  where ct.teacher_id = v_teacher and not c.archived and c.school_id = public.user_school_id(v_teacher)
  order by c.school_year desc, c.name, c.id limit 1;
  if v_class is null then raise exception '"%" teaches no class that is not archived. Create one first.', v_who; end if;
  select c.id into v_other from public.classes c
  where not exists (select 1 from public.class_teachers ct where ct.class_id = c.id and ct.teacher_id = v_teacher)
  limit 1;
  v_other := coalesce(v_other, gen_random_uuid());
  select u.id into v_outsider from auth.users u
  where u.id <> v_teacher
    and not exists (select 1 from public.class_teachers ct where ct.class_id = v_class and ct.teacher_id = u.id)
    and not exists (select 1 from public.class_members m
                    join public.class_teachers ct on ct.class_id = m.class_id
                    where m.student_id = u.id and ct.teacher_id = v_teacher)
  limit 1;
  if v_outsider is null then raise exception 'Every account is in one of "%"''s classes; no outsider to test with.', v_who; end if;

  -- Phase 4: an assignment in a class the teacher doesn't teach; with none yet, a made-up id
  select ca.id into v_assign from public.class_assignments ca
  where not exists (select 1 from public.class_teachers ct where ct.class_id = ca.class_id and ct.teacher_id = v_teacher)
  limit 1;
  v_assign_expect := case when v_assign is null then 'assignment_not_found' else 'not_class_teacher' end;
  v_assign := coalesce(v_assign, gen_random_uuid());

  -- Follow-ups (remove_co_teacher): looked up before switching to the teacher
  select ct.teacher_id into v_other_teacher from public.class_teachers ct where ct.class_id = v_other limit 1;
  v_other_teacher := coalesce(v_other_teacher, v_outsider);
  select coalesce(array_agg(ct.teacher_id), '{}') into v_co from public.class_teachers ct
  where ct.class_id = v_class and ct.teacher_id <> v_teacher;

  -- Schools Phase 3: looked up before switching to the teacher
  select coalesce(array_agg(c.id), '{}') into v_school_classes from public.classes c
  where c.school_id = public.user_school_id(v_teacher) and not c.archived;

  -- From here on: signed in as the teacher
  perform set_config('request.jwt.claims', json_build_object('sub', v_teacher, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(t.id::text, ',' order by t.o) into v_my_classes
  from public.teacher_classes(false) with ordinality t(id, name, school_year, join_code, archived, student_count, created_at, o);

  for v_check in
    select * from (values
      ('student_detail: outsider in my class',     format('select public.student_detail(%L, %L)', v_class, v_outsider),                             'not_member'),
      ('award_tickets: outsider in my class',      format('select public.award_tickets(%L, array[%L]::uuid[], 1, null)', v_class, v_outsider),     'not_member'),
      ('student_detail: class I don''t teach',     format('select public.student_detail(%L, %L)', v_other, v_outsider),                             'not_class_teacher'),
      ('award_tickets: class I don''t teach',      format('select public.award_tickets(%L, array[%L]::uuid[], 1, null)', v_other, v_outsider),     'not_class_teacher'),
      ('class_awards: class I don''t teach',       format('select * from public.class_awards(%L)', v_other),                                        'not_class_teacher'),
      ('class_detail: class I don''t teach',       format('select public.class_detail(%L)', v_other),                                               'not_class_teacher'),
      ('class_leavers: class I don''t teach',      format('select * from public.class_leavers(%L)', v_other),                                       'not_class_teacher'),
      ('class_invites: class I don''t teach',      format('select count(*) from public.class_invites(%L)', v_other),                                'not_class_teacher'),
      ('class_invite_quota: class I don''t teach', format('select public.class_invite_quota(%L)', v_other),                                         'not_class_teacher'),
      ('add_roster_entries (invite): class I don''t teach', format('select public.add_roster_entries(%L, %L::jsonb, true)', v_other, '[{"real_name":"X","email":"x@zz-free-check.example"}]'), 'not_class_teacher'),
      ('class_overview: class I don''t teach',     format('select * from public.class_overview(%L)', v_other),                                      'not_class_teacher'),
      ('class_trouble_words: class I don''t teach', format('select * from public.class_trouble_words(%L)', v_other),                                'not_class_teacher'),
      ('student_honesty: outsider in my class',    format('select public.student_honesty(%L, %L)', v_class, v_outsider),                            'not_member'),
      ('student_honesty: class I don''t teach',    format('select public.student_honesty(%L, %L)', v_other, v_outsider),                            'not_class_teacher'),
      ('set_member_nickname: class I don''t teach', format('select public.set_member_nickname(%L, %L, %L)', v_other, v_outsider, 'X'),            'not_class_teacher'),
      ('set_member_nickname: outsider in my class', format('select public.set_member_nickname(%L, %L, %L)', v_class, v_outsider, 'X'),            'not_member'),
      ('set_class_leaderboard: class I don''t teach', format('select public.set_class_leaderboard(%L, false)', v_other),                           'not_class_teacher'),
      ('class_leaderboard: class I don''t teach',  format('select public.class_leaderboard(%L)', v_other),                                          'not_member'),
      ('assignments_for_class: class I don''t teach', format('select * from public.assignments_for_class(%L)', v_other),                  'not_class_teacher'),
      ('create_assignment: class I don''t teach', format('select public.create_assignment(%L, gen_random_uuid())', v_other),              'not_class_teacher'),
      ('update_assignment: another class''s (' || v_assign_expect || ')', format('select public.update_assignment(%L, null, %L)', v_assign, 'X'), v_assign_expect),
      ('delete_assignment: another class''s (' || v_assign_expect || ')', format('select public.delete_assignment(%L)', v_assign),        v_assign_expect),
      ('my_class_assignments: a class I teach but am not in', format('select * from public.my_class_assignments(%L)', v_class),          'not_member'),
      ('read class_assignments table',             'select count(*) from public.class_assignments',                                  'permission denied'),
      ('award_tickets: 11 tickets',                format('select public.award_tickets(%L, array[%L]::uuid[], 11, null)', v_class, v_outsider),    'bad_amount'),
      ('change a student''s cards directly',       format('update public.user_cards set level = 7 where user_id = %L', v_outsider),                 'no_error'),
      ('read teachers table',                      'select count(*) from public.teachers',                                                          'permission denied'),
      ('remove_co_teacher: class I don''t teach',  format('select public.remove_co_teacher(%L, %L)', v_other, v_other_teacher),                     'not_class_teacher'),
      ('remove_co_teacher: outsider in my class',  format('select public.remove_co_teacher(%L, %L)', v_class, v_outsider),                          'teacher_not_in_class'),
      -- Schools (polyvo-schools-phase1.sql; check-schools.sql has the full cross-school checks)
      ('add_student_to_class: someone my school doesn''t know', format('select public.add_student_to_class(%L, %L, %L)', v_class, v_stranger, 'X'), 'student_not_in_school'),
      ('add_co_teacher: someone who isn''t a teacher of my school', format('select public.add_co_teacher(%L, %L)', v_class, v_stranger),         'target_not_teacher'),
      ('search_users: never returns an email',     'select 1 from public.search_users(''te'', false) where email is not null',                       'no_error'),
      ('search_users (teachers): never returns an email', 'select 1 from public.search_users(''te'', true) where email is not null',                'no_error'),
      ('search_users: finds nobody outside my school', format('select 1 from public.search_users(''te'', false) where id = %L', v_stranger),      'no_error'),
      ('read schools table',                       'select count(*) from public.schools',                                                            'permission denied'),
      ('read school_teachers table',               'select count(*) from public.school_teachers',                                                    'permission denied'),
      ('admin_schools (a teacher is not a platform admin)', 'select public.admin_schools()',                                                       'not_platform_admin'),
      -- Schools Phase 3 (check-schools-phase3.sql has the full checks)
      ('teacher_home: my classes, in the order of teacher_classes(false)', format(
        'select 1 where (select string_agg(c->>''class_id'', '','' order by o) from jsonb_array_elements(public.teacher_home()) with ordinality x(c, o)) is distinct from %L',
        v_my_classes),                                                                                                                              'no_error'),
      ('school_students: only current classes of my school', format(
        'select 1 from jsonb_array_elements(public.school_students()->''classes'') c where (c->>''id'')::uuid <> all (%L::uuid[])', v_school_classes), 'no_error'),
      ('school_students: a student''s classes are only those classes', format(
        'select 1 from jsonb_array_elements(public.school_students()->''students'') s, jsonb_array_elements_text(s->''class_ids'') i where i::uuid <> all (%L::uuid[])', v_school_classes), 'no_error'),
      ('school_students: nobody my school doesn''t know', format(
        'select 1 from jsonb_array_elements(public.school_students()->''students'') s where s->>''student_id'' = %L', v_stranger),            'no_error'),
      ('school_students: no @ (never an email)',  'select 1 where position(''@'' in public.school_students()::text) > 0',                              'no_error'),
      ('teacher_home: no @',                       'select 1 where position(''@'' in public.teacher_home()::text) > 0',                                 'no_error')
    ) as c(label, stmt, expected)
  loop
    begin
      if v_check.expected = 'no_error' then
        -- RLS on user_cards: an update of someone else's rows touches 0 rows (no error)
        execute v_check.stmt;
        get diagnostics v_n = row_count;
        raise exception 'rows=%', v_n;
      end if;
      execute v_check.stmt;
      raise exception 'no_error';
    exception when others then
      if v_check.expected = 'no_error' then
        v_out := v_out || (case when sqlerrm = 'rows=0' or position('permission denied' in sqlerrm) > 0 then 'PASS  ' else 'FAIL  ' end) || v_check.label || ' (' || sqlerrm || ')' || E'\n';
      elsif sqlerrm = 'no_error' then
        v_out := v_out || 'FAIL  ' || v_check.label || ': it was allowed' || E'\n';
      elsif position(v_check.expected in sqlerrm) > 0 then
        v_out := v_out || 'PASS  ' || v_check.label || ' (' || sqlerrm || ')' || E'\n';
      else
        v_out := v_out || 'FAIL  ' || v_check.label || ': unexpected error: ' || sqlerrm || E'\n';
      end if;
    end;
  end loop;

  -- remove_co_teacher: remove every other teacher of my class, then myself -> last_teacher.
  -- The block always ends with an error, so every removal here is undone.
  begin
    foreach v_t in array v_co loop
      perform public.remove_co_teacher(v_class, v_t);
    end loop;
    perform public.remove_co_teacher(v_class, v_teacher);
    raise exception 'no_error';
  exception when others then
    v_out := v_out || (case when position('last_teacher' in sqlerrm) > 0 then 'PASS  ' else 'FAIL  ' end)
          || 'remove_co_teacher: the last teacher (' || cardinality(v_co) || ' co-teacher(s) removed first, then undone) ('
          || sqlerrm || ')' || E'\n';
  end;

  -- Reads: nothing about the outsider
  select count(*) into v_n from public.class_members m where m.student_id = v_outsider;
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  outsider''s class memberships visible: ' || v_n || E'\n';
  select count(*) into v_n from public.ticket_awards a where a.student_id = v_outsider;
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  outsider''s awards visible: ' || v_n || E'\n';
  select count(*) into v_n from public.user_study_daily d where d.user_id = v_outsider;
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  outsider''s study days visible: ' || v_n || E'\n';
  select count(*) into v_n from public.answer_log a where a.user_id = v_outsider;
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  outsider''s answers visible: ' || v_n || E'\n';

  reset role;
  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
