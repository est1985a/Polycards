-- =====================================================================
-- Polyvo: check the course (コース) functions (2026-12-02)
-- Run AFTER polyvo-course.sql. Changes nothing: everything it makes is rolled back at the end
-- (a throwaway mini course: its own root collection with three levels and six packs, its own
-- words, three throwaway accounts zz-course-…@polycards.test and a throwaway school).
-- While the check runs, course_setting('core_root') points at the throwaway root (also rolled
-- back), so the real Core packs are never used and never changed.
--
-- Nothing to fill in. Run the whole file. One row per check: every row should say PASS.
-- =====================================================================

do $$
declare
  v_out   text := '';
  v_me    uuid := gen_random_uuid();
  v_old   uuid := gen_random_uuid();
  v_tch   uuid := gen_random_uuid();
  v_root  uuid;
  v_l1    uuid;
  v_l2    uuid;
  v_l3    uuid;
  v_other uuid;
  v_z1 uuid; v_z2 uuid; v_z10 uuid; v_y1 uuid; v_y2 uuid; v_x1 uuid; v_x2 uuid; v_free uuid;
  v_sc    uuid;
  v_j     jsonb;
  v_q     jsonb;
  v_text  text;
  v_n     int;
  v_ok    boolean;
  v_err   text;
begin
  begin   -- everything in here is rolled back at the end
    -- ---- the throwaway mini course ----
    insert into public.collections (name, parent_id, sort_order) values ('zz course root', null, 999) returning id into v_root;
    insert into public.collections (name, parent_id, sort_order) values ('zz level two', v_root, 20) returning id into v_l2;
    insert into public.collections (name, parent_id, sort_order) values ('zz level one', v_root, 10) returning id into v_l1;
    insert into public.collections (name, parent_id, sort_order) values ('zz level three', v_root, 30) returning id into v_l3;
    insert into public.collections (name, parent_id, sort_order) values ('zz not a level', null, 998) returning id into v_other;

    -- Packs, inserted out of order (ZZ 10 before ZZ 2) to check the numeric order.
    insert into public.decks (name, sort_order) values ('ZZ 10', 0) returning id into v_z10;
    insert into public.decks (name, sort_order) values ('ZZ 2', 0) returning id into v_z2;
    insert into public.decks (name, sort_order) values ('ZZ 1', 0) returning id into v_z1;
    insert into public.decks (name, sort_order) values ('ZY 1', 0) returning id into v_y1;
    insert into public.decks (name, sort_order) values ('ZY 2', 0) returning id into v_y2;
    insert into public.decks (name, sort_order) values ('ZX 1', 0) returning id into v_x1;
    insert into public.decks (name, sort_order) values ('ZZ free pack', 0) returning id into v_free;
    insert into public.collection_decks (collection_id, deck_id) values
      (v_l1, v_z10), (v_l1, v_z2), (v_l1, v_z1), (v_l2, v_y1), (v_l2, v_y2), (v_l3, v_x1);

    -- Five words per pack (zzw-<pack>-<n>, Japanese ＺＺ<pack><n>, nouns).
    insert into public.words (english, japanese, pos, alt_answers)
    select format('zzw-%s-%s', p.tag, n), format('ＺＺ%s%s', p.tag, n), 'noun', '{}'
    from (values ('a'), ('b'), ('c'), ('d'), ('e'), ('f')) p(tag), generate_series(1, 5) n;
    insert into public.deck_words (deck_id, word_id, position)
    select p.deck, w.id, row_number() over (partition by p.deck order by w.english)::int
    from (values (v_z1, 'a'), (v_z2, 'b'), (v_z10, 'c'), (v_y1, 'd'), (v_y2, 'e'), (v_x1, 'f')) p(deck, tag)
    join public.words w on w.english like format('zzw-%s-%%', p.tag);
    -- Level three also has two words with the same English (zzdup) and one with the same Japanese
    -- as another word, for the level-check options.
    insert into public.words (english, japanese, pos, alt_answers) values
      ('zzdup', 'ＺＺ同じ英語１', 'noun', '{}'), ('zzdup', 'ＺＺ同じ英語２', 'verb', '{}'),
      ('zzsamejp', 'ＺＺf1', 'noun', '{}'), ('zzalt', 'ＺＺ別解', 'noun', '{zzw-f-2}');
    insert into public.deck_words (deck_id, word_id, position)
    select v_x1, w.id, 10 + row_number() over (order by w.japanese)::int
    from public.words w where w.english in ('zzdup', 'zzsamejp', 'zzalt');

    -- Point the course at the throwaway root (rolled back with everything else). The other
    -- numbers stay as they are in polyvo-course.sql.
    execute format($f$
      create or replace function public.course_setting(p_key text)
      returns text language sql stable set search_path = '' as $b$
        select case p_key
          when 'ready_level' then %L when 'ready_share' then %L
          when 'core_root' then %L when 'placement_max' then %L end
      $b$ $f$, public.course_setting('ready_level'), public.course_setting('ready_share'), v_root,
             public.course_setting('placement_max'));

    -- ---- accounts ----
    insert into auth.users (id, aud, role, email, raw_user_meta_data) values
      (v_me,  'authenticated', 'authenticated', format('zz-course-new-%s@polycards.test', left(v_me::text, 8)), '{}'::jsonb),
      (v_old, 'authenticated', 'authenticated', format('zz-course-old-%s@polycards.test', left(v_old::text, 8)), '{}'::jsonb),
      (v_tch, 'authenticated', 'authenticated', format('zz-course-tch-%s@polycards.test', left(v_tch::text, 8)), '{}'::jsonb);
    insert into public.schools (name, prefecture, school_type, status) values ('ZZコースチェック学園', 'saga', 'jhs_hs', 'approved')
      returning id into v_sc;
    insert into public.teachers (user_id, display_name) values (v_tch, 'ZZ先生');
    insert into public.school_teachers (school_id, user_id, role, status) values (v_sc, v_tch, 'teacher', 'approved');
    -- The "existing" student already has a pack.
    insert into public.user_decks (user_id, deck_id) values (v_old, v_free);

    -- ---- the order ----
    select string_agg(q.deck_name, ',' order by q.pos) into v_text from public.course_sequence() q;
    v_out := v_out || (case when v_text = 'ZZ 1,ZZ 2,ZZ 10,ZY 1,ZY 2,ZX 1' then 'PASS' else 'FAIL' end)
      || '  course order: levels by sort_order, pack numbers as numbers (' || coalesce(v_text, 'none') || ')' || E'\n';

    -- From here on: signed in as the new student
    perform set_config('request.jwt.claims', json_build_object('sub', v_me, 'role', 'authenticated')::text, true);
    set local role authenticated;

    -- Direct access is refused
    begin
      select count(*) into v_n from public.user_course;
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  student can''t read user_course directly (' || v_text || ')' || E'\n';
    begin
      insert into public.user_course (user_id, level_collection_id) values (v_me, v_l3);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  student can''t write user_course directly (' || v_text || ')' || E'\n';
    foreach v_text in array array['select public.course_next_for(auth.uid())', 'select public.course_setting(''ready_share'')',
                                  'select public.course_due_count(auth.uid())', 'select * from public.course_sequence()'] loop
      begin
        execute v_text;
        v_err := 'no error';
      exception when others then v_err := sqlerrm;
      end;
      v_out := v_out || (case when v_err like '%permission denied%' then 'PASS' else 'FAIL' end) || '  internal helper refused: ' || v_text || E'\n';
    end loop;

    -- A brand-new student
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'first_run')::boolean and not (v_j ->> 'has_study')::boolean
                              and not (v_j ->> 'invite')::boolean and v_j -> 'level' = 'null'::jsonb
                              and not (v_j ->> 'is_teacher')::boolean
                         then 'PASS' else 'FAIL' end) || '  new student: first_run, no study, no course' || E'\n';

    -- Starting a course
    begin
      perform public.course_start(v_other);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'bad_level' then 'PASS' else 'FAIL' end) || '  course_start refuses a collection that isn''t a level (' || v_text || ')' || E'\n';
    begin
      perform public.course_advance(v_z1, 20);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'course_not_started' then 'PASS' else 'FAIL' end) || '  course_advance before a course (' || v_text || ')' || E'\n';

    perform public.course_start(v_l1);
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j -> 'next' ->> 'name' = 'ZZ 1' and (v_j ->> 'ready')::boolean
                              and v_j -> 'current' = 'null'::jsonb and not (v_j ->> 'complete')::boolean
                         then 'PASS' else 'FAIL' end) || '  after course_start: next = pack 1, ready, no current pack' || E'\n';

    begin
      perform public.course_advance(v_z2, 20);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'not_next_pack' then 'PASS' else 'FAIL' end) || '  a pack that isn''t next is refused (' || v_text || ')' || E'\n';

    v_j := public.course_advance(v_z1, 20);
    v_out := v_out || (case when v_j ->> 'name' = 'ZZ 1' and not (v_j ->> 'in_my_deck')::boolean then 'PASS' else 'FAIL' end)
      || '  course_advance takes pack 1' || E'\n';

    -- One word of pack 1 was already learned through another pack (both cards at Lv5).
    -- Then the app adds the pack (as addDeckToMyCards does): the other cards at Lv0, not due yet.
    reset role;
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at, updated_at)
    select v_me, w.id, d.dir, 5, now() + interval '1 day', now()
    from public.words w, (values ('en2jp'), ('jp2en')) d(dir) where w.english = 'zzw-a-1';
    insert into public.user_decks (user_id, deck_id) values (v_me, v_z1);
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at, updated_at)
    select v_me, dw.word_id, d.dir, 0, now() + interval '1 day', now()
    from public.deck_words dw, (values ('en2jp'), ('jp2en')) d(dir) where dw.deck_id = v_z1
    on conflict do nothing;
    set local role authenticated;

    v_j := public.course_status(20);
    v_out := v_out || (case when not (v_j ->> 'first_run')::boolean and (v_j ->> 'has_study')::boolean
                              and v_j -> 'current' ->> 'name' = 'ZZ 1' and (v_j -> 'current' ->> 'in_my_deck')::boolean
                              and (v_j ->> 'cards_total')::int = 10 and (v_j ->> 'cards_ready')::int = 2
                              and not (v_j ->> 'ready')::boolean
                         then 'PASS' else 'FAIL' end) || format('  pack 1 added: 10 cards, the word learned through another pack counts (%s), not ready, no longer first_run', v_j ->> 'ready_share') || E'\n';

    -- Readiness: Lv2 doesn't count, Lv3 and Mastered do; 7/10 not ready, 8/10 ready
    reset role;
    update public.user_cards set level = 2 where user_id = v_me;
    set local role authenticated;
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'cards_ready')::int = 0 then 'PASS' else 'FAIL' end) || '  Lv2 cards don''t count as ready' || E'\n';
    reset role;
    update public.user_cards uc set level = 3
    where uc.user_id = v_me and (uc.word_id, uc.direction) in (
      select word_id, direction from public.user_cards where user_id = v_me order by word_id, direction limit 6);
    update public.user_cards uc set level = 8, next_review_at = null, mastered_at = now()
    where uc.user_id = v_me and uc.level = 2 and (uc.word_id, uc.direction) in (
      select word_id, direction from public.user_cards where user_id = v_me and level = 2 order by word_id, direction limit 1);
    set local role authenticated;
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'cards_ready')::int = 7 and not (v_j ->> 'ready')::boolean then 'PASS' else 'FAIL' end)
      || format('  7 of 10 cards at Lv3+ (Mastered counts): not ready (%s)', v_j ->> 'ready_share') || E'\n';
    reset role;
    update public.user_cards uc set level = 3
    where uc.user_id = v_me and (uc.word_id, uc.direction) in (
      select word_id, direction from public.user_cards where user_id = v_me and level = 2 order by word_id, direction limit 1);
    set local role authenticated;
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'ready_share')::numeric = 0.8 and (v_j ->> 'ready')::boolean then 'PASS' else 'FAIL' end)
      || format('  8 of 10 cards at Lv3+: ready (%s)', v_j ->> 'ready_share') || E'\n';

    -- Skipping: every word of ZZ 2 already owned (not the pack) → skipped, next = ZZ 10
    reset role;
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at, updated_at)
    select v_me, dw.word_id, 'en2jp', 0, now() + interval '1 day', now() from public.deck_words dw where dw.deck_id = v_z2;
    set local role authenticated;
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j -> 'next' ->> 'name' = 'ZZ 10' and v_j -> 'skipped' = '["ZZ 2"]'::jsonb
                         then 'PASS' else 'FAIL' end) || '  a pack whose words are all owned is skipped (next = ZZ 10)' || E'\n';

    -- Backlog: 11 due cards with session size 10 → blocked; with 20 → fine
    reset role;
    update public.user_cards set next_review_at = now() - interval '1 hour' where user_id = v_me and level < 8;
    select count(*) into v_n from public.user_cards where user_id = v_me and level < 8;
    set local role authenticated;
    v_j := public.course_status(10);
    v_out := v_out || (case when (v_j ->> 'blocked_by_backlog')::boolean and (v_j ->> 'due_count')::int = v_n
                         then 'PASS' else 'FAIL' end) || format('  %s due cards with session size 10: blocked by backlog', v_n) || E'\n';
    begin
      perform public.course_advance(v_z10, 10);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'course_backlog' then 'PASS' else 'FAIL' end) || '  course_advance refuses while blocked (' || v_text || ')' || E'\n';
    v_j := public.course_status(20);
    v_out := v_out || (case when not (v_j ->> 'blocked_by_backlog')::boolean then 'PASS' else 'FAIL' end) || '  the same due cards with session size 20: not blocked' || E'\n';

    -- The offer was shown today
    perform public.course_mark('offer');
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'offer_shown_today')::boolean then 'PASS' else 'FAIL' end) || '  course_mark(offer) remembers today''s offer for this pack' || E'\n';

    -- Re-adding the current pack after removing it
    reset role;
    delete from public.user_decks where user_id = v_me and deck_id = v_z1;
    set local role authenticated;
    v_j := public.course_status(20);
    v_ok := not (v_j -> 'current' ->> 'in_my_deck')::boolean;
    v_j := public.course_advance(v_z1, 10);   -- allowed even while blocked
    v_out := v_out || (case when v_ok and (v_j ->> 'readd')::boolean then 'PASS' else 'FAIL' end) || '  the removed current pack can be added again (even with a backlog)' || E'\n';

    -- Ready, not blocked → take ZZ 10
    v_j := public.course_advance(v_z10, 20);
    v_out := v_out || (case when v_j ->> 'name' = 'ZZ 10' and v_j -> 'skipped' = '["ZZ 2"]'::jsonb then 'PASS' else 'FAIL' end)
      || '  course_advance takes ZZ 10 and reports the skipped pack' || E'\n';
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j -> 'offer_shown_today' = 'false'::jsonb and v_j -> 'next' ->> 'name' = 'ZY 1'
                              and (v_j -> 'next' ->> 'new_level')::boolean
                         then 'PASS' else 'FAIL' end) || '  the next pack is in the next level (new_level), today''s offer was for the old one' || E'\n';

    -- A next pack already in My Deck (e.g. a 課題): no backlog guard, nothing to add, level moves on
    reset role;
    insert into public.user_decks (user_id, deck_id) values (v_me, v_y1);
    set local role authenticated;
    v_j := public.course_status(10);
    v_ok := (v_j -> 'next' ->> 'in_my_deck')::boolean and (v_j ->> 'blocked_by_backlog')::boolean;
    v_j := public.course_advance(v_y1, 10);
    v_out := v_out || (case when v_ok and (v_j ->> 'in_my_deck')::boolean then 'PASS' else 'FAIL' end) || '  a next pack already in My Deck is taken even with a backlog' || E'\n';
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j -> 'level' ->> 'id')::uuid = v_l2 and (v_j -> 'level' ->> 'index')::int = 2
                         then 'PASS' else 'FAIL' end) || '  the course level follows the pack (level two)' || E'\n';

    -- Pause
    perform public.course_set_paused(true);
    begin
      perform public.course_advance(v_y2, 20);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_j := public.course_status(20);
    v_out := v_out || (case when v_text = 'course_paused' and (v_j ->> 'paused')::boolean then 'PASS' else 'FAIL' end) || '  a paused course takes no pack (' || v_text || ')' || E'\n';
    perform public.course_set_paused(false);

    -- Through to the end, and a pack added later is offered
    reset role;
    update public.user_cards set next_review_at = now() + interval '1 day' where user_id = v_me and level < 8;
    set local role authenticated;
    perform public.course_advance(v_y2, 20);
    perform public.course_advance(v_x1, 20);
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'complete')::boolean and v_j -> 'next' = 'null'::jsonb then 'PASS' else 'FAIL' end) || '  after the last pack: complete' || E'\n';
    reset role;
    insert into public.decks (name, sort_order) values ('ZX 2', 0) returning id into v_x2;
    insert into public.collection_decks (collection_id, deck_id) values (v_l3, v_x2);
    insert into public.words (english, japanese, pos, alt_answers) values ('zzw-new', 'ＺＺ新しい', 'noun', '{}');
    insert into public.deck_words (deck_id, word_id, position) select v_x2, w.id, 1 from public.words w where w.english = 'zzw-new';
    set local role authenticated;
    v_j := public.course_status(20);
    v_out := v_out || (case when not (v_j ->> 'complete')::boolean and v_j -> 'next' ->> 'name' = 'ZX 2' then 'PASS' else 'FAIL' end) || '  a new pack added later is offered next' || E'\n';

    -- Changing the level starts at its pack 1 (in My Deck here) and never removes anything
    select count(*) into v_n from public.user_cards where user_id = v_me;   -- (as authenticated: own rows)
    perform public.course_start(v_l2);
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j -> 'current' = 'null'::jsonb and v_j -> 'next' ->> 'name' = 'ZY 1'
                              and (select count(*) from public.user_cards where user_id = v_me) = v_n
                         then 'PASS' else 'FAIL' end) || '  changing the level: from its pack 1, no cards removed' || E'\n';

    -- Marks
    begin
      perform public.course_mark('bogus');
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'bad_mark' then 'PASS' else 'FAIL' end) || '  course_mark refuses an unknown mark (' || v_text || ')' || E'\n';
    perform public.course_mark('onboarding_first_run');
    perform public.course_mark('onboarding_invite');
    perform public.course_mark('tour');
    perform public.course_mark('gacha_hint');
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j ->> 'onboarding_kind' = 'first_run' and v_j -> 'onboarding_done_at' <> 'null'::jsonb
                              and v_j -> 'tour_done_at' <> 'null'::jsonb and v_j -> 'gacha_hint_at' <> 'null'::jsonb
                         then 'PASS' else 'FAIL' end) || '  marks are saved; the first onboarding kind is kept' || E'\n';

    -- Placement result
    begin
      perform public.course_save_placement(jsonb_build_object('junk', repeat('x', 2100)));
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'bad_placement' then 'PASS' else 'FAIL' end) || '  a placement result over 2000 bytes is refused (' || v_text || ')' || E'\n';
    begin
      perform public.course_save_placement('[1,2]'::jsonb);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'bad_placement' then 'PASS' else 'FAIL' end) || '  a placement result that isn''t an object is refused (' || v_text || ')' || E'\n';
    perform public.course_save_placement('{"v":1,"recommended":2}'::jsonb);
    v_j := public.course_status(20);
    v_out := v_out || (case when v_j -> 'placement' ->> 'recommended' = '2' then 'PASS' else 'FAIL' end) || '  a placement result is saved' || E'\n';

    -- Level check questions (level three: ZX 1 words + zzdup ×2 + zzsamejp + zzalt + ZX 2's word)
    begin
      perform public.placement_questions(v_other, 5);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'bad_level' then 'PASS' else 'FAIL' end) || '  placement_questions refuses a collection that isn''t a level (' || v_text || ')' || E'\n';
    v_ok := true;
    for v_n in 1..20 loop   -- random, so ask many times
      v_j := public.placement_questions(v_l3, 10);
      if jsonb_array_length(v_j) = 0 or jsonb_array_length(v_j) > 10 then v_ok := false; end if;
      for v_q in select * from jsonb_array_elements(v_j) loop
        -- 4 different options, the answer index points at the word's own Japanese
        if jsonb_array_length(v_q -> 'options') <> 4
           or (select count(distinct o) from jsonb_array_elements_text(v_q -> 'options') o) <> 4
           or (v_q -> 'options' ->> (v_q ->> 'answer')::int) <> (select w.japanese from public.words w where w.id = (v_q ->> 'word_id')::uuid)
        then v_ok := false; end if;
        -- no wrong option is the Japanese of a word with the same English, the same Japanese, or an
        -- English that is the other's accepted answer
        if exists (
          select 1 from jsonb_array_elements_text(v_q -> 'options') with ordinality o(txt, i)
          join public.words w2 on w2.japanese = o.txt
          join public.words w1 on w1.id = (v_q ->> 'word_id')::uuid
          where i - 1 <> (v_q ->> 'answer')::int
            and (lower(w2.english) = lower(w1.english) or w2.japanese = w1.japanese
                 or lower(w2.english) = any (w1.alt_answers) or lower(w1.english) = any (w2.alt_answers))
        ) then v_ok := false; end if;
      end loop;
      -- never the same English twice in one call
      if (select count(distinct lower(e ->> 'english')) from jsonb_array_elements(v_j) e) <> jsonb_array_length(v_j) then v_ok := false; end if;
    end loop;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  level check: 4 different options, right answer index, no clashing wrong options (20 tries)' || E'\n';
    v_j := public.placement_questions(v_l1, 0);
    v_out := v_out || (case when jsonb_array_length(v_j) = 1 then 'PASS' else 'FAIL' end) || '  placement_questions asks at least 1 question' || E'\n';
    v_j := public.placement_questions(v_l1, 50);
    v_out := v_out || (case when jsonb_array_length(v_j) = 10 then 'PASS' else 'FAIL' end) || '  placement_questions asks at most 10 questions' || E'\n';

    -- An existing student (has a pack, no course) gets the invite until it is closed
    perform set_config('request.jwt.claims', json_build_object('sub', v_old, 'role', 'authenticated')::text, true);
    v_j := public.course_status(20);
    v_ok := (v_j ->> 'invite')::boolean and not (v_j ->> 'first_run')::boolean;
    perform public.course_mark('invite_closed');
    v_j := public.course_status(20);
    v_out := v_out || (case when v_ok and not (v_j ->> 'invite')::boolean then 'PASS' else 'FAIL' end) || '  existing student: invite until closed, never first_run' || E'\n';

    -- A teacher never gets the first-run flow or the invite
    perform set_config('request.jwt.claims', json_build_object('sub', v_tch, 'role', 'authenticated')::text, true);
    v_j := public.course_status(20);
    v_out := v_out || (case when (v_j ->> 'is_teacher')::boolean and not (v_j ->> 'first_run')::boolean and not (v_j ->> 'invite')::boolean
                         then 'PASS' else 'FAIL' end) || '  teacher: no first-run flow, no invite' || E'\n';

    -- Signed out
    reset role;
    set local role anon;
    begin
      perform public.course_status(20);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  signed-out (anon) can''t call course_status (' || v_text || ')' || E'\n';
    reset role;

    raise exception 'polycards_check_done';
  exception when others then
    reset role;
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- The real setting (after the rollback): the numbers match COURSE in src/lib/course.js, and the
  -- Core root exists and has levels with packs.
  v_out := v_out || (case when public.course_setting('ready_level') = '3' and public.course_setting('ready_share') = '0.8'
                            and public.course_setting('placement_max') = '10' then 'PASS' else 'FAIL' end)
    || format('  the numbers: Lv%s+, %s of the cards, %s questions per call',
              public.course_setting('ready_level'), public.course_setting('ready_share'), public.course_setting('placement_max')) || E'\n';
  select count(*) into v_n from public.collections c where c.parent_id = public.course_setting('core_root')::uuid;
  v_out := v_out || (case when v_n >= 1 and (select count(*) from public.course_sequence()) > 0 then 'PASS' else 'FAIL' end)
    || format('  the real course: %s levels, %s packs', v_n, (select count(*) from public.course_sequence())) || E'\n';

  -- The functions never touch study data, answers or tickets, and the RPCs are locked down.
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and (p.proname like 'course\_%' or p.proname = 'placement_questions')
    and p.prosrc ~* '(insert into public\.user_cards|update public\.user_cards|delete from public\.user_cards|user_decks \(|answer_log|user_gacha|ticket_|user_study_|record_answer)';
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  course functions never write cards, packs, answers or tickets' || E'\n';
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('course_status', 'course_start', 'course_advance', 'course_set_paused', 'course_mark',
                      'course_save_placement', 'placement_questions')
    and p.prosecdef and array_to_string(p.proconfig, ',') like '%search_path=""%';
  v_out := v_out || (case when v_n = 7 then 'PASS' else 'FAIL' end) || format('  the 7 RPCs are SECURITY DEFINER with an empty search_path (%s)', v_n) || E'\n';

  -- Internal helpers: nobody may call them; the RPCs: signed-in users only.
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('course_setting', 'course_sequence', 'course_pack_progress', 'course_due_count', 'course_next_for', 'course_is_level')
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'));
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  internal helpers can''t be called by anon / authenticated (%s open)', v_n) || E'\n';
  select count(*) into v_n from pg_proc p
  where p.pronamespace = 'public'::regnamespace
    and p.proname in ('course_status', 'course_start', 'course_advance', 'course_set_paused', 'course_mark',
                      'course_save_placement', 'placement_questions')
    and has_function_privilege('anon', p.oid, 'execute');
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  signed-out (anon) can''t call any course RPC (%s open)', v_n) || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
