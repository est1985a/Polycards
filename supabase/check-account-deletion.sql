-- =====================================================================
-- Polyvo: check account deletion (2026-12-05)
-- Run AFTER polyvo-account-deletion.sql. Changes nothing: everything it makes (a throwaway school,
-- two classes, accounts zz-del-…, a word, roster rows, a card report) is rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
--
-- What it builds (all throwaway, all rolled back):
--   school Z (domain zz-del-check.example), teacher T (approved), classes cR and cI.
--   Student S (Google account): in cR through a claimed ROSTER row, in cI through an ACCEPTED
--   INVITE row, one card, one card report with a screenshot path.
--   Accounts that must be refused: T (teachers + approved school_teachers), P (pending
--   school_teachers only), A (platform_admins only).
--   Accounts that may delete themselves: R (removed school_teachers row), D (declined), X (nothing).
-- =====================================================================

do $$
declare
  v_out text := '';
  v_school uuid := 'f3000000-0000-4000-8000-00000000000a';
  v_T uuid := gen_random_uuid(); v_P uuid := gen_random_uuid(); v_A uuid := gen_random_uuid();
  v_R uuid := gen_random_uuid(); v_D uuid := gen_random_uuid(); v_X uuid := gen_random_uuid();
  v_S uuid := gen_random_uuid();
  v_cR uuid; v_cI uuid; v_word uuid; v_roster uuid; v_invite uuid;
  v_acc record;
  v_e public.class_roster_entries;
  v_n int;
  v_txt text;
begin
  begin   -- everything in here is rolled back at the end

    -- Helpers (temporary, rolled back): run a statement as a role (authenticated as an account, or
    -- service_role) → 'ok:<first column>' or 'err:<message>'; compare → one PASS / FAIL line.
    create function pg_temp.zz_as(p_role text, p_who uuid, p_stmt text) returns text language plpgsql as $f$
    declare v text;
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', p_who, 'role', p_role)::text, true);
      execute format('set local role %I', p_role);
      execute p_stmt into v;
      reset role;
      return 'ok:' || coalesce(v, '');
    exception when others then
      return 'err:' || sqlerrm;
    end $f$;
    create function pg_temp.zz_ck(p_label text, p_got text, p_expect text) returns text language sql as $f$
      select case when (p_expect like 'err:%' and p_got like 'err:%' and position(substr(p_expect, 5) in p_got) > 0)
                    or (p_expect not like 'err:%' and p_got = p_expect)
             then 'PASS  ' || p_label
             else 'FAIL  ' || p_label || ' (got ' || coalesce(p_got, 'null') || ', expected ' || p_expect || ')' end || E'\n'
    $f$;

    -- Accounts (Google ones: a confirmed email + a google identity, like a real sign-in)
    for v_acc in select * from (values
        (v_T, 'zz-del-t@zz-del-check.example'), (v_P, 'zz-del-p@zz-del-check.example'),
        (v_A, 'zz-del-a@zz-del-check.example'), (v_R, 'zz-del-r@zz-del-check.example'),
        (v_D, 'zz-del-d@zz-del-check.example'), (v_X, 'zz-del-x@zz-del-check.example'),
        (v_S, 'zz-del-s@zz-del-check.example')) a(id, email)
    loop
      insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      values (v_acc.id, 'authenticated', 'authenticated', v_acc.email, now(),
              jsonb_build_object('full_name', 'zzdel ' || split_part(v_acc.email, '@', 1)));
      insert into auth.identities (provider_id, user_id, identity_data, provider)
      values (v_acc.id::text, v_acc.id, jsonb_build_object('sub', v_acc.id::text, 'email', v_acc.email), 'google');
    end loop;

    insert into public.schools (id, name, prefecture, school_type, status)
    values (v_school, 'ZZ削除チェック学園', 'saga', 'jhs_hs', 'approved');
    insert into public.school_domains (domain, school_id) values ('zz-del-check.example', v_school);
    insert into public.teachers (user_id, display_name) values (v_T, 'ZZ削除先生');
    insert into public.school_teachers (school_id, user_id, role, status) values
      (v_school, v_T, 'admin', 'approved'), (v_school, v_P, 'teacher', 'pending'),
      (v_school, v_R, 'teacher', 'removed'), (v_school, v_D, 'teacher', 'declined');
    insert into public.platform_admins (user_id) values (v_A);
    insert into public.classes (name, school_year, join_code, school_id) values ('zz del R', 2026, public.new_join_code(), v_school) returning id into v_cR;
    insert into public.classes (name, school_year, join_code, school_id) values ('zz del I', 2026, public.new_join_code(), v_school) returning id into v_cI;
    insert into public.class_teachers (class_id, teacher_id) values (v_cR, v_T), (v_cI, v_T);

    -- S: a claimed roster row in cR, an accepted invite in cI (the states the app makes)
    insert into public.class_members (class_id, student_id, real_name, student_number) values
      (v_cR, v_S, 'Del Student', 3), (v_cI, v_S, 'Del Student', 3);
    insert into public.class_roster_entries (class_id, email, real_name, student_number, created_by, claimed_by, claimed_at)
    values (v_cR, 'zz-del-s@zz-del-check.example', 'Del Student', 3, v_T, v_S, now()) returning id into v_roster;
    insert into public.class_roster_entries (class_id, email, real_name, student_number, created_by, claimed_by, claimed_at,
                                             kind, invite_status, expires_at)
    values (v_cI, 'zz-del-s@zz-del-check.example', 'Del Student', 3, v_T, v_S, now(),
            'invite', 'accepted', now() - interval '1 day') returning id into v_invite;

    -- S: a card and a card report with a screenshot
    insert into public.words (english, japanese) values ('zzdelword', 'ぜっとでる') returning id into v_word;
    insert into public.user_cards (user_id, word_id, direction, level) values (v_S, v_word, 'en2jp', 0);
    insert into public.card_reports (user_id, word_id, source, reason, screenshot_path)
    values (v_S, v_word, 'word_list', 'other', v_S::text || '/zz-report.jpg');

    -- ---- Students can't call anything ----
    v_out := v_out || pg_temp.zz_ck('a student can''t call account_deletion_prepare',
      pg_temp.zz_as('authenticated', v_S, format('select public.account_deletion_prepare(%L)::text', v_S)), 'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('a student can''t call account_deletion_log',
      pg_temp.zz_as('authenticated', v_S, 'select public.account_deletion_log(false, ''app'')::text'), 'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('a student can''t call account_roster_reset',
      pg_temp.zz_as('authenticated', v_S, format('select public.account_roster_reset(%L)::text', v_S)), 'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('a student can''t read account_deletions',
      pg_temp.zz_as('authenticated', v_S, 'select count(*)::text from public.account_deletions'), 'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('a student can''t write account_deletions',
      pg_temp.zz_as('authenticated', v_S, 'insert into public.account_deletions (was_student_in_class, source) values (false, ''app'') returning ''x'''),
      'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('anon can''t call account_deletion_prepare',
      pg_temp.zz_as('anon', null, format('select public.account_deletion_prepare(%L)::text', v_S)), 'err:permission denied');

    -- ---- Teachers and admins are refused; former / declined ones are not ----
    v_out := v_out || pg_temp.zz_ck('prepare refuses a teacher',
      pg_temp.zz_as('service_role', null, format('select public.account_deletion_prepare(%L)::text', v_T)), 'err:teacher_account');
    v_out := v_out || pg_temp.zz_ck('prepare refuses a pending school_teachers request',
      pg_temp.zz_as('service_role', null, format('select public.account_deletion_prepare(%L)::text', v_P)), 'err:teacher_account');
    v_out := v_out || pg_temp.zz_ck('prepare refuses a platform admin',
      pg_temp.zz_as('service_role', null, format('select public.account_deletion_prepare(%L)::text', v_A)), 'err:teacher_account');
    v_out := v_out || pg_temp.zz_ck('prepare allows a removed teacher (school_teachers status removed)',
      pg_temp.zz_as('service_role', null, format('select (public.account_deletion_prepare(%L)->>''in_class'')', v_R)), 'ok:false');
    v_out := v_out || pg_temp.zz_ck('prepare allows a declined request',
      pg_temp.zz_as('service_role', null, format('select (public.account_deletion_prepare(%L)->>''in_class'')', v_D)), 'ok:false');
    v_out := v_out || pg_temp.zz_ck('prepare: an account with nothing → no screenshots, not in a class',
      pg_temp.zz_as('service_role', null, format('select public.account_deletion_prepare(%L)::text', v_X)),
      'ok:{"in_class": false, "screenshots": []}');

    -- ---- The student ----
    v_out := v_out || pg_temp.zz_ck('prepare (student): the screenshot path and in_class',
      pg_temp.zz_as('service_role', null, format('select public.account_deletion_prepare(%L)::text', v_S)),
      'ok:' || jsonb_build_object('in_class', true, 'screenshots', jsonb_build_array(v_S::text || '/zz-report.jpg'))::text);
    select count(*) into v_n from public.class_roster_entries where id in (v_roster, v_invite) and claimed_by = v_S;
    v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end) || '  prepare changes nothing (both roster rows still claimed)' || E'\n';

    -- Delete the auth user (what auth.admin.deleteUser does): the trigger resets the roster rows.
    begin
      delete from auth.users where id = v_S;
      v_txt := 'ok';
    exception when others then v_txt := sqlerrm;
    end;
    v_out := v_out || pg_temp.zz_ck('deleting the student''s auth user works (no constraint error)', v_txt, 'ok');

    select * into v_e from public.class_roster_entries where id = v_roster;
    v_out := v_out || (case when v_e.id is not null and v_e.kind = 'roster' and v_e.claimed_by is null and v_e.claimed_at is null
                                 and v_e.real_name = 'Del Student' and v_e.student_number = 3
                            then 'PASS' else 'FAIL' end)
      || '  roster row kept, back to not signed in (claimed_by / claimed_at null, name and number kept)' || E'\n';
    select count(*) into v_n from public.class_roster_entries e
     where e.class_id = v_cR and e.kind = 'roster' and e.claimed_at is null;
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  the teacher sees it as 未ログイン again' || E'\n';

    select * into v_e from public.class_roster_entries where id = v_invite;
    v_out := v_out || (case when v_e.id is not null and v_e.kind = 'invite' and v_e.invite_status = 'pending'
                                 and v_e.claimed_by is null and v_e.claimed_at is null and v_e.declined_at is null
                                 and v_e.expires_at > now() + interval '29 days'
                            then 'PASS' else 'FAIL' end)
      || '  accepted invite back to pending with a fresh end date (invite_days from now)' || E'\n';
    select count(*) into v_n from public.class_invite_log l where l.entry_id = v_invite;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  the reset uses none of the daily invite limit' || E'\n';

    select count(*) into v_n from public.class_members where student_id = v_S;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  class_members rows gone' || E'\n';
    select count(*) into v_n from public.user_cards where user_id = v_S;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  user_cards rows gone' || E'\n';
    select count(*) into v_n from public.card_reports where user_id = v_S;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  card_reports rows gone' || E'\n';

    -- A teacher's roster rows are untouched by someone else's delete; a teacher account delete (by
    -- hand) also works.
    begin
      delete from auth.users where id = v_X;
      v_txt := 'ok';
    exception when others then v_txt := sqlerrm;
    end;
    v_out := v_out || pg_temp.zz_ck('deleting an account with no roster rows works', v_txt, 'ok');

    -- ---- The log ----
    select count(*) into v_n from public.account_deletions;
    v_out := v_out || pg_temp.zz_ck('the service role writes one log row',
      pg_temp.zz_as('service_role', null, 'select public.account_deletion_log(true, ''app'')::text'), 'ok:');
    v_out := v_out || (case when (select count(*) from public.account_deletions) = v_n + 1 then 'PASS' else 'FAIL' end)
      || '  account_deletions has the new row' || E'\n';
    v_out := v_out || pg_temp.zz_ck('the log refuses an unknown source',
      pg_temp.zz_as('service_role', null, 'select public.account_deletion_log(true, ''x'')::text'), 'err:bad_source');

    raise exception 'polycards_check_done';
  exception when others then
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- After the rollback: how things are set up.
  v_out := v_out || (case when exists (select 1 from pg_trigger
                                       where tgrelid = 'auth.users'::regclass and tgname = 'auth_users_roster_reset' and not tgisinternal)
                          then 'PASS' else 'FAIL' end) || '  the trigger auth_users_roster_reset is on auth.users' || E'\n';
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('account_deletion_prepare', 'account_deletion_log', 'account_roster_reset', 'auth_user_roster_reset')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'));
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  no function is open to anon / authenticated (%s open)', v_n) || E'\n';
  v_out := v_out || (case when has_function_privilege('service_role', 'public.account_deletion_prepare(uuid)', 'execute')
                           and has_function_privilege('service_role', 'public.account_deletion_log(boolean, text)', 'execute')
                          then 'PASS' else 'FAIL' end) || '  the service role can call prepare and log' || E'\n';
  v_out := v_out || (case when (select relrowsecurity from pg_class where oid = 'public.account_deletions'::regclass)
                           and not has_table_privilege('authenticated', 'public.account_deletions', 'select')
                           and not has_table_privilege('anon', 'public.account_deletions', 'select')
                           and not has_table_privilege('authenticated', 'public.account_deletions', 'insert')
                          then 'PASS' else 'FAIL' end) || '  account_deletions: RLS on, no access for anon / authenticated' || E'\n';
  v_out := v_out || (case when not exists (select 1 from information_schema.columns
                                           where table_schema = 'public' and table_name = 'account_deletions'
                                             and column_name not in ('id', 'deleted_at', 'was_student_in_class', 'source'))
                          then 'PASS' else 'FAIL' end) || '  account_deletions holds no user id, email or name' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
