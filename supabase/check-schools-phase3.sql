-- =====================================================================
-- Polyvo: check Schools Phase 3 — teacher_home() and school_students() (2026-12-27)
-- Run AFTER polyvo-schools-phase3.sql. Changes nothing: everything it makes (three throwaway
-- schools, classes, accounts zz-p3-…, answers, study days, packs, assignments, two temporary
-- helper functions) is rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
--
-- What it builds (all throwaway, all rolled back):
--   school A: admin tA (display name P3A先生), teacher tA2 (an account with only an email, no
--     name), teacher tT (P3T先生, removed from the school at the end);
--     classes  P3 A1 (tA): s2 #1, s1 #2, s8 (no number, joined earlier as "Hachi Old")
--              P3 A2 (tA2): s4 #1, s5 #3, s6 (no number; an account with only an email)
--              P3 Aco (tA + tA2 + tT, co-taught): s7 #1, s8 #4 (joined later as "Hachi New")
--              P3 Ae (tA): no students
--              P3 Ax (tA, ARCHIVED): s3 (only here), s4 (as "Shi Archived", joined last)
--     P3 A1 also has a roster row (account sRos) and an invite (account sInv): neither has joined.
--   school B: admin tB (username p3b), teacher tB2 (no classes); class P3 B1 (tB, plus a
--     left-over link to tA): s2 (as "Ni at B", joined last), sB.
--   school D (still pending): tD, an approved member of it.
--   Not teachers: tPend (pending at A), tDecl (declined), tRem (removed), tCanc (cancelled),
--     tNoMem (a teachers row but no school), pAdm (a platform admin who isn't a teacher).
-- =====================================================================

do $$
declare
  v_out  text := '';
  v_sA uuid := 'f4000000-0000-4000-8000-00000000000a';
  v_sB uuid := 'f4000000-0000-4000-8000-00000000000b';
  v_sD uuid := 'f4000000-0000-4000-8000-00000000000d';
  v_tA uuid := gen_random_uuid(); v_tA2 uuid := gen_random_uuid(); v_tT uuid := gen_random_uuid();
  v_tB uuid := gen_random_uuid(); v_tB2 uuid := gen_random_uuid(); v_tD uuid := gen_random_uuid();
  v_tPend uuid := gen_random_uuid(); v_tDecl uuid := gen_random_uuid(); v_tRem uuid := gen_random_uuid();
  v_tCanc uuid := gen_random_uuid(); v_tNoMem uuid := gen_random_uuid(); v_pAdm uuid := gen_random_uuid();
  v_s1 uuid := gen_random_uuid(); v_s2 uuid := gen_random_uuid(); v_s3 uuid := gen_random_uuid();
  v_s4 uuid := gen_random_uuid(); v_s5 uuid := gen_random_uuid(); v_s6 uuid := gen_random_uuid();
  v_s7 uuid := gen_random_uuid(); v_s8 uuid := gen_random_uuid(); v_sB1 uuid := gen_random_uuid();
  v_sInv uuid := gen_random_uuid(); v_sRos uuid := gen_random_uuid();
  v_cA1 uuid; v_cA2 uuid; v_cAco uuid; v_cAe uuid; v_cAx uuid; v_cB1 uuid;
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_mid   timestamptz;   -- today 00:00 in Japan
  v_deck  uuid; v_word uuid;
  v_aT uuid; v_aP7 uuid; v_aM7 uuid; v_aP8 uuid; v_aM8 uuid; v_aN uuid;
  v_acc  record;
  v_fn   record;
  v_who  record;
  v_n    int;
  v_txt  text;
  v_txt2 text;
  v_ss   text;   -- tA's school_students() answer
  v_th   text;   -- tA's teacher_home() answer
begin
  v_mid := v_today::timestamp at time zone 'Asia/Tokyo';
  begin   -- everything in here is rolled back at the end

    -- Helpers (temporary, rolled back): run a statement as an account → 'ok:<first column>' or
    -- 'err:<message>' (null account = signed in with no user id); as anon; compare.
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
    create function pg_temp.zz_anon(p_stmt text) returns text language plpgsql as $f$
    declare v text;
    begin
      perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
      set local role anon;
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
             else 'FAIL  ' || p_label || ' (got ' || coalesce(left(p_got, 300), 'null') || ', expected ' || p_expect || ')' end || E'\n'
    $f$;

    -- Accounts. Teachers and students alike get an email; some have no name at all.
    for v_acc in select * from (values
        (v_tA, 'zz-p3-ta@zz-p3a-check.example', '{"full_name": "ZZ P3 TA"}'),
        (v_tA2, 'zz-p3-ta2@zz-p3a-check.example', '{}'),
        (v_tT, 'zz-p3-tt@zz-p3a-check.example', '{"full_name": "ZZ P3 TT"}'),
        (v_tB, 'zz-p3-tb@zz-p3b-check.example', '{"username": "p3b"}'),
        (v_tB2, 'zz-p3-tb2@zz-p3b-check.example', '{"full_name": "ZZ P3 TB2"}'),
        (v_tD, 'zz-p3-td@zz-p3d-check.example', '{"full_name": "ZZ P3 TD"}'),
        (v_tPend, 'zz-p3-tpend@zz-p3a-check.example', '{"full_name": "ZZ P3 Pend"}'),
        (v_tDecl, 'zz-p3-tdecl@zz-p3a-check.example', '{"full_name": "ZZ P3 Decl"}'),
        (v_tRem, 'zz-p3-trem@zz-p3a-check.example', '{"full_name": "ZZ P3 Rem"}'),
        (v_tCanc, 'zz-p3-tcanc@zz-p3a-check.example', '{"full_name": "ZZ P3 Canc"}'),
        (v_tNoMem, 'zz-p3-tnomem@zz-p3a-check.example', '{"full_name": "ZZ P3 NoMem"}'),
        (v_pAdm, 'zz-p3-padm@zz-p3a-check.example', '{"full_name": "ZZ P3 PAdm"}'),
        (v_s1, 'zz-p3-s1@zz-p3a-check.example', '{"full_name": "ZZ Acc One"}'),
        (v_s2, 'zz-p3-s2@zz-p3a-check.example', '{"full_name": "ZZ Acc Two"}'),
        (v_s3, 'zz-p3-s3@zz-p3a-check.example', '{"full_name": "ZZ Acc Three"}'),
        (v_s4, 'zz-p3-s4@zz-p3a-check.example', '{"full_name": "ZZ Acc Four"}'),
        (v_s5, 'zz-p3-s5@zz-p3a-check.example', '{"full_name": "ZZ Acc Five"}'),
        (v_s6, 'zz-p3-s6@zz-p3a-check.example', '{}'),
        (v_s7, 'zz-p3-s7@zz-p3a-check.example', '{"full_name": "ZZ Acc Seven"}'),
        (v_s8, 'zz-p3-s8@zz-p3a-check.example', '{"full_name": "ZZ Acc Eight"}'),
        (v_sB1, 'zz-p3-sb1@zz-p3b-check.example', '{"full_name": "ZZ Acc Bee"}'),
        (v_sInv, 'zz-p3-sinv@zz-p3free-check.example', '{"full_name": "ZZ Acc Invited"}'),
        (v_sRos, 'zz-p3-sros@zz-p3a-check.example', '{"full_name": "ZZ Acc Roster"}')) a(id, email, meta)
    loop
      insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      values (v_acc.id, 'authenticated', 'authenticated', v_acc.email, now(), v_acc.meta::jsonb);
      insert into auth.identities (provider_id, user_id, identity_data, provider)
      values (v_acc.id::text, v_acc.id, jsonb_build_object('sub', v_acc.id::text, 'email', v_acc.email), 'google');
    end loop;

    insert into public.schools (id, name, prefecture, school_type, status) values
      (v_sA, 'ZZ三期チェック学園A', 'saga', 'jhs_hs', 'approved'),
      (v_sB, 'ZZ三期チェック学園B', 'saga', 'jhs_hs', 'approved'),
      (v_sD, 'ZZ三期チェック学園D', 'tokyo', 'hs', 'pending');
    insert into public.school_domains (domain, school_id) values ('zz-p3a-check.example', v_sA), ('zz-p3b-check.example', v_sB);
    insert into public.teachers (user_id, display_name) values
      (v_tA, 'P3A先生'), (v_tA2, null), (v_tT, 'P3T先生'), (v_tB, null), (v_tB2, 'P3B2先生'), (v_tD, 'P3D先生'),
      (v_tPend, null), (v_tDecl, null), (v_tRem, null), (v_tCanc, null), (v_tNoMem, null);
    insert into public.school_teachers (school_id, user_id, role, status) values
      (v_sA, v_tA, 'admin', 'approved'), (v_sA, v_tA2, 'teacher', 'approved'), (v_sA, v_tT, 'teacher', 'approved'),
      (v_sB, v_tB, 'admin', 'approved'), (v_sB, v_tB2, 'teacher', 'approved'), (v_sD, v_tD, 'admin', 'approved'),
      (v_sA, v_tPend, 'teacher', 'pending'), (v_sA, v_tDecl, 'teacher', 'declined'),
      (v_sA, v_tRem, 'teacher', 'removed'), (v_sA, v_tCanc, 'teacher', 'cancelled');
    insert into public.platform_admins (user_id) values (v_pAdm);

    insert into public.classes (name, school_year, join_code, school_id) values ('P3 A1', 2026, public.new_join_code(), v_sA) returning id into v_cA1;
    insert into public.classes (name, school_year, join_code, school_id) values ('P3 A2', 2026, public.new_join_code(), v_sA) returning id into v_cA2;
    insert into public.classes (name, school_year, join_code, school_id) values ('P3 Aco', 2026, public.new_join_code(), v_sA) returning id into v_cAco;
    insert into public.classes (name, school_year, join_code, school_id) values ('P3 Ae', 2026, public.new_join_code(), v_sA) returning id into v_cAe;
    insert into public.classes (name, school_year, join_code, school_id, archived) values ('P3 Ax', 2025, public.new_join_code(), v_sA, true) returning id into v_cAx;
    insert into public.classes (name, school_year, join_code, school_id) values ('P3 B1', 2026, public.new_join_code(), v_sB) returning id into v_cB1;
    insert into public.class_teachers (class_id, teacher_id) values
      (v_cA1, v_tA), (v_cA2, v_tA2), (v_cAco, v_tA), (v_cAco, v_tA2), (v_cAco, v_tT), (v_cAe, v_tA), (v_cAx, v_tA),
      (v_cB1, v_tB), (v_cB1, v_tA);   -- the last one is a left-over link: tA is not a teacher at B
    insert into public.class_members (class_id, student_id, real_name, student_number, joined_at) values
      (v_cA1, v_s2, 'Ni Jiro', 1, now() - interval '9 days'),
      (v_cA1, v_s1, 'Ichi Taro', 2, now() - interval '9 days'),
      (v_cA1, v_s8, 'Hachi Old', null, now() - interval '9 days'),
      (v_cA2, v_s4, 'Shi Shiro', 1, now() - interval '9 days'),
      (v_cA2, v_s5, 'Go Goro', 3, now() - interval '9 days'),
      (v_cA2, v_s6, 'Roku Rokuro', null, now() - interval '9 days'),
      (v_cAco, v_s7, 'Nana Nanami', 1, now() - interval '9 days'),
      (v_cAco, v_s8, 'Hachi New', 4, now() - interval '3 days'),
      (v_cAx, v_s3, 'San Saburo', 1, now() - interval '9 days'),
      (v_cAx, v_s4, 'Shi Archived', 2, now() - interval '1 day'),
      (v_cB1, v_s2, 'Ni at B', 1, now() - interval '1 day'),
      (v_cB1, v_sB1, 'Bee Bee', 2, now() - interval '9 days');
    -- Roster-only and invite-only students of P3 A1 (neither has joined)
    insert into public.class_roster_entries (class_id, email, real_name, kind) values
      (v_cA1, 'zz-p3-sros@zz-p3a-check.example', 'Roster Only', 'roster');
    insert into public.class_roster_entries (class_id, email, real_name, kind, invite_status, expires_at) values
      (v_cA1, 'zz-p3-sinv@zz-p3free-check.example', 'Invite Only', 'invite', 'pending', now() + interval '30 days');

    -- Study days (Japan dates): s1 6 days ago (counts), s2 7 days ago (doesn't), s8 today with 0 reviews (doesn't),
    -- s7 today (counts, in P3 Aco)
    insert into public.user_study_daily (user_id, day, reviews) values
      (v_s1, v_today - 6, 3), (v_s2, v_today - 7, 5), (v_s8, v_today, 0), (v_s7, v_today, 2);
    -- Answers: honesty counts for s1 (3 fast tap わかった + 1 typed), an old one for s2 (outside 30 days);
    -- last studied: s5 one minute before today's Japan midnight, s6 one minute after it; s4 never.
    insert into public.answer_log (user_id, session_id, word_id, direction, result, is_repeat, typed, spelling,
                                   level_before, level_after, answered_at, answer_mode, reveal_ms) values
      (v_s1, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'got_it', false, false, null, 0, 1, now() - interval '1 day', 'tap', 400),
      (v_s1, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'got_it', false, false, null, 0, 1, now() - interval '1 day', 'tap', 2500),
      (v_s1, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'not_yet', false, false, null, 0, 0, now() - interval '1 day', 'tap', null),
      (v_s1, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'got_it', false, true, 'exact', 0, 1, now() - interval '2 days', 'typing', null),
      (v_s2, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'got_it', false, false, null, 0, 1, now() - interval '40 days', 'tap', 300),
      (v_s5, gen_random_uuid(), gen_random_uuid(), 'jp2en', 'got_it', false, false, null, 0, 1, v_mid - interval '1 minute', 'tap', 900),
      (v_s6, gen_random_uuid(), gen_random_uuid(), 'en2jp', 'got_it', false, false, null, 0, 1, v_mid + interval '1 minute', 'tap', 900);

    -- Assignments of P3 A1: one throwaway pack each, due today, +7, -7, +8, -8 and none.
    -- s1 added the first pack and knows its word (both cards Lv1); s2 has one card at Lv0.
    for v_acc in select * from (values (0), (7), (-7), (8), (-8), (null::int)) d(days) loop
      insert into public.words (english, japanese) values ('zzp3 word ' || coalesce(v_acc.days::text, 'none'), 'ZZ三期 ' || coalesce(v_acc.days::text, 'なし'))
        returning id into v_word;
      insert into public.decks (name) values ('ZZ P3 pack ' || coalesce(v_acc.days::text, 'none')) returning id into v_deck;
      insert into public.deck_words (deck_id, word_id, position) values (v_deck, v_word, 1);
      insert into public.class_assignments (class_id, deck_id, due_date) values (v_cA1, v_deck, v_today + v_acc.days)
        returning id into v_txt;
      case coalesce(v_acc.days::text, 'none')
        when '0' then v_aT := v_txt::uuid;
          insert into public.user_decks (user_id, deck_id) values (v_s1, v_deck);
          insert into public.user_cards (user_id, word_id, direction, level) values (v_s1, v_word, 'en2jp', 1), (v_s1, v_word, 'jp2en', 1), (v_s2, v_word, 'jp2en', 0);
        when '7' then v_aP7 := v_txt::uuid;
        when '-7' then v_aM7 := v_txt::uuid;
        when '8' then v_aP8 := v_txt::uuid;
        when '-8' then v_aM8 := v_txt::uuid;
        else v_aN := v_txt::uuid;
      end case;
    end loop;

    -- ================= Who can call =================
    for v_fn in select * from (values ('teacher_home', 'select public.teacher_home()::text'),
                                      ('school_students', 'select public.school_students()::text')) f(name, stmt) loop
      v_out := v_out || pg_temp.zz_ck(v_fn.name || ': anon is refused', pg_temp.zz_anon(v_fn.stmt), 'err:permission denied');
      v_out := v_out || pg_temp.zz_ck(v_fn.name || ': signed in with no user id', pg_temp.zz_as(null, v_fn.stmt), 'err:not_signed_in');
      for v_who in select * from (values
          ('a student', v_s1), ('a pending teacher', v_tPend), ('a declined teacher', v_tDecl),
          ('a removed teacher', v_tRem), ('a cancelled teacher', v_tCanc), ('a teachers row with no school', v_tNoMem),
          ('an approved member of a pending school', v_tD), ('a platform admin who isn''t a teacher', v_pAdm)) w(label, id) loop
        v_out := v_out || pg_temp.zz_ck(v_fn.name || ': ' || v_who.label, pg_temp.zz_as(v_who.id, v_fn.stmt), 'err:not_teacher');
      end loop;
    end loop;

    -- ================= school_students =================
    v_ss := substr(pg_temp.zz_as(v_tA, 'select public.school_students()::text'), 4);
    v_out := v_out || pg_temp.zz_ck('school_students: school A''s admin gets A''s students in order (class, number, name)',
      (select string_agg(s->>'student_id', ',' order by o) from jsonb_array_elements(v_ss::jsonb->'students') with ordinality x(s, o)),
      concat_ws(',', v_s2, v_s1, v_s8, v_s4, v_s5, v_s6, v_s7));
    v_out := v_out || pg_temp.zz_ck('… none of school B''s students or classes',
      (position(v_sB1::text in v_ss) + position(v_cB1::text in v_ss) + position('Ni at B' in v_ss) + position('Bee Bee' in v_ss))::text, '0');
    v_out := v_out || pg_temp.zz_ck('… an ordinary teacher (tA2) gets exactly the same students',
      pg_temp.zz_as(v_tA2, 'select (public.school_students()->''students'')::text'), 'ok:' || (v_ss::jsonb->'students')::text);
    v_txt := pg_temp.zz_as(v_tB, 'select public.school_students()::text');
    v_out := v_out || pg_temp.zz_ck('… school B''s admin gets only B''s students',
      pg_temp.zz_as(v_tB, 'select string_agg(s->>''student_id'', '','' order by o) from jsonb_array_elements(public.school_students()->''students'') with ordinality x(s, o)'),
      'ok:' || concat_ws(',', v_s2, v_sB1));
    v_out := v_out || pg_temp.zz_ck('… and nothing of school A (classes, students, names)',
      (position(v_cA1::text in v_txt) + position(v_cAco::text in v_txt) + position(v_s1::text in v_txt) + position('Ni Jiro' in v_txt)
       + position('P3A先生' in v_txt))::text, '0');
    v_out := v_out || pg_temp.zz_ck('… B''s teacher with no classes sees B''s students too',
      pg_temp.zz_as(v_tB2, 'select string_agg(s->>''student_id'', '','' order by o) from jsonb_array_elements(public.school_students()->''students'') with ordinality x(s, o)'),
      'ok:' || concat_ws(',', v_s2, v_sB1));
    v_out := v_out || pg_temp.zz_ck('a student in classes at A and B: A''s teacher sees only the A class and the A name',
      (select (s->>'real_name') || ' ' || (s->'class_ids')::text from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s2::text),
      'Ni Jiro ' || jsonb_build_array(v_cA1)::text);
    v_out := v_out || pg_temp.zz_ck('a student only in an archived class isn''t listed', position(v_s3::text in v_ss)::text, '0');
    v_out := v_out || pg_temp.zz_ck('a student in a current and an archived class: only the current one (and its name)',
      (select (s->>'real_name') || ' ' || (s->'class_ids')::text from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s4::text),
      'Shi Shiro ' || jsonb_build_array(v_cA2)::text);
    v_out := v_out || pg_temp.zz_ck('… the archived class is never mentioned', (position(v_cAx::text in v_ss) + position('Archived' in v_ss))::text, '0');
    v_out := v_out || pg_temp.zz_ck('a student in two current classes: one row, the newest class''s name, both classes',
      (select count(*)::text || ' ' || max(s->>'real_name') || ' ' || max((s->'class_ids')::text)
       from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s8::text),
      '1 Hachi New ' || jsonb_build_array(v_cA1, v_cAco)::text);
    v_out := v_out || pg_temp.zz_ck('invited-only and roster-only students aren''t listed',
      (position(v_sInv::text in v_ss) + position(v_sRos::text in v_ss) + position('Invite Only' in v_ss) + position('Roster Only' in v_ss))::text, '0');
    v_out := v_out || pg_temp.zz_ck('classes: A''s current classes in order, is_mine right (mine, someone else''s, co-taught, empty)',
      (select string_agg((c->>'name') || '=' || (c->>'is_mine'), ',' order by o) from jsonb_array_elements(v_ss::jsonb->'classes') with ordinality x(c, o)),
      'P3 A1=true,P3 A2=false,P3 Aco=true,P3 Ae=true');
    v_out := v_out || pg_temp.zz_ck('… an ordinary teacher''s is_mine',
      pg_temp.zz_as(v_tA2, 'select string_agg((c->>''name'') || ''='' || (c->>''is_mine''), '','' order by o) from jsonb_array_elements(public.school_students()->''classes'') with ordinality x(c, o)'),
      'ok:P3 A1=false,P3 A2=true,P3 Aco=true,P3 Ae=false');
    v_out := v_out || pg_temp.zz_ck('a left-over class_teachers link to a school-B class shows nothing', position('P3 B1' in v_ss)::text, '0');
    v_out := v_out || pg_temp.zz_ck('teachers: display name, else account name + 先生, never an email-only teacher',
      (select string_agg((c->>'name') || ':' || (c->'teachers')::text, ' ' order by o) from jsonb_array_elements(v_ss::jsonb->'classes') with ordinality x(c, o)),
      'P3 A1:["P3A先生"] P3 A2:[] P3 Aco:["P3A先生", "P3T先生"] P3 Ae:["P3A先生"]');
    v_out := v_out || pg_temp.zz_ck('… a username + 先生 at school B (and not the left-over teacher from A)',
      pg_temp.zz_as(v_tB, 'select (public.school_students()->''classes''->0->''teachers'')::text'), 'ok:["p3b先生"]');
    v_out := v_out || pg_temp.zz_ck('no @ anywhere in the answer (email-only accounts included)', position('@' in v_ss)::text, '0');
    v_out := v_out || pg_temp.zz_ck('… nor in school B''s answer', position('@' in v_txt)::text, '0');
    v_out := v_out || pg_temp.zz_ck('exact keys: the answer',
      (select string_agg(k, ',' order by k) from jsonb_object_keys(v_ss::jsonb) k), 'classes,students');
    v_out := v_out || pg_temp.zz_ck('exact keys: a class',
      (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_ss::jsonb->'classes') c, jsonb_object_keys(c) k),
      'id,is_mine,name,school_year,teachers');
    v_out := v_out || pg_temp.zz_ck('exact keys: a student (no 出席番号, nickname, email or account name)',
      (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_ss::jsonb->'students') s, jsonb_object_keys(s) k),
      'class_ids,last_studied_on,real_name,student_id');
    v_out := v_out || pg_temp.zz_ck('no account names in the answer',
      (position('ZZ Acc' in v_ss) + position('ZZ P3' in v_ss))::text, '0');
    v_out := v_out || pg_temp.zz_ck('last_studied_on: one minute before Japan midnight = yesterday',
      (select s->>'last_studied_on' from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s5::text), (v_today - 1)::text);
    v_out := v_out || pg_temp.zz_ck('last_studied_on: one minute after Japan midnight = today',
      (select s->>'last_studied_on' from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s6::text), v_today::text);
    v_out := v_out || pg_temp.zz_ck('last_studied_on: null with no answers',
      (select coalesce(s->>'last_studied_on', 'null') from jsonb_array_elements(v_ss::jsonb->'students') s where s->>'student_id' = v_s4::text), 'null');
    -- The list is no key to a student's page: everything else still needs a teacher of the class
    v_out := v_out || pg_temp.zz_ck('a listed student I don''t teach: student_detail refused',
      pg_temp.zz_as(v_tA, format('select public.student_detail(%L, %L)::text', v_cA2, v_s5)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('… student_honesty refused',
      pg_temp.zz_as(v_tA, format('select public.student_honesty(%L, %L)::text', v_cA2, v_s5)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('… class_overview refused',
      pg_temp.zz_as(v_tA, format('select count(*)::text from public.class_overview(%L)', v_cA2)), 'err:not_class_teacher');
    v_out := v_out || pg_temp.zz_ck('… award_tickets refused',
      pg_temp.zz_as(v_tA, format('select public.award_tickets(%L, array[%L]::uuid[], 1, null)::text', v_cA2, v_s5)), 'err:not_class_teacher');

    -- ================= teacher_home =================
    v_th := substr(pg_temp.zz_as(v_tA, 'select public.teacher_home()::text'), 4);
    v_out := v_out || pg_temp.zz_ck('teacher_home: my current classes at my school, in the order of teacher_classes(false)',
      (select string_agg(c->>'class_id', ',' order by o) from jsonb_array_elements(v_th::jsonb) with ordinality x(c, o)),
      substr(pg_temp.zz_as(v_tA, 'select string_agg(t.id::text, '','' order by o) from public.teacher_classes(false) with ordinality t(id, name, school_year, join_code, archived, student_count, created_at, o)'), 4));
    v_out := v_out || pg_temp.zz_ck('… which are P3 A1, P3 Aco and P3 Ae (no archived class, no left-over link to B, no class I don''t teach)',
      (select string_agg(c->>'class_id', ',' order by o) from jsonb_array_elements(v_th::jsonb) with ordinality x(c, o)),
      concat_ws(',', v_cA1, v_cAco, v_cAe));
    v_out := v_out || pg_temp.zz_ck('a teacher with no classes gets []', pg_temp.zz_as(v_tB2, 'select public.teacher_home()::text'), 'ok:[]');
    v_out := v_out || pg_temp.zz_ck('a class with no students',
      (select c::text from jsonb_array_elements(v_th::jsonb) c where c->>'class_id' = v_cAe::text),
      jsonb_build_object('class_id', v_cAe, 'students', 0, 'active', 0, 'honesty', '[]'::jsonb, 'assignments', '[]'::jsonb)::text);
    v_out := v_out || pg_temp.zz_ck('students and active: 6 days ago counts, 7 days ago and 0 reviews don''t',
      (select (c->>'students') || '/' || (c->>'active') from jsonb_array_elements(v_th::jsonb) c where c->>'class_id' = v_cA1::text), '3/1');
    v_out := v_out || pg_temp.zz_ck('… active = class_overview(class, 7) rows with reviews > 0',
      (select c->>'active' from jsonb_array_elements(v_th::jsonb) c where c->>'class_id' = v_cA1::text),
      substr(pg_temp.zz_as(v_tA, format('select count(*)::text from public.class_overview(%L, 7) o where o.reviews > 0', v_cA1)), 4));
    v_out := v_out || pg_temp.zz_ck('… the same for the co-taught class',
      (select c->>'active' from jsonb_array_elements(v_th::jsonb) c where c->>'class_id' = v_cAco::text),
      substr(pg_temp.zz_as(v_tA, format('select count(*)::text from public.class_overview(%L, 7) o where o.reviews > 0', v_cAco)), 4));
    v_txt := (select jsonb_agg(h order by h::text)::text from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'honesty') h
              where c->>'class_id' = v_cA1::text);
    v_out := v_out || pg_temp.zz_ck('honesty counts = class_overview()''s for the same class',
      v_txt, substr(pg_temp.zz_as(v_tA, format('select jsonb_agg(o.honesty order by o.honesty::text)::text from public.class_overview(%L, 7, 1000, 30) o', v_cA1)), 4));
    v_out := v_out || pg_temp.zz_ck('… and they are real counts (s1: 3 tap answers, 2 わかった, 1 fast; 1 typed, 1 correct)',
      (position('"tap_answers": 3' in v_txt) > 0 and position('"fast_got_it": 1' in v_txt) > 0 and position('"typed_correct": 1' in v_txt) > 0)::text, 'true');
    v_out := v_out || pg_temp.zz_ck('no student ids, names or @ in the answer',
      (position(v_s1::text in v_th) + position(v_s2::text in v_th) + position(v_s7::text in v_th) + position(v_s8::text in v_th)
       + position('Ichi' in v_th) + position('Hachi' in v_th) + position('Nana' in v_th) + position('@' in v_th))::text, '0');
    v_out := v_out || pg_temp.zz_ck('exact keys: a class item',
      (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_th::jsonb) c, jsonb_object_keys(c) k),
      'active,assignments,class_id,honesty,students');
    v_out := v_out || pg_temp.zz_ck('exact keys: an assignment and its students',
      (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'assignments') a, jsonb_object_keys(a) k)
      || ' / ' ||
      (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'assignments') a,
              jsonb_array_elements(a->'students') s, jsonb_object_keys(s) k),
      'due_date,id,students / added,learned,owned,total');
    v_out := v_out || pg_temp.zz_ck('assignments: due today, +7 and -7 are in (earliest first); +8, -8 and no date aren''t',
      (select string_agg(a->>'id', ',' order by o) from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'assignments') with ordinality x(a, o)
       where c->>'class_id' = v_cA1::text),
      concat_ws(',', v_aM7, v_aT, v_aP7));
    v_out := v_out || pg_temp.zz_ck('… the progress numbers = assignments_for_class()''s',
      (select string_agg((a->>'id') || ':' || (select jsonb_agg(s order by s::text)::text from jsonb_array_elements(a->'students') s), ' ' order by a->>'id')
       from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'assignments') a where c->>'class_id' = v_cA1::text),
      substr(pg_temp.zz_as(v_tA, format(
        'select string_agg(a.id::text || '':'' || (select jsonb_agg(s - ''student_id'' order by (s - ''student_id'')::text)::text from jsonb_array_elements(a.students) s), '' '' order by a.id::text) '
        'from public.assignments_for_class(%L) a where a.id in (%L, %L, %L)', v_cA1, v_aT, v_aP7, v_aM7)), 4));
    v_out := v_out || pg_temp.zz_ck('… and they are real numbers (s1 added it and has 2 of 2 cards learned)',
      (select count(*)::text from jsonb_array_elements(v_th::jsonb) c, jsonb_array_elements(c->'assignments') a, jsonb_array_elements(a->'students') s
       where a->>'id' = v_aT::text and s = '{"added": true, "owned": 2, "learned": 2, "total": 2}'::jsonb), '1');
    v_out := v_out || pg_temp.zz_ck('p_due_days above 60 counts as 60 (every dated assignment)',
      pg_temp.zz_as(v_tA, format('select jsonb_array_length(c->''assignments'')::text from jsonb_array_elements(public.teacher_home(7, 100)) c where c->>''class_id'' = %L', v_cA1)), 'ok:5');
    v_out := v_out || pg_temp.zz_ck('p_due_days below 0 counts as 0 (due today only)',
      pg_temp.zz_as(v_tA, format('select string_agg(a->>''id'', '','') from jsonb_array_elements(public.teacher_home(7, -3)) c, jsonb_array_elements(c->''assignments'') a where c->>''class_id'' = %L', v_cA1)), 'ok:' || v_aT);

    -- ================= A teacher removed from the school =================
    v_out := v_out || pg_temp.zz_ck('a teacher who can see the list …',
      left(pg_temp.zz_as(v_tT, 'select public.school_students()::text'), 3) || left(pg_temp.zz_as(v_tT, 'select public.teacher_home()::text'), 3), 'ok:ok:');
    update public.school_teachers set status = 'removed' where user_id = v_tT;
    v_out := v_out || pg_temp.zz_ck('… is removed: school_students says not_teacher on the next call',
      pg_temp.zz_as(v_tT, 'select public.school_students()::text'), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('… and teacher_home too', pg_temp.zz_as(v_tT, 'select public.teacher_home()::text'), 'err:not_teacher');
    v_out := v_out || pg_temp.zz_ck('… and is no longer listed as a teacher of the co-taught class',
      pg_temp.zz_as(v_tA, format('select (c->''teachers'')::text from jsonb_array_elements(public.school_students()->''classes'') c where c->>''id'' = %L', v_cAco)),
      'ok:["P3A先生"]');

    raise exception 'polycards_check_done';
  exception when others then
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- After the rollback: how the functions are set up.
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.oid in ('public.teacher_home(integer, integer, integer, integer)'::regprocedure, 'public.school_students()'::regprocedure)
    and p.prosecdef and p.provolatile = 's' and array_to_string(p.proconfig, ',') like '%search_path=""%'
    and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    and not exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                    where a.grantee = 0 and a.privilege_type = 'EXECUTE');
  v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end)
    || format('  both functions: SECURITY DEFINER, STABLE, empty search_path, signed-in users only (%s of 2)', v_n) || E'\n';
  -- The tables signed-in users and anon may touch directly are still exactly these (Phase 3 adds none).
  select coalesce(string_agg(g.table_name || ':' || g.privilege_type, ',' order by g.table_name, g.privilege_type), '') into v_txt
  from information_schema.role_table_grants g where g.table_schema = 'public' and g.grantee = 'authenticated';
  v_out := v_out || (case when v_txt = 'answer_log:SELECT,class_members:SELECT,class_teachers:SELECT,classes:SELECT,collection_decks:SELECT,'
      || 'collections:SELECT,deck_words:SELECT,decks:SELECT,textbooks:SELECT,theme_unlocks:SELECT,ticket_awards:SELECT,training_rewards:SELECT,'
      || 'units:SELECT,user_cards:SELECT,user_decks:SELECT,user_game_bests:SELECT,user_settings:INSERT,user_settings:SELECT,user_settings:UPDATE,'
      || 'user_stats:SELECT,user_study_daily:SELECT,user_study_totals:SELECT,user_training_progress:SELECT,user_words:SELECT,words:SELECT'
    then 'PASS' else 'FAIL' end) || '  authenticated: no new table grants' || E'\n';
  select coalesce(string_agg(g.table_name || ':' || g.privilege_type, ',' order by g.table_name, g.privilege_type), '') into v_txt2
  from information_schema.role_table_grants g where g.table_schema = 'public' and g.grantee = 'anon';
  v_out := v_out || (case when v_txt2 = 'collection_decks:SELECT,collections:SELECT,deck_words:SELECT,decks:SELECT,textbooks:SELECT,units:SELECT,words:SELECT'
    then 'PASS' else 'FAIL' end) || '  anon: no new table grants' || E'\n';
  if v_out like '%FAIL  authenticated: no new table grants%' then v_out := v_out || 'INFO  authenticated has: ' || v_txt || E'\n'; end if;
  if v_out like '%FAIL  anon: no new table grants%' then v_out := v_out || 'INFO  anon has: ' || v_txt2 || E'\n'; end if;

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
