-- =====================================================================
-- Polyvo: personal bests for the practice games (2026-11-30)
-- Run once in the Supabase SQL editor BEFORE deploying the app code with the
-- games (the app also copes without it: no bests shown, nothing saved).
-- Then run check-game-bests.sql: every row should say PASS.
--
-- The games (マッチラッシュ, リスニング, 並べかえ) are practice only: they never
-- call record_answer, never change user_cards, answer_log, tickets, EXP or
-- the weekly ranking. The ONLY thing they save is a personal best per
-- student, per single pack, per game, through save_game_result().
-- (A mix of packs or Random from My Deck saves nothing.)
--
-- Students may only read their own rows; only save_game_result() writes
-- them. Safe to run twice.
-- =====================================================================

create table if not exists public.user_game_bests (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id    uuid not null references public.decks(id) on delete cascade,
  game       text not null check (game in ('match', 'listening', 'scramble')),
  best_ms    int  not null check (best_ms between 1000 and 3600000),
  best_score int  not null default 0 check (best_score between 0 and 50),
  plays      int  not null default 1 check (plays >= 1),
  updated_at timestamptz not null default now(),
  primary key (user_id, deck_id, game)
);

alter table public.user_game_bests enable row level security;
drop policy if exists "Read own game bests" on public.user_game_bests;
create policy "Read own game bests" on public.user_game_bests
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.user_game_bests from anon, authenticated;
grant select on public.user_game_bests to authenticated;


-- Save one finished game on a single pack and keep the better result.
--   match / scramble: p_ms = the time (lower is better), p_score must be 0.
--   listening:        p_score = correct answers (higher is better), p_ms breaks a tie (lower).
-- → { best_ms, best_score, plays, is_new_best } (the first play is a new best).
-- Errors: not_signed_in, bad_game, bad_result, deck_not_found.
create or replace function public.save_game_result(p_deck_id uuid, p_game text, p_score int, p_ms int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_row  public.user_game_bests%rowtype;
  v_new  boolean;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_game is null or p_game not in ('match', 'listening', 'scramble') then raise exception 'bad_game'; end if;
  -- Sanity checks: 1 second to 1 hour; a score only for Listening Pick, at most 50.
  if p_ms is null or p_ms < 1000 or p_ms > 3600000
     or p_score is null or p_score < 0 or p_score > 50
     or (p_game <> 'listening' and p_score <> 0) then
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

  v_new := case when p_game = 'listening'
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


-- Look: the most played packs per game.
-- select g.game, d.name as pack, count(*) as students, sum(g.plays) as plays
-- from public.user_game_bests g join public.decks d on d.id = g.deck_id
-- group by g.game, d.name order by plays desc limit 30;
