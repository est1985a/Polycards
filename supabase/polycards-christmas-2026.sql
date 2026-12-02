-- =====================================================================
-- Polyvo: Christmas 2026 event Polyavatars, and event sets only during
-- their own event (2026-12-02)
--
-- RUN ORDER
--   1. Merge the app code (branch feature/christmas-2026) into main first.
--   2. Run this whole file in the Supabase SQL editor. The Christmas event
--      starts the moment it is run, and the Halloween 2026 set leaves the
--      gacha at the same moment.
--   3. Run supabase/check-christmas-2026.sql: every row should say PASS.
-- Safe to run twice (a re-run keeps the real start time of the event).
--
-- What changes
-- 1. gacha_events: one row per event (series, starts_at, ends_at, share).
--    Replaces the single-event gacha_event_setting(), which is dropped.
-- 2. Six new ordinary gacha Polyavatars, series 'Christmas 2026'
--    (pictures in public/avatars/christmas-*.svg). Never starters, never Special.
-- 3. The pool rule, in ONE place (gacha_pool): an avatar of an event series
--    can be pulled only while now() is between that event's starts_at and
--    ends_at. Outside its window it is never pulled. avatars.active is NOT
--    used for this (owned ones must stay in the 図鑑).
-- 4. Counting (gacha_avatar_counted): an unowned avatar of an event that is
--    not running counts nowhere (図鑑 total, remaining, event.total) and is
--    not sent by gacha_collection(); owned ones always count and show.
-- 5. The boost works as at Halloween: while an event is on and the student
--    still lacks one of its avatars AND something else, a pull first picks
--    the event set with its share (50%), else everything else; usual rarity
--    weights inside each part. Every other rule is unchanged: never a
--    duplicate, the row lock, the hidden Secret guarantee (checked first),
--    Specials never in the pool, the hidden Secret count.
-- 6. gacha_status().event = the event running now
--    { series, starts_at, ends_at, active: true, share, owned, total },
--    or null when none is running.
-- gacha_remaining, gacha_remaining_split, gacha_event_boost_on, gacha_odds,
-- gacha_pull, gacha_collection and gacha_status were rebuilt from the LIVE
-- definitions (pg_get_functiondef, 2026-12-02) plus only the event parts.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Event settings: the only place to change a date or a share
-- ---------------------------------------------------------------------
-- series:    avatars.series of the event set
-- starts_at: first moment the set can be pulled
-- ends_at:   last moment (Japan time, +09)
-- share:     chance (0–1) that a pull comes from the event set while it's on
create table if not exists public.gacha_events (
  series    text primary key,
  starts_at timestamptz not null,
  ends_at   timestamptz not null,
  share     numeric not null check (share >= 0 and share <= 1),
  check (ends_at > starts_at)
);
alter table public.gacha_events enable row level security;
revoke all on table public.gacha_events from public, anon, authenticated;

-- To change a date or the share: edit the values here and re-run ONLY this
-- statement. starts_at never moves later on a re-run (least()).
insert into public.gacha_events (series, starts_at, ends_at, share) values
  ('Halloween 2026', timestamptz '2026-11-01 00:00:00+09', timestamptz '2026-11-08 23:59:59+09', 0.5),
  ('Christmas 2026', now(),                                timestamptz '2026-12-30 23:59:59+09', 0.5)
on conflict (series) do update
set starts_at = least(public.gacha_events.starts_at, excluded.starts_at),
    ends_at   = excluded.ends_at,
    share     = excluded.share;


-- ---------------------------------------------------------------------
-- 2. The six Christmas 2026 Polyavatars
-- ---------------------------------------------------------------------
insert into public.avatars (slug, name_ja, name_en, rarity, series, image_url, is_starter, active, sort_order) values
  ('christmas-santa',       'サンタクロース',         'Santa Claus',      'super_rare', 'Christmas 2026', '/avatars/christmas-santa.svg',       false, true, 61),
  ('christmas-reindeer',    'トナカイ',               'Reindeer',         'rare',       'Christmas 2026', '/avatars/christmas-reindeer.svg',    false, true, 62),
  ('christmas-snowman',     '雪だるま',               'Snowman',          'rare',       'Christmas 2026', '/avatars/christmas-snowman.svg',     false, true, 63),
  ('christmas-tree',        'クリスマスツリー',       'Christmas Tree',   'normal',     'Christmas 2026', '/avatars/christmas-tree.svg',        false, true, 64),
  ('christmas-cake',        'クリスマスケーキ',       'Christmas Cake',   'normal',     'Christmas 2026', '/avatars/christmas-cake.svg',        false, true, 65),
  ('christmas-gingerbread', 'ジンジャーブレッドマン', 'Gingerbread Man',  'normal',     'Christmas 2026', '/avatars/christmas-gingerbread.svg', false, true, 66)
on conflict (slug) do nothing;


-- ---------------------------------------------------------------------
-- 3. The pool rule and the counting rule (internal, no student access)
-- ---------------------------------------------------------------------
-- True when the series can be pulled now: not an event series, or its event is running.
create or replace function public.gacha_series_open(p_series text)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select coalesce((select now() between e.starts_at and e.ends_at
                   from public.gacha_events e where e.series = p_series), true)
$$;

-- The event running now (the latest start if two overlap), or no row.
create or replace function public.gacha_current_event()
returns table (series text, starts_at timestamptz, ends_at timestamptz, share numeric)
language sql
stable security definer
set search_path = ''
as $$
  select e.series, e.starts_at, e.ends_at, e.share
  from public.gacha_events e
  where now() between e.starts_at and e.ends_at
  order by e.starts_at desc
  limit 1
$$;

-- THE pool: every avatar this student could get from a pull right now.
-- in_event = it belongs to the event running now (for the boost).
create or replace function public.gacha_pool(p_user uuid)
returns table (id bigint, rarity text, series text, in_event boolean)
language sql
stable security definer
set search_path = ''
as $$
  select a.id, a.rarity, a.series,
         coalesce(a.series = (select e.series from public.gacha_current_event() e), false)
  from public.avatars a
  where a.active and not a.is_starter and a.rarity <> 'special'
    and public.gacha_series_open(a.series)
    and not exists (select 1 from public.user_avatars ua
                    where ua.user_id = p_user and ua.avatar_id = a.id)
$$;

-- Does an (active) avatar count in the totals and show in the 図鑑?
-- Owned: always. Not owned: only a non-Secret of a series that can be pulled now
-- (missing Secrets stay hidden; an event that isn't running doesn't count).
create or replace function public.gacha_avatar_counted(p_rarity text, p_series text, p_owned boolean)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select p_owned or (p_rarity <> 'secret' and public.gacha_series_open(p_series))
$$;

revoke all on function public.gacha_series_open(text) from public, anon, authenticated;
revoke all on function public.gacha_current_event() from public, anon, authenticated;
revoke all on function public.gacha_pool(uuid) from public, anon, authenticated;
revoke all on function public.gacha_avatar_counted(text, text, boolean) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. What is left to pull, from the pool
-- ---------------------------------------------------------------------
create or replace function public.gacha_remaining(p_user uuid)
returns table (rarity text, remaining int)
language sql
stable security definer
set search_path = ''
as $$
  select p.rarity, count(*)::int
  from public.gacha_pool(p_user) p
  group by p.rarity
$$;

create or replace function public.gacha_remaining_split(p_user uuid)
returns table (rarity text, remaining int, in_event boolean)
language sql
stable security definer
set search_path = ''
as $$
  select p.rarity, count(*)::int, p.in_event
  from public.gacha_pool(p_user) p
  group by 1, 3
$$;

-- True while an event is on AND the student still lacks one of its avatars AND
-- still lacks something outside it (if only event avatars are left, an ordinary
-- pull gives them anyway).
create or replace function public.gacha_event_boost_on(p_user uuid)
returns boolean
language sql
stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.gacha_current_event())
     and exists (select 1 from public.gacha_remaining_split(p_user) s where s.in_event)
     and exists (select 1 from public.gacha_remaining_split(p_user) s where not s.in_event)
$$;

-- The odds shown on the gacha screen (percent, 1 decimal):
-- { odds: { normal, rare, super_rare, secret }, event_share }.
-- Boost on:  odds_r = share · w_r / W_event + (1 − share) · w_r / W_other
-- Boost off: odds_r = w_r / W_all, event_share 0.
create or replace function public.gacha_odds(p_user uuid)
returns jsonb
language plpgsql
stable security definer
set search_path = ''
as $$
declare
  v_boost boolean := public.gacha_event_boost_on(p_user);
  v_share numeric := 0;
  v_w_all numeric;
  v_w_event numeric;
  v_w_other numeric;
  v_odds jsonb;
begin
  if v_boost then
    select e.share into v_share from public.gacha_current_event() e;
  end if;

  select coalesce(sum(public.gacha_setting('weight_' || s.rarity)), 0),
         coalesce(sum(public.gacha_setting('weight_' || s.rarity)) filter (where s.in_event), 0),
         coalesce(sum(public.gacha_setting('weight_' || s.rarity)) filter (where not s.in_event), 0)
  into v_w_all, v_w_event, v_w_other
  from (select distinct x.rarity, x.in_event from public.gacha_remaining_split(p_user) x) s;

  select coalesce(jsonb_object_agg(k.rarity, round(100 * (
           case
             when v_boost then
                 (case when v_w_event > 0 and exists (select 1 from public.gacha_remaining_split(p_user) s
                                                      where s.rarity = k.rarity and s.in_event)
                       then v_share * public.gacha_setting('weight_' || k.rarity) / v_w_event else 0 end)
               + (case when v_w_other > 0 and exists (select 1 from public.gacha_remaining_split(p_user) s
                                                      where s.rarity = k.rarity and not s.in_event)
                       then (1 - v_share) * public.gacha_setting('weight_' || k.rarity) / v_w_other else 0 end)
             when v_w_all > 0 and exists (select 1 from public.gacha_remaining_split(p_user) s where s.rarity = k.rarity)
               then public.gacha_setting('weight_' || k.rarity) / v_w_all
             else 0
           end), 1)), '{}'::jsonb)
  into v_odds
  from (values ('normal'), ('rare'), ('super_rare'), ('secret')) k(rarity);

  return jsonb_build_object('odds', v_odds, 'event_share', round(100 * v_share, 1));
end;
$$;

revoke all on function public.gacha_remaining_split(uuid) from public, anon, authenticated;
revoke all on function public.gacha_event_boost_on(uuid) from public, anon, authenticated;
revoke all on function public.gacha_odds(uuid) from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. gacha_pull(): live definition, the avatar now comes from gacha_pool
-- ---------------------------------------------------------------------
create or replace function public.gacha_pull()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_g public.user_gacha;
  v_rarity text;
  v_total numeric;
  v_roll numeric;
  v_secret_left int;
  r record;
  v_avatar public.avatars;
  v_pool boolean := null;   -- null = whole pool, true = event set only, false = everything but the event set
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  perform public.gacha_ensure(v_user);

  -- Lock the student's row so two quick taps can't spend the same ticket twice.
  select * into v_g from public.user_gacha where user_id = v_user for update;

  if public.gacha_tickets_available(v_user) < 1 then
    raise exception 'no_tickets';
  end if;

  select coalesce(sum(public.gacha_setting('weight_' || g.rarity)), 0)
  into v_total from public.gacha_remaining(v_user) g;
  if v_total = 0 then
    raise exception 'collection_complete';
  end if;

  select coalesce(sum(g.remaining), 0) into v_secret_left
  from public.gacha_remaining(v_user) g where g.rarity = 'secret';

  if v_secret_left > 0 and v_g.pulls_since_secret >= public.gacha_setting('pity_pulls') then
    v_rarity := 'secret';                       -- hidden guarantee (comes before the event boost)
  else
    -- Event boost: first choose the part of the pool, then the rarity inside it.
    if public.gacha_event_boost_on(v_user) then
      v_pool := random() < (select e.share from public.gacha_current_event() e);
    end if;

    select coalesce(sum(public.gacha_setting('weight_' || s.rarity)), 0)
    into v_total
    from (select distinct x.rarity from public.gacha_remaining_split(v_user) x
          where v_pool is null or x.in_event = v_pool) s;

    v_roll := random() * v_total;
    for r in
      select s.rarity, public.gacha_setting('weight_' || s.rarity) as w
      from (select distinct x.rarity from public.gacha_remaining_split(v_user) x
            where v_pool is null or x.in_event = v_pool) s
      order by array_position(array['normal', 'rare', 'super_rare', 'secret'], s.rarity)
    loop
      v_rarity := r.rarity;
      v_roll := v_roll - r.w;
      exit when v_roll < 0;
    end loop;
  end if;

  -- CHANGED: only from the pool (never owned, starter, Special or an event that isn't running)
  select a.* into v_avatar
  from public.gacha_pool(v_user) p
  join public.avatars a on a.id = p.id
  where p.rarity = v_rarity
    and (v_pool is null or p.in_event = v_pool)
  order by random()
  limit 1;

  insert into public.user_avatars (user_id, avatar_id) values (v_user, v_avatar.id);

  update public.user_gacha
  set tickets_spent = tickets_spent + 1,
      pulls_since_secret = case when v_rarity = 'secret' then 0 else pulls_since_secret + 1 end,
      updated_at = now()
  where user_id = v_user;

  return jsonb_build_object(
    'avatar', jsonb_build_object('id', v_avatar.id, 'slug', v_avatar.slug,
                                 'name_ja', v_avatar.name_ja, 'name_en', v_avatar.name_en,
                                 'rarity', v_avatar.rarity, 'series', v_avatar.series,
                                 'image_url', v_avatar.image_url),
    'tickets_left', public.gacha_tickets_available(v_user)
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 6. gacha_collection(): live definition; unowned avatars of an event that
--    isn't running are left out (owned ones always stay)
-- ---------------------------------------------------------------------
create or replace function public.gacha_collection()
returns table (id bigint, slug text, rarity text, series text, sort_order integer, owned boolean,
               obtained_at timestamptz, equipped boolean, name_ja text, name_en text, image_url text,
               unlock_rank integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  perform public.gacha_ensure(v_user);

  return query
  select c.id, c.slug, c.rarity, c.series, c.sort_order, c.owned, c.obtained_at, c.equipped,
         c.name_ja, c.name_en, c.image_url, c.unlock_rank
  from (
    -- Every active avatar the student owns, and every counted one they don't
    select a.id,
           case when ua.avatar_id is not null then a.slug end as slug,
           a.rarity, a.series, a.sort_order,
           ua.avatar_id is not null as owned,
           ua.obtained_at,
           a.id = g.equipped_avatar_id as equipped,
           case when ua.avatar_id is not null then a.name_ja end as name_ja,
           case when ua.avatar_id is not null then a.name_en end as name_en,
           a.image_url,
           a.unlock_rank
    from public.avatars a
    left join public.user_avatars ua on ua.avatar_id = a.id and ua.user_id = v_user
    left join public.user_gacha g on g.user_id = v_user
    where a.active
      and public.gacha_avatar_counted(a.rarity, a.series, ua.avatar_id is not null)   -- CHANGED

    union all

    -- one locked placeholder per series that still has a missing Secret
    select null::bigint, null::text, 'secret'::text, a.series, null::int,
           false, null::timestamptz, false,
           null::text, null::text, null::text, null::int
    from public.avatars a
    where a.active and a.rarity = 'secret'
      and public.gacha_series_open(a.series)                                           -- CHANGED
      and not exists (select 1 from public.user_avatars ua
                      where ua.user_id = v_user and ua.avatar_id = a.id)
    group by a.series
  ) c
  order by c.series,
           array_position(array['normal', 'rare', 'super_rare', 'secret', 'special'], c.rarity),
           c.sort_order nulls last, c.id nulls last;
end;
$$;


-- ---------------------------------------------------------------------
-- 7. gacha_status(): live definition; total by the counting rule, event =
--    the event running now (null when none)
-- ---------------------------------------------------------------------
create or replace function public.gacha_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_g public.user_gacha;
  v_odds jsonb;
  v_remaining_total int;
  v_avatar jsonb;
  v_per int := public.gacha_setting('reviews_per_ticket')::int;
  v_spell_per int := public.gacha_setting('spelling_points_per_ticket')::int;
  v_spell int;
  v_event jsonb;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  perform public.gacha_ensure(v_user);
  select * into v_g from public.user_gacha where user_id = v_user;
  v_spell := public.gacha_spelling_points(v_user);

  -- missing Secrets count as 1 at most
  select coalesce(sum(r.remaining) filter (where r.rarity <> 'secret'), 0)
         + case when coalesce(sum(r.remaining) filter (where r.rarity = 'secret'), 0) > 0 then 1 else 0 end
  into v_remaining_total
  from public.gacha_remaining(v_user) r;

  v_odds := public.gacha_odds(v_user);

  -- CHANGED: the event running now, or null when none is running
  select jsonb_build_object(
           'series', e.series,
           'starts_at', e.starts_at,
           'ends_at', e.ends_at,
           'active', true,
           'share', v_odds->'event_share',
           'owned', count(ua.avatar_id),
           'total', count(a.id) filter (where public.gacha_avatar_counted(a.rarity, a.series, ua.avatar_id is not null)))
  into v_event
  from public.gacha_current_event() e
  left join public.avatars a on a.series = e.series and a.active
  left join public.user_avatars ua on ua.avatar_id = a.id and ua.user_id = v_user
  group by e.series, e.starts_at, e.ends_at;

  select jsonb_build_object('id', a.id, 'slug', a.slug, 'name_ja', a.name_ja, 'name_en', a.name_en,
                            'rarity', a.rarity, 'image_url', a.image_url)
  into v_avatar
  from public.avatars a where a.id = v_g.equipped_avatar_id;

  return jsonb_build_object(
    'tickets', public.gacha_tickets_available(v_user),
    'reviews_counted', v_g.reviews_counted,
    'reviews_to_next_ticket', greatest(0, v_per - v_g.ticket_progress),
    'reviews_per_ticket', v_per,
    'next_ticket_tomorrow', v_g.ticket_progress >= v_per,          -- today's review ticket already earned
    'earned_ticket_today', v_g.last_ticket_on = public.gacha_today(),
    'spelling_points', v_spell,
    'spelling_points_per_ticket', v_spell_per,
    'spelling_to_next_ticket', v_spell_per - (v_spell % v_spell_per),  -- 1 to 150
    'remaining', v_remaining_total,
    'owned', (select count(*) from public.user_avatars ua
              join public.avatars a on a.id = ua.avatar_id
              where ua.user_id = v_user and a.active),
    -- CHANGED: owned avatars + unowned non-Secrets of series that can be pulled now
    'total', (select count(*) from public.avatars a
              left join public.user_avatars ua on ua.avatar_id = a.id and ua.user_id = v_user
              where a.active
                and public.gacha_avatar_counted(a.rarity, a.series, ua.avatar_id is not null)),
    'odds', v_odds->'odds',
    'event', v_event,
    'player_level', public.gacha_player_level(v_user),
    'equipped_avatar', v_avatar,
    'theme', v_g.theme
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 8. The old single-event setting is no longer used by anything
-- ---------------------------------------------------------------------
drop function if exists public.gacha_event_setting();


-- ---------------------------------------------------------------------
-- Snippets (run one at a time when needed)
-- ---------------------------------------------------------------------
-- A. Who has which Christmas Polyavatar:
--   select u.email, u.raw_user_meta_data->>'username' as username, a.name_en, ua.obtained_at
--   from public.user_avatars ua
--   join public.avatars a on a.id = ua.avatar_id and a.series = 'Christmas 2026'
--   join auth.users u on u.id = ua.user_id
--   order by ua.obtained_at;
--
-- B. Move an end date or change a share (the same as editing section 1 and
--    re-running it):
--   update public.gacha_events set ends_at = timestamptz '2027-01-05 23:59:59+09'
--   where series = 'Christmas 2026';
--   update public.gacha_events set share = 0.3 where series = 'Christmas 2026';
--   Note: re-running this whole file puts back the values written in section 1.
--
-- C. The events and whether each is running:
--   select e.*, now() between e.starts_at and e.ends_at as running from public.gacha_events e;
