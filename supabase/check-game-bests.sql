-- =====================================================================
-- Polyvo: check the practice-game personal bests (2026-11-30)
-- Run AFTER polyvo-game-bests.sql. Changes nothing: everything it makes is
-- rolled back at the end (two throwaway accounts zz-game-check-…@polycards.test
-- and their bests).
--
-- Nothing to fill in. Run the whole file. One row per check: every row
-- should say PASS.
-- =====================================================================

do $$
declare
  v_out    text := '';
  v_me     uuid := gen_random_uuid();
  v_other  uuid := gen_random_uuid();
  v_deck   uuid;
  v_deck2  uuid;
  v_j      jsonb;
  v_text   text;
  v_n      int;
  v_cards0 bigint;
  v_log0   bigint;
  v_gacha0 bigint;
  v_ok     boolean;
begin
  select d.id into v_deck from public.decks d order by d.id limit 1;
  select d.id into v_deck2 from public.decks d where d.id <> v_deck order by d.id limit 1;
  if v_deck is null or v_deck2 is null then raise exception 'Need at least two packs in public.decks'; end if;

  begin   -- everything in here is rolled back at the end
    insert into auth.users (id, aud, role, email, raw_user_meta_data) values
      (v_me,    'authenticated', 'authenticated', format('zz-game-check-me-%s@polycards.test', left(v_me::text, 8)), '{}'::jsonb),
      (v_other, 'authenticated', 'authenticated', format('zz-game-check-other-%s@polycards.test', left(v_other::text, 8)), '{}'::jsonb);
    -- The other student already has a best on the same pack.
    insert into public.user_game_bests (user_id, deck_id, game, best_ms, best_score) values (v_other, v_deck, 'match', 20000, 0);

    select count(*) into v_cards0 from public.user_cards;
    select count(*) into v_log0 from public.answer_log;
    select count(*) into v_gacha0 from public.user_gacha;

    -- From here on: signed in as the throwaway student
    perform set_config('request.jwt.claims', json_build_object('sub', v_me, 'role', 'authenticated')::text, true);
    set local role authenticated;

    -- Direct writes are refused
    begin
      insert into public.user_game_bests (user_id, deck_id, game, best_ms) values (v_me, v_deck, 'match', 1000);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  student can''t insert a best directly (' || v_text || ')' || E'\n';
    begin
      update public.user_game_bests set best_ms = 1000;
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  student can''t update bests directly (' || v_text || ')' || E'\n';
    begin
      delete from public.user_game_bests;
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  student can''t delete bests directly (' || v_text || ')' || E'\n';

    -- Another student's best is invisible
    select count(*) into v_n from public.user_game_bests where user_id = v_other;
    v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || format('  another student''s bests are hidden (%s rows)', v_n) || E'\n';

    -- Bad values are refused
    foreach v_text in array array[
      'bogus|0|30000|bad_game', 'match|0|999|bad_result', 'match|0|3600001|bad_result', 'match|3|30000|bad_result',
      'listening|51|30000|bad_result', 'listening|-1|30000|bad_result'] loop
      declare
        p text[] := string_to_array(v_text, '|');
        v_err text;
      begin
        begin
          perform public.save_game_result(v_deck, p[1], p[2]::int, p[3]::int);
          v_err := 'no error';
        exception when others then v_err := sqlerrm;
        end;
        v_out := v_out || (case when v_err = p[4] then 'PASS' else 'FAIL' end)
          || format('  %s score %s, %s ms → %s (%s)', p[1], p[2], p[3], p[4], v_err) || E'\n';
      end;
    end loop;
    begin
      perform public.save_game_result(gen_random_uuid(), 'match', 0, 30000);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text = 'deck_not_found' then 'PASS' else 'FAIL' end) || '  unknown pack → deck_not_found (' || v_text || ')' || E'\n';

    -- Match Rush: lower time wins
    v_j := public.save_game_result(v_deck, 'match', 0, 40000);
    v_out := v_out || (case when (v_j->>'is_new_best')::boolean and (v_j->>'best_ms')::int = 40000 and (v_j->>'plays')::int = 1 then 'PASS' else 'FAIL' end) || '  match: first play is a new best ' || v_j::text || E'\n';
    v_j := public.save_game_result(v_deck, 'match', 0, 45000);
    v_out := v_out || (case when not (v_j->>'is_new_best')::boolean and (v_j->>'best_ms')::int = 40000 and (v_j->>'plays')::int = 2 then 'PASS' else 'FAIL' end) || '  match: slower keeps the best, plays 2 ' || v_j::text || E'\n';
    v_j := public.save_game_result(v_deck, 'match', 0, 40000);
    v_out := v_out || (case when not (v_j->>'is_new_best')::boolean and (v_j->>'plays')::int = 3 then 'PASS' else 'FAIL' end) || '  match: the same time is not a new best ' || v_j::text || E'\n';
    v_j := public.save_game_result(v_deck, 'match', 0, 31500);
    v_out := v_out || (case when (v_j->>'is_new_best')::boolean and (v_j->>'best_ms')::int = 31500 and (v_j->>'plays')::int = 4 then 'PASS' else 'FAIL' end) || '  match: faster is a new best ' || v_j::text || E'\n';

    -- Scramble on the same pack is a separate best
    v_j := public.save_game_result(v_deck, 'scramble', 0, 60000);
    v_out := v_out || (case when (v_j->>'is_new_best')::boolean and (v_j->>'plays')::int = 1 then 'PASS' else 'FAIL' end) || '  scramble: its own best on the same pack ' || v_j::text || E'\n';

    -- Listening: more correct wins, then time
    v_j := public.save_game_result(v_deck2, 'listening', 7, 50000);
    v_j := public.save_game_result(v_deck2, 'listening', 6, 20000);
    v_out := v_out || (case when not (v_j->>'is_new_best')::boolean and (v_j->>'best_score')::int = 7 then 'PASS' else 'FAIL' end) || '  listening: fewer correct but faster is not better ' || v_j::text || E'\n';
    v_j := public.save_game_result(v_deck2, 'listening', 7, 45000);
    v_out := v_out || (case when (v_j->>'is_new_best')::boolean and (v_j->>'best_ms')::int = 45000 then 'PASS' else 'FAIL' end) || '  listening: same correct, faster is better ' || v_j::text || E'\n';
    v_j := public.save_game_result(v_deck2, 'listening', 9, 90000);
    v_out := v_out || (case when (v_j->>'is_new_best')::boolean and (v_j->>'best_score')::int = 9 and (v_j->>'plays')::int = 4 then 'PASS' else 'FAIL' end) || '  listening: more correct is better even if slower ' || v_j::text || E'\n';

    -- The student reads exactly their own 3 rows; the other student's best is unchanged
    select count(*) into v_n from public.user_game_bests;
    v_out := v_out || (case when v_n = 3 then 'PASS' else 'FAIL' end) || format('  student sees only own bests (%s rows)', v_n) || E'\n';
    reset role;
    select count(*) into v_n from public.user_game_bests where user_id = v_other and best_ms = 20000;
    v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  the other student''s best is untouched' || E'\n';

    -- Games change nothing else: no cards, no answer log, no gacha rows
    select count(*) = v_cards0 into v_ok from public.user_cards;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  user_cards unchanged' || E'\n';
    select count(*) = v_log0 into v_ok from public.answer_log;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  answer_log unchanged' || E'\n';
    select count(*) = v_gacha0 into v_ok from public.user_gacha;
    v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  user_gacha unchanged' || E'\n';

    -- anon can't save
    set local role anon;
    begin
      perform public.save_game_result(v_deck, 'match', 0, 30000);
      v_text := 'no error';
    exception when others then v_text := sqlerrm;
    end;
    v_out := v_out || (case when v_text like '%permission denied%' then 'PASS' else 'FAIL' end) || '  signed-out (anon) can''t save (' || v_text || ')' || E'\n';
    reset role;

    raise exception 'polycards_check_done';
  exception when others then
    reset role;
    if sqlerrm <> 'polycards_check_done' then
      v_out := v_out || 'FAIL  the check itself stopped: ' || sqlerrm || E'\n';
    end if;
  end;

  -- The function never touches the SRS, the answer log or the gacha.
  select count(*) into v_n from pg_proc p
  where p.proname = 'save_game_result' and p.pronamespace = 'public'::regnamespace
    and p.prosrc ~* '(user_cards|answer_log|user_gacha|ticket_gifts|user_study_|record_answer)';
  v_out := v_out || (case when v_n = 0 then 'PASS' else 'FAIL' end) || '  save_game_result never mentions cards, answers or tickets' || E'\n';
  select count(*) into v_n from pg_proc p
  where p.proname = 'save_game_result' and p.pronamespace = 'public'::regnamespace and p.prosecdef
    and array_to_string(p.proconfig, ',') like '%search_path=""%';
  v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  save_game_result is SECURITY DEFINER with an empty search_path' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
