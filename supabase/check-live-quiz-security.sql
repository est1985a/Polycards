-- =====================================================================
-- Polyvo: check the live quiz (ライブクイズ), Phase 1 (2026-11-30)
-- Run AFTER polyvo-live-quiz.sql. Changes nothing: everything it makes (a school, classes,
-- throwaway accounts zz-live-check-…, words, packs, quizzes, Realtime test messages) is
-- rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
--
-- What it builds (all throwaway): school S; teacher tA (class A + an archived class), teacher tB
-- (class B); students s1, s2, s4 in A with nicknames, s3 in A without one, sB in B, x in no class;
-- 12 words in packs D1 (9) + D2 (4, one shared) including store 店 / store 蓄える / shop 店,
-- fast 速い / fast 断食 / quick 速い and sea 海 (alternate "ocean") / ocean 大洋; pack Short (8
-- words, six of them 大きい) and pack Tiny (5 words). Each Japanese meaning ends in a random tag
-- (店zz3f9a1c), so no made-up word collides with a real library word.
-- =====================================================================

do $$
declare
  v_out    text := '';
  v_check  record;
  v_txt    text;
  v_got    text;
  v_ok     boolean;
  v_j      jsonb;
  v_j2     jsonb;
  v_n      int;
  v_i      int;
  -- accounts
  v_tA uuid := gen_random_uuid(); v_tB uuid := gen_random_uuid();
  v_s1 uuid := gen_random_uuid(); v_s2 uuid := gen_random_uuid(); v_s3 uuid := gen_random_uuid();
  v_s4 uuid := gen_random_uuid(); v_sB uuid := gen_random_uuid(); v_x  uuid := gen_random_uuid();
  v_acc uuid;
  -- school, classes, packs, words
  v_sc uuid; v_cA uuid; v_cB uuid; v_cArch uuid;
  v_d1 uuid; v_d2 uuid; v_dShort uuid; v_dTiny uuid;
  v_w  uuid[] := '{}';
  v_tag text := 'zz' || left(md5(random()::text), 6);
  v_wid uuid;
  v_word record;
  -- quizzes
  v_qA uuid; v_codeA text; v_qB uuid; v_codeB text; v_qC uuid; v_codeC text; v_qE uuid; v_codeE text;
  v_qF uuid; v_qG uuid; v_codeG text; v_qH uuid; v_qOld uuid;
  v_hostA text; v_statusA text; v_statusB text;
  -- answering
  v_c int; v_seq int; v_dir text; v_cardW uuid; v_cardD text; v_seen boolean; v_rights int;
  v_opts uuid[]; v_p1 uuid; v_p2 uuid;
  v_detail text;
  v_rt     boolean;   -- can Realtime store messages yet? (its daily storage appears once Realtime is in use)
  v_rtnote text := '';
  -- study data before
  v_cards0 bigint; v_log0 bigint; v_daily0 bigint; v_gacha0 bigint;
begin
  begin   -- everything in here is rolled back at the end

    -- ------------------------------------------------------------------
    -- Setup (as the SQL editor)
    -- ------------------------------------------------------------------
    select count(*) into v_cards0 from public.user_cards;
    select count(*) into v_log0 from public.answer_log;
    select count(*) into v_daily0 from public.user_study_daily;
    select count(*) into v_gacha0 from public.user_gacha;

    foreach v_acc in array array[v_tA, v_tB, v_s1, v_s2, v_s3, v_s4, v_sB, v_x] loop
      insert into auth.users (id, aud, role, email, raw_user_meta_data)
      values (v_acc, 'authenticated', 'authenticated', format('zz-live-check-%s@polycards.test', left(v_acc::text, 8)),
              jsonb_build_object('username', 'zz-live-check'));
    end loop;
    insert into public.schools (name, prefecture, school_type, status) values ('ZZライブチェック学園', 'saga', 'jhs_hs', 'approved')
      returning id into v_sc;
    insert into public.teachers (user_id, display_name) values (v_tA, 'A先生'), (v_tB, 'B先生');
    insert into public.school_teachers (school_id, user_id, role, status) values (v_sc, v_tA, 'admin', 'approved'), (v_sc, v_tB, 'teacher', 'approved');
    insert into public.classes (name, school_year, join_code, school_id) values ('zz live A', 2026, public.new_join_code(), v_sc) returning id into v_cA;
    insert into public.classes (name, school_year, join_code, school_id) values ('zz live B', 2026, public.new_join_code(), v_sc) returning id into v_cB;
    insert into public.classes (name, school_year, join_code, school_id, archived) values ('zz live old', 2025, public.new_join_code(), v_sc, true) returning id into v_cArch;
    insert into public.class_teachers (class_id, teacher_id) values (v_cA, v_tA), (v_cArch, v_tA), (v_cB, v_tB);
    insert into public.class_members (class_id, student_id, real_name, nickname) values
      (v_cA, v_s1, 'Student One', 'zzOne'), (v_cA, v_s2, 'Student Two', 'zzTwo'), (v_cA, v_s3, 'Student Three', null),
      (v_cA, v_s4, 'Student Four', 'zzFour'), (v_cB, v_sB, 'Student B', 'zzBee');

    for v_word in select * from (values
        (1, 'store', '店', 'noun', '{}'::text[]),  (2, 'store', '蓄える', 'verb', '{}'),   (3, 'shop', '店', 'noun', '{}'),
        (4, 'fast', '速い', 'adjective', '{}'),     (5, 'fast', '断食', 'noun', '{}'),      (6, 'quick', '速い', 'adjective', '{}'),
        (7, 'sea', '海', 'noun', '{ocean}'),        (8, 'ocean', '大洋', 'noun', '{}'),     (9, 'cat', '猫', 'noun', '{}'),
        (10, 'dog', '犬', 'noun', '{}'),            (11, 'red', '赤い', 'adjective', '{}'), (12, 'run', '走る', 'verb', '{}'),
        (13, 'big', '大きい', 'adjective', '{}'),   (14, 'large', '大きい', 'adjective', '{}'), (15, 'huge', '大きい', 'adjective', '{}'),
        (16, 'great', '大きい', 'adjective', '{}'), (17, 'giant', '大きい', 'adjective', '{}'), (18, 'vast', '大きい', 'adjective', '{}'),
        (19, 'apple', 'りんご', 'noun', '{}'),      (20, 'milk', '牛乳', 'noun', '{}')) w(n, en, ja, pos, alts)
      order by w.n
    loop
      -- The Japanese gets this run's tag (店zz3f9a1c): the library already has store 店, cat 猫…, and
      -- each english + japanese pair is unique (words_library_pair). The made-up words still clash with
      -- each other exactly as planned, because they all share the tag.
      insert into public.words (english, japanese, pos, alt_answers) values (v_word.en, v_word.ja || v_tag, v_word.pos, v_word.alts)
        returning id into v_wid;
      v_w := v_w || v_wid;
    end loop;
    insert into public.decks (name) values ('zz live D1') returning id into v_d1;
    insert into public.decks (name) values ('zz live D2') returning id into v_d2;
    insert into public.decks (name) values ('zz live Short') returning id into v_dShort;
    insert into public.decks (name) values ('zz live Tiny') returning id into v_dTiny;
    insert into public.deck_words (deck_id, word_id, position) select v_d1, v_w[i], i from generate_series(1, 9) i;
    insert into public.deck_words (deck_id, word_id, position) select v_d2, v_w[i], i from generate_series(9, 12) i;
    insert into public.deck_words (deck_id, word_id, position) select v_dShort, v_w[i], i from generate_series(13, 20) i;
    insert into public.deck_words (deck_id, word_id, position) select v_dTiny, v_w[i], i from generate_series(9, 13) i;

    -- Quiz A (class A, first to 10, Japanese → English) and quiz B (class B)
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_create(v_cA, array[v_d1, v_d2], 'jp2en', 'points', 10);
    reset role;
    v_qA := (v_j->>'id')::uuid; v_codeA := v_j->>'code';
    perform set_config('request.jwt.claims', json_build_object('sub', v_tB, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_create(v_cB, array[v_d1], 'en2jp', 'points', 10);
    reset role;
    v_qB := (v_j->>'id')::uuid; v_codeB := v_j->>'code';
    v_hostA := 'live:' || v_qA || ':host'; v_statusA := 'live:' || v_qA || ':status'; v_statusB := 'live:' || v_qB || ':status';

    select count(*) into v_n from public.live_quiz_words w where w.quiz_id = v_qA;
    select q.total_cards into v_i from public.live_quizzes q where q.id = v_qA;
    v_out := v_out || (case when v_codeA ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$' and v_n = 12 and v_i = 10 then 'PASS' else 'FAIL' end)
          || format('  create: a 6-character code, 2 packs sharing a word = 12 words, goal 10 (%s, %s words, total %s)', v_codeA, v_n, v_i) || E'\n';

    -- Realtime test messages, one per topic (as the database would send them). realtime.messages is
    -- stored in daily parts that the Realtime service creates once it is in use; before that, nothing
    -- can be stored (the live quiz still works: realtime.send turns that into a warning). Then the
    -- rows that need stored messages say SKIP and the rest still run.
    begin
      insert into realtime.messages (topic, extension, event, payload, private) values
        (v_hostA, 'broadcast', 'zz-test', '{}', true), (v_statusA, 'broadcast', 'zz-test', '{}', true),
        (v_statusB, 'broadcast', 'zz-test', '{}', true);
      v_rt := true;
    exception when others then
      v_rt := false;
    end;
    if not v_rt then
      v_rtnote := ' — not checked: Realtime has no message storage yet (it appears once the app uses Realtime; run this check again then)';
    end if;

    -- ------------------------------------------------------------------
    -- Single checks: each runs as the given account and is undone straight away.
    -- expect: 'err:<text in the error>' or 'val:<the first column, as text>'
    -- topic: what realtime.topic() returns during the check (Realtime sets it when a channel joins)
    -- ------------------------------------------------------------------
    for v_check in select * from (values
      -- Creating a quiz
      (v_s1, 'create: a student is refused', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''points'', 10)', v_cA, v_d1), 'err:not_teacher', null::text),
      (v_tB, 'create: a teacher of another class is refused', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''points'', 10)', v_cA, v_d1), 'err:not_class_teacher', null),
      (v_tA, 'create: an archived class → class_archived', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''points'', 10)', v_cArch, v_d1), 'err:class_archived', null),
      (v_tA, 'create: no packs → bad_packs', format('select public.live_quiz_create(%L, ''{}''::uuid[], ''jp2en'', ''points'', 10)', v_cA), 'err:bad_packs', null),
      (v_tA, 'create: 6 packs → bad_packs', format('select public.live_quiz_create(%L, array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()], ''jp2en'', ''points'', 10)', v_cA), 'err:bad_packs', null),
      (v_tA, 'create: an unknown pack → deck_not_found', format('select public.live_quiz_create(%L, array[gen_random_uuid()], ''jp2en'', ''points'', 10)', v_cA), 'err:deck_not_found', null),
      (v_tA, 'create: an unknown direction → bad_settings', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''sideways'', ''points'', 10)', v_cA, v_d1), 'err:bad_settings', null),
      (v_tA, 'create: goal 12 points → bad_settings', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''points'', 12)', v_cA, v_d1), 'err:bad_settings', null),
      (v_tA, 'create: points mode without a goal → bad_settings', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''points'', null)', v_cA, v_d1), 'err:bad_settings', null),
      (v_tA, 'create: 5 words (fewer than 8) → not_enough_words', format('select public.live_quiz_create(%L, array[%L]::uuid[], ''jp2en'', ''clear'')', v_cA, v_dTiny), 'err:not_enough_words', null),
      -- Teacher functions: students and other classes' teachers are refused
      (v_s1, 'host board: a student is refused', format('select public.live_quiz_host_board(%L)', v_qA), 'err:not_teacher', null),
      (v_s1, 'start: a student is refused', format('select public.live_quiz_start(%L)', v_qA), 'err:not_teacher', null),
      (v_s1, 'end: a student is refused', format('select public.live_quiz_end(%L)', v_qA), 'err:not_teacher', null),
      (v_s1, 'remove player: a student is refused', format('select public.live_quiz_remove_player(%L, gen_random_uuid())', v_qA), 'err:not_teacher', null),
      (v_s1, 'winners: a student is refused', format('select public.live_quiz_winners(%L)', v_qA), 'err:not_teacher', null),
      (v_tB, 'host board: a teacher of another class is refused', format('select public.live_quiz_host_board(%L)', v_qA), 'err:not_class_teacher', null),
      (v_tB, 'start: a teacher of another class is refused', format('select public.live_quiz_start(%L)', v_qA), 'err:not_class_teacher', null),
      (v_tB, 'end: a teacher of another class is refused', format('select public.live_quiz_end(%L)', v_qA), 'err:not_class_teacher', null),
      (v_tA, 'host board: an unknown quiz → quiz_not_found', 'select public.live_quiz_host_board(gen_random_uuid())', 'err:quiz_not_found', null),
      (v_tA, 'remove player: an unknown player → player_not_found', format('select public.live_quiz_remove_player(%L, gen_random_uuid())', v_qA), 'err:player_not_found', null),
      (v_tA, 'start: nobody in the lobby → no_players', format('select public.live_quiz_start(%L)', v_qA), 'err:no_players', null),
      -- Joining
      (v_sB, 'check: a student of another class → not_in_class', format('select public.live_quiz_check(%L)', v_codeA), 'err:not_in_class', null),
      (v_sB, 'join: a student of another class → not_in_class', format('select public.live_quiz_join(%L)', v_codeA), 'err:not_in_class', null),
      (v_x,  'check: a student in no class → not_in_class', format('select public.live_quiz_check(%L)', v_codeA), 'err:not_in_class', null),
      (v_tA, 'join: the teacher is not a player → not_in_class', format('select public.live_quiz_join(%L)', v_codeA), 'err:not_in_class', null),
      (v_s1, 'check: a code that doesn''t exist → quiz_not_found', 'select public.live_quiz_check(''ZZZZZ1'')', 'err:quiz_not_found', null),
      (v_s1, 'check: lower-case code works (status / needs nickname)', format('select x->>''status'' || ''/'' || (x->>''needs_nickname'') from (select public.live_quiz_check(%L) x) s', lower(v_codeA)), 'val:lobby/false', null),
      (v_s1, 'check: full-width code with a hyphen works', format('select x->>''status'' from (select public.live_quiz_check(%L) x) s',
         translate(left(v_codeA, 3), 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', 'ＡＢＣＤＥＦＧＨＪＫＭＮＰＱＲＳＴＵＶＷＸＹＺ２３４５６７８９') || '－'
         || translate(right(v_codeA, 3), 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', 'ＡＢＣＤＥＦＧＨＪＫＭＮＰＱＲＳＴＵＶＷＸＹＺ２３４５６７８９')), 'val:lobby', null),
      (v_s3, 'check: gives the class id (for choosing a nickname)', format('select (x->>''class_id'' = %L)::text from (select public.live_quiz_check(%L) x) s', v_cA, v_codeA), 'val:true', null),
      (v_s3, 'check: no class nickname yet → needs_nickname true', format('select x->>''needs_nickname'' from (select public.live_quiz_check(%L) x) s', v_codeA), 'val:true', null),
      (v_s3, 'join: no class nickname yet → needs_nickname', format('select public.live_quiz_join(%L)', v_codeA), 'err:needs_nickname', null),
      (v_s1, 'state before joining → not_in_quiz', format('select public.live_quiz_state(%L)', v_qA), 'err:not_in_quiz', null),
      (v_s1, 'answer before joining → not_in_quiz', format('select public.live_quiz_answer(%L, 0)', v_qA), 'err:not_in_quiz', null),
      (v_s1, 'state of another class''s quiz → not_in_quiz', format('select public.live_quiz_state(%L)', v_qB), 'err:not_in_quiz', null),
      -- Internal helpers are not callable
      (v_s1, 'student: internal live_quiz_options', format('select public.live_quiz_options(%L, %L, ''jp2en'')', v_qA, v_w[1]), 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_next', 'select public.live_quiz_next(gen_random_uuid())', 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_finish', format('select public.live_quiz_finish(%L, ''goal'', %L)', v_qA, v_s1), 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_cleanup', 'select public.live_quiz_cleanup()', 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_board', format('select public.live_quiz_board(%L)', v_qA), 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_state_for', 'select public.live_quiz_state_for(gen_random_uuid())', 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_send', format('select public.live_quiz_send(%L, ''x'', ''{}'')', v_statusA), 'err:permission denied', null),
      (v_s1, 'student: internal live_quiz_conflicts', 'select public.live_quiz_conflicts(''a'', ''b'', ''{}'', ''c'', ''d'', ''{}'')', 'err:permission denied', null),
      -- The tables can't be read or written directly
      (v_s1, 'student: select live_quizzes', 'select count(*) from public.live_quizzes', 'err:permission denied', null),
      (v_s1, 'student: select live_quiz_words', 'select count(*) from public.live_quiz_words', 'err:permission denied', null),
      (v_s1, 'student: select live_quiz_players', 'select count(*) from public.live_quiz_players', 'err:permission denied', null),
      (v_s1, 'student: select live_quiz_queue', 'select count(*) from public.live_quiz_queue', 'err:permission denied', null),
      (v_s1, 'student: select live_quiz_current', 'select count(*) from public.live_quiz_current', 'err:permission denied', null),
      (v_s1, 'student: insert a player', format('insert into public.live_quiz_players (quiz_id, user_id, nickname) values (%L, %L, ''x'') returning 1', v_qA, v_s1), 'err:permission denied', null),
      (v_s1, 'student: update a quiz', 'update public.live_quizzes set status = ''finished'' returning 1', 'err:permission denied', null),
      (v_s1, 'student: delete players', 'delete from public.live_quiz_players returning 1', 'err:permission denied', null),
      (v_tA, 'teacher: select live_quiz_players directly', 'select count(*) from public.live_quiz_players', 'err:permission denied', null),
      -- Realtime: who may listen, and nobody may broadcast
      (v_s1, 'realtime helper: a student is not a host', format('select public.live_quiz_is_host(%L)', v_hostA), 'val:false', null),
      (v_tA, 'realtime helper: the class teacher is the host', format('select public.live_quiz_is_host(%L)', v_hostA), 'val:true', null),
      (v_tB, 'realtime helper: another class''s teacher is not the host', format('select public.live_quiz_is_host(%L)', v_hostA), 'val:false', null),
      (v_s1, 'realtime helper: a class member may watch the status', format('select public.live_quiz_can_watch(%L)', v_statusA), 'val:true', null),
      (v_tA, 'realtime helper: the class teacher may watch the status', format('select public.live_quiz_can_watch(%L)', v_statusA), 'val:true', null),
      (v_sB, 'realtime helper: another class''s student may not watch', format('select public.live_quiz_can_watch(%L)', v_statusA), 'val:false', null),
      (v_s1, 'realtime helper: the host topic is not a status topic', format('select public.live_quiz_can_watch(%L)', v_hostA), 'val:false', null),
      (v_s1, 'realtime helper: a made-up topic', 'select public.live_quiz_can_watch(''live:nope:status'')', 'val:false', null),
      (v_s1, 'realtime: a student hears nothing on the host topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_hostA), 'val:false', v_hostA),
      (v_s1, 'realtime: a student hears the class''s status topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_statusA), 'val:true', v_statusA),
      (v_s1, 'realtime: a student hears nothing on another class''s status topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_statusB), 'val:false', v_statusB),
      (v_sB, 'realtime: another class''s student hears nothing on this status topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_statusA), 'val:false', v_statusA),
      (v_tA, 'realtime: the class teacher hears the host topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_hostA), 'val:true', v_hostA),
      (v_tB, 'realtime: another class''s teacher hears nothing on the host topic', format('select (count(*) > 0)::text from realtime.messages where topic = %L', v_hostA), 'val:false', v_hostA),
      (v_s1, 'realtime: a student can''t broadcast', format('insert into realtime.messages (topic, extension, event, payload, private) values (%L, ''broadcast'', ''x'', ''{}'', true) returning 1', v_statusA), 'err:row-level security', v_statusA),
      (v_tA, 'realtime: a teacher can''t broadcast either', format('insert into realtime.messages (topic, extension, event, payload, private) values (%L, ''broadcast'', ''x'', ''{}'', true) returning 1', v_hostA), 'err:row-level security', v_hostA)
    ) as c(who, label, stmt, expect, topic)
    loop
      if v_check.topic is not null and not v_rt then
        v_out := v_out || 'SKIP  ' || v_check.label || v_rtnote || E'\n';
        continue;
      end if;
      begin
        perform set_config('request.jwt.claims', json_build_object('sub', v_check.who, 'role', 'authenticated')::text, true);
        perform set_config('realtime.topic', coalesce(v_check.topic, ''), true);
        set local role authenticated;
        execute v_check.stmt into v_txt;
        reset role;
        raise exception 'zz_check_value:%', coalesce(v_txt, 'null');
      exception when others then
        reset role;
        if sqlerrm like 'zz_check_value:%' then
          v_got := substr(sqlerrm, length('zz_check_value:') + 1);
          v_ok := v_check.expect = 'val:' || v_got;
          v_out := v_out || (case when v_ok then 'PASS  ' else 'FAIL  ' end) || v_check.label
                || (case when v_ok then '' else ' (got ' || left(v_got, 200) || ', expected ' || v_check.expect || ')' end) || E'\n';
        else
          v_ok := v_check.expect like 'err:%' and position(substr(v_check.expect, 5) in sqlerrm) > 0;
          v_out := v_out || (case when v_ok then 'PASS  ' else 'FAIL  ' end) || v_check.label || ' (' || sqlerrm || ')'
                || (case when v_ok then '' else ' expected ' || v_check.expect end) || E'\n';
        end if;
      end;
    end loop;
    perform set_config('realtime.topic', '', true);

    -- ------------------------------------------------------------------
    -- Step-by-step flows (state carries over; all rolled back at the end)
    -- ------------------------------------------------------------------

    -- 1. Too few fair wrong options: the setup screen gets the words
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform public.live_quiz_create(v_cA, array[v_dShort], 'en2jp', 'clear');
      v_txt := 'no error'; v_detail := null;
    exception when others then
      v_txt := sqlerrm;
      get stacked diagnostics v_detail = pg_exception_detail;
    end;
    reset role;
    v_ok := v_txt = 'not_enough_words' and (v_detail::jsonb->>'count')::int = 8
            and (v_detail::jsonb->'words') ? 'big' and (v_detail::jsonb->'words') ? 'apple';
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end)
          || format('  create: 8 words, six of them 大きい → not_enough_words listing the words (%s %s)', v_txt, coalesce(v_detail, '')) || E'\n';

    -- 2. Wrong options never conflict with the answer and never look the same (many questions)
    v_ok := true; v_got := '';
    for v_i in 1..40 loop
      for v_word in select w.word_id, w.english, w.japanese, w.pos, d.dir
                    from public.live_quiz_words w cross join unnest(array['en2jp', 'jp2en']) d(dir)
                    where w.quiz_id = v_qA loop
        v_opts := public.live_quiz_options(v_qA, v_word.word_id, v_word.dir);
        if cardinality(v_opts) <> 3 or v_word.word_id = any (v_opts) then
          v_ok := false; v_got := format('%s %s: %s options', v_word.english, v_word.japanese, cardinality(v_opts));
        end if;
        -- the made-up clashes: store 店 / store 蓄える, store 店 / shop 店, fast 速い / fast 断食,
        -- fast 速い / quick 速い, sea 海 (alternate ocean) / ocean 大洋
        if exists (select 1 from (values (1, 2), (1, 3), (4, 5), (4, 6), (7, 8)) p(a, b)
                   where (v_word.word_id = v_w[p.a] and v_w[p.b] = any (v_opts))
                      or (v_word.word_id = v_w[p.b] and v_w[p.a] = any (v_opts))) then
          v_ok := false; v_got := format('%s %s got a clashing option', v_word.english, v_word.japanese);
        end if;
        select count(distinct case when v_word.dir = 'en2jp' then w.japanese else lower(w.english) end),
               bool_or(case when v_word.dir = 'en2jp' then w.japanese = v_word.japanese else lower(w.english) = lower(v_word.english) end)
          into v_n, v_seen
        from public.live_quiz_words w where w.quiz_id = v_qA and w.word_id = any (v_opts);
        if v_n <> 3 or v_seen then
          v_ok := false; v_got := format('%s %s (%s): two options look the same', v_word.english, v_word.japanese, v_word.dir);
        end if;
        -- cat 猫 is a noun and there are enough fair nouns: all three wrong options are nouns
        if v_word.word_id = v_w[9] and exists (select 1 from public.live_quiz_words w
                                                 where w.quiz_id = v_qA and w.word_id = any (v_opts) and w.pos is distinct from 'noun') then
          v_ok := false; v_got := 'cat 猫 got a wrong option that is not a noun';
        end if;
      end loop;
    end loop;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end)
          || '  wrong options: 960 questions, never a clash (store 店 / 蓄える, fast 速い / 断食, sea / ocean), never two alike, same part of speech first'
          || (case when v_ok then '' else ' (' || v_got || ')' end) || E'\n';

    -- 3. Lobby: three students join; a rejoin keeps the same player
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_join(lower(v_codeA));
    v_j2 := public.live_quiz_join(v_codeA);
    reset role;
    v_out := v_out || (case when v_j->>'status' = 'lobby' and v_j->'question' = 'null'::jsonb
                             and v_j->'me'->>'player_id' = v_j2->'me'->>'player_id' then 'PASS' else 'FAIL' end)
          || '  join: lobby, no question yet; joining again is the same player' || E'\n';
    v_p1 := (v_j->'me'->>'player_id')::uuid;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s2, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_p2 := (public.live_quiz_join(v_codeA)->'me'->>'player_id')::uuid;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.live_quiz_join(v_codeA);
    begin
      perform public.live_quiz_answer(v_qA, 0);
      v_txt := 'no error';
    exception when others then v_txt := sqlerrm;
    end;
    reset role;
    v_out := v_out || (case when v_txt = 'quiz_not_playing' then 'PASS' else 'FAIL' end) || '  answer in the lobby → quiz_not_playing (' || v_txt || ')' || E'\n';

    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_host_board(v_qA);
    reset role;
    v_ok := (v_j->>'player_count')::int = 3 and jsonb_array_length(v_j->'players') = 3
            and position(v_s1::text in v_j::text) = 0 and position(v_s2::text in v_j::text) = 0
            and position(v_s4::text in v_j::text) = 0 and position('user_id' in v_j::text) = 0;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  host board: 3 players, nicknames and quiz-local ids only (no user ids)' || E'\n';
    select count(*) into v_n from realtime.messages m
    where m.topic = v_hostA and m.event = 'player' and (m.payload->>'joined')::boolean
      and position(v_s1::text in m.payload::text) = 0 and position(v_s4::text in m.payload::text) = 0;
    v_out := v_out || (case when not v_rt then 'SKIP' when v_n = 3 then 'PASS' else 'FAIL' end)
          || format('  realtime: 3 join messages on the host topic, no user ids (%s)', v_n) || (case when v_rt then '' else v_rtnote end) || E'\n';

    -- 4. Start: every player gets a question without any hint of the answer
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_start(v_qA);
    reset role;
    select count(*) into v_n from realtime.messages m where m.topic = v_statusA and m.event = 'status' and m.payload->>'status' = 'playing';
    v_out := v_out || (case when v_j->'quiz'->>'status' = 'playing' and (v_n = 1 or not v_rt) then 'PASS' else 'FAIL' end)
          || format('  start: playing, one status message for the class (%s)', case when v_rt then v_n::text else 'message not checked' end) || E'\n';
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_state(v_qA);
    reset role;
    v_ok := (select array_agg(k order by k) from jsonb_object_keys(v_j->'question') k) = array['direction', 'options', 'pos', 'prompt', 'seq']
        and (select array_agg((o->>'id')::int order by (o->>'id')::int) from jsonb_array_elements(v_j->'question'->'options') o) = array[0, 1, 2, 3]
        and not exists (select 1 from jsonb_array_elements(v_j->'question'->'options') o
                        where (select array_agg(k order by k) from jsonb_object_keys(o) k) <> array['id', 'text'])
        and position('correct_' in v_j::text) = 0 and position('correct' in (v_j->'question')::text) = 0
        and not exists (select 1 from unnest(v_w) w where position(w::text in v_j::text) > 0);
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end)
          || '  state: the question has options 0–3 with text only; no word id, nothing marked correct' || E'\n';

    -- 5. A wrong answer: 2-second lockout measured on the server, combo reset, the answer shown
    select array_position(c.options, c.word_id) - 1, c.seq into v_c, v_seq
    from public.live_quiz_current c where c.player_id = v_p1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_answer(v_qA, (v_c + 1) % 4, v_seq);
    reset role;
    v_ok := not (v_j->>'right')::boolean and (v_j->>'correct_option')::int = v_c and (v_j->>'locked_ms')::int between 1 and 2000
            and (v_j->'me'->>'score')::int = 0 and (v_j->'me'->>'combo')::int = 0 and v_j->>'correct_text' is not null
            and not exists (select 1 from unnest(v_w) w where position(w::text in v_j::text) > 0);
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end)
          || format('  wrong answer: the right option is shown (%s), locked_ms %s, score 0, no word id in the reply', v_j->>'correct_option', v_j->>'locked_ms') || E'\n';
    select c.seq into v_seq from public.live_quiz_current c where c.player_id = v_p1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_answer(v_qA, 0);
    v_j2 := public.live_quiz_answer(v_qA, 1);
    reset role;
    select p.wrong + p.correct into v_n from public.live_quiz_players p where p.id = v_p1;
    v_ok := (v_j->>'locked')::boolean and (v_j2->>'locked')::boolean and (v_j->'me'->>'score')::int = 0 and v_n = 1
            and (select c.seq from public.live_quiz_current c where c.player_id = v_p1) = v_seq;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  lockout: two answers within 2 s → locked, nothing counted, same question' || E'\n';

    -- 6. After the lockout: right → +1 and combo 1; a stale double tap counts nothing; option 4 is refused
    update public.live_quiz_players p set locked_until = clock_timestamp() - interval '1 second' where p.id = v_p1;
    select array_position(c.options, c.word_id) - 1, c.seq into v_c, v_seq from public.live_quiz_current c where c.player_id = v_p1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_answer(v_qA, v_c, v_seq);
    v_j2 := public.live_quiz_answer(v_qA, v_c, v_seq);   -- the same tap again: the question has moved on
    begin
      perform public.live_quiz_answer(v_qA, 4);
      v_txt := 'no error';
    exception when others then v_txt := sqlerrm;
    end;
    reset role;
    v_out := v_out || (case when (v_j->>'right')::boolean and (v_j->'me'->>'score')::int = 1 and (v_j->'me'->>'combo')::int = 1
                             and (v_j2->>'stale')::boolean and (v_j2->'me'->>'score')::int = 1 then 'PASS' else 'FAIL' end)
          || '  right answer: score 1, combo 1; the same tap twice counts once (stale)' || E'\n';
    v_out := v_out || (case when v_txt = 'bad_option' then 'PASS' else 'FAIL' end) || '  answer option 4 → bad_option (' || v_txt || ')' || E'\n';

    -- 7. Rejoin (a refreshed iPad) keeps the score
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_join(v_codeA);
    reset role;
    v_out := v_out || (case when (v_j->'me'->>'score')::int = 1 and (v_j->'me'->>'player_id')::uuid = v_p1
                             and v_j->'question'->>'prompt' is not null then 'PASS' else 'FAIL' end)
          || '  rejoin while playing: same player, score kept, a question on screen' || E'\n';

    -- 8. The teacher removes s2: s2 can't come back into this quiz
    perform set_config('request.jwt.claims', json_build_object('sub', v_tB, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin
      perform public.live_quiz_remove_player(v_qA, v_p2);
      v_txt := 'no error';
    exception when others then v_txt := sqlerrm;
    end;
    reset role;
    v_out := v_out || (case when v_txt = 'not_class_teacher' then 'PASS' else 'FAIL' end) || '  remove player: another class''s teacher is refused (' || v_txt || ')' || E'\n';
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_remove_player(v_qA, v_p2);
    reset role;
    v_got := '';
    perform set_config('request.jwt.claims', json_build_object('sub', v_s2, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.live_quiz_state(v_qA); v_got := v_got || 'no error/'; exception when others then v_got := v_got || sqlerrm || '/'; end;
    begin perform public.live_quiz_join(v_codeA); v_got := v_got || 'no error/'; exception when others then v_got := v_got || sqlerrm || '/'; end;
    begin perform public.live_quiz_check(v_codeA); v_got := v_got || 'no error'; exception when others then v_got := v_got || sqlerrm; end;
    begin perform public.live_quiz_answer(v_qA, 0); v_got := v_got || '/no error'; exception when others then v_got := v_got || '/' || sqlerrm; end;
    reset role;
    select count(*) into v_n from realtime.messages m where m.topic = v_statusA and m.event = 'removed' and m.payload->>'player_id' = v_p2::text;
    v_out := v_out || (case when v_got = 'removed_from_quiz/removed_from_quiz/removed_from_quiz/removed_from_quiz'
                             and (v_j->>'player_count')::int = 2 and (v_n = 1 or not v_rt) then 'PASS' else 'FAIL' end)
          || format('  removed: state / join / check / answer → removed_from_quiz, 2 players left, the class is told (%s%s)', v_got,
                    case when v_rt then '' else '; message not checked' end) || E'\n';

    -- 9. First to 10 wins; the quiz ends for everyone
    perform set_config('request.jwt.claims', json_build_object('sub', v_s4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_state(v_qA);
    reset role;
    select array_position(c.options, c.word_id) - 1 into v_c from public.live_quiz_current c
      join public.live_quiz_players p on p.id = c.player_id where p.quiz_id = v_qA and p.user_id = v_s4;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.live_quiz_answer(v_qA, v_c);
    reset role;
    for v_i in 1..20 loop
      select array_position(c.options, c.word_id) - 1 into v_c from public.live_quiz_current c where c.player_id = v_p1;
      exit when v_c is null;
      perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
      set local role authenticated;
      v_j := public.live_quiz_answer(v_qA, v_c);
      reset role;
      exit when v_j->>'status' = 'finished';
    end loop;
    v_ok := v_j->>'status' = 'finished' and (v_j->'me'->>'score')::int = 10 and (v_j->'me'->>'winner')::boolean
            and (v_j->'me'->>'place')::int = 1 and v_j->'question' = 'null'::jsonb;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end)
          || format('  goal: the 10th right answer wins at once (status %s, score %s, place %s)', v_j->>'status', v_j->'me'->>'score', v_j->'me'->>'place') || E'\n';
    select q.end_reason || '/' || cardinality(q.winner_ids) || '/' || (q.winner_ids[1] = v_s1) into v_got from public.live_quizzes q where q.id = v_qA;
    select count(*) into v_n from realtime.messages m where m.topic = v_statusA and m.event = 'status' and m.payload->>'status' = 'finished';
    v_out := v_out || (case when v_got = 'goal/1/true' and (v_n = 1 or not v_rt) then 'PASS' else 'FAIL' end)
          || format('  goal: end_reason goal, exactly one winner, the class is told (%s%s)', v_got,
                    case when v_rt then '' else '; message not checked' end) || E'\n';
    perform set_config('request.jwt.claims', json_build_object('sub', v_s4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.live_quiz_answer(v_qA, 0); v_txt := 'no error'; exception when others then v_txt := sqlerrm; end;
    v_j := public.live_quiz_state(v_qA);
    reset role;
    v_out := v_out || (case when v_txt = 'quiz_not_playing' and (v_j->'me'->>'place')::int = 2 and not (v_j->'me'->>'winner')::boolean
                             and (v_j->'me'->>'score')::int = 1 then 'PASS' else 'FAIL' end)
          || format('  after the goal: another answer → %s; the other student sees place %s, score %s', v_txt, v_j->'me'->>'place', v_j->'me'->>'score') || E'\n';
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_winners(v_qA);
    reset role;
    v_out := v_out || (case when jsonb_array_length(v_j) = 1 and (v_j->0->>'student_id')::uuid = v_s1 and v_j->0->>'nickname' = 'zzOne'
                        then 'PASS' else 'FAIL' end) || '  winners (for the ticket button): the one winner' || E'\n';
    select count(*) into v_n from pg_proc p
    where p.proname = 'live_quiz_answer' and p.pronamespace = 'public'::regnamespace and p.prosrc ~* 'for\s+update';
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  answers lock the quiz row (only one student can reach the goal first)' || E'\n';

    -- 10. Clear mode, both directions: total = words × 2; a wrong card comes back; the win is at total
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_create(v_cA, array[v_d1, v_d2], 'mixed', 'clear');
    reset role;
    v_qC := (v_j->>'id')::uuid; v_codeC := v_j->>'code';
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_p1 := (public.live_quiz_join(v_codeC)->'me'->>'player_id')::uuid;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.live_quiz_start(v_qC);
    reset role;
    select array_position(c.options, c.word_id) - 1, c.word_id, c.direction into v_c, v_cardW, v_cardD
    from public.live_quiz_current c where c.player_id = v_p1;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_answer(v_qC, (v_c + 1) % 4);
    reset role;
    select (qq.pos = (select max(q2.pos) from public.live_quiz_queue q2 where q2.player_id = v_p1)) and not qq.cleared into v_ok
    from public.live_quiz_queue qq where qq.player_id = v_p1 and qq.word_id = v_cardW and qq.direction = v_cardD;
    v_out := v_out || (case when (v_j->>'total')::int = 24 and (v_j->'me'->>'progress')::int = 0 and v_ok then 'PASS' else 'FAIL' end)
          || format('  clear mode: total %s (12 words × 2 directions); the missed card goes to the back', v_j->>'total') || E'\n';
    update public.live_quiz_players p set locked_until = null where p.id = v_p1;
    v_rights := 0; v_seen := false;
    for v_i in 1..40 loop
      select array_position(c.options, c.word_id) - 1 into v_c from public.live_quiz_current c where c.player_id = v_p1;
      exit when v_c is null;
      if exists (select 1 from public.live_quiz_current c where c.player_id = v_p1 and c.word_id = v_cardW and c.direction = v_cardD) then
        v_seen := true;
      end if;
      perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
      set local role authenticated;
      v_j := public.live_quiz_answer(v_qC, v_c);
      reset role;
      v_rights := v_rights + 1;
      exit when v_j->>'status' = 'finished';
    end loop;
    v_out := v_out || (case when v_seen and v_rights = 24 and v_j->>'status' = 'finished' and (v_j->'me'->>'winner')::boolean
                             and (v_j->'me'->>'progress')::int = 24 then 'PASS' else 'FAIL' end)
          || format('  clear mode: the missed card came back (%s); won on the 24th right answer (%s)', case when v_seen then 'yes' else 'no' end, v_rights) || E'\n';

    -- 11. Ending early: the highest score wins, ties share
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_create(v_cA, array[v_d1, v_d2], 'en2jp', 'points', 30);
    reset role;
    v_qE := (v_j->>'id')::uuid; v_codeE := v_j->>'code';
    foreach v_acc in array array[v_s1, v_s4] loop
      perform set_config('request.jwt.claims', json_build_object('sub', v_acc, 'role', 'authenticated')::text, true);
      set local role authenticated;
      perform public.live_quiz_join(v_codeE);
      reset role;
    end loop;
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.live_quiz_start(v_qE);
    reset role;
    for v_i in 1..2 loop
      foreach v_acc in array array[v_s1, v_s4] loop
        select array_position(c.options, c.word_id) - 1 into v_c from public.live_quiz_current c
          join public.live_quiz_players p on p.id = c.player_id where p.quiz_id = v_qE and p.user_id = v_acc;
        perform set_config('request.jwt.claims', json_build_object('sub', v_acc, 'role', 'authenticated')::text, true);
        set local role authenticated;
        perform public.live_quiz_answer(v_qE, v_c);
        reset role;
      end loop;
    end loop;
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_end(v_qE);
    reset role;
    select q.end_reason || '/' || cardinality(q.winner_ids) into v_got from public.live_quizzes q where q.id = v_qE;
    v_got := v_got || '/';
    foreach v_acc in array array[v_s1, v_s4] loop
      perform set_config('request.jwt.claims', json_build_object('sub', v_acc, 'role', 'authenticated')::text, true);
      set local role authenticated;
      v_j2 := public.live_quiz_state(v_qE);
      reset role;
      v_got := v_got || (v_j2->'me'->>'place') || (case when (v_j2->'me'->>'winner')::boolean then 'W' else '-' end);
    end loop;
    v_out := v_out || (case when v_got = 'teacher/2/1W1W' and jsonb_array_length(v_j->'winners') = 2 then 'PASS' else 'FAIL' end)
          || format('  end early with a tie: both winners, both 1st (%s)', v_got) || E'\n';

    -- 12. One open quiz per class: a new quiz finishes the class's open one
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_qF := (public.live_quiz_create(v_cA, array[v_d1], 'jp2en', 'points', 10)->>'id')::uuid;
    v_j := public.live_quiz_create(v_cA, array[v_d1], 'jp2en', 'points', 10);
    reset role;
    v_qG := (v_j->>'id')::uuid; v_codeG := v_j->>'code';
    select q.status || '/' || q.end_reason into v_got from public.live_quizzes q where q.id = v_qF;
    v_out := v_out || (case when v_got = 'finished/teacher' then 'PASS' else 'FAIL' end) || '  one open quiz per class: the older one is finished (' || v_got || ')' || E'\n';

    -- 13. Auto-close after 2 hours (each call checks its own quiz)
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.live_quiz_join(v_codeG);
    reset role;
    update public.live_quizzes q set created_at = now() - interval '3 hours' where q.id = v_qG;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s1, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_j := public.live_quiz_state(v_qG);
    begin perform public.live_quiz_answer(v_qG, 0); v_txt := 'no error'; exception when others then v_txt := sqlerrm; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', v_s4, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin perform public.live_quiz_check(v_codeG); v_got := 'no error'; exception when others then v_got := sqlerrm; end;
    reset role;
    v_out := v_out || (case when v_j->>'status' = 'finished' and v_j->>'end_reason' = 'timeout' and v_txt = 'quiz_not_playing'
                             and v_got = 'quiz_finished' then 'PASS' else 'FAIL' end)
          || format('  auto-close: 3 hours old → finished (timeout); answer → %s; a new student → %s', v_txt, v_got) || E'\n';

    -- 14. live_quiz_create sweeps every old quiz and deletes finished ones older than 7 days
    update public.live_quizzes q set created_at = now() - interval '3 hours' where q.id = v_qB;
    insert into public.live_quizzes (class_id, code, deck_ids, direction, goal_mode, goal_points, status, created_at, ended_at, end_reason)
    values (v_cB, 'ZZZZZZ', array[v_d1], 'jp2en', 'points', 10, 'finished', now() - interval '9 days', now() - interval '8 days', 'teacher')
    returning id into v_qOld;
    perform set_config('request.jwt.claims', json_build_object('sub', v_tA, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_qH := (public.live_quiz_create(v_cA, array[v_d1], 'jp2en', 'points', 10)->>'id')::uuid;
    reset role;
    select q.status || '/' || q.end_reason into v_got from public.live_quizzes q where q.id = v_qB;
    select count(*) into v_n from public.live_quizzes q where q.id = v_qOld;
    v_out := v_out || (case when v_got = 'finished/timeout' and v_n = 0 then 'PASS' else 'FAIL' end)
          || format('  create sweeps: another class''s 3-hour-old quiz → %s; an 8-day-old finished quiz deleted (%s left)', v_got, v_n) || E'\n';

    -- 15. Signed out (anon) can't call anything
    set local role anon;
    begin perform public.live_quiz_check(v_codeA); v_txt := 'no error'; exception when others then v_txt := sqlerrm; end;
    begin perform public.live_quiz_create(v_cA, array[v_d1], 'jp2en', 'points', 10); v_got := 'no error'; exception when others then v_got := sqlerrm; end;
    reset role;
    v_out := v_out || (case when v_txt like '%permission denied%' and v_got like '%permission denied%' then 'PASS' else 'FAIL' end)
          || '  signed out (anon): check and create refused (' || v_txt || ')' || E'\n';

    -- 16. The study data is untouched
    select count(*) = v_cards0 into v_ok from public.user_cards;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  user_cards unchanged' || E'\n';
    select count(*) = v_log0 into v_ok from public.answer_log;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  answer_log unchanged' || E'\n';
    select count(*) = v_daily0 into v_ok from public.user_study_daily;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  user_study_daily unchanged' || E'\n';
    select count(*) = v_gacha0 into v_ok from public.user_gacha;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  user_gacha unchanged' || E'\n';

    raise exception 'polycards_check_done';
  exception when others then
    reset role;
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- ------------------------------------------------------------------
  -- Structure (nothing to undo)
  -- ------------------------------------------------------------------
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace and (p.proname like 'live\_quiz%' or p.proname = 'live_quizzes_broadcast')
    and p.prosrc ~* '(user_cards|answer_log|user_study_|user_gacha|ticket_|user_game_bests|record_answer)';
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end)
        || format('  no live quiz function mentions cards, the answer log, study stats, gacha, tickets or game bests (%s)', v_n) || E'\n';
  select string_agg(p.proname, ', ') into v_got from pg_proc p
  where p.pronamespace = 'public'::regnamespace and (p.proname like 'live\_quiz%' or p.proname = 'live_quizzes_broadcast')
    and (coalesce(array_to_string(p.proconfig, ','), '') not like '%search_path=""%'
         or (not p.prosecdef and p.proname not in ('live_quiz_norm_en', 'live_quiz_norm_ja', 'live_quiz_conflicts',
                                                   'live_quiz_option_key', 'live_quiz_directions', 'live_quiz_topic_quiz')));
  v_out := v_out || (case when v_got is null then 'PASS' else 'FAIL' end)
        || '  every live quiz function has an empty search_path; all but the pure text helpers are SECURITY DEFINER'
        || (case when v_got is null then '' else ' (' || v_got || ')' end) || E'\n';
  select string_agg(r || ' ' || t || ' ' || pv, ', ') into v_got
  from unnest(array['anon', 'authenticated']) r,
       unnest(array['live_quizzes', 'live_quiz_words', 'live_quiz_players', 'live_quiz_queue', 'live_quiz_current']) t,
       unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) pv
  where has_table_privilege(r, 'public.' || t, pv);
  v_out := v_out || (case when v_got is null then 'PASS' else 'FAIL' end) || '  no table privileges for anon / authenticated'
        || (case when v_got is null then '' else ' (' || v_got || ')' end) || E'\n';
  select string_agg(p.proname, ', ') into v_got from pg_proc p
  where p.pronamespace = 'public'::regnamespace and (p.proname like 'live\_quiz%' or p.proname = 'live_quizzes_broadcast')
    and has_function_privilege('anon', p.oid, 'EXECUTE');
  v_out := v_out || (case when v_got is null then 'PASS' else 'FAIL' end) || '  anon can execute no live quiz function'
        || (case when v_got is null then '' else ' (' || v_got || ')' end) || E'\n';
  select string_agg(p.proname, ', ' order by p.proname) into v_got from pg_proc p
  where p.pronamespace = 'public'::regnamespace and p.proname like 'live\_quiz%'
    and has_function_privilege('authenticated', p.oid, 'EXECUTE');
  v_out := v_out || (case when v_got = 'live_quiz_answer, live_quiz_can_watch, live_quiz_check, live_quiz_create, live_quiz_end, live_quiz_host_board, live_quiz_is_host, live_quiz_join, live_quiz_remove_player, live_quiz_start, live_quiz_state, live_quiz_winners'
                      then 'PASS' else 'FAIL' end)
        || '  signed-in users can execute exactly the 10 RPCs + the 2 Realtime policy helpers (' || coalesce(v_got, 'none') || ')' || E'\n';
  select count(*) filter (where cmd = 'SELECT' and roles = array['authenticated']::name[]), count(*) into v_n, v_i
  from pg_policies where schemaname = 'realtime' and tablename = 'messages' and policyname like 'Live quiz:%';
  v_out := v_out || (case when v_n = 2 and v_i = 2 then 'PASS' else 'FAIL' end)
        || format('  realtime.messages: 2 live quiz policies, both SELECT for authenticated only (%s of %s)', v_n, v_i) || E'\n';
  select count(*) into v_n from pg_policies
  where schemaname = 'realtime' and tablename = 'messages' and cmd = 'SELECT'
    and ((policyname = 'Live quiz: teachers hear the host topic' and qual ~ 'live_quiz_is_host' and qual !~ 'live_quiz_can_watch')
      or (policyname = 'Live quiz: the class hears the status topic' and qual ~ 'live_quiz_can_watch' and qual !~ 'live_quiz_is_host'))
    and qual ~ 'realtime\.topic\(\)' and qual ~ 'broadcast';
  v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end)
        || '  realtime.messages: the host policy uses live_quiz_is_host, the status policy live_quiz_can_watch, both on realtime.topic()' || E'\n';
  select count(*) into v_n from pg_policies
  where schemaname = 'realtime' and tablename = 'messages' and cmd in ('INSERT', 'ALL', 'UPDATE')
    and (qual ~ 'live_quiz' or with_check ~ 'live_quiz' or policyname ilike '%live%');
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  realtime.messages: no insert / update policy for the live quiz' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
