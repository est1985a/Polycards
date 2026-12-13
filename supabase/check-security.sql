-- =====================================================================
-- Polyvo: check the security hardening (branch chore/security-hardening)
--
-- Two sections. Run ONE section at a time (select it in the SQL editor, then Run):
--   SECTION 1 "after A": after polyvo-security-a.sql, before merging.
--   SECTION 2 "after B": after polyvo-security-b.sql (once the merge is live).
--
-- Nothing to fill in. Each section makes throwaway accounts
-- (zz-security-check-…@polycards.test), words and packs, signs in as the
-- throwaway student (role authenticated + request.jwt.claims), and rolls
-- EVERYTHING back at the end. One row per check: every row should say PASS.
-- =====================================================================


-- =====================================================================
-- SECTION 1: after A
-- =====================================================================
do $$
declare
  v_out   text := '';
  v_me    uuid := gen_random_uuid();
  v_other uuid := gen_random_uuid();
  v_w     uuid[] := array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), gen_random_uuid()];
  v_d1    uuid := gen_random_uuid();   -- words 1, 2, 3
  v_d2    uuid := gen_random_uuid();   -- word 2 (shared with d1)
  v_d3    uuid := gen_random_uuid();   -- words 1 and 4: a pack I never add
  v_d4    uuid := gen_random_uuid();   -- no words
  v_real  uuid;                        -- a real library pack
  v_real_words int;
  v_j     jsonb;
  v_n     int;
  v_m     int;
  v_text  text;
  v_fn    text;
begin
  select dw.deck_id, count(distinct dw.word_id) into v_real, v_real_words
  from public.deck_words dw group by dw.deck_id order by dw.deck_id limit 1;
  if v_real is null then raise exception 'Need at least one pack with words in public.deck_words'; end if;

  begin   -- everything in here is rolled back at the end
    insert into auth.users (id, aud, role, email, raw_user_meta_data) values
      (v_me,    'authenticated', 'authenticated', format('zz-security-check-me-%s@polycards.test', left(v_me::text, 8)), '{}'::jsonb),
      (v_other, 'authenticated', 'authenticated', format('zz-security-check-other-%s@polycards.test', left(v_other::text, 8)), '{}'::jsonb);
    insert into public.words (id, english, japanese)
    select v_w[i], 'zz-security-check-' || i, 'セキュリティ確認' || i from generate_series(1, 4) i;
    insert into public.decks (id, name) values
      (v_d1, 'zz-security-check d1'), (v_d2, 'zz-security-check d2'), (v_d3, 'zz-security-check d3'),
      (v_d4, 'zz-security-check d4');
    insert into public.deck_words (deck_id, word_id, position) values
      (v_d1, v_w[1], 1), (v_d1, v_w[2], 2), (v_d1, v_w[3], 3), (v_d2, v_w[2], 1), (v_d3, v_w[1], 1), (v_d3, v_w[4], 2);
    -- Another student has pack d1 with word 1 at Lv3: nothing of mine may touch it.
    insert into public.user_decks (user_id, deck_id) values (v_other, v_d1);
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at)
    values (v_other, v_w[1], 'jp2en', 3, now() + interval '1 day');

    -- Signed out: refused.
    perform set_config('request.jwt.claims', '', true);
    set local role authenticated;
    begin
      perform public.add_pack(v_d1);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'not_signed_in' then 'PASS' else 'FAIL' end) || '  signed out: add_pack → not_signed_in (' || v_text || ')' || E'\n';
    reset role;

    -- From here on: signed in as the throwaway student.
    perform set_config('request.jwt.claims', json_build_object('sub', v_me, 'role', 'authenticated')::text, true);
    set local role authenticated;

    -- add_pack: both directions at Lv0, due now; owned words reported; a second call adds nothing.
    v_j := public.add_pack(v_d2);
    v_j := public.add_pack(v_d1);
    select count(*) into v_n from public.user_cards where user_id = v_me;
    select count(*) into v_m from public.user_cards where user_id = v_me and level = 0 and next_review_at <= now() and mastered_at is null;
    v_out := v_out || (case when v_n = 6 and v_m = 6 then 'PASS' else 'FAIL' end)
      || format('  add_pack: 3 words → 6 cards at Lv0, due now (%s cards, %s at Lv0)', v_n, v_m) || E'\n';
    v_out := v_out || (case when jsonb_array_length(v_j->'word_ids') = 3 and v_j->'owned_word_ids' = jsonb_build_array(v_w[2]) then 'PASS' else 'FAIL' end)
      || '  add_pack: owned_word_ids = the word I already had from d2 ' || v_j::text || E'\n';
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = any (v_w[1:3]) and direction in ('en2jp', 'jp2en');
    select count(distinct direction) into v_m from public.user_cards where user_id = v_me and word_id = v_w[1];
    v_out := v_out || (case when v_n = 6 and v_m = 2 then 'PASS' else 'FAIL' end) || '  add_pack: both directions of every word' || E'\n';
    v_j := public.add_pack(v_d1);
    select count(*) into v_n from public.user_cards where user_id = v_me;
    select count(*) into v_m from public.user_decks where user_id = v_me;
    v_out := v_out || (case when v_n = 6 and v_m = 2 and jsonb_array_length(v_j->'owned_word_ids') = 3 then 'PASS' else 'FAIL' end)
      || format('  add_pack again: nothing new (%s cards, %s packs, all 3 owned)', v_n, v_m) || E'\n';

    -- A real library pack.
    v_j := public.add_pack(v_real);
    select count(*) into v_n from public.user_cards uc
    where uc.user_id = v_me and uc.word_id in (select dw.word_id from public.deck_words dw where dw.deck_id = v_real);
    v_out := v_out || (case when v_n = v_real_words * 2 and jsonb_array_length(v_j->'word_ids') = v_real_words then 'PASS' else 'FAIL' end)
      || format('  add_pack on a real pack: %s words → %s cards', v_real_words, v_n) || E'\n';
    perform public.remove_pack(v_real);
    select count(*) into v_n from public.user_cards uc
    where uc.user_id = v_me and uc.word_id in (select dw.word_id from public.deck_words dw where dw.deck_id = v_real);
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  remove_pack on the real pack removes its cards (%s left)', v_n) || E'\n';

    -- Errors.
    foreach v_text in array array['add_pack|deck_not_found', 'add_word|word_not_found'] loop
      begin
        execute format('select public.%s(%L)', split_part(v_text, '|', 1), gen_random_uuid());
        v_fn := 'no error';
      exception when others then v_fn := sqlerrm;
      end;
      v_out := v_out || (case when v_fn = split_part(v_text, '|', 2) then 'PASS' else 'FAIL' end)
        || format('  %s on an unknown id → %s (%s)', split_part(v_text, '|', 1), split_part(v_text, '|', 2), v_fn) || E'\n';
    end loop;
    begin
      perform public.add_pack(v_d4);   -- a pack with no words
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'deck_empty' then 'PASS' else 'FAIL' end) || '  add_pack on a pack with no words → deck_empty (' || v_text || ')' || E'\n';

    -- remove_pack on a pack I don't have deletes nothing.
    perform public.remove_pack(gen_random_uuid());
    select count(*) into v_n from public.user_cards where user_id = v_me;
    v_out := v_out || (case when v_n = 6 then 'PASS' else 'FAIL' end) || format('  remove_pack on an unknown pack deletes nothing (%s cards)', v_n) || E'\n';
    -- The hard case: a card of mine that is in none of my packs (e.g. old data), inside a pack
    -- I don't have (d3 has word 4). Without the early exit remove_pack would delete it.
    reset role;
    insert into public.user_cards (user_id, word_id, direction, level) values (v_me, v_w[4], 'jp2en', 2);
    set local role authenticated;
    perform public.remove_pack(v_d3);
    select count(*) into v_n from public.user_cards where user_id = v_me;
    v_out := v_out || (case when v_n = 7 then 'PASS' else 'FAIL' end) || format('  remove_pack on a pack I don''t have deletes nothing, even a card of mine in it (%s of 7 cards)', v_n) || E'\n';
    reset role;
    delete from public.user_cards where user_id = v_me and word_id = v_w[4];
    set local role authenticated;

    -- remove_pack keeps words in another of my packs and words added on their own.
    perform public.add_word(v_w[3]);
    perform public.remove_pack(v_d1);
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[1];
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  remove_pack: word only in that pack → its cards are gone' || E'\n';
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[2];
    v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end) || '  remove_pack: word also in my other pack stays' || E'\n';
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[3];
    v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end) || '  remove_pack: word I added from the dictionary stays' || E'\n';
    select count(*) into v_n from public.user_decks where user_id = v_me and deck_id = v_d1;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  remove_pack: the pack is out of My Deck' || E'\n';

    -- add_word / remove_words.
    perform public.add_word(v_w[4]);
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[4] and level = 0;
    select count(*) into v_m from public.user_words where user_id = v_me and word_id = v_w[4];
    v_out := v_out || (case when v_n = 2 and v_m = 1 then 'PASS' else 'FAIL' end) || '  add_word: 2 cards at Lv0 + the user_words row' || E'\n';
    perform public.add_word(v_w[4]);
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[4];
    v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end) || '  add_word again: nothing new' || E'\n';
    perform public.remove_words(v_w[4]);
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[4];
    select count(*) into v_m from public.user_words where user_id = v_me and word_id = v_w[4];
    v_out := v_out || (case when v_n = 0 and v_m = 0 then 'PASS' else 'FAIL' end) || '  remove_words(one): its cards and row are gone' || E'\n';
    perform public.add_word(v_w[2]);   -- also in my pack d2
    perform public.remove_words();
    select count(*) into v_n from public.user_cards where user_id = v_me and word_id = v_w[2];
    select count(*) into v_m from public.user_cards where user_id = v_me and word_id = v_w[3];
    v_out := v_out || (case when v_n = 2 and v_m = 0 then 'PASS' else 'FAIL' end) || '  remove_words(all): a word in my pack keeps its cards, the other loses them' || E'\n';
    select count(*) into v_n from public.user_words where user_id = v_me;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  remove_words(all): no added words left' || E'\n';

    -- restore_mastered_card.
    reset role;
    update public.user_cards set level = 8, next_review_at = null, mastered_at = now()
    where user_id = v_me and word_id = v_w[2] and direction = 'jp2en';
    set local role authenticated;
    perform public.restore_mastered_card(v_w[2], 'jp2en');
    select count(*) into v_n from public.user_cards
    where user_id = v_me and word_id = v_w[2] and direction = 'jp2en' and level = 1 and mastered_at is null and next_review_at <= now();
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  restore_mastered_card: Mastered → Lv1, due now' || E'\n';
    begin
      perform public.restore_mastered_card(v_w[2], 'en2jp');
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'card_not_found' then 'PASS' else 'FAIL' end) || '  restore_mastered_card on a card that isn''t Mastered → card_not_found (' || v_text || ')' || E'\n';

    -- The other student's rows were never touched.
    reset role;
    select count(*) into v_n from public.user_cards where user_id = v_other and word_id = v_w[1] and level = 3;
    select count(*) into v_m from public.user_decks where user_id = v_other and deck_id = v_d1;
    v_out := v_out || (case when v_n = 1 and v_m = 1 then 'PASS' else 'FAIL' end) || '  another student''s card and pack are untouched' || E'\n';

    raise exception 'polycards_check_done';
  exception when others then
    reset role;
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- The functions: SECURITY DEFINER, empty search_path, authenticated only.
  foreach v_fn in array array['add_pack(uuid)', 'remove_pack(uuid)', 'add_word(uuid)', 'remove_words(uuid)', 'restore_mastered_card(uuid,text)'] loop
    select count(*) into v_n from pg_proc p
    where p.oid = ('public.' || v_fn)::regprocedure and p.prosecdef
      and array_to_string(p.proconfig, ',') like '%search_path=""%';
    v_out := v_out || (case when v_n = 1
                               and not has_function_privilege('anon', 'public.' || v_fn, 'execute')
                               and has_function_privilege('authenticated', 'public.' || v_fn, 'execute')
                            then 'PASS' else 'FAIL' end)
      || '  ' || v_fn || ': SECURITY DEFINER, empty search_path, anon can''t run it, authenticated can' || E'\n';
  end loop;

  -- No TRUNCATE / REFERENCES / TRIGGER / MAINTAIN for anon or authenticated on any public table.
  select count(*), string_agg(distinct table_name, ', ') into v_n, v_text
  from information_schema.table_privileges
  where table_schema = 'public' and grantee in ('anon', 'authenticated')
    and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN');
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end)
    || format('  no TRUNCATE / REFERENCES / TRIGGER / MAINTAIN for anon or authenticated (%s found: %s)', v_n, coalesce(v_text, '-')) || E'\n';

  -- New tables made by postgres give anon / authenticated nothing.
  select count(*) into v_n
  from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
  where n.nspname = 'public' and d.defaclrole = 'postgres'::regrole and d.defaclobjtype = 'r'
    and d.defaclacl::text ~ '(^|[{,"])(anon|authenticated)=';
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  postgres''s default table privileges give anon / authenticated nothing' || E'\n';

  -- Reward and stat tables: still no client writes.
  foreach v_fn in array array['user_stats', 'answer_log', 'user_gacha', 'user_study_daily', 'user_study_totals'] loop
    v_out := v_out || (case when not has_table_privilege('anon', 'public.' || v_fn, 'INSERT, UPDATE, DELETE')
                             and not has_table_privilege('authenticated', 'public.' || v_fn, 'INSERT, UPDATE, DELETE')
                            then 'PASS' else 'FAIL' end)
      || '  ' || v_fn || ': no insert / update / delete for anon or authenticated' || E'\n';
  end loop;

  -- user_settings size cap.
  select count(*) into v_n from pg_constraint
  where conrelid = 'public.user_settings'::regclass and conname = 'user_settings_size_check';
  v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  user_settings has the 4096-byte size check' || E'\n';

  -- The level guard is still there.
  select count(*) into v_n from pg_trigger where tgrelid = 'public.user_cards'::regclass and tgname = 'user_cards_guard_level';
  v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  user_cards_guard_level is still on user_cards' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;


-- =====================================================================
-- SECTION 2: after B
-- =====================================================================
do $$
declare
  v_out   text := '';
  v_me    uuid := gen_random_uuid();
  v_w1    uuid := gen_random_uuid();
  v_w2    uuid := gen_random_uuid();
  v_d     uuid := gen_random_uuid();
  v_j     jsonb;
  v_n     int;
  v_text  text;
  v_stmt  record;
begin
  begin   -- everything in here is rolled back at the end
    insert into auth.users (id, aud, role, email, raw_user_meta_data) values
      (v_me, 'authenticated', 'authenticated', format('zz-security-check-b-%s@polycards.test', left(v_me::text, 8)), '{}'::jsonb);
    insert into public.words (id, english, japanese) values
      (v_w1, 'zz-security-check-b1', 'セキュリティ確認B1'), (v_w2, 'zz-security-check-b2', 'セキュリティ確認B2');
    insert into public.decks (id, name) values (v_d, 'zz-security-check-b');
    insert into public.deck_words (deck_id, word_id, position) values (v_d, v_w1, 1);

    perform set_config('request.jwt.claims', json_build_object('sub', v_me, 'role', 'authenticated')::text, true);
    set local role authenticated;

    -- The app's way still works: add_pack, add_word.
    perform public.add_pack(v_d);
    perform public.add_word(v_w2);

    -- Direct writes are refused.
    for v_stmt in
      select * from (values
        ('insert user_cards', format('insert into public.user_cards (user_id, word_id, direction) values (%L, %L, ''en2jp'') on conflict do nothing', v_me, v_w2)),
        ('update user_cards (next_review_at)', format('update public.user_cards set next_review_at = now() + interval ''1 day'' where user_id = %L', v_me)),
        ('delete user_cards', format('delete from public.user_cards where user_id = %L', v_me)),
        ('insert user_decks', format('insert into public.user_decks (user_id, deck_id) values (%L, %L) on conflict do nothing', v_me, v_d)),
        ('update user_decks', format('update public.user_decks set added_at = now() where user_id = %L', v_me)),
        ('delete user_decks', format('delete from public.user_decks where user_id = %L', v_me)),
        ('insert user_words', format('insert into public.user_words (user_id, word_id) values (%L, %L) on conflict do nothing', v_me, v_w1)),
        ('update user_words', format('update public.user_words set added_at = now() where user_id = %L', v_me)),
        ('delete user_words', format('delete from public.user_words where user_id = %L', v_me))
      ) as t(name, stmt)
    loop
      begin
        execute v_stmt.stmt;
        v_text := 'no error';
      exception when others then v_text := sqlerrm;
      end;
      v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end)
        || '  direct ' || v_stmt.name || ' is refused (' || v_text || ')' || E'\n';
    end loop;

    -- Reading my own rows still works.
    select count(*) into v_n from public.user_cards where user_id = v_me;
    v_out := v_out || (case when v_n = 4 then 'PASS' else 'FAIL' end) || format('  read my own cards (%s of 4)', v_n) || E'\n';
    select count(*) into v_n from public.user_decks where user_id = v_me;
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || format('  read my own packs (%s of 1)', v_n) || E'\n';
    select count(*) into v_n from public.user_words where user_id = v_me;
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || format('  read my own added words (%s of 1)', v_n) || E'\n';

    -- record_answer still levels a card up.
    v_j := public.record_answer(v_w1, 'jp2en', 'got_it', gen_random_uuid());
    select level into v_n from public.user_cards where user_id = v_me and word_id = v_w1 and direction = 'jp2en';
    v_out := v_out || (case when v_n = 1 and (v_j->>'level_after')::int = 1 then 'PASS' else 'FAIL' end)
      || '  record_answer (わかった) takes a Lv0 card to Lv1 ' || coalesce(v_j::text, 'null') || E'\n';

    -- remove_pack / remove_words still work.
    perform public.remove_pack(v_d);
    perform public.remove_words();
    select count(*) into v_n from public.user_cards where user_id = v_me;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  remove_pack and remove_words still work (%s cards left)', v_n) || E'\n';

    raise exception 'polycards_check_done';
  exception when others then
    reset role;
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- Only read policies are left on the three tables.
  select count(*), string_agg(tablename || ': ' || policyname, ', ') into v_n, v_text
  from pg_policies
  where schemaname = 'public' and tablename in ('user_cards', 'user_decks', 'user_words') and cmd <> 'SELECT';
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  only SELECT policies on the study tables (%s others: %s)', v_n, coalesce(v_text, '-')) || E'\n';

  -- The old cards table is gone.
  v_out := v_out || (case when to_regclass('public.cards') is null then 'PASS' else 'FAIL' end) || '  the old cards table is gone' || E'\n';

  perform set_config('polycards.check_result_b', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result_b'), E'\n'), E'\n')) as line;
