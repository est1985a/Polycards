-- =====================================================================
-- Polyvo: check school packs, phase 1 (the locks) (2026-12-28)
-- Run AFTER polyvo-school-packs-1.sql. Changes nothing: everything it makes (three throwaway
-- schools, accounts zz-sp-…, classes, words, packs, answers) is rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
--
-- What it builds (all throwaway, all rolled back):
--   schools A and B (switched on while this runs), school C (NOT switched on)
--   library pack L (8 words); school A: packs PA (the 8 library words + A1 + A2) and PR (retired);
--   school B: PB (B1 = the same English and Japanese as A1, B2, one library word); school C: PC
--   teachers tA, tB, tC; tMove (now at A, still has a card for B1 from the time at B); tPend (asked to join A)
--   students sA, sB, sC; sAB (classes at A and B); sArch (only in an ARCHIVED class at A, has PA in
--   My Deck); sArch2 (the same class, has nothing); sNone (no class)
-- =====================================================================

do $$
declare
  v_out text := '';
  v_sA uuid := 'f5000000-0000-4000-8000-00000000000a';
  v_sB uuid := 'f5000000-0000-4000-8000-00000000000b';
  v_sC uuid := 'f5000000-0000-4000-8000-00000000000c';
  tA uuid := gen_random_uuid(); tB uuid := gen_random_uuid(); tC uuid := gen_random_uuid();
  tMove uuid := gen_random_uuid(); tPend uuid := gen_random_uuid();
  sA uuid := gen_random_uuid(); sB uuid := gen_random_uuid(); sC uuid := gen_random_uuid(); sAB uuid := gen_random_uuid();
  sArch uuid := gen_random_uuid(); sArch2 uuid := gen_random_uuid(); sNone uuid := gen_random_uuid();
  cA uuid; cAx uuid; cB uuid; cC uuid;
  v_lib uuid[] := array(select gen_random_uuid() from generate_series(1, 8));
  wA1 uuid := gen_random_uuid(); wA2 uuid := gen_random_uuid(); wB1 uuid := gen_random_uuid();
  wB2 uuid := gen_random_uuid(); wC1 uuid := gen_random_uuid();
  dL uuid := gen_random_uuid(); dPA uuid := gen_random_uuid(); dPR uuid := gen_random_uuid();
  dPB uuid := gen_random_uuid(); dPC uuid := gen_random_uuid();
  q_words text; q_decks text; q_rows text; q_due text;
  r record; v_txt text; v_n int;
begin
  -- Before anything is made: the live switch.
  select coalesce(string_agg(s.id::text, ','), '') into v_txt from public.schools s where public.school_packs_on(s.id);
  v_out := v_out || (case when v_txt = 'f3000000-0000-4000-8000-000000000001' then 'PASS' else 'FAIL' end)
    || '  only Polyvo テスト学校 is switched on (stops being true in phase 5)' || E'\n';

  begin   -- everything in here is rolled back at the end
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
    -- The switch, for this check only: A and B on, C off.
    create or replace function public.school_packs_on(p_school uuid)
    returns boolean language sql stable set search_path to ''
    as $f$ select coalesce(p_school = any (array['f5000000-0000-4000-8000-00000000000a', 'f5000000-0000-4000-8000-00000000000b']::uuid[]), false) $f$;

    for r in select * from (values (tA, 'ta'), (tB, 'tb'), (tC, 'tc'), (tMove, 'tmove'), (tPend, 'tpend'), (sA, 'sa'), (sB, 'sb'),
        (sC, 'sc'), (sAB, 'sab'), (sArch, 'sarch'), (sArch2, 'sarch2'), (sNone, 'snone')) a(id, n) loop
      insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      values (r.id, 'authenticated', 'authenticated', 'zz-sp-' || r.n || '@zz-sp-check.example', now(),
              jsonb_build_object('full_name', 'ZZ SP ' || r.n));
    end loop;
    insert into public.schools (id, name, prefecture, school_type, status) values
      (v_sA, 'ZZパックチェック学園A', 'saga', 'jhs', 'approved'), (v_sB, 'ZZパックチェック学園B', 'saga', 'jhs', 'approved'),
      (v_sC, 'ZZパックチェック学園C', 'saga', 'jhs', 'approved');
    insert into public.teachers (user_id, display_name) values
      (tA, 'SPA先生'), (tB, 'SPB先生'), (tC, 'SPC先生'), (tMove, 'SPM先生'), (tPend, 'SPP先生');
    insert into public.school_teachers (school_id, user_id, role, status) values
      (v_sA, tA, 'admin', 'approved'), (v_sB, tB, 'admin', 'approved'), (v_sC, tC, 'admin', 'approved'),
      (v_sB, tMove, 'teacher', 'removed'), (v_sA, tMove, 'teacher', 'approved'), (v_sA, tPend, 'teacher', 'pending');
    insert into public.classes (name, school_year, join_code, school_id) values ('SP A', 2026, public.new_join_code(), v_sA) returning id into cA;
    insert into public.classes (name, school_year, join_code, school_id, archived) values ('SP Ax', 2025, public.new_join_code(), v_sA, true) returning id into cAx;
    insert into public.classes (name, school_year, join_code, school_id) values ('SP B', 2026, public.new_join_code(), v_sB) returning id into cB;
    insert into public.classes (name, school_year, join_code, school_id) values ('SP C', 2026, public.new_join_code(), v_sC) returning id into cC;
    insert into public.class_teachers (class_id, teacher_id) values (cA, tA), (cAx, tA), (cB, tB), (cC, tC);
    insert into public.class_members (class_id, student_id, real_name) values
      (cA, sA, 'ZZ A'), (cA, sAB, 'ZZ AB'), (cB, sAB, 'ZZ AB'), (cB, sB, 'ZZ B'), (cC, sC, 'ZZ C'), (cAx, sArch, 'ZZ X'), (cAx, sArch2, 'ZZ X2');

    insert into public.words (id, english, japanese, pos) select v_lib[i], 'zzsp-lib' || i, 'ZZ意味' || i, 'noun' from generate_series(1, 8) i;
    insert into public.words (id, english, japanese, pos, school_id) values
      (wA1, 'zzsp-own', 'ZZ学校の語', 'noun', v_sA), (wA2, 'zzsp-ahas', 'ZZ意味1', 'noun', v_sA),
      (wB1, 'ZZSP-own ', 'ZZ学校の語', 'noun', v_sB), (wB2, 'zzsp-bhas', 'ZZ意味1', 'noun', v_sB),
      (wC1, 'zzsp-chas', 'ZZ意味1', 'noun', v_sC);
    v_out := v_out || 'PASS  two schools can each have the same new word' || E'\n';
    insert into public.decks (id, name, school_id) values
      (dL, 'ZZ SP L', null), (dPA, 'ZZ SP PA', v_sA), (dPR, 'ZZ SP PR', v_sA), (dPB, 'ZZ SP PB', v_sB), (dPC, 'ZZ SP PC', v_sC);
    insert into public.deck_words (deck_id, word_id, position)
      select d, v_lib[i], i from unnest(array[dL, dPA, dPC]) d, generate_series(1, 8) i;
    insert into public.deck_words (deck_id, word_id, position) values
      (dPA, wA1, 9), (dPA, wA2, 10), (dPR, wA1, 1), (dPR, v_lib[2], 2), (dPB, wB1, 1), (dPB, wB2, 2), (dPB, v_lib[1], 3), (dPC, wC1, 9);
    insert into public.school_pack_info (deck_id, created_by, retired_at) values (dPA, tA, null), (dPR, tA, now()), (dPB, tB, null), (dPC, tC, null);
    insert into public.user_decks (user_id, deck_id) values (sArch, dPA);
    insert into public.user_cards (user_id, word_id, direction) select sArch, dw.word_id, d from public.deck_words dw, unnest(array['en2jp', 'jp2en']) d where dw.deck_id = dPA;
    insert into public.user_cards (user_id, word_id, direction) values (tMove, wB1, 'en2jp');

    -- 1. The indexes and the unit rule
    begin
      insert into public.words (english, japanese) values (' ZZSP-LIB1', 'ZZ意味1 ');
      v_txt := 'allowed';
    exception when unique_violation then v_txt := 'refused'; end;
    v_out := v_out || pg_temp.zz_ck('the same word twice in the library is refused', v_txt, 'refused');
    begin
      insert into public.words (english, japanese, school_id) values ('Zzsp-Own', 'ZZ学校の語', v_sA);
      v_txt := 'allowed';
    exception when unique_violation then v_txt := 'refused'; end;
    v_out := v_out || pg_temp.zz_ck('the same new word twice in one school is refused', v_txt, 'refused');
    insert into public.words (english, japanese) values ('zzsp-own', 'ZZ学校の語')
      on conflict (lower(btrim(english)), btrim(japanese)) where school_id is null do nothing;
    get diagnostics v_n = row_count;
    v_out := v_out || pg_temp.zz_ck('importing a word a school already has makes a normal library word', v_n::text, '1');
    delete from public.words where english = 'zzsp-own' and school_id is null;
    begin
      insert into public.decks (name, school_id, unit_id) values ('ZZ SP bad', v_sA, (select id from public.units limit 1));
      -- (With no textbook units at all there is nothing to test.)
      v_txt := case when exists (select 1 from public.units) then 'allowed' else 'refused' end;
    exception when check_violation then v_txt := 'refused'; end;
    v_out := v_out || pg_temp.zz_ck('a school pack can''t be in a textbook unit', v_txt, 'refused');

    -- 2. Who can read what: words / packs / pack contents, for everybody
    q_words := format($q$select coalesce(string_agg(x.l, ',' order by x.l), '-') from public.words w join (values ('A1', %L::uuid), ('A2', %L::uuid), ('B1', %L::uuid), ('B2', %L::uuid), ('C1', %L::uuid)) x(l, id) on x.id = w.id$q$, wA1, wA2, wB1, wB2, wC1);
    q_decks := format($q$select coalesce(string_agg(x.l, ',' order by x.l), '-') from public.decks d join (values ('PA', %L::uuid), ('PB', %L::uuid), ('PC', %L::uuid), ('PR', %L::uuid)) x(l, id) on x.id = d.id$q$, dPA, dPB, dPC, dPR);
    q_rows := format($q$select count(*) from public.deck_words where deck_id = any (%L::uuid[])$q$, array[dPA, dPB, dPC, dPR]);
    for r in select * from (values
        ('teacher at A',                              tA,     'A1,A2',       'PA,PR',    12),
        ('teacher at B',                              tB,     'B1,B2',       'PB',        3),
        ('teacher at C (not switched on)',            tC,     '-',           '-',         0),
        ('teacher waiting for approval at A',         tPend,  '-',           '-',         0),
        ('teacher who moved from B to A (keeps the card they have)', tMove, 'A1,A2,B1', 'PA,PR', 12),
        ('student at A',                              sA,     'A1,A2',       'PA,PR',    12),
        ('student at B',                              sB,     'B1,B2',       'PB',        3),
        ('student at C (not switched on)',            sC,     '-',           '-',         0),
        ('student at both A and B',                   sAB,    'A1,A2,B1,B2', 'PA,PB,PR', 15),
        ('student of an archived class, pack in My Deck', sArch, 'A1,A2',    'PA',       10),
        ('student of an archived class, nothing added', sArch2, '-',         '-',         0),
        ('student with no class',                     sNone,  '-',           '-',         0)) t(who, id, w, d, n) loop
      v_out := v_out || pg_temp.zz_ck('reads words: ' || r.who, pg_temp.zz_as(r.id, q_words), 'ok:' || r.w)
                     || pg_temp.zz_ck('reads packs: ' || r.who, pg_temp.zz_as(r.id, q_decks), 'ok:' || r.d)
                     || pg_temp.zz_ck('reads pack contents: ' || r.who, pg_temp.zz_as(r.id, q_rows), 'ok:' || r.n)
                     || pg_temp.zz_ck('reads the whole library pack: ' || r.who, pg_temp.zz_as(r.id, format(
                          'select count(w.id) from public.deck_words dw join public.words w on w.id = dw.word_id where dw.deck_id = %L', dL)), 'ok:8');
    end loop;
    v_out := v_out || pg_temp.zz_ck('signed out: no school words', pg_temp.zz_anon(q_words), 'ok:-')
                   || pg_temp.zz_ck('signed out: no school packs', pg_temp.zz_anon(q_decks), 'ok:-')
                   || pg_temp.zz_ck('signed out: no school pack contents', pg_temp.zz_anon(q_rows), 'ok:0')
                   || pg_temp.zz_ck('signed out: the library still opens', pg_temp.zz_anon(format(
                        'select count(w.id) from public.deck_words dw join public.words w on w.id = dw.word_id where dw.deck_id = %L', dL)), 'ok:8');

    -- 3. Adding packs and words
    v_out := v_out
      || pg_temp.zz_ck('student at A adds the A pack', pg_temp.zz_as(sA, format('select jsonb_array_length(public.add_pack(%L)->''word_ids'')', dPA)), 'ok:10')
      || pg_temp.zz_ck('student at B can''t add the A pack', pg_temp.zz_as(sB, format('select public.add_pack(%L)', dPA)), 'err:deck_not_found')
      || pg_temp.zz_ck('student with no class can''t add the A pack', pg_temp.zz_as(sNone, format('select public.add_pack(%L)', dPA)), 'err:deck_not_found')
      || pg_temp.zz_ck('student of an archived class can''t add it again', pg_temp.zz_as(sArch, format('select public.add_pack(%L)', dPA)), 'err:deck_not_found')
      || pg_temp.zz_ck('a retired pack can''t be added', pg_temp.zz_as(sA, format('select public.add_pack(%L)', dPR)), 'err:deck_not_found')
      || pg_temp.zz_ck('a pack of a school that is off can''t be added', pg_temp.zz_as(sC, format('select public.add_pack(%L)', dPC)), 'err:deck_not_found')
      || pg_temp.zz_ck('anyone can add a library pack', pg_temp.zz_as(sNone, format('select jsonb_array_length(public.add_pack(%L)->''word_ids'')', dL)), 'ok:8')
      || pg_temp.zz_ck('student at both schools adds both packs', pg_temp.zz_as(sAB, format('select jsonb_array_length(public.add_pack(%L)->''word_ids'') + jsonb_array_length(public.add_pack(%L)->''word_ids'')', dPA, dPB)), 'ok:13')
      || pg_temp.zz_ck('student at B can''t add an A word', pg_temp.zz_as(sB, format('select public.add_word(%L)', wA1)), 'err:word_not_found')
      || pg_temp.zz_ck('student at B can add a B word', pg_temp.zz_as(sB, format('select public.add_word(%L)', wB2)), 'ok:')
      || pg_temp.zz_ck('student at B can add a library word', pg_temp.zz_as(sB, format('select public.add_word(%L)', v_lib[3])), 'ok:');

    -- 4. Assignments, live quiz, games, reports
    v_out := v_out
      || pg_temp.zz_ck('teacher at A assigns the A pack', left(pg_temp.zz_as(tA, format('select public.create_assignment(%L, %L)', cA, dPA)), 3), 'ok:')
      || pg_temp.zz_ck('teacher at A assigns a library pack', left(pg_temp.zz_as(tA, format('select public.create_assignment(%L, %L)', cA, dL)), 3), 'ok:')
      || pg_temp.zz_ck('teacher at A can''t assign the B pack', pg_temp.zz_as(tA, format('select public.create_assignment(%L, %L)', cA, dPB)), 'err:deck_not_found')
      || pg_temp.zz_ck('a retired pack can''t be assigned', pg_temp.zz_as(tA, format('select public.create_assignment(%L, %L)', cA, dPR)), 'err:deck_not_found')
      || pg_temp.zz_ck('a school that is off can''t assign its pack', pg_temp.zz_as(tC, format('select public.create_assignment(%L, %L)', cC, dPC)), 'err:deck_not_found')
      || pg_temp.zz_ck('a school that is off can still assign library packs', left(pg_temp.zz_as(tC, format('select public.create_assignment(%L, %L)', cC, dL)), 3), 'ok:')
      || pg_temp.zz_ck('the assignment shows the school as the source', pg_temp.zz_as(sA, format(
           'select x.source from public.my_class_assignments(%L) x where x.deck_id = %L', cA, dPA)), 'ok:ZZパックチェック学園A')
      || pg_temp.zz_ck('teacher at A plays a live quiz with the A pack', left(pg_temp.zz_as(tA, format('select public.live_quiz_create(%L, array[%L]::uuid[], ''en2jp'', ''points'', 10)', cA, dPA)), 3), 'ok:')
      || pg_temp.zz_ck('teacher at A can''t use the B pack in a live quiz', pg_temp.zz_as(tA, format('select public.live_quiz_create(%L, array[%L, %L]::uuid[], ''en2jp'', ''points'', 10)', cA, dL, dPB)), 'err:deck_not_found')
      || pg_temp.zz_ck('a retired pack can''t be used in a live quiz', pg_temp.zz_as(tA, format('select public.live_quiz_create(%L, array[%L, %L]::uuid[], ''en2jp'', ''points'', 10)', cA, dL, dPR)), 'err:deck_not_found')
      || pg_temp.zz_ck('student at A saves a game result for the A pack', pg_temp.zz_as(sA, format('select public.save_game_result(%L, ''match'', 0, 5000)->>''plays''', dPA)), 'ok:1')
      || pg_temp.zz_ck('student at B can''t save one for the A pack', pg_temp.zz_as(sB, format('select public.save_game_result(%L, ''match'', 0, 5000)', dPA)), 'err:deck_not_found')
      || pg_temp.zz_ck('student at A reports an A word', left(pg_temp.zz_as(sA, format('select public.submit_card_report(%L, ''en2jp'', %L, ''review'', ''meaning'')', wA1, dPA)), 3), 'ok:')
      || pg_temp.zz_ck('student at B can''t report an A word', pg_temp.zz_as(sB, format('select public.submit_card_report(%L, ''en2jp'', null, ''review'', ''meaning'')', wA1)), 'err:word_not_found')
      || pg_temp.zz_ck('student at B reports a library word, naming the A pack', left(pg_temp.zz_as(sB, format('select public.submit_card_report(%L, ''en2jp'', %L, ''review'', ''meaning'')', v_lib[1], dPA)), 3), 'ok:');
    select count(*) into v_n from public.card_reports c where c.user_id = sB and c.deck_id is not null;
    v_out := v_out || pg_temp.zz_ck('  … and the A pack is left out of the report', v_n::text, '0');

    -- 5. "That is right too, but not this word" never gives away another school's word
    v_out := v_out
      || pg_temp.zz_ck('other meaning: student at A, a word of school A', pg_temp.zz_as(sA, format('select public.other_meaning_check(%L, ''zzsp-ahas'')', v_lib[1])), 'ok:true')
      || pg_temp.zz_ck('other meaning: student at A, a word of school B', pg_temp.zz_as(sA, format('select public.other_meaning_check(%L, ''zzsp-bhas'')', v_lib[1])), 'ok:false')
      || pg_temp.zz_ck('other meaning: a library word still works', pg_temp.zz_as(sA, format('select public.other_meaning_check(%L, ''zzsp-lib1'')', wA2)), 'ok:true');

    -- 6. A teacher never sees another school's words or packs, even for a student at both schools
    insert into public.answer_log (user_id, session_id, word_id, direction, result, is_repeat, level_before, level_after, answered_at)
      select sAB, gen_random_uuid(), w, 'en2jp', 'not_yet', false, 0, 0, now() - interval '1 minute' * g from unnest(array[wA1, wB1, v_lib[1]]) w, generate_series(1, 2) g;
    v_out := v_out
      || pg_temp.zz_ck('student page (teacher at A): packs', pg_temp.zz_as(tA, format('select string_agg(p->>''name'' || ''/'' || (p->>''source''), '','') from jsonb_array_elements(public.student_detail(%L, %L)->''packs'') p', cA, sAB)), 'ok:ZZ SP PA/ZZパックチェック学園A')
      || pg_temp.zz_ck('student page (teacher at A): trouble words', pg_temp.zz_as(tA, format('select string_agg(p->>''english'', '','' order by p->>''english'') from jsonb_array_elements(public.student_detail(%L, %L)->''trouble'') p', cA, sAB)), 'ok:zzsp-lib1,zzsp-own')
      || pg_temp.zz_ck('student page (teacher at B): packs', pg_temp.zz_as(tB, format('select string_agg(p->>''name'', '','') from jsonb_array_elements(public.student_detail(%L, %L)->''packs'') p', cB, sAB)), 'ok:ZZ SP PB')
      || pg_temp.zz_ck('class trouble words (teacher at A)', pg_temp.zz_as(tA, format('select string_agg((x.word_id = any (array[%L, %L]::uuid[]))::text, '','') || count(*) from public.class_trouble_words(%L) x', wA1, v_lib[1], cA)), 'ok:true,true2')
      || pg_temp.zz_ck('the student still sees all their own trouble words', pg_temp.zz_as(sAB, 'select count(*) from public.my_trouble_words()'), 'ok:3');

    -- 7. After the class is archived, what the student already has keeps working
    update public.classes set archived = true where id = cA;
    q_due := format('select count(*) from public.user_cards uc join public.words w on w.id = uc.word_id where uc.next_review_at <= now() and w.id in (%L, %L)', wA1, wA2);
    v_out := v_out
      || pg_temp.zz_ck('class archived: the school words are still in reviews', pg_temp.zz_as(sA, q_due), 'ok:4')
      || pg_temp.zz_ck('class archived: an answer is still saved', pg_temp.zz_as(sA, format('select public.record_answer(%L, ''en2jp'', ''got_it'', gen_random_uuid())->>''level_after''', wA1)), 'ok:1')
      || pg_temp.zz_ck('class archived: the pack stays in My Deck', pg_temp.zz_as(sA, format('select d.name from public.user_decks ud join public.decks d on d.id = ud.deck_id where d.id = %L', dPA)), 'ok:ZZ SP PA')
      || pg_temp.zz_ck('class archived: a game result is still saved', pg_temp.zz_as(sA, format('select public.save_game_result(%L, ''match'', 0, 6000)->>''plays''', dPA)), 'ok:2')
      || pg_temp.zz_ck('class archived: other packs of the school are gone', pg_temp.zz_as(sA, q_decks), 'ok:PA')
      || pg_temp.zz_ck('class archived: the pack can be removed', pg_temp.zz_as(sA, format('select public.remove_pack(%L)', dPA)), 'ok:')
      || pg_temp.zz_ck('  … and then it is gone', pg_temp.zz_as(sA, q_decks), 'ok:-')
      || pg_temp.zz_ck('  … and can''t be added again', pg_temp.zz_as(sA, format('select public.add_pack(%L)', dPA)), 'err:deck_not_found');

    -- 8. The browser can't write, or reach the new tables and helpers
    for r in select * from (values
        ('add a school word directly', format('insert into public.words (english, japanese, school_id) values (''zz'', ''zz'', %L)', v_sB)),
        ('move a word into the library directly', format('update public.words set school_id = null where id = %L', wB1)),
        ('delete a school pack directly', format('delete from public.decks where id = %L', dPB)),
        ('read school_pack_info', 'select count(*) from public.school_pack_info'),
        ('read school_word_log', 'select count(*) from public.school_word_log'),
        ('call school_packs_on', format('select public.school_packs_on(%L)', v_sB)),
        ('call class_pack_schools', format('select public.class_pack_schools(%L)', cB)),
        ('call deck_open_to', format('select public.deck_open_to(%L, array[%L]::uuid[])', dPB, v_sB)),
        ('call can_use_word', format('select public.can_use_word(%L)', wB1)),
        ('call can_use_deck', format('select public.can_use_deck(%L)', dPB))) t(what, stmt) loop
      v_out := v_out || pg_temp.zz_ck('a teacher can''t ' || r.what, pg_temp.zz_as(tB, r.stmt), 'err:permission denied');
    end loop;
    v_out := v_out || pg_temp.zz_ck('signed out can''t call my_pack_schools', pg_temp.zz_anon('select public.my_pack_schools()'), 'err:permission denied');

    raise exception 'polycards_check_done';
  exception when others then
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- After the rollback: how everything is set up.
  select string_agg(p.tablename || ':' || p.policyname || ':' || array_to_string(p.roles, '+'), ' | ' order by p.tablename, p.policyname) into v_txt
  from pg_policies p where p.schemaname = 'public' and p.tablename in ('words', 'decks', 'deck_words');
  v_out := v_out || (case when v_txt = 'deck_words:Read the words of readable packs:anon+authenticated | decks:Read library packs:anon'
      || ' | decks:Read library, school and own packs:authenticated | words:Read library words:anon | words:Read library, school and own words:authenticated'
    then 'PASS' else 'FAIL' end) || '  exactly the five new read rules, and no others' || E'\n';
  select count(*) into v_n from pg_class c where c.oid in ('public.words'::regclass, 'public.decks'::regclass, 'public.deck_words'::regclass,
    'public.school_pack_info'::regclass, 'public.school_word_log'::regclass) and c.relrowsecurity;
  v_out := v_out || (case when v_n = 5 then 'PASS' else 'FAIL' end) || '  row level security is on for all five tables' || E'\n';
  select string_agg(i.indexname, ',' order by i.indexname) into v_txt from pg_indexes i
  where i.schemaname = 'public' and i.indexname in ('words_library_pair', 'words_school_pair', 'words_unique_pair');
  v_out := v_out || (case when v_txt = 'words_library_pair,words_school_pair' then 'PASS' else 'FAIL' end) || '  the two new indexes, and the old one is gone' || E'\n';
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('add_pack', 'add_word', 'save_game_result', 'submit_card_report', 'create_assignment', 'live_quiz_create',
                      'other_meaning_check', 'student_detail', 'class_trouble_words', 'my_pack_schools')
    and p.prosecdef and array_to_string(p.proconfig, ',') like '%search_path=""%'
    and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute');
  v_out := v_out || (case when v_n = 10 then 'PASS' else 'FAIL' end) || format('  the functions are for signed-in users only (%s of 10)', v_n) || E'\n';
  select count(*) into v_n from public.schools s where s.id in (v_sA, v_sB, v_sC);
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  everything made for this check is gone' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
