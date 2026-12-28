-- =====================================================================
-- Polyvo: check school packs, phase 2 (teachers make packs) (2026-12-28)
-- Run AFTER polyvo-school-packs-2.sql. Changes nothing: everything it makes (three throwaway
-- schools, accounts zz-p2-…, classes, words, packs, answers, a live quiz) is rolled back at the end.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
-- The numbers [1] to [8] are the eight points the phase was built to.
--
-- One thing this file can't show, because it is one connection: two teachers saving at the same
-- moment. It checks that a save locks the school first; the real race was tested separately on a
-- local database with two connections.
-- =====================================================================

do $$
declare
  v_out text := '';
  v_sA uuid := 'f6000000-0000-4000-8000-00000000000a';   -- switched on while this runs
  v_sB uuid := 'f6000000-0000-4000-8000-00000000000b';   -- switched on while this runs
  v_sC uuid := 'f6000000-0000-4000-8000-00000000000c';   -- NOT switched on
  tA uuid := gen_random_uuid(); tA2 uuid := gen_random_uuid(); tB uuid := gen_random_uuid(); tC uuid := gen_random_uuid();
  tPend uuid := gen_random_uuid(); tLeft uuid := gen_random_uuid();      -- asked to join A / used to be at A
  sA uuid := gen_random_uuid(); sA2 uuid := gen_random_uuid(); sB uuid := gen_random_uuid(); sAB uuid := gen_random_uuid();
  sC uuid := gen_random_uuid(); sArch uuid := gen_random_uuid(); sNone uuid := gen_random_uuid();   -- only in an archived class / no class
  cA uuid; cA2 uuid; cAx uuid; cB uuid; cC uuid;
  L uuid[] := array(select gen_random_uuid() from generate_series(1, 60));   -- library words
  dLib uuid := gen_random_uuid(); dLib2 uuid := gen_random_uuid(); dNo uuid := gen_random_uuid();
  dP uuid; dP2 uuid; dB uuid; dX uuid; dQ uuid; dR uuid;
  wB uuid; w1 uuid; w2 uuid; w3 uuid; w4 uuid; wU uuid; wLibTwin uuid;
  v_rows jsonb; v_j jsonb; v_txt text; v_txt2 text; v_n int; v_n2 int; v_before text; v_quiz uuid; v_code text;
  r record; q record;
begin
  -- Before anything is made: the live switch.
  select coalesce(string_agg(s.id::text, ','), '') into v_txt from public.schools s where public.school_packs_on(s.id);
  v_out := v_out || (case when v_txt = 'f3000000-0000-4000-8000-000000000001' then 'PASS' else 'FAIL' end)
    || '  [8] only Polyvo テスト学校 is switched on (stops being true in phase 5)' || E'\n';

  begin   -- everything in here is rolled back at the end
    -- Run something as this person. 'ok:' + the answer, or 'err:' + the message | DETAIL.
    create function pg_temp.zz_as(p_who uuid, p_stmt text) returns text language plpgsql as $f$
    declare v text; m text; d text;
    begin
      perform set_config('request.jwt.claims', json_build_object('sub', p_who, 'role', 'authenticated')::text, true);
      set local role authenticated;
      execute p_stmt into v;
      reset role;
      return 'ok:' || coalesce(v, '');
    exception when others then
      get stacked diagnostics m = message_text, d = pg_exception_detail;
      return 'err:' || m || '|' || coalesce(d, '');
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
    -- Save a pack as this person, with the newest last_seen. Returns 'ok:<deck id>' or 'err:…'.
    create function pg_temp.zz_save(p_who uuid, p_deck uuid, p_name text, p_rows jsonb) returns text language plpgsql as $f$
    declare v text; v_seen timestamptz;
    begin
      select i.updated_at into v_seen from public.school_pack_info i where i.deck_id = p_deck;
      v := pg_temp.zz_as(p_who, format('select public.save_school_pack(%L, %L, %L, %L)->>''deck_id''', p_deck, p_name, p_rows, v_seen));
      return v;
    end $f$;
    create function pg_temp.zz_new(p_en text, p_ja text, p_pos text default 'noun') returns jsonb language sql as $f$
      select jsonb_build_object('english', p_en, 'japanese', p_ja, 'pos', p_pos) $f$;
    create function pg_temp.zz_ids(variadic p uuid[]) returns jsonb language sql as $f$
      select jsonb_agg(jsonb_build_object('word_id', x) order by i) from unnest(p) with ordinality t(x, i) $f$;
    -- The words of a pack in order, as English; a person's cards for a word as 'en2jp level,jp2en level'.
    create function pg_temp.zz_list(p_deck uuid) returns text language sql as $f$
      select coalesce(string_agg(w.english || (case when w.school_id is null then '' else '*' end), ' ' order by dw.position), '-')
      from public.deck_words dw join public.words w on w.id = dw.word_id where dw.deck_id = p_deck $f$;
    create function pg_temp.zz_cards(p_user uuid, p_word uuid) returns text language sql as $f$
      select coalesce(string_agg(uc.level::text, ',' order by uc.direction), 'none') from public.user_cards uc where uc.user_id = p_user and uc.word_id = p_word $f$;
    create function pg_temp.zz_single(p_user uuid, p_word uuid) returns text language sql as $f$
      select count(*)::text from public.user_words uw where uw.user_id = p_user and uw.word_id = p_word $f$;
    -- One number, looked up after whatever stands before it (a plain subquery would see the state from before).
    create function pg_temp.zz_n(p_query text) returns text language plpgsql as $f$ declare v text; begin execute p_query into v; return v; end $f$;
    -- Everything that counts as a reward or a review, for some people.
    create function pg_temp.zz_rewards(variadic p uuid[]) returns text language sql as $f$
      select concat_ws('/',
        (select count(*) from public.answer_log a where a.user_id = any (p)),
        (select coalesce(sum(d.reviews + d.bonus_points), 0) from public.user_study_daily d where d.user_id = any (p)),
        (select coalesce(sum(t.reviews), 0) from public.user_study_totals t where t.user_id = any (p)),
        (select coalesce(sum(s.peak_points), 0) from public.user_stats s where s.user_id = any (p)),
        (select coalesce(sum(g.reviews_counted), 0) from public.user_gacha g where g.user_id = any (p)),
        (select count(*) from public.counted_cards c where c.user_id = any (p)),
        (select count(*) from public.ticket_gifts g where g.user_id = any (p))) $f$;

    -- The switch, for this check only: A and B on, C off.
    create or replace function public.school_packs_on(p_school uuid)
    returns boolean language sql stable set search_path to ''
    as $f$ select coalesce(p_school = any (array['f6000000-0000-4000-8000-00000000000a', 'f6000000-0000-4000-8000-00000000000b']::uuid[]), false) $f$;

    for r in select * from (values (tA, 'ta'), (tA2, 'ta2'), (tB, 'tb'), (tC, 'tc'), (tPend, 'tpend'), (tLeft, 'tleft'), (sA, 'sa'), (sA2, 'sa2'),
        (sB, 'sb'), (sAB, 'sab'), (sC, 'sc'), (sArch, 'sarch'), (sNone, 'snone')) a(id, n) loop
      insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
      values (r.id, 'authenticated', 'authenticated', 'zz-p2-' || r.n || '@zz-p2-check.example', now(),
              -- tA2 has no display name, and an email address as the Google name
              jsonb_build_object('full_name', case when r.n = 'ta2' then 'zz-p2-ta2@zz-p2-check.example' else 'ZZ P2 ' || r.n end));
    end loop;
    insert into public.schools (id, name, prefecture, school_type, status) values
      (v_sA, 'ZZパック2学園A', 'saga', 'jhs', 'approved'), (v_sB, 'ZZパック2学園B', 'saga', 'jhs', 'approved'), (v_sC, 'ZZパック2学園C', 'saga', 'jhs', 'approved');
    insert into public.teachers (user_id, display_name) values (tA, 'P2A先生'), (tA2, null), (tB, 'P2B先生'), (tC, 'P2C先生'), (tPend, 'P2P先生'), (tLeft, 'P2L先生');
    insert into public.school_teachers (school_id, user_id, role, status) values
      (v_sA, tA, 'admin', 'approved'), (v_sA, tA2, 'teacher', 'approved'), (v_sB, tB, 'admin', 'approved'), (v_sC, tC, 'admin', 'approved'),
      (v_sA, tPend, 'teacher', 'pending'), (v_sA, tLeft, 'teacher', 'removed');
    insert into public.classes (name, school_year, join_code, school_id) values ('P2 1年A組', 2026, public.new_join_code(), v_sA) returning id into cA;
    insert into public.classes (name, school_year, join_code, school_id) values ('P2 1年B組', 2026, public.new_join_code(), v_sA) returning id into cA2;
    insert into public.classes (name, school_year, join_code, school_id, archived) values ('P2 去年', 2025, public.new_join_code(), v_sA, true) returning id into cAx;
    insert into public.classes (name, school_year, join_code, school_id) values ('P2 B', 2026, public.new_join_code(), v_sB) returning id into cB;
    insert into public.classes (name, school_year, join_code, school_id) values ('P2 C', 2026, public.new_join_code(), v_sC) returning id into cC;
    insert into public.class_teachers (class_id, teacher_id) values (cA, tA), (cA2, tA2), (cAx, tA), (cB, tB), (cC, tC);
    insert into public.class_members (class_id, student_id, real_name, nickname) values
      (cA, sA, 'ZZ A', 'zza'), (cA, sA2, 'ZZ A2', 'zza2'), (cA, sAB, 'ZZ AB', 'zzab'), (cB, sAB, 'ZZ AB', 'zzab'), (cB, sB, 'ZZ B', 'zzb'), (cC, sC, 'ZZ C', 'zzc'), (cAx, sArch, 'ZZ X', 'zzx');

    insert into public.words (id, english, japanese, pos) select L[i], 'zzl' || i, 'ZZ訳' || i, 'noun' from generate_series(1, 60) i;
    insert into public.decks (id, name) values (dLib, 'ZZ P2 library'), (dLib2, 'ZZ P2 library 2');
    insert into public.deck_words (deck_id, word_id, position) select dLib, L[i], i from generate_series(1, 8) i;

    -- ---------------------------------------------------------------- making a pack
    v_txt := pg_temp.zz_save(tA, null, '  ZZ　パック  ', pg_temp.zz_ids(L[1], L[2]) || jsonb_build_array(
      jsonb_build_object('english', ' ｚｚＮｅｗ１ ', 'japanese', ' ゼット　いち ', 'pos', 'verb', 'example_en', 'I zznew1.', 'example_ja', 'わたしは。',
        'alt_answers', jsonb_build_array('zznew1', 'zzone', ' ZZONE ', ''), 'verb_past', 'zznewed1'),
      pg_temp.zz_new('zznew2', 'ZZ新しい2') || '{"verb_past": "zzx"}'));
    v_out := v_out || pg_temp.zz_ck('a teacher can make a pack', left(v_txt, 3), 'ok:');
    dP := substr(v_txt, 4)::uuid;
    select id into w1 from public.words where english = 'zzNew1'; select id into w2 from public.words where english = 'zznew2';
    v_out := v_out
      || pg_temp.zz_ck('  the name is cleaned', (select name from public.decks where id = dP), 'ZZ パック')
      || pg_temp.zz_ck('  the words are in the order of the list (* = the school''s own)', pg_temp.zz_list(dP), 'zzl1 zzl2 zzNew1* zznew2*')
      || pg_temp.zz_ck('  the new words belong to this school only', (select string_agg(distinct school_id::text, ',') from public.words where id in (w1, w2)), v_sA::text)
      || pg_temp.zz_ck('  text, reading, other answers and verb forms are cleaned', (select concat_ws('|', english, japanese, reading, pos, array_to_string(alt_answers, ';'), verb_past, example_en) from public.words where id = w1),
           'zzNew1|ゼット いち|ぜっと いち|verb|zzone|zznewed1|I zznew1.')
      || pg_temp.zz_ck('  no reading for kanji, no verb forms on a noun', (select concat_ws('|', coalesce(reading, '-'), coalesce(verb_past, '-')) from public.words where id = w2), '-|-')
      || pg_temp.zz_ck('  both new words are in the daily log', (select count(*)::text from public.school_word_log where school_id = v_sA and created_by = tA), '2');
    v_j := substr(pg_temp.zz_as(tA, format('select public.school_pack(%L)', dP)), 4)::jsonb;
    v_out := v_out
      || pg_temp.zz_ck('  the editor gets the pack back', concat_ws('|', v_j->>'name', jsonb_array_length(v_j->'words'), v_j->>'made_by', v_j->>'words_left', v_j->'words'->0->>'library', v_j->'words'->2->>'library'), 'ZZ パック|4|P2A先生|98|true|false')
      || pg_temp.zz_ck('  a colleague gets the same', left(pg_temp.zz_as(tA2, format('select public.school_pack(%L)', dP)), 3), 'ok:');

    -- ---------------------------------------------------------------- [1] whose words
    v_txt := pg_temp.zz_save(tB, null, 'ZZ B pack', pg_temp.zz_ids(L[1]) || jsonb_build_array(pg_temp.zz_new('zzb-only', 'ZZビー'), pg_temp.zz_new('zznew2', 'ZZ新しい2')));
    dB := substr(v_txt, 4)::uuid;
    select id into wB from public.words where english = 'zzb-only';
    v_out := v_out
      || pg_temp.zz_ck('[1] another school typing the same new word gets its own copy', (select count(distinct school_id)::text from public.words where english = 'zznew2'), '2')
      || pg_temp.zz_ck('[1] a word of another school is refused', pg_temp.zz_save(tA, dP, 'x', pg_temp.zz_ids(L[1], wB)), 'err:word_not_found|{"row": 2}')
      || pg_temp.zz_ck('[1] … the same answer as a word that doesn''t exist', pg_temp.zz_save(tA, dP, 'x', pg_temp.zz_ids(L[1], gen_random_uuid())), 'err:word_not_found|{"row": 2}')
      || pg_temp.zz_ck('[1] … and as something that isn''t an id', pg_temp.zz_save(tA, dP, 'x', '[{"word_id": "zz"}]'), 'err:word_not_found|{"row": 1}')
      || pg_temp.zz_ck('[1] a word of another school is refused in a new pack too', pg_temp.zz_save(tA, null, 'x', pg_temp.zz_ids(wB)), 'err:word_not_found')
      || pg_temp.zz_ck('[1] a refused save changes nothing', pg_temp.zz_list(dP) || pg_temp.zz_n(format('select name from public.decks where id = %L', dP)), 'zzl1 zzl2 zzNew1* zznew2*ZZ パック');
    v_n := (select count(*) from public.words);
    v_txt := pg_temp.zz_save(tA, dP, 'x', jsonb_build_array(pg_temp.zz_new('zz-half', 'ZZ半分')) || pg_temp.zz_ids(wB));
    v_out := v_out || pg_temp.zz_ck('[1] … not even the new words before the bad row', (select count(*) from public.words)::text || '/' || (select count(*) from public.school_word_log where school_id = v_sA), v_n || '/2');

    -- ---------------------------------------------------------------- [2] the school's own word stays
    insert into public.words (english, japanese, pos) values ('ZZnew2', 'ZZ新しい2', 'noun') returning id into wLibTwin;
    v_out := v_out || pg_temp.zz_ck('[2] saving again keeps the school''s word after the library got the same one',
        left(pg_temp.zz_save(tA, dP, 'ZZ パック', pg_temp.zz_ids(L[1], L[2], w1, w2)), 3) || pg_temp.zz_list(dP), 'ok:zzl1 zzl2 zzNew1* zznew2*');
    v_txt := pg_temp.zz_save(tA, dP, 'ZZ パック', pg_temp.zz_ids(L[1], L[2], w1) || jsonb_build_array(pg_temp.zz_new('ZZNEW2', 'ZZ新しい2', 'verb')));
    v_out := v_out
      || pg_temp.zz_ck('[2] typing it again also finds the school''s word', (select string_agg(word_id::text, ',') from public.deck_words where deck_id = dP and position = 4), w2::text)
      || pg_temp.zz_ck('[2] … without changing it or counting it', (select pos from public.words where id = w2) || (select count(*) from public.school_word_log where school_id = v_sA), 'noun2')
      || pg_temp.zz_ck('[2] fixing the example of such a word still works', left(pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', w2, pg_temp.zz_new('zznew2', 'ZZ新しい2') || '{"example_en": "zznew2!", "example_ja": "例。"}')), 3), 'ok:');

    -- ---------------------------------------------------------------- [3] [8] who may call it
    v_txt := pg_temp.zz_save(tA, null, 'ZZ gone', pg_temp.zz_ids(L[1])); dR := substr(v_txt, 4)::uuid;
    update public.school_pack_info set retired_at = now() where deck_id = dR;
    v_rows := pg_temp.zz_ids(L[3]);
    v_before := (select md5(string_agg(d::text, '|' order by d.id)) from public.decks d where d.id in (dP, dB, dLib, dR))
             || (select md5(string_agg(dw::text, '|' order by dw.deck_id, dw.position)) from public.deck_words dw where dw.deck_id in (dP, dB, dLib, dR))
             || (select md5(string_agg(w::text, '|' order by w.id)) from public.words w where w.english like 'zz%');
    for r in select * from (values (sA, '[3] a student', 'not_teacher'), (tPend, '[3] a teacher who is still waiting for approval', 'not_teacher'),
        (tLeft, '[3] a teacher who left the school', 'not_teacher'), (tC, '[8] a teacher at a school that isn''t switched on', 'school_packs_off')) p(who, label, code) loop
      for q in select * from (values
          ('open a pack', format('select public.school_pack(%L)', dP)),
          ('change a pack', format('select public.save_school_pack(%L, ''x'', %L, (select now()))', dP, v_rows)),
          ('make a pack', format('select public.save_school_pack(null, ''x'', %L)', v_rows)),
          ('fix a word', format('select public.update_school_word(%L, %L)', w1, pg_temp.zz_new('zzhack', 'ZZ'))),
          ('delete a pack', format('select public.delete_school_pack(%L)', dP))) s(what, stmt) loop
        v_out := v_out || pg_temp.zz_ck(r.label || ' can''t ' || q.what, pg_temp.zz_as(r.who, q.stmt), 'err:' || r.code);
      end loop;
    end loop;
    for r in select * from (values (dB, 'another school''s pack'), (dLib, 'a library pack'), (dR, 'a deleted (retired) pack'), (dNo, 'a pack that doesn''t exist'), (null::uuid, 'no pack at all')) p(deck, label) loop
      v_out := v_out
        || pg_temp.zz_ck('[3] ' || r.label || ': open = deck_not_found', pg_temp.zz_as(tA, format('select public.school_pack(%L)', r.deck)), 'err:deck_not_found|')
        || pg_temp.zz_ck('[3] ' || r.label || ': delete = deck_not_found', pg_temp.zz_as(tA, format('select public.delete_school_pack(%L)', r.deck)), 'err:deck_not_found|');
      if r.deck is not null then
        v_out := v_out || pg_temp.zz_ck('[3] ' || r.label || ': save = deck_not_found', pg_temp.zz_save(tA, r.deck, 'x', v_rows), 'err:deck_not_found|');
      end if;
    end loop;
    for r in select * from (values (wB, 'another school''s word'), (L[1], 'a library word'), (gen_random_uuid(), 'a word that doesn''t exist')) p(word, label) loop
      v_out := v_out || pg_temp.zz_ck('[3] ' || r.label || ': fix = word_not_found', pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', r.word, pg_temp.zz_new('zzhack', 'ZZ'))), 'err:word_not_found|');
    end loop;
    v_out := v_out || pg_temp.zz_ck('[3] after all of that, no pack and no word has changed',
         (select md5(string_agg(d::text, '|' order by d.id)) from public.decks d where d.id in (dP, dB, dLib, dR))
      || (select md5(string_agg(dw::text, '|' order by dw.deck_id, dw.position)) from public.deck_words dw where dw.deck_id in (dP, dB, dLib, dR))
      || (select md5(string_agg(w::text, '|' order by w.id)) from public.words w where w.english like 'zz%'), v_before);
    foreach v_txt in array array['public.school_packs()', format('public.school_pack(%L)', dP), format('public.save_school_pack(null, ''x'', %L)', v_rows),
        format('public.update_school_word(%L, %L)', w1, pg_temp.zz_new('zz', 'zz')), format('public.delete_school_pack(%L)', dP)] loop
      v_out := v_out || pg_temp.zz_ck('[3] signed out can''t call ' || split_part(v_txt, '(', 1), pg_temp.zz_anon('select ' || v_txt), 'err:permission denied');
    end loop;
    foreach v_txt in array array['public.school_pack_setting(''pack_words'')', 'public.clean_pack_text(''a'')', 'public.clean_pack_english(''a'')', 'public.kana_pack_reading(''a'')',
        'public.clean_pack_word(''{}'')', 'public.require_pack_teacher()', format('public.pack_teacher_name(%L)', tB), format('public.pack_student_now(%L, %L)', sB, v_sB),
        format('public.school_words_left(%L)', v_sB), format('public.tidy_school_words(%L)', v_sB)] loop
      v_out := v_out || pg_temp.zz_ck('[3] a teacher can''t call the helper ' || split_part(v_txt, '(', 1), pg_temp.zz_as(tA, 'select ' || v_txt), 'err:permission denied');
    end loop;

    -- The list
    v_j := substr(pg_temp.zz_as(tA, 'select public.school_packs()'), 4)::jsonb;
    v_out := v_out
      || pg_temp.zz_ck('[3] teacher''s list: my school''s packs only, no deleted one', (select string_agg(p->>'name', ',') from jsonb_array_elements(v_j->'packs') p) || '|' || (v_j->>'can_edit') || '|' || (v_j->>'words_left'), 'ZZ パック|true|98')
      || pg_temp.zz_ck('[3] teacher''s list: who made it', v_j->'packs'->0->>'made_by', 'P2A先生');
    v_j := substr(pg_temp.zz_as(sAB, 'select public.school_packs()'), 4)::jsonb;
    v_out := v_out
      || pg_temp.zz_ck('[3] student''s list: the packs of the schools of my classes', (select string_agg(p->>'name', ',' order by p->>'name') from jsonb_array_elements(v_j->'packs') p) || '|' || (v_j->>'can_edit'), 'ZZ B pack,ZZ パック|false')
      || pg_temp.zz_ck('[3] student''s list: only these fields, so no maker''s name', (select string_agg(distinct k, ',' order by k) from jsonb_array_elements(v_j->'packs') p, jsonb_object_keys(p) k), 'deck_id,name,school_id,word_count')
      || pg_temp.zz_ck('[3] student''s list: no teacher''s name anywhere', (position('先生' in v_j::text) = 0)::text, 'true');
    for r in select * from (values (sArch, '[3] a student of an archived class'), (sNone, '[3] someone with no class'), (tPend, '[3] a teacher waiting for approval'), (tLeft, '[3] a teacher who left'),
        (tC, '[8] a teacher at a school that isn''t switched on'), (sC, '[8] a student at a school that isn''t switched on')) p(who, label) loop
      v_out := v_out || pg_temp.zz_ck(r.label || ' gets an empty list', pg_temp.zz_as(r.who, 'select public.school_packs()::text'), 'ok:' || jsonb_build_object('can_edit', false, 'school_id', null, 'words_left', null, 'schools', '[]'::jsonb, 'packs', '[]'::jsonb)::text);
    end loop;
    -- tA2's only name is an email address: it must never be shown.
    v_txt := pg_temp.zz_save(tA2, dP, 'ZZ パック', pg_temp.zz_ids(L[1], L[2], w1, w2));
    v_out := v_out || pg_temp.zz_ck('[3] no email address in the list or the pack', left(v_txt, 3) || (position('@' in pg_temp.zz_as(tA, 'select public.school_packs()') || pg_temp.zz_as(tA, format('select public.school_pack(%L)', dP))) = 0)::text, 'ok:true');

    -- ---------------------------------------------------------------- a colleague saved in between
    select i.updated_at::text into v_txt from public.school_pack_info i where i.deck_id = dP;
    v_txt2 := pg_temp.zz_save(tA2, dP, 'ZZ 山', pg_temp.zz_ids(L[1], L[2], w1, w2));
    v_out := v_out
      || pg_temp.zz_ck('an old copy can''t be saved over a colleague''s change', pg_temp.zz_as(tA, format('select public.save_school_pack(%L, ''ZZ 川'', %L, %L)', dP, v_rows, v_txt)), 'err:pack_changed')
      || pg_temp.zz_ck('  … nor without last_seen', pg_temp.zz_as(tA, format('select public.save_school_pack(%L, ''ZZ 川'', %L)', dP, v_rows)), 'err:pack_changed')
      || pg_temp.zz_ck('  … the colleague''s version is still there', pg_temp.zz_n(format('select name from public.decks where id = %L', dP)) || '|' || pg_temp.zz_list(dP), 'ZZ 山|zzl1 zzl2 zzNew1* zznew2*');
    v_j := substr(pg_temp.zz_as(tA, format('select public.school_pack(%L)', dP)), 4)::jsonb;
    v_out := v_out || pg_temp.zz_ck('the last_seen the editor gets is accepted', left(pg_temp.zz_as(tA, format('select public.save_school_pack(%L, ''ZZ パック'', %L, %L)', dP, pg_temp.zz_ids(L[1], L[2], w1, w2), v_j->>'last_seen')), 3), 'ok:');

    -- ---------------------------------------------------------------- the rules for a row
    for r in select * from (values
        ('no English', pg_temp.zz_new('　', 'ZZ'), 'no_english'), ('no Japanese', pg_temp.zz_new('zz', ''), 'no_japanese'),
        ('no 品詞', '{"english": "zz", "japanese": "ZZ"}', 'no_pos'), ('an unknown 品詞', pg_temp.zz_new('zz', 'ZZ', 'thing'), 'no_pos'),
        ('Japanese in the English', pg_temp.zz_new('犬', 'dog'), 'english_japanese'),
        ('81 characters of English', pg_temp.zz_new(repeat('z', 81), 'ZZ'), 'english_long'), ('81 characters of Japanese', pg_temp.zz_new('zz', repeat('あ', 81)), 'japanese_long'),
        ('half an example', pg_temp.zz_new('zz', 'ZZ') || '{"example_en": "Zz."}', 'example_pair'),
        ('a 301-character example', pg_temp.zz_new('zz', 'ZZ') || jsonb_build_object('example_en', repeat('z', 301), 'example_ja', 'あ'), 'example_long'),
        ('Japanese in another answer', pg_temp.zz_new('zz', 'ZZ') || '{"alt_answers": ["いぬ"]}', 'alt_japanese'),
        ('an 81-character other answer', pg_temp.zz_new('zz', 'ZZ') || jsonb_build_object('alt_answers', jsonb_build_array(repeat('a', 81))), 'alt_long'),
        ('11 other answers', pg_temp.zz_new('zz', 'ZZ') || jsonb_build_object('alt_answers', (select jsonb_agg('a' || i) from generate_series(1, 11) i)), 'alt_many'),
        ('a Japanese verb form', pg_temp.zz_new('zz', 'ZZ', 'verb') || '{"verb_past": "いった"}', 'form_japanese'),
        ('a row that isn''t a word', '"zz"', 'no_english')) p(label, data, reason) loop
      v_out := v_out || pg_temp.zz_ck('refused: ' || r.label, pg_temp.zz_save(tA, dP, 'x', pg_temp.zz_ids(L[1]) || jsonb_build_array(r.data)), format('err:bad_pack_word|{"row": 2, "reason": "%s"}', r.reason));
    end loop;
    v_out := v_out
      || pg_temp.zz_ck('refused: no name', pg_temp.zz_save(tA, dP, ' 　 ', v_rows), 'err:bad_pack_name')
      || pg_temp.zz_ck('refused: a 41-character name', pg_temp.zz_save(tA, dP, repeat('あ', 41), v_rows), 'err:bad_pack_name')
      || pg_temp.zz_ck('refused: a pack with no words', pg_temp.zz_save(tA, dP, 'x', '[]'), 'err:pack_empty')
      || pg_temp.zz_ck('refused: a list that isn''t a list', pg_temp.zz_save(tA, dP, 'x', '{}'), 'err:pack_empty');

    -- ---------------------------------------------------------------- [4] the limits
    v_rows := (select jsonb_agg(jsonb_build_object('word_id', L[i])) from generate_series(1, 50) i);
    v_txt := pg_temp.zz_save(tA, null, 'ZZ fifty', v_rows); dX := substr(v_txt, 4)::uuid;
    v_out := v_out
      || pg_temp.zz_ck('[4] 50 words are fine', left(v_txt, 3) || (select count(*) from public.deck_words where deck_id = dX), 'ok:50')
      || pg_temp.zz_ck('[4] 51 words are refused', pg_temp.zz_save(tA, dX, 'x', v_rows || pg_temp.zz_ids(L[51])), 'err:too_many_words')
      || pg_temp.zz_ck('[4] 51 rows with one word twice are 50 words', left(pg_temp.zz_save(tA, dX, 'ZZ fifty', v_rows || pg_temp.zz_ids(L[1])), 3) || pg_temp.zz_n(format('select count(*) from public.deck_words where deck_id = %L', dX)), 'ok:50')
      || pg_temp.zz_ck('[4] the unused pack is really deleted', pg_temp.zz_as(tA, format('select public.delete_school_pack(%L)->>''retired''', dX)) || pg_temp.zz_n(format('select count(*) from public.decks where id = %L', dX)), 'ok:false0')
      || pg_temp.zz_ck('[4] … and its library words are still there', pg_temp.zz_n(format('select count(*) from public.words where id = any (%L::uuid[])', L)), '60');
    -- 2 used today. Yesterday's words (Japan time) don't count, the first moment of today does.
    insert into public.school_word_log (school_id, created_by, created_at) select v_sA, tA, public.jst_day_start() - interval '1 second' from generate_series(1, 50);
    v_out := v_out || pg_temp.zz_ck('[4] yesterday''s words don''t count', public.school_words_left(v_sA)::text, '98');
    insert into public.school_word_log (school_id, created_by, created_at) select v_sA, tA2, public.jst_day_start() from generate_series(1, 96);
    v_out := v_out
      || pg_temp.zz_ck('[4] words made by a colleague today do', public.school_words_left(v_sA)::text, '2')
      || pg_temp.zz_ck('[4] three more new words are too many', pg_temp.zz_save(tA, null, 'ZZ day', jsonb_build_array(pg_temp.zz_new('zzd1', 'ZZ'), pg_temp.zz_new('zzd2', 'ZZ'), pg_temp.zz_new('zzd3', 'ZZ'))), 'err:word_limit')
      || pg_temp.zz_ck('[4] … and nothing of that save is kept', pg_temp.zz_n(format('select count(*) || (public.school_words_left(%L))::text from public.words where english like ''zzd_''', v_sA)), '02');
    v_txt := pg_temp.zz_save(tA2, null, 'ZZ day', jsonb_build_array(pg_temp.zz_new('zzd1', 'ZZ'), pg_temp.zz_new('zzd2', 'ZZ'))); dX := substr(v_txt, 4)::uuid;
    v_out := v_out
      || pg_temp.zz_ck('[4] two are fine', left(v_txt, 3) || public.school_words_left(v_sA), 'ok:0')
      || pg_temp.zz_ck('[4] now no one at the school can add a new word', pg_temp.zz_save(tA, dP, 'x', pg_temp.zz_ids(L[1]) || jsonb_build_array(pg_temp.zz_new('zzd4', 'ZZ'))), 'err:word_limit')
      || pg_temp.zz_ck('[4] deleting the pack deletes its two words', pg_temp.zz_as(tA, format('select public.delete_school_pack(%L)->>''retired''', dX)) || pg_temp.zz_n('select count(*) from public.words where english like ''zzd_'''), 'ok:false0')
      || pg_temp.zz_ck('[4] … but gives no place back', pg_temp.zz_n(format('select public.school_words_left(%L)', v_sA)), '0')
      || pg_temp.zz_ck('[4] library words and the school''s own words can still be used', left(pg_temp.zz_save(tA, dP, 'ZZ パック', pg_temp.zz_ids(L[1], L[2], w1) || jsonb_build_array(pg_temp.zz_new('zznew2', 'ZZ新しい2'))), 3), 'ok:')
      || pg_temp.zz_ck('[4] another school has its own 100', left(pg_temp.zz_save(tB, null, 'ZZ day', jsonb_build_array(pg_temp.zz_new('zzd1', 'ZZ'))), 3) || pg_temp.zz_n(format('select public.school_words_left(%L)', v_sB)), 'ok:97');
    delete from public.school_word_log where word_id is null and school_id = v_sA;
    select prosrc into v_txt from pg_proc where oid = 'public.save_school_pack(uuid, text, jsonb, timestamptz)'::regprocedure;
    v_out := v_out || pg_temp.zz_ck('[4] a save locks the school before it counts', (position('for no key update' in v_txt) between 1 and position('school_words_left' in v_txt))::text, 'true');

    -- ---------------------------------------------------------------- [5] adding words
    -- dP = zzl1 zzl2 zzNew1* zznew2*. Everyone below has it in My Deck; sA2 doesn't.
    foreach wU in array array[sA, sAB] loop v_txt := pg_temp.zz_as(wU, format('select public.add_pack(%L)', dP)); end loop;
    v_txt := pg_temp.zz_as(tA2, format('select public.add_pack(%L)', dP));
    insert into public.user_decks (user_id, deck_id) values (sArch, dP), (sNone, dP), (tLeft, dP);
    insert into public.user_cards (user_id, word_id, direction) select u, w, d from unnest(array[sArch, sNone, tLeft]) u, unnest(array[L[1], L[2], w1, w2]) w, unnest(array['en2jp', 'jp2en']) d;
    -- sA already has zzl5 from a library pack, at Lv3 and Lv0
    insert into public.user_decks (user_id, deck_id) values (sA, dLib);
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at) select sA, L[5], d, case d when 'en2jp' then 3 else 0 end, now() + interval '2 days' from unnest(array['en2jp', 'jp2en']) d;
    v_txt := pg_temp.zz_rewards(sA, sA2, sAB, tA2, sArch, sNone, tLeft);
    v_n := (select count(*) from public.user_words);
    v_txt2 := pg_temp.zz_save(tA, dP, 'ZZ パック', pg_temp.zz_ids(L[1], L[2], w1, w2, L[5]) || jsonb_build_array(pg_temp.zz_new('zznew3', 'ZZ新しい3'), pg_temp.zz_new('zznew4', 'ZZ新しい4')));
    select id into w3 from public.words where english = 'zznew3'; select id into w4 from public.words where english = 'zznew4';
    v_out := v_out
      || pg_temp.zz_ck('[5] words are added', left(v_txt2, 3) || pg_temp.zz_list(dP), 'ok:zzl1 zzl2 zzNew1* zznew2* zzl5 zznew3* zznew4*')
      || pg_temp.zz_ck('[5] a student who has the pack gets both Lv0 cards', pg_temp.zz_cards(sA, w3) || ' ' || pg_temp.zz_cards(sAB, w3) || ' ' || pg_temp.zz_cards(sAB, L[5]), '0,0 0,0 0,0')
      || pg_temp.zz_ck('[5] … due now', (select string_agg(distinct (next_review_at <= now())::text, ',') from public.user_cards where user_id = sA and word_id = w3), 'true')
      || pg_temp.zz_ck('[5] a card the student already has keeps its level and date', (select string_agg(level || ':' || (next_review_at = now() + interval '2 days'), ',' order by direction) from public.user_cards where user_id = sA and word_id = L[5]), '3:true,0:true')
      || pg_temp.zz_ck('[5] a teacher who added the pack gets them too', pg_temp.zz_cards(tA2, w3), '0,0')
      || pg_temp.zz_ck('[5] a student who doesn''t have the pack gets nothing', pg_temp.zz_cards(sA2, w3), 'none')
      || pg_temp.zz_ck('[5] the teacher who saved, without the pack, gets nothing', pg_temp.zz_cards(tA, w3), 'none')
      || pg_temp.zz_ck('[5] a student of an archived class gets nothing new', pg_temp.zz_cards(sArch, w3) || ' ' || pg_temp.zz_cards(sArch, w1), 'none 0,0')
      || pg_temp.zz_ck('[5] a student who left the class gets nothing new', pg_temp.zz_cards(sNone, w3) || ' ' || pg_temp.zz_cards(sNone, w1), 'none 0,0')
      || pg_temp.zz_ck('[5] a teacher who left the school gets nothing new', pg_temp.zz_cards(tLeft, w3) || ' ' || pg_temp.zz_cards(tLeft, w1), 'none 0,0')
      || pg_temp.zz_ck('[5] no reviews, EXP or tickets for anyone', pg_temp.zz_rewards(sA, sA2, sAB, tA2, sArch, sNone, tLeft), v_txt)
      || pg_temp.zz_ck('[5] nothing in 追加した単語', (select count(*)::text from public.user_words), v_n::text)
      || pg_temp.zz_ck('[5] the editor counts only students who are in a class now', (substr(pg_temp.zz_as(tA, format('select public.school_pack(%L)', dP)), 4)::jsonb)->>'students', '2');

    -- ---------------------------------------------------------------- [6] removing words
    -- sA: zzl1 (Lv4) also in a library pack; zzl2 also in 追加した単語; zzNew1 answered まだ (still Lv0);
    --     zznew2 at Lv2 one way only; zznew3 never answered; zznew4 answered long ago, then added again
    insert into public.user_words (user_id, word_id) values (sA, L[2]);
    update public.user_cards set level = 4 where user_id = sA and word_id = L[1] and direction = 'en2jp';
    v_out := v_out || pg_temp.zz_ck('[6] まだ on a new card leaves it at Lv0', pg_temp.zz_as(sA, format('select public.record_answer(%L, ''jp2en'', ''not_yet'', gen_random_uuid())->>''level_after''', w1)), 'ok:0');
    update public.user_cards set level = 2 where user_id = sA and word_id = w2 and direction = 'en2jp';
    insert into public.answer_log (user_id, session_id, word_id, direction, result, is_repeat, level_before, level_after, answered_at)
      select sA, gen_random_uuid(), w4, d, 'got_it', false, 0, 1, now() - interval '30 days' from unnest(array['en2jp', 'jp2en']) d;
    insert into public.card_reports (user_id, word_id, deck_id, source, reason) values (sA2, w3, dP, 'word_list', 'spelling');
    v_txt := pg_temp.zz_rewards(sA, sAB, tA2, sArch);
    v_txt2 := pg_temp.zz_save(tA, dP, 'ZZ パック', pg_temp.zz_ids(L[5], L[6]));   -- everything else goes
    v_out := v_out
      || pg_temp.zz_ck('[6] words are taken out', left(v_txt2, 3) || pg_temp.zz_list(dP), 'ok:zzl5 zzl6')
      || pg_temp.zz_ck('[6] also in another pack: the cards stay, nothing moves', pg_temp.zz_cards(sA, L[1]) || ' ' || pg_temp.zz_single(sA, L[1]), '4,0 0')
      || pg_temp.zz_ck('[6] already in 追加した単語: the cards stay there', pg_temp.zz_cards(sA, L[2]) || ' ' || pg_temp.zz_single(sA, L[2]), '0,0 1')
      || pg_temp.zz_ck('[6] answered まだ, still Lv0: moves to 追加した単語', pg_temp.zz_cards(sA, w1) || ' ' || pg_temp.zz_single(sA, w1), '0,0 1')
      || pg_temp.zz_ck('[6] Lv2 one way: both cards move to 追加した単語', pg_temp.zz_cards(sA, w2) || ' ' || pg_temp.zz_single(sA, w2), '2,0 1')
      || pg_temp.zz_ck('[6] never answered: the cards go', pg_temp.zz_cards(sA, w3) || ' ' || pg_temp.zz_single(sA, w3), 'none 0')
      || pg_temp.zz_ck('[6] answered only before the pack was removed and added again: the cards go', pg_temp.zz_cards(sA, w4) || ' ' || pg_temp.zz_single(sA, w4), 'none 0')
      || pg_temp.zz_ck('[6] the same rules for someone who left the class', pg_temp.zz_cards(sArch, w1) || ' ' || pg_temp.zz_single(sArch, w1), 'none 0')
      || pg_temp.zz_ck('[6] the moved words are in 追加した単語 and can still be reviewed', pg_temp.zz_as(sA, format('select count(*)::text || (select w.english from public.words w where w.id = %L) from public.user_words where word_id in (%L, %L)', w1, w1, w2)), 'ok:2zzNew1')
      || pg_temp.zz_ck('[6] no reviews, EXP or tickets from it', pg_temp.zz_rewards(sA, sAB, tA2, sArch), v_txt)
      || pg_temp.zz_ck('a school word nobody needs is deleted (w4), one with cards (w1, w2) or a report (w3) stays',
           (select string_agg(english, ',' order by english) from public.words where school_id = v_sA), 'zzNew1,zznew2,zznew3')
      || pg_temp.zz_ck('… and library words always stay', (select count(*)::text from public.words where id = any (L)), '60');

    -- ---------------------------------------------------------------- fixing a word
    v_txt := pg_temp.zz_as(tA2, format('select public.update_school_word(%L, %L)', w2, jsonb_build_object('english', 'zzfixed', 'japanese', 'なおした', 'pos', 'verb', 'verb_past', 'zzfixt', 'alt_answers', jsonb_build_array('zzrepaired'))));
    v_out := v_out
      || pg_temp.zz_ck('a colleague can fix a word, and everyone keeps their level', left(v_txt, 3) || (select concat_ws('|', english, japanese, reading, verb_past, array_to_string(alt_answers, ',')) from public.words where id = w2) || ' ' || pg_temp.zz_cards(sA, w2), 'ok:zzfixed|なおした|なおした|zzfixt|zzrepaired 2,0')
      || pg_temp.zz_ck('a fix to a word that already exists stops, and says which', pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', w2, pg_temp.zz_new('ZZL7', 'ZZ訳7'))), format('err:word_exists|{"english": "zzl7", "library": true, "word_id": "%s"', L[7]))
      || pg_temp.zz_ck('  … the same for another word of my school', pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', w2, pg_temp.zz_new('zznew3', 'ZZ新しい3'))), format('err:word_exists|{"english": "zznew3", "library": false, "word_id": "%s"', w3))
      || pg_temp.zz_ck('  … but another school''s word is never mentioned', left(pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', w2, pg_temp.zz_new('zzb-only', 'ZZビー'))), 3), 'ok:')
      || pg_temp.zz_ck('  … a broken rule is refused', pg_temp.zz_as(tA, format('select public.update_school_word(%L, %L)', w2, pg_temp.zz_new('', 'ZZ'))), 'err:bad_pack_word|{"row": null, "reason": "no_english"}');

    -- ---------------------------------------------------------------- deleting a pack
    insert into public.class_assignments (class_id, deck_id, created_by) values (cA, dP, tA), (cA2, dP, tA2), (cAx, dP, tA);
    v_out := v_out
      || pg_temp.zz_ck('the editor knows which current classes have it as 課題', ((substr(pg_temp.zz_as(tA, format('select public.school_pack(%L)', dP)), 4)::jsonb)->'classes')::text, '["P2 1年A組", "P2 1年B組"]')
      || pg_temp.zz_ck('a pack that is out as 課題 can''t be deleted, and the classes are named', pg_temp.zz_as(tA, format('select public.delete_school_pack(%L)', dP)), 'err:pack_assigned|["P2 1年A組", "P2 1年B組"]');
    delete from public.class_assignments where deck_id = dP and class_id in (cA, cA2);
    v_out := v_out
      || pg_temp.zz_ck('students have it: it is only taken off the list', pg_temp.zz_as(tA2, format('select public.delete_school_pack(%L)->>''retired''', dP)) || pg_temp.zz_n(format('select count(*) from public.decks where id = %L', dP)), 'ok:true1')
      || pg_temp.zz_ck('  … it is still in their My Deck, with its words', pg_temp.zz_as(sA, format('select count(*) from public.user_decks ud join public.deck_words dw on dw.deck_id = ud.deck_id join public.words w on w.id = dw.word_id where ud.deck_id = %L', dP)), 'ok:2')
      || pg_temp.zz_ck('  … but no longer in the school''s list', (select count(*)::text from jsonb_array_elements((substr(pg_temp.zz_as(sA, 'select public.school_packs()'), 4)::jsonb)->'packs') p where p->>'deck_id' = dP::text), '0')
      || pg_temp.zz_ck('  … and no one can add it any more', pg_temp.zz_as(sA2, format('select public.add_pack(%L)', dP)), 'err:deck_not_found');

    -- ---------------------------------------------------------------- [7] a live quiz while the pack changes
    v_txt := pg_temp.zz_save(tA, null, 'ZZ quiz', (select jsonb_agg(jsonb_build_object('word_id', L[i]) order by i) from generate_series(11, 18) i)
      || jsonb_build_array(pg_temp.zz_new('zzq1', 'ZZクイズ1'), pg_temp.zz_new('zzq2', 'ZZクイズ2')));
    dQ := substr(v_txt, 4)::uuid;
    v_txt := pg_temp.zz_as(tA, format('select public.live_quiz_create(%L, array[%L]::uuid[], ''en2jp'', ''clear'', null)', cA, dQ));
    v_out := v_out || pg_temp.zz_ck('[7] a live quiz can be made with a school pack', left(v_txt, 3), 'ok:');
    v_quiz := (substr(v_txt, 4)::jsonb)->>'id'; v_code := (substr(v_txt, 4)::jsonb)->>'code';
    v_txt := pg_temp.zz_as(sA, format('select public.live_quiz_join(%L)', v_code));
    v_txt := pg_temp.zz_as(tA, format('select public.live_quiz_start(%L)', v_quiz));
    v_txt := pg_temp.zz_save(tA, dQ, 'ZZ quiz', pg_temp.zz_ids(L[11], L[12]));   -- eight words out, zzq1 and zzq2 deleted for good
    v_out := v_out
      || pg_temp.zz_ck('[7] words are taken out of the pack during the quiz', left(v_txt, 3) || pg_temp.zz_n('select count(*) from public.words where english like ''zzq_'''), 'ok:0')
      || pg_temp.zz_ck('[7] … then the pack is deleted', pg_temp.zz_as(tA, format('select public.delete_school_pack(%L)->>''retired''', dQ)) || pg_temp.zz_n(format('select count(*) from public.decks where id = %L', dQ)), 'ok:false0')
      || pg_temp.zz_ck('[7] the quiz still has all ten words', (select count(*)::text from public.live_quiz_words where quiz_id = v_quiz), '10');
    v_n := 0; v_n2 := 0;
    for i in 1..10 loop   -- answer every question right, to the end
      v_j := substr(pg_temp.zz_as(sA, format('select public.live_quiz_state(%L)', v_quiz)), 4)::jsonb;
      exit when v_j->>'status' <> 'playing';
      if (v_j->'question'->>'prompt') like 'zzq_' then v_n2 := v_n2 + 1; end if;
      select o.id::int into v_n from (select (x->>'id') as id, x->>'text' as txt from jsonb_array_elements(v_j->'question'->'options') x) o
        join public.live_quiz_words lw on lw.quiz_id = v_quiz and lw.japanese = o.txt and lw.english = v_j->'question'->>'prompt';
      v_txt := pg_temp.zz_as(sA, format('select public.live_quiz_answer(%L, %L, %L)', v_quiz, v_n, v_j->'question'->>'seq'));
    end loop;
    v_j := substr(pg_temp.zz_as(sA, format('select public.live_quiz_state(%L)', v_quiz)), 4)::jsonb;
    v_out := v_out || pg_temp.zz_ck('[7] and can be played to the end, the deleted words included', concat_ws('|', v_j->>'status', v_j->'me'->>'correct', v_j->'me'->>'winner', v_n2), 'finished|10|true|2')
      || pg_temp.zz_ck('[7] the teacher''s screen still works', left(pg_temp.zz_as(tA, format('select public.live_quiz_host_board(%L)', v_quiz)), 3), 'ok:');

    raise exception 'polycards_check_done';
  exception when others then
    if sqlerrm <> 'polycards_check_done' then
      get stacked diagnostics v_txt = pg_exception_context;
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || ' ' || replace(left(v_txt, 300), E'\n', ' ') || E'\n';
    end if;
  end;

  -- After the rollback: how everything is set up.
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('school_packs', 'school_pack', 'save_school_pack', 'update_school_word', 'delete_school_pack')
    and p.prosecdef and array_to_string(p.proconfig, ',') like '%search_path=""%' and has_function_privilege('authenticated', p.oid, 'execute')
    and not has_function_privilege('anon', p.oid, 'execute') and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0);
  v_out := v_out || (case when v_n = 5 then 'PASS' else 'FAIL' end) || format('  [3] the five functions are for signed-in people only (%s of 5)', v_n) || E'\n';
  select count(*) into v_n from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('school_pack_setting', 'clean_pack_text', 'clean_pack_english', 'kana_pack_reading', 'clean_pack_word', 'require_pack_teacher',
                      'pack_teacher_name', 'pack_student_now', 'school_words_left', 'tidy_school_words')
    and not has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
    and p.proacl is not null and not exists (select 1 from aclexplode(p.proacl) a where a.grantee = 0);
  v_out := v_out || (case when v_n = 10 then 'PASS' else 'FAIL' end) || format('  [3] the ten helpers are for no one (%s of 10)', v_n) || E'\n';
  select count(*) into v_n from public.schools s where s.id in (v_sA, v_sB, v_sC);
  select count(*) into v_n2 from public.words w where w.english like 'zzl%';
  v_out := v_out || (case when v_n + v_n2 = 0 then 'PASS' else 'FAIL' end) || '  everything made for this check is gone' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
