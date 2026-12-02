-- =====================================================================
-- Polyvo: personal bests for the five new practice games (2026-12-01)
-- Run AFTER polyvo-game-bests.sql, in the Supabase SQL editor. Safe to run
-- more than once, and safe BEFORE the new app code is deployed (the three
-- first games keep working exactly as before).
-- Then run check-game-bests.sql: every row should say PASS.
--
-- New game ids:
--   memory      神経衰弱 / Memory             (time, lower is better)
--   speed       スピードクイズ / Speed Quiz    (correct answers in 60 s)
--   possort     品詞ソート / Part-of-Speech Sort (time, lower is better)
--   rain        ワードレイン / Word Rain, tap mode    (correct, then time)
--   rain_typing ワードレイン / Word Rain, typing mode (correct, then time)
--   gap         穴うめ / Fill the Gap, tap mode    (correct, then time)
--   gap_typing  穴うめ / Fill the Gap, typing mode (correct, then time)
-- (gap / gap_typing were added later the same day: if you already ran this
-- file, just run it again.)
-- Score games may now save up to 200 correct (Speed Quiz can pass 50).
--
-- Still practice only: save_game_result never touches cards, answers,
-- tickets, EXP or the weekly ranking.
-- =====================================================================

-- 1. The CHECK rules on user_game_bests. The first file wrote them inside the
--    column definitions, so Postgres named them itself: find every CHECK that
--    mentions the game or best_score column and replace it with a named one.
do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    where c.conrelid = 'public.user_game_bests'::regclass
      and c.contype = 'c'
      and (pg_get_constraintdef(c.oid) ~ '\mgame\M' or pg_get_constraintdef(c.oid) ~ '\mbest_score\M')
  loop
    execute format('alter table public.user_game_bests drop constraint %I', r.conname);
  end loop;
end;
$$;

alter table public.user_game_bests
  add constraint user_game_bests_game_check
  check (game in ('match', 'listening', 'scramble', 'memory', 'speed', 'possort', 'rain', 'rain_typing', 'gap', 'gap_typing'));
alter table public.user_game_bests
  add constraint user_game_bests_best_score_check
  check (best_score between 0 and 200);


-- 2. Save one finished game on a single pack and keep the better result.
--   Timed games (match, scramble, memory, possort): p_ms = the time (lower is
--     better), p_score must be 0.
--   Score games (listening, speed, rain, rain_typing, gap, gap_typing): p_score = correct
--     answers (higher is better), p_ms breaks a tie (lower is better).
-- → { best_ms, best_score, plays, is_new_best } (the first play is a new best).
-- Errors: not_signed_in, bad_game, bad_result, deck_not_found.
create or replace function public.save_game_result(p_deck_id uuid, p_game text, p_score int, p_ms int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user   uuid := auth.uid();
  v_row    public.user_game_bests%rowtype;
  v_new    boolean;
  v_scored boolean;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_game is null or p_game not in ('match', 'listening', 'scramble', 'memory', 'speed', 'possort', 'rain', 'rain_typing', 'gap', 'gap_typing') then
    raise exception 'bad_game';
  end if;
  v_scored := p_game in ('listening', 'speed', 'rain', 'rain_typing', 'gap', 'gap_typing');
  -- Sanity checks: 1 second to 1 hour; a score only for score games, at most 200.
  if p_ms is null or p_ms < 1000 or p_ms > 3600000
     or p_score is null or p_score < 0 or p_score > 200
     or (not v_scored and p_score <> 0) then
    raise exception 'bad_result';
  end if;
  if p_deck_id is null or not exists (select 1 from public.decks d where d.id = p_deck_id) then
    raise exception 'deck_not_found';
  end if;

  -- The first play creates the row; two finishes at the same time can't both insert.
  insert into public.user_game_bests (user_id, deck_id, game, best_ms, best_score, plays)
  values (v_user, p_deck_id, p_game, p_ms, p_score, 1)
  on conflict (user_id, deck_id, game) do nothing;
  if found then
    return jsonb_build_object('best_ms', p_ms, 'best_score', p_score, 'plays', 1, 'is_new_best', true);
  end if;

  select * into v_row from public.user_game_bests b
  where b.user_id = v_user and b.deck_id = p_deck_id and b.game = p_game
  for update;

  v_new := case when v_scored
                then p_score > v_row.best_score or (p_score = v_row.best_score and p_ms < v_row.best_ms)
                else p_ms < v_row.best_ms end;

  update public.user_game_bests b
  set best_ms    = case when v_new then p_ms else b.best_ms end,
      best_score = case when v_new then p_score else b.best_score end,
      plays      = b.plays + 1,
      updated_at = now()
  where b.user_id = v_user and b.deck_id = p_deck_id and b.game = p_game
  returning * into v_row;

  return jsonb_build_object('best_ms', v_row.best_ms, 'best_score', v_row.best_score,
                            'plays', v_row.plays, 'is_new_best', v_new);
end;
$$;

revoke execute on function public.save_game_result(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.save_game_result(uuid, text, int, int) to authenticated;
