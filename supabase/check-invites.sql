-- =====================================================================
-- Polyvo: check Schools Phase 2 — invite students by email (2026-12-04)
-- Run AFTER polyvo-schools-phase2-invites.sql. Changes nothing: everything it makes (three
-- throwaway schools, classes, accounts zz-inv-…, invites, log rows, two temporary helper
-- functions) is rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
--
-- What it builds (all throwaway, all rolled back):
--   school A (domains zz-ia-check.example + zz-ia2-check.example): teachers tA, tA2; classes cA
--     (tA + tA2), cA3 (tA, archived later);   school B (domain zz-ib-check.example): teacher tB,
--     class cB;   school D (no domain): teacher tD, class cD.
--   Google accounts on A's domain: sR, sR2, sR3; on a free-mail-like domain (zz-free-check.example):
--     sInv, sOth, sExp, sCan, sArc, sLeft (left cA before); sDv on D's (later verified) domain;
--     sPw = a password account (no Google).
--   zz-inv-nobody@zz-free-check.example has no account at all.
-- =====================================================================

do $$
declare
  v_out  text := '';
  v_sA uuid := 'f2000000-0000-4000-8000-00000000000a';
  v_sB uuid := 'f2000000-0000-4000-8000-00000000000b';
  v_sD uuid := 'f2000000-0000-4000-8000-00000000000d';
  v_tA uuid := gen_random_uuid(); v_tA2 uuid := gen_random_uuid(); v_tB uuid := gen_random_uuid(); v_tD uuid := gen_random_uuid();
  v_sR uuid := gen_random_uuid(); v_sR2 uuid := gen_random_uuid(); v_sR3 uuid := gen_random_uuid();
  v_sInv uuid := gen_random_uuid(); v_sOth uuid := gen_random_uuid(); v_sExp uuid := gen_random_uuid();
  v_sCan uuid := gen_random_uuid(); v_sArc uuid := gen_random_uuid(); v_sLeft uuid := gen_random_uuid();
  v_sPw uuid := gen_random_uuid(); v_sDv uuid := gen_random_uuid();
  v_cA uuid; v_cA3 uuid; v_cB uuid; v_cD uuid;
  -- emails
  e_r    text := 'zz-inv-sr@zz-ia-check.example';
  e_r2   text := 'zz-inv-sr2@zz-ia-check.example';
  e_r3   text := 'zz-inv-sr3@zz-ia2-check.example';
  e_new  text := 'zz-inv-newroster@zz-ia-check.example';
  e_inv  text := 'zz-inv-sinv@zz-free-check.example';
  e_oth  text := 'zz-inv-soth@zz-free-check.example';
  e_exp  text := 'zz-inv-sexp@zz-free-check.example';
  e_can  text := 'zz-inv-scan@zz-free-check.example';
  e_arc  text := 'zz-inv-sarc@zz-free-check.example';
  e_left text := 'zz-inv-sleft@zz-free-check.example';
  e_pw   text := 'zz-inv-spw@zz-free-check.example';
  e_nob  text := 'zz-inv-nobody@zz-free-check.example';
  v_acc  record;
  v_e    uuid;
  v_e2   uuid;
  v_used int;
  v_n    int;
  v_txt  text;
begin
  begin   -- everything in here is rolled back at the end

    -- (A call that writes and a read of what it wrote are always two statements: one statement
    -- sees the data as it was when it started.)
    -- Helpers (temporary, rolled back): run a statement as an account → 'ok:<first column>' or 'err:<message>';
    -- compare with what's expected → one PASS / FAIL line; a paste statement.
    create function pg_temp.zz_as(p_who uuid, p_stmt text) returns text language plpgsql as $f$
    declare v text;
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', p_who, 'role', 'authenticated')::text, true);
      set local role authenticated;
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
    create function pg_temp.zz_paste(p_class uuid, p_rows jsonb, p_dry boolean) returns text language sql as $f$
      select format('select string_agg(r->>''status'' || coalesce('':'' || (r->>''reason''), ''''), '' '' order by (r->>''row'')::int) '
                    'from jsonb_array_elements(public.add_roster_entries(%L, %L::jsonb, %L)) r', p_class, p_rows, p_dry)
    $f$;
    create function pg_temp.zz_row(p_name text, p_num text, p_email text) returns jsonb language sql as $f$
      select jsonb_build_object('real_name', p_name, 'student_number', p_num, 'email', p_email)
    $f$;

    -- Accounts (Google ones: a confirmed email + a google identity, like a real sign-in)
    for v_acc in select * from (values
        (v_tA, 'zz-inv-ta@zz-ia-check.example', true), (v_tA2, 'zz-inv-ta2@zz-ia-check.example', true),
        (v_tB, 'zz-inv-tb@zz-ib-check.example', true), (v_tD, 'zz-inv-td@zz-id-check.example', true),
        (v_sR, e_r, true), (v_sR2, e_r2, true), (v_sR3, e_r3, true),
        (v_sInv, e_inv, true), (v_sOth, e_oth, true), (v_sExp, e_exp, true), (v_sCan, e_can, true),
        (v_sArc, e_arc, true), (v_sLeft, e_left, true), (v_sPw, e_pw, false),
        (v_sDv, 'zz-inv-sdv@zz-id-check.example', true)) a(id, email, google)
    loop
      insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      values (v_acc.id, 'authenticated', 'authenticated', v_acc.email, now(),
              case when v_acc.google then jsonb_build_object('full_name', 'zzinv ' || split_part(v_acc.email, '@', 1))
                   else jsonb_build_object('username', 'zzinv-pw') end);
      if v_acc.google then
        insert into auth.identities (provider_id, user_id, identity_data, provider)
        values (v_acc.id::text, v_acc.id, jsonb_build_object('sub', v_acc.id::text, 'email', v_acc.email), 'google');
      end if;
    end loop;

    insert into public.schools (id, name, prefecture, school_type, status) values
      (v_sA, 'ZZ招待チェック学園A', 'saga', 'jhs_hs', 'approved'),
      (v_sB, 'ZZ招待チェック学園B', 'saga', 'jhs_hs', 'approved'),
      (v_sD, 'ZZ招待チェック学園D', 'tokyo', 'hs', 'approved');
    insert into public.school_domains (domain, school_id) values
      ('zz-ia-check.example', v_sA), ('zz-ia2-check.example', v_sA), ('zz-ib-check.example', v_sB);
    insert into public.teachers (user_id, display_name) values (v_tA, 'IA先生'), (v_tA2, 'IA2先生'), (v_tB, 'IB先生'), (v_tD, 'ID先生');
    insert into public.school_teachers (school_id, user_id, role, status) values
      (v_sA, v_tA, 'admin', 'approved'), (v_sA, v_tA2, 'teacher', 'approved'),
      (v_sB, v_tB, 'admin', 'approved'), (v_sD, v_tD, 'admin', 'approved');
    insert into public.classes (name, school_year, join_code, school_id) values ('zz inv A', 2026, public.new_join_code(), v_sA) returning id into v_cA;
    insert into public.classes (name, school_year, join_code, school_id) values ('zz inv A3', 2026, public.new_join_code(), v_sA) returning id into v_cA3;
    insert into public.classes (name, school_year, join_code, school_id) values ('zz inv B', 2026, public.new_join_code(), v_sB) returning id into v_cB;
    insert into public.classes (name, school_year, join_code, school_id) values ('zz inv D', 2026, public.new_join_code(), v_sD) returning id into v_cD;
    insert into public.class_teachers (class_id, teacher_id) values
      (v_cA, v_tA), (v_cA, v_tA2), (v_cA3, v_tA), (v_cB, v_tB), (v_cD, v_tD);
    -- sLeft was in cA and left it (only the class_leaves row remains)
    insert into public.class_leaves (class_id, student_id, real_name) values (v_cA, v_sLeft, 'Left Student');

    -- ---- The table rules ----
    begin
      insert into public.class_roster_entries (class_id, email, real_name, kind, invite_status)
      values (v_cA, 'zz-inv-bad@zz-ia-check.example', 'X', 'roster', 'pending');
      v_txt := 'no error';
    exception when others then v_txt := sqlerrm;
    end;
    v_out := v_out || pg_temp.zz_ck('a roster row can''t have invite fields', 'err:' || v_txt, 'err:check constraint');
    begin
      insert into public.class_roster_entries (class_id, email, real_name, kind) values (v_cA, 'zz-inv-bad@zz-free-check.example', 'X', 'invite');
      v_txt := 'no error';
    exception when others then v_txt := sqlerrm;
    end;
    v_out := v_out || pg_temp.zz_ck('an invite row must have a status and an end date', 'err:' || v_txt, 'err:check constraint');

    -- ---- The paste: dry run ----
    v_out := v_out || pg_temp.zz_ck('dry run: domain + account = added_member, domain = added_pending, other addresses = invited',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(
        pg_temp.zz_row('Roster R', '1', e_r), pg_temp.zz_row('New Roster', '2', e_new),
        pg_temp.zz_row('招待太郎', '7', e_inv), pg_temp.zz_row('Nobody', '8', e_nob)), true)),
      'ok:added_member added_pending invited invited');
    v_out := v_out || pg_temp.zz_ck('privacy: an invite address with an account and one without get the same status',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('A', '', e_oth), pg_temp.zz_row('B', '', 'zz-inv-noone@zz-free-check.example')), true)),
      'ok:invited invited');
    v_out := v_out || pg_temp.zz_ck('dry run writes nothing and counts nothing',
      'ok:' || (select count(*) from public.class_roster_entries where class_id = v_cA) || '/' || (select count(*) from public.class_invite_log where school_id = v_sA),
      'ok:0/0');
    v_out := v_out || pg_temp.zz_ck('a school with no verified domain can paste (all invites)',
      pg_temp.zz_as(v_tD, pg_temp.zz_paste(v_cD, jsonb_build_array(pg_temp.zz_row('D', '1', 'zz-inv-d@zz-id-check.example')), true)),
      'ok:invited');
    v_out := v_out || pg_temp.zz_ck('row errors are unchanged',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('X', '', 'not-an-email'), pg_temp.zz_row('   ', '', 'zz-inv-x@zz-free-check.example'),
        pg_temp.zz_row('X', '120', 'zz-inv-y@zz-free-check.example')), true)),
      'ok:error:bad_email error:bad_name error:bad_number');

    -- ---- The real paste ----
    v_out := v_out || pg_temp.zz_ck('paste: the same statuses',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(
        pg_temp.zz_row('Roster R', '1', e_r), pg_temp.zz_row('New Roster', '2', e_new),
        pg_temp.zz_row('招待太郎', '7', e_inv), pg_temp.zz_row('Nobody', '8', e_nob)), false)),
      'ok:added_member added_pending invited invited');
    v_out := v_out || pg_temp.zz_ck('class_invites: the two invites, pending',
      pg_temp.zz_as(v_tA, format('select string_agg(email || ''='' || status, '' '' order by email) from public.class_invites(%L)', v_cA)),
      'ok:' || e_nob || '=pending ' || e_inv || '=pending');
    v_out := v_out || pg_temp.zz_ck('未ログイン (class_roster_pending) lists roster rows only',
      pg_temp.zz_as(v_tA, format('select string_agg(email, '' '') from public.class_roster_pending(%L)', v_cA)), 'ok:' || e_new);
    v_out := v_out || pg_temp.zz_ck('teacher_roster_pending_counts counts roster rows only',
      pg_temp.zz_as(v_tA, format('select pending from public.teacher_roster_pending_counts() where class_id = %L', v_cA)), 'ok:1');
    v_out := v_out || pg_temp.zz_ck('class_invite_quota: 2 used, roster rows don''t count',
      pg_temp.zz_as(v_tA, format('select q->>''used'' || ''/'' || (q->>''left'') || ''/'' || (q->>''limit'') from public.class_invite_quota(%L) q', v_cA)), 'ok:2/98/100');
    v_out := v_out || pg_temp.zz_ck('the verified-domain student with an account joined at once',
      'ok:' || exists (select 1 from public.class_members where class_id = v_cA and student_id = v_sR), 'ok:true');
    select id into v_e from public.class_roster_entries where class_id = v_cA and email = e_inv;
    v_out := v_out || pg_temp.zz_ck('the invite names the teacher who invited (created_by)',
      'ok:' || ((select created_by from public.class_roster_entries where id = v_e) = v_tA), 'ok:true');

    -- ---- Before acceptance the teacher reaches nothing ----
    v_out := v_out || pg_temp.zz_ck('before accepting: search_users doesn''t find the invited student',
      pg_temp.zz_as(v_tA, format('select count(*) from public.search_users(%L, false) where id = %L', e_inv, v_sInv)), 'ok:0');
    v_out := v_out || pg_temp.zz_ck('before accepting: add_student_to_class refuses them',
      pg_temp.zz_as(v_tA, format('select public.add_student_to_class(%L, %L, ''X'')', v_cA, v_sInv)), 'err:student_not_in_school');
    v_out := v_out || pg_temp.zz_ck('before accepting: student_detail refuses them',
      pg_temp.zz_as(v_tA, format('select public.student_detail(%L, %L)', v_cA, v_sInv)), 'err:not_member');
    v_out := v_out || pg_temp.zz_ck('before accepting: not in class_detail''s students',
      pg_temp.zz_as(v_tA, format('select count(*) from jsonb_array_elements(public.class_detail(%L)->''students'') s where s->>''student_id'' = %L', v_cA, v_sInv)), 'ok:0');
    v_out := v_out || pg_temp.zz_ck('before accepting: the class list counts members only',
      pg_temp.zz_as(v_tA, format('select student_count from public.teacher_classes(false) where id = %L', v_cA)), 'ok:1');
    v_out := v_out || pg_temp.zz_ck('before accepting: student_in_school is false',
      'ok:' || public.student_in_school(v_sInv, v_sA), 'ok:false');
    v_out := v_out || pg_temp.zz_ck('claim_my_roster never joins an invite',
      pg_temp.zz_as(v_sInv, 'select public.claim_my_roster()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('… and the student is still not a member',
      'ok:' || exists (select 1 from public.class_members where class_id = v_cA and student_id = v_sInv), 'ok:false');

    -- ---- Another school's teacher ----
    v_out := v_out || pg_temp.zz_ck('school B teacher: class_invites of a school A class', pg_temp.zz_as(v_tB, format('select count(*) from public.class_invites(%L)', v_cA)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: class_invite_quota', pg_temp.zz_as(v_tB, format('select public.class_invite_quota(%L)', v_cA)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: cancel', pg_temp.zz_as(v_tB, format('select public.cancel_class_invite(%L)', v_e)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: re-send', pg_temp.zz_as(v_tB, format('select public.resend_class_invite(%L)', v_e)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: edit', pg_temp.zz_as(v_tB, format('select public.update_roster_entry(%L, ''X'', 1, %L)', v_e, e_inv)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: remove', pg_temp.zz_as(v_tB, format('select public.remove_roster_entry(%L)', v_e)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('school B teacher: paste into a school A class', pg_temp.zz_as(v_tB, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('X', '', e_oth)), true)), 'err:not_class_teacher');

    -- ---- Students can't use the teacher functions ----
    v_out := v_out || pg_temp.zz_ck('student: class_invites', pg_temp.zz_as(v_sInv, format('select count(*) from public.class_invites(%L)', v_cA)), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('student: class_invite_quota', pg_temp.zz_as(v_sInv, format('select public.class_invite_quota(%L)', v_cA)), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('student: cancel', pg_temp.zz_as(v_sInv, format('select public.cancel_class_invite(%L)', v_e)), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('student: re-send', pg_temp.zz_as(v_sInv, format('select public.resend_class_invite(%L)', v_e)), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('student: read class_roster_entries directly', pg_temp.zz_as(v_sInv, 'select count(*) from public.class_roster_entries'), 'err:permission denied');
    v_out := v_out || pg_temp.zz_ck('teacher: read class_invite_log directly', pg_temp.zz_as(v_tA, 'select count(*) from public.class_invite_log'), 'err:permission denied');
    for v_txt in select unnest(array[
        'select public.invite_daily_limit()', 'select public.invite_days()', 'select public.jst_day_start()',
        format('select public.invites_used_today(%L)', v_sA), format('select public.roster_kind_for(%L, ''a@b.jp'')', v_cA),
        'select public.invite_view_status(''pending'', now())', format('select public.lock_class_school(%L)', v_cA),
        format('select public.check_invite_limit(%L, 1)', v_sA), format('select public.log_invite(%L, %L, null)', v_sA, v_cA)]) loop
      v_out := v_out || pg_temp.zz_ck('internal helper refused: ' || v_txt, pg_temp.zz_as(v_tA, v_txt), 'err:permission denied');
    end loop;

    -- ---- Someone else's invite ----
    v_out := v_out || pg_temp.zz_ck('another student: my_class_invites doesn''t list it', pg_temp.zz_as(v_sOth, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('another student: accept it', pg_temp.zz_as(v_sOth, format('select public.accept_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_out := v_out || pg_temp.zz_ck('another student: decline it', pg_temp.zz_as(v_sOth, format('select public.decline_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_out := v_out || pg_temp.zz_ck('a made-up invite id', pg_temp.zz_as(v_sInv, format('select public.accept_class_invite(%L)', gen_random_uuid())), 'err:invite_not_found');
    -- A password (non-Google) account with an invited address never gets it
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('PW', '', e_pw)), false));
    select id into v_e2 from public.class_roster_entries where class_id = v_cA and email = e_pw;
    v_out := v_out || pg_temp.zz_ck('password account: no invites', pg_temp.zz_as(v_sPw, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('password account: can''t accept', pg_temp.zz_as(v_sPw, format('select public.accept_class_invite(%L)', v_e2)), 'err:invite_not_found');

    -- ---- What the invited student sees ----
    v_out := v_out || pg_temp.zz_ck('my_class_invites: only id, class_name, school_name, teacher_name',
      pg_temp.zz_as(v_sInv, 'select string_agg(k, '','' order by k) from jsonb_array_elements(public.my_class_invites()) e, jsonb_object_keys(e) k'),
      'ok:class_name,id,school_name,teacher_name');
    v_out := v_out || pg_temp.zz_ck('my_class_invites: the class, school and teacher',
      pg_temp.zz_as(v_sInv, 'select (i->>''class_name'') || ''/'' || (i->>''school_name'') || ''/'' || (i->>''teacher_name'') from (select public.my_class_invites()->0 i) s'),
      'ok:zz inv A/ZZ招待チェック学園A/IA先生');
    v_out := v_out || pg_temp.zz_ck('my_class_invites: never the real name, 出席番号 or an email',
      pg_temp.zz_as(v_sInv, 'select (t like ''%@%'' or t like ''%招待太郎%'' or t like ''%"7"%'' or t like ''%student_number%'')::text from (select public.my_class_invites()::text t) s'),
      'ok:false');

    -- ---- Decline ----
    v_out := v_out || pg_temp.zz_ck('decline', pg_temp.zz_as(v_sInv, format('select public.decline_class_invite(%L)', v_e)), 'ok:');
    v_out := v_out || pg_temp.zz_ck('declined: the teacher sees 辞退', pg_temp.zz_as(v_tA, format('select status from public.class_invites(%L) where id = %L', v_cA, v_e)), 'ok:declined');
    v_out := v_out || pg_temp.zz_ck('declined: the student no longer sees it', pg_temp.zz_as(v_sInv, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('declined: can''t be accepted', pg_temp.zz_as(v_sInv, format('select public.accept_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_used := public.invites_used_today(v_sA);
    v_out := v_out || pg_temp.zz_ck('declined: a paste doesn''t re-invite (status declined)',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('招待太郎', '7', e_inv)), false)), 'ok:declined');
    v_out := v_out || pg_temp.zz_ck('… still declined, not counted',
      'ok:' || (select invite_status from public.class_roster_entries where id = v_e) || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:declined/0');

    -- ---- Re-send by the co-teacher, then accept ----
    v_out := v_out || pg_temp.zz_ck('re-send a declined invite (co-teacher)', pg_temp.zz_as(v_tA2, format('select public.resend_class_invite(%L)', v_e)), 'ok:');
    v_out := v_out || pg_temp.zz_ck('re-send counts', 'ok:' || (public.invites_used_today(v_sA) - v_used), 'ok:1');
    v_out := v_out || pg_temp.zz_ck('the pop-up now names the teacher who re-sent it',
      pg_temp.zz_as(v_sInv, 'select public.my_class_invites()->0->>''teacher_name'''), 'ok:IA2先生');
    v_out := v_out || pg_temp.zz_ck('re-send a pending invite that hasn''t expired', pg_temp.zz_as(v_tA, format('select public.resend_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_out := v_out || pg_temp.zz_ck('accept → joins, needs a nickname',
      pg_temp.zz_as(v_sInv, format('select (x->>''needs_nickname'') || ''/'' || (x->>''name'') from (select public.accept_class_invite(%L) x) s', v_e)), 'ok:true/zz inv A');
    v_out := v_out || pg_temp.zz_ck('accept twice: the same answer',
      pg_temp.zz_as(v_sInv, format('select (x->>''needs_nickname'') || ''/'' || (x->>''name'') from (select public.accept_class_invite(%L) x) s', v_e)), 'ok:true/zz inv A');
    v_out := v_out || pg_temp.zz_ck('joined with the invite''s real name and 出席番号',
      'ok:' || (select real_name || '#' || student_number from public.class_members where class_id = v_cA and student_id = v_sInv), 'ok:招待太郎#7');
    v_out := v_out || pg_temp.zz_ck('after accepting: student_in_school is true', 'ok:' || public.student_in_school(v_sInv, v_sA), 'ok:true');
    v_out := v_out || pg_temp.zz_ck('after accepting: search_users finds them',
      pg_temp.zz_as(v_tA, format('select count(*) from public.search_users(%L, false) where id = %L', e_inv, v_sInv)), 'ok:1');
    v_out := v_out || pg_temp.zz_ck('after accepting: the teacher sees 参加済み', pg_temp.zz_as(v_tA, format('select status from public.class_invites(%L) where id = %L', v_cA, v_e)), 'ok:accepted');
    v_out := v_out || pg_temp.zz_ck('after accepting: a paste says already_member',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('招待太郎', '7', e_inv)), true)), 'ok:already_member');
    v_out := v_out || pg_temp.zz_ck('after accepting: the nickname is asked again at the next sign-in (claim_my_roster)',
      pg_temp.zz_as(v_sInv, 'select count(*) from jsonb_array_elements(public.claim_my_roster())'), 'ok:1');
    v_out := v_out || pg_temp.zz_ck('an accepted invite can''t be edited', pg_temp.zz_as(v_tA, format('select public.update_roster_entry(%L, ''X'', 1, %L)', v_e, e_inv)), 'err:roster_entry_not_found');
    v_out := v_out || pg_temp.zz_ck('an accepted invite can''t be cancelled', pg_temp.zz_as(v_tA, format('select public.cancel_class_invite(%L)', v_e)), 'err:invite_not_found');

    -- ---- Expiry ----
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Exp', '', e_exp)), false));
    select id into v_e from public.class_roster_entries where class_id = v_cA and email = e_exp;
    v_out := v_out || pg_temp.zz_ck('a new invite lasts 30 days',
      'ok:' || ((select expires_at from public.class_roster_entries where id = v_e) between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour'), 'ok:true');
    update public.class_roster_entries set expires_at = now() - interval '1 day' where id = v_e;
    v_out := v_out || pg_temp.zz_ck('expired: the student doesn''t see it', pg_temp.zz_as(v_sExp, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('expired: accept', pg_temp.zz_as(v_sExp, format('select public.accept_class_invite(%L)', v_e)), 'err:invite_expired');
    v_out := v_out || pg_temp.zz_ck('expired: the teacher sees 期限切れ', pg_temp.zz_as(v_tA, format('select status from public.class_invites(%L) where id = %L', v_cA, v_e)), 'ok:expired');
    v_used := public.invites_used_today(v_sA);
    v_txt := pg_temp.zz_as(v_tA, format('select public.resend_class_invite(%L)', v_e));
    v_out := v_out || pg_temp.zz_ck('expired: re-send works and counts', v_txt || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:/1');
    update public.class_roster_entries set expires_at = now() - interval '1 day' where id = v_e;
    v_txt := pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Exp', '', e_exp)), false));
    v_out := v_out || pg_temp.zz_ck('expired: a paste re-invites it (counted)', v_txt || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:invited/2');

    -- ---- Cancel ----
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Can', '', e_can)), false));
    select id into v_e from public.class_roster_entries where class_id = v_cA and email = e_can;
    v_used := public.invites_used_today(v_sA);
    v_out := v_out || pg_temp.zz_ck('cancel', pg_temp.zz_as(v_tA, format('select public.cancel_class_invite(%L)', v_e)), 'ok:');
    v_out := v_out || pg_temp.zz_ck('cancelled: not in class_invites, no slot given back',
      pg_temp.zz_as(v_tA, format('select count(*) from public.class_invites(%L) where id = %L', v_cA, v_e)) || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:0/0');
    v_out := v_out || pg_temp.zz_ck('cancelled: the student doesn''t see it', pg_temp.zz_as(v_sCan, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('cancelled: accept', pg_temp.zz_as(v_sCan, format('select public.accept_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_out := v_out || pg_temp.zz_ck('cancelled: cancel again', pg_temp.zz_as(v_tA, format('select public.cancel_class_invite(%L)', v_e)), 'err:invite_not_found');
    v_txt := pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Can', '', e_can)), false));
    v_out := v_out || pg_temp.zz_ck('cancelled: a paste invites again (counted)', v_txt || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:invited/1');
    v_txt := pg_temp.zz_as(v_tA, format('select public.remove_roster_entry(%L)', v_e));
    v_out := v_out || pg_temp.zz_ck('remove_roster_entry on an invite cancels it (not deleted)',
      v_txt || '/' || (select invite_status from public.class_roster_entries where id = v_e), 'ok:/cancelled');

    -- ---- Archived class ----
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA3, jsonb_build_array(pg_temp.zz_row('Arc', '', e_arc)), false));
    select id into v_e from public.class_roster_entries where class_id = v_cA3 and email = e_arc;
    update public.classes set archived = true where id = v_cA3;
    v_out := v_out || pg_temp.zz_ck('archived class: the student doesn''t see it', pg_temp.zz_as(v_sArc, 'select public.my_class_invites()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('archived class: accept', pg_temp.zz_as(v_sArc, format('select public.accept_class_invite(%L)', v_e)), 'err:class_archived');

    -- ---- A student who left comes back by accepting ----
    v_out := v_out || pg_temp.zz_ck('ぬけた生徒 before', pg_temp.zz_as(v_tA, format('select count(*) from public.class_leavers(%L) where student_id = %L', v_cA, v_sLeft)), 'ok:1');
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Left Student', '9', e_left)), false));
    select id into v_e from public.class_roster_entries where class_id = v_cA and email = e_left;
    v_out := v_out || pg_temp.zz_ck('a student who left accepts → member again',
      pg_temp.zz_as(v_sLeft, format('select public.accept_class_invite(%L)->>''id''', v_e)), 'ok:' || v_cA);
    v_out := v_out || pg_temp.zz_ck('… and no longer under ぬけた生徒', pg_temp.zz_as(v_tA, format('select count(*) from public.class_leavers(%L) where student_id = %L', v_cA, v_sLeft)), 'ok:0');

    -- ---- Roster rows still auto-join; an already-member invite is closed quietly ----
    insert into public.class_roster_entries (class_id, email, real_name, created_by) values (v_cA, e_r2, 'Roster Two', v_tA);
    v_txt := pg_temp.zz_as(v_sR2, 'select count(*) from jsonb_array_elements(public.claim_my_roster())');
    v_out := v_out || pg_temp.zz_ck('a roster row on a verified domain still joins at sign-in',
      v_txt || '/' || exists (select 1 from public.class_members where class_id = v_cA and student_id = v_sR2), 'ok:1/true');
    insert into public.class_roster_entries (class_id, email, real_name, created_by) values (v_cA, e_r3, 'Roster Three', v_tA);
    delete from public.school_domains where domain = 'zz-ia2-check.example';
    v_txt := pg_temp.zz_as(v_sR3, 'select public.claim_my_roster()::text');
    v_out := v_out || pg_temp.zz_ck('a roster row whose domain is no longer verified doesn''t join',
      v_txt || '/' || exists (select 1 from public.class_members where class_id = v_cA and student_id = v_sR3), 'ok:[]/false');
    -- School D invites an address on its own domain, then the domain is verified: the invite still
    -- waits for the student's 参加する (claim_my_roster never takes an invite row).
    perform pg_temp.zz_as(v_tD, pg_temp.zz_paste(v_cD, jsonb_build_array(pg_temp.zz_row('Dv', '', 'zz-inv-sdv@zz-id-check.example')), false));
    insert into public.school_domains (domain, school_id) values ('zz-id-check.example', v_sD);
    v_txt := pg_temp.zz_as(v_sDv, 'select public.claim_my_roster()::text');
    v_out := v_out || pg_temp.zz_ck('an invite stays an invite after the school''s domain is verified (no auto-join)',
      v_txt || '/' || exists (select 1 from public.class_members where class_id = v_cD and student_id = v_sDv), 'ok:[]/false');
    delete from public.school_domains where domain = 'zz-id-check.example';
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('Oth', '', e_oth)), false));
    insert into public.class_members (class_id, student_id, real_name) values (v_cA, v_sOth, 'Oth');   -- e.g. joined by code meanwhile
    v_txt := pg_temp.zz_as(v_sOth, 'select public.my_class_invites()::text');
    v_out := v_out || pg_temp.zz_ck('an invite to a class I''m already in: not shown, marked accepted',
      v_txt || '/' || (select invite_status from public.class_roster_entries where class_id = v_cA and email = e_oth), 'ok:[]/accepted');
    -- The inviting teacher's account is gone → no teacher name
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA3, jsonb_build_array(pg_temp.zz_row('Oth', '', e_oth)), false));   -- archived: refused
    update public.classes set archived = false where id = v_cA3;
    perform pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA3, jsonb_build_array(pg_temp.zz_row('Oth', '', e_oth)), false));
    update public.class_roster_entries set created_by = null where class_id = v_cA3 and email = e_oth;
    v_out := v_out || pg_temp.zz_ck('no inviting teacher any more: teacher_name is null',
      pg_temp.zz_as(v_sOth, 'select coalesce(public.my_class_invites()->0->>''teacher_name'', ''<null>'') || ''/'' || (public.my_class_invites()->0->>''class_name'')'),
      'ok:<null>/zz inv A3');

    -- ---- Editing ----
    select id into v_e from public.class_roster_entries where class_id = v_cA and email = e_nob;
    v_used := public.invites_used_today(v_sA);
    v_txt := pg_temp.zz_as(v_tA, format('select public.update_roster_entry(%L, ''Moved'', 3, ''zz-inv-moved@zz-ia-check.example'')', v_e));
    v_out := v_out || pg_temp.zz_ck('edit an invite to a verified-domain address → a roster row, not counted',
      v_txt || '/' || (select kind from public.class_roster_entries where id = v_e) || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:/roster/0');
    v_txt := pg_temp.zz_as(v_tA, format('select public.update_roster_entry(%L, ''Moved'', 3, ''zz-inv-back@zz-free-check.example'')', v_e));
    v_out := v_out || pg_temp.zz_ck('edit a roster row to another address → an invite, counted',
      v_txt || '/' || (select kind || ':' || invite_status from public.class_roster_entries where id = v_e) || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:/invite:pending/1');
    v_txt := pg_temp.zz_as(v_tA, format('select public.update_roster_entry(%L, ''Renamed'', 3, ''zz-inv-back@zz-free-check.example'')', v_e));
    v_out := v_out || pg_temp.zz_ck('edit only the name of a pending invite: not counted', v_txt || '/' || (public.invites_used_today(v_sA) - v_used), 'ok:/1');
    v_txt := pg_temp.zz_as(v_tA2, format('select public.update_roster_entry(%L, ''Renamed'', 3, ''zz-inv-back2@zz-free-check.example'')', v_e));
    v_out := v_out || pg_temp.zz_ck('edit the address of a pending invite: counted, names this teacher',
      v_txt || '/' || (public.invites_used_today(v_sA) - v_used)
      || '/' || ((select created_by from public.class_roster_entries where id = v_e) = v_tA2), 'ok:/2/true');

    -- ---- The daily limit (Japan day) ----
    v_used := public.invites_used_today(v_sA);
    insert into public.class_invite_log (school_id, class_id, created_by, created_at)
    select v_sA, v_cA, v_tA, now() from generate_series(1, public.invite_daily_limit() - 1 - v_used);
    insert into public.class_invite_log (school_id, class_id, created_by, created_at)
    select v_sA, v_cA, v_tA, public.jst_day_start() - interval '1 minute' from generate_series(1, 5);   -- yesterday (Japan time)
    v_out := v_out || pg_temp.zz_ck('yesterday''s invites don''t count (99 used today)',
      pg_temp.zz_as(v_tA, format('select q->>''used'' || ''/'' || (q->>''left'') from public.class_invite_quota(%L) q', v_cA)), 'ok:99/1');
    select count(*) into v_n from public.class_roster_entries where class_id = v_cA;
    v_out := v_out || pg_temp.zz_ck('over the limit: the whole paste is refused',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('L1', '', 'zz-inv-l1@zz-free-check.example'),
        pg_temp.zz_row('L2', '', 'zz-inv-l2@zz-free-check.example'), pg_temp.zz_row('R', '', 'zz-inv-lr@zz-ia-check.example')), false)), 'err:invite_limit');
    v_out := v_out || pg_temp.zz_ck('… nothing was saved (not even the roster row)',
      'ok:' || ((select count(*) from public.class_roster_entries where class_id = v_cA) - v_n), 'ok:0');
    v_out := v_out || pg_temp.zz_ck('… a dry run still answers', pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('L1', '', 'zz-inv-l1@zz-free-check.example'),
        pg_temp.zz_row('L2', '', 'zz-inv-l2@zz-free-check.example')), true)), 'ok:invited invited');
    v_out := v_out || pg_temp.zz_ck('the 100th invite of the day (with a roster row) works',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('L1', '', 'zz-inv-l1@zz-free-check.example'),
        pg_temp.zz_row('R', '', 'zz-inv-lr@zz-ia-check.example')), false)), 'ok:invited added_pending');
    v_out := v_out || pg_temp.zz_ck('the 101st invite fails with invite_limit',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('L2', '', 'zz-inv-l2@zz-free-check.example')), false)), 'err:invite_limit');
    v_out := v_out || pg_temp.zz_ck('… also for another class of the same school',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA3, jsonb_build_array(pg_temp.zz_row('L2', '', 'zz-inv-l2@zz-free-check.example')), false)), 'err:invite_limit');
    v_out := v_out || pg_temp.zz_ck('… roster rows still work at the limit',
      pg_temp.zz_as(v_tA, pg_temp.zz_paste(v_cA, jsonb_build_array(pg_temp.zz_row('R2', '', 'zz-inv-lr2@zz-ia-check.example')), false)), 'ok:added_pending');
    v_out := v_out || pg_temp.zz_ck('… changing a pending invite''s address fails',
      pg_temp.zz_as(v_tA, format('select public.update_roster_entry(%L, ''Renamed'', 3, ''zz-inv-back3@zz-free-check.example'')', v_e)), 'err:invite_limit');
    select id into v_e2 from public.class_roster_entries where class_id = v_cA and email = e_exp;
    update public.class_roster_entries set expires_at = now() - interval '1 day' where id = v_e2;
    v_out := v_out || pg_temp.zz_ck('… re-send fails', pg_temp.zz_as(v_tA, format('select public.resend_class_invite(%L)', v_e2)), 'err:invite_limit');
    v_txt := pg_temp.zz_as(v_tA, format('select public.cancel_class_invite(%L)', v_e));
    v_out := v_out || pg_temp.zz_ck('… cancelling doesn''t free a slot',
      v_txt || '/' || pg_temp.zz_as(v_tA, format('select q->>''left'' from public.class_invite_quota(%L) q', v_cA)), 'ok:/ok:0');
    v_out := v_out || pg_temp.zz_ck('… another school''s limit is separate',
      pg_temp.zz_as(v_tD, pg_temp.zz_paste(v_cD, jsonb_build_array(pg_temp.zz_row('D', '1', 'zz-inv-d@zz-id-check.example')), false)), 'ok:invited');

    raise exception 'polycards_check_done';
  exception when others then
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- After the rollback: how the functions are set up.
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('class_invites', 'class_invite_quota', 'cancel_class_invite', 'resend_class_invite', 'my_class_invites',
                      'accept_class_invite', 'decline_class_invite', 'add_roster_entries', 'update_roster_entry', 'remove_roster_entry',
                      'class_roster_pending', 'teacher_roster_pending_counts', 'claim_my_roster')
    and p.prosecdef and array_to_string(p.proconfig, ',') like '%search_path=""%'
    and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute');
  v_out := v_out || (case when v_n = 13 then 'PASS' else 'FAIL' end)
    || format('  the 13 RPCs: SECURITY DEFINER, empty search_path, signed-in users only (%s)', v_n) || E'\n';
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('invite_daily_limit', 'invite_days', 'jst_day_start', 'invites_used_today', 'roster_kind_for',
                      'invite_view_status', 'lock_class_school', 'check_invite_limit', 'log_invite')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'));
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  internal helpers: nobody may call them (%s open)', v_n) || E'\n';
  v_out := v_out || (case when (select provolatile from pg_proc where oid = 'public.my_class_invites()'::regprocedure) = 'v'
                          then 'PASS' else 'FAIL' end) || '  my_class_invites is VOLATILE (it marks invites accepted)' || E'\n';
  v_out := v_out || (case when public.invite_daily_limit() = 100 and public.invite_days() = 30 then 'PASS' else 'FAIL' end)
    || format('  the numbers: %s invites per school per day, %s days', public.invite_daily_limit(), public.invite_days()) || E'\n';
  v_out := v_out || (case when (select relrowsecurity from pg_class where oid = 'public.class_invite_log'::regclass)
                           and not has_table_privilege('authenticated', 'public.class_invite_log', 'select')
                           and not has_table_privilege('anon', 'public.class_invite_log', 'select')
                          then 'PASS' else 'FAIL' end) || '  class_invite_log: RLS on, no access for anon / authenticated' || E'\n';
  v_out := v_out || (case when not exists (select 1 from public.class_roster_entries e join public.classes c on c.id = e.class_id
                                          where e.kind = 'roster' and not exists (select 1 from public.school_domains d
                                            where d.school_id = c.school_id and d.domain = public.email_domain(e.email)))
                          then 'PASS' else 'FAIL' end) || '  every real roster row is on its school''s verified domain' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
