-- =====================================================================
-- Polyvo: コース / Course and the first-run flow (2026-12-02)
-- Run once in the Supabase SQL editor BEFORE deploying the app code with the course
-- (the preview shares the live database). Safe to run twice. Then run check-course.sql:
-- every row should say PASS. New objects only: no existing table or function is changed.
--
-- A course is a path through the Core packs (the child collections of コア単語 / Core, in
-- sort_order: Beginner → Intermediate → Advanced → Expert; packs in the same order as
-- Select Packs: decks.sort_order, then the name with its number compared as a number, so
-- "Beginner 2" comes before "Beginner 10"). Read live: new Expert packs join by themselves.
--
-- Rules (one source of truth; src/lib/course.js only words them):
--   * Current pack = the course pack the student last took through the course
--     (user_course.current_deck_id).
--   * Ready for the next pack when at least READY_SHARE of the current pack's cards
--     (its distinct words × 2 directions) are at level READY_LEVEL or higher (Mastered
--     included). Progress belongs to the word, so a word learned through another pack counts.
--     No current pack yet (just started / level changed) = always ready.
--   * Backlog guard: no new pack while the due cards (level < 8, next_review_at <= now())
--     are more than the student's session size (10 / 20 / 30). Not for the first pack,
--     adding the current pack again, or a next pack that is already in My Deck.
--   * Next pack: walk forward from the current pack (or from pack 1 of the chosen level):
--       a pack already in My Deck → it is the next pack (nothing to add);
--       every word of the pack already owned → skipped (its name is returned) and go on;
--       otherwise → the next pack. Past the last pack = complete (for now).
--   * The student always takes a pack themselves: course_advance() only accepts the
--     computed next pack or the current pack (to add it again after removing it). The app
--     calls course_advance() FIRST and then adds the pack, so if adding fails the course
--     simply shows "add the current pack" again.
--
-- Table user_course: RLS on, NO grants. Everything goes through the functions below.
-- Nothing here touches user_cards, user_decks, answer_log, user_study_*, tickets or gacha:
-- the app adds packs with the existing addDeckToMyCards().
-- =====================================================================


-- ---------------------------------------------------------------------
-- 0. The numbers (change them here, and COURSE in src/lib/course.js; a test checks both)
-- ---------------------------------------------------------------------

create or replace function public.course_setting(p_key text)
returns text
language sql
stable
set search_path = ''
as $$
  select case p_key
    when 'ready_level'   then '3'                                      -- READY_LEVEL
    when 'ready_share'   then '0.8'                                    -- READY_SHARE
    when 'core_root'     then 'e73c50a0-b598-411e-aee2-dd2b5f78fae7'   -- コア単語 / Core
    when 'placement_max' then '10'                                     -- questions per call
  end
$$;


-- ---------------------------------------------------------------------
-- 1. Table (RLS on, no grants: only the functions below use it)
-- ---------------------------------------------------------------------

create table if not exists public.user_course (
  user_id                 uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  level_collection_id     uuid references public.collections (id) on delete set null,   -- null = no course
  current_deck_id         uuid references public.decks (id) on delete set null,         -- null = no pack yet
  started_at              timestamptz,
  paused                  boolean not null default false,
  placement               jsonb check (placement is null
                            or (jsonb_typeof(placement) = 'object' and octet_length(placement::text) <= 2000)),
  onboarding_done_at      timestamptz,        -- the first-run flow (or the invite's level check) finished or closed
  onboarding_kind         text check (onboarding_kind in ('first_run', 'invite')),
  tour_done_at            timestamptz,
  course_invite_closed_at timestamptz,        -- the "新機能：コース" / "コースを選ぼう" card closed
  gacha_hint_at           timestamptz,        -- the one-time gacha hint after the first review
  last_offer_on           date,               -- Japan date the next-pack pop-up last showed
  last_offer_deck_id      uuid references public.decks (id) on delete set null,
  updated_at              timestamptz not null default now()
);

alter table public.user_course enable row level security;
revoke all on public.user_course from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. Internal helpers (no grants)
-- ---------------------------------------------------------------------

-- The whole course in order: one row per pack.
create or replace function public.course_sequence()
returns table (pos int, level_id uuid, level_name text, level_index int, deck_id uuid, deck_name text,
               index_in_level int, level_pack_count int)
language sql
stable
set search_path = ''
as $$
  with lv as (
    select c.id, c.name, row_number() over (order by c.sort_order, c.name, c.id)::int as idx
    from public.collections c
    where c.parent_id = public.course_setting('core_root')::uuid
  ), dk as (
    select lv.id as level_id, lv.name as level_name, lv.idx as level_index, d.id as deck_id, d.name as deck_name,
           row_number() over (
             partition by lv.id
             order by d.sort_order,
                      regexp_replace(d.name, '\s*\d+$', ''),
                      nullif(substring(d.name from '(\d+)$'), '')::numeric nulls first,
                      d.name, d.id)::int as index_in_level,
           (count(*) over (partition by lv.id))::int as level_pack_count
    from lv
    join public.collection_decks cd on cd.collection_id = lv.id
    join public.decks d on d.id = cd.deck_id
  )
  select (row_number() over (order by dk.level_index, dk.index_in_level))::int,
         dk.level_id, dk.level_name, dk.level_index, dk.deck_id, dk.deck_name, dk.index_in_level, dk.level_pack_count
  from dk
$$;

-- A pack's cards (distinct words × 2) and how many of them the student has at READY_LEVEL or higher.
create or replace function public.course_pack_progress(p_user uuid, p_deck uuid, out total int, out learned int)
language sql
stable
set search_path = ''
as $$
  with w as (select distinct dw.word_id from public.deck_words dw where dw.deck_id = p_deck)
  select ((select count(*) from w) * 2)::int,
         (select count(*) from public.user_cards uc join w on w.word_id = uc.word_id
          where uc.user_id = p_user and uc.level >= public.course_setting('ready_level')::int)::int
$$;

-- Due cards (the backlog guard).
create or replace function public.course_due_count(p_user uuid)
returns int
language sql
stable
set search_path = ''
as $$
  select count(*)::int from public.user_cards uc
  where uc.user_id = p_user and uc.level < 8 and uc.next_review_at <= now()
$$;

-- The next pack: { next: { deck_id, name, level_id, level_name, level_index, index_in_level,
-- level_pack_count, in_my_deck, new_level } | null, skipped: [pack names] }. Null = no course.
create or replace function public.course_next_for(p_user uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  r         public.user_course;
  v_start   int;
  v_level   uuid;
  s         record;
  v_skipped jsonb := '[]'::jsonb;
begin
  select * into r from public.user_course uc where uc.user_id = p_user;
  if not found or r.level_collection_id is null then return null; end if;

  select q.pos, q.level_id into v_start, v_level from public.course_sequence() q where q.deck_id = r.current_deck_id;
  if v_start is null then
    -- No current pack (or it left the course): start before pack 1 of the chosen level.
    select min(q.pos) - 1 into v_start from public.course_sequence() q where q.level_id = r.level_collection_id;
    v_level := r.level_collection_id;
    if v_start is null then
      return jsonb_build_object('next', null, 'skipped', v_skipped);
    end if;
  end if;

  for s in select q.* from public.course_sequence() q where q.pos > v_start order by q.pos loop
    if exists (select 1 from public.user_decks ud where ud.user_id = p_user and ud.deck_id = s.deck_id) then
      return jsonb_build_object('next', jsonb_build_object(
          'deck_id', s.deck_id, 'name', s.deck_name, 'level_id', s.level_id, 'level_name', s.level_name,
          'level_index', s.level_index, 'index_in_level', s.index_in_level, 'level_pack_count', s.level_pack_count,
          'in_my_deck', true, 'new_level', s.level_id <> v_level),
        'skipped', v_skipped);
    end if;
    if not exists (
      select 1 from public.deck_words dw
      where dw.deck_id = s.deck_id
        and not exists (select 1 from public.user_cards uc where uc.user_id = p_user and uc.word_id = dw.word_id)
    ) then
      v_skipped := v_skipped || to_jsonb(s.deck_name);   -- every word already owned
      continue;
    end if;
    return jsonb_build_object('next', jsonb_build_object(
        'deck_id', s.deck_id, 'name', s.deck_name, 'level_id', s.level_id, 'level_name', s.level_name,
        'level_index', s.level_index, 'index_in_level', s.index_in_level, 'level_pack_count', s.level_pack_count,
        'in_my_deck', false, 'new_level', s.level_id <> v_level),
      'skipped', v_skipped);
  end loop;
  return jsonb_build_object('next', null, 'skipped', v_skipped);   -- complete (for now)
end;
$$;

create or replace function public.course_is_level(p_level uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.collections c
                 where c.id = p_level and c.parent_id = public.course_setting('core_root')::uuid)
$$;


-- ---------------------------------------------------------------------
-- 3. RPCs (signed-in users)
-- ---------------------------------------------------------------------

-- Everything the app needs in one call. Never writes.
create or replace function public.course_status(p_session_size int default 20)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  r         public.user_course;
  v_found   boolean;
  v_size    int := case when p_session_size in (10, 20, 30) then p_session_size else 20 end;
  v_teacher boolean;
  v_study   boolean;
  v_due     int;
  v_level   jsonb;
  v_current jsonb;
  v_total   int := 0;
  v_learned int := 0;
  v_share   numeric := 0;
  v_res     jsonb;
  v_next    jsonb;
  v_ready   boolean;
  v_today   date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  select * into r from public.user_course uc where uc.user_id = v_user;
  v_found := found;
  v_teacher := coalesce(public.user_is_teacher(v_user), false);
  v_study := exists (select 1 from public.user_decks ud where ud.user_id = v_user)
          or exists (select 1 from public.user_cards uc where uc.user_id = v_user);
  v_due := public.course_due_count(v_user);

  if v_found and r.level_collection_id is not null then
    select jsonb_build_object('id', c.id, 'name', c.name,
             'index', (select q.level_index from public.course_sequence() q where q.level_id = c.id limit 1),
             'pack_count', (select count(*) from public.collection_decks cd where cd.collection_id = c.id))
      into v_level
    from public.collections c where c.id = r.level_collection_id;
  end if;

  if v_found and r.current_deck_id is not null then
    select jsonb_build_object('id', d.id, 'name', d.name,
             'index_in_level', q.index_in_level, 'level_pack_count', q.level_pack_count, 'level_id', q.level_id,
             'in_my_deck', exists (select 1 from public.user_decks ud where ud.user_id = v_user and ud.deck_id = d.id))
      into v_current
    from public.decks d left join public.course_sequence() q on q.deck_id = d.id
    where d.id = r.current_deck_id;
    select p.total, p.learned into v_total, v_learned from public.course_pack_progress(v_user, r.current_deck_id) p;
    v_share := case when v_total > 0 then round(v_learned::numeric / v_total, 4) else 0 end;
  end if;

  v_res := public.course_next_for(v_user);
  v_next := v_res -> 'next';
  if v_next = 'null'::jsonb then v_next := null; end if;
  v_ready := v_current is null or v_share >= public.course_setting('ready_share')::numeric;

  return jsonb_build_object(
    'is_teacher', v_teacher,
    'has_study', v_study,
    'first_run', not v_teacher and not v_study and (not v_found or r.onboarding_done_at is null),
    'invite', not v_teacher and v_study and (not v_found or (r.level_collection_id is null
                and r.course_invite_closed_at is null and r.onboarding_done_at is null)),
    'session_size', v_size,
    'level', v_level,
    'current', v_current,
    'cards_total', v_total,
    'cards_ready', v_learned,
    'ready_share', v_share,
    'ready', v_level is not null and v_ready,
    'due_count', v_due,
    'blocked_by_backlog', v_due > v_size,
    'next', v_next,
    'skipped', coalesce(v_res -> 'skipped', '[]'::jsonb),
    'complete', v_level is not null and v_next is null,
    'paused', coalesce(r.paused, false),
    'started_at', r.started_at,
    'placement', r.placement,
    'onboarding_done_at', r.onboarding_done_at,
    'onboarding_kind', r.onboarding_kind,
    'tour_done_at', r.tour_done_at,
    'course_invite_closed_at', r.course_invite_closed_at,
    'gacha_hint_at', r.gacha_hint_at,
    'offer_shown_today', v_next is not null and r.last_offer_on = v_today
                         and r.last_offer_deck_id = (v_next ->> 'deck_id')::uuid
  );
end;
$$;

-- Start (or change to) a level: from its pack 1, owned packs skipped. Never removes anything.
create or replace function public.course_start(p_level uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_level is null or not public.course_is_level(p_level) then raise exception 'bad_level'; end if;
  insert into public.user_course (user_id, level_collection_id, current_deck_id, started_at, paused, updated_at)
  values (v_user, p_level, null, now(), false, now())
  on conflict (user_id) do update
    set level_collection_id = excluded.level_collection_id, current_deck_id = null,
        started_at = now(), paused = false, updated_at = now();
end;
$$;

-- Take the next pack (or the current one again). Returns { deck_id, name, level_id, level_name,
-- index_in_level, level_pack_count, in_my_deck, new_level, readd, skipped }. The app then adds
-- the pack with addDeckToMyCards() (nothing to add when in_my_deck).
create or replace function public.course_advance(p_deck uuid, p_session_size int default 20)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_size int := case when p_session_size in (10, 20, 30) then p_session_size else 20 end;
  r      public.user_course;
  v_res  jsonb;
  v_next jsonb;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  select * into r from public.user_course uc where uc.user_id = v_user for update;
  if not found or r.level_collection_id is null then raise exception 'course_not_started'; end if;
  if r.paused then raise exception 'course_paused'; end if;

  if p_deck is not null and p_deck = r.current_deck_id then
    select jsonb_build_object('deck_id', d.id, 'name', d.name, 'level_id', q.level_id, 'level_name', q.level_name,
             'index_in_level', q.index_in_level, 'level_pack_count', q.level_pack_count,
             'in_my_deck', exists (select 1 from public.user_decks ud where ud.user_id = v_user and ud.deck_id = d.id),
             'new_level', false, 'readd', true, 'skipped', '[]'::jsonb)
      into v_next
    from public.decks d left join public.course_sequence() q on q.deck_id = d.id
    where d.id = p_deck;
    return v_next;
  end if;

  v_res := public.course_next_for(v_user);
  v_next := v_res -> 'next';
  if v_next is null or v_next = 'null'::jsonb or (v_next ->> 'deck_id')::uuid is distinct from p_deck then
    raise exception 'not_next_pack';
  end if;
  if r.current_deck_id is not null and not (v_next ->> 'in_my_deck')::boolean
     and public.course_due_count(v_user) > v_size then
    raise exception 'course_backlog';
  end if;

  update public.user_course
     set current_deck_id = p_deck, level_collection_id = (v_next ->> 'level_id')::uuid, updated_at = now()
   where user_id = v_user;
  return v_next || jsonb_build_object('readd', false, 'skipped', coalesce(v_res -> 'skipped', '[]'::jsonb));
end;
$$;

create or replace function public.course_set_paused(p_paused boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  update public.user_course set paused = coalesce(p_paused, false), updated_at = now()
   where user_id = v_user and level_collection_id is not null;
  if not found then raise exception 'course_not_started'; end if;
end;
$$;

-- Remember that something was shown / done:
--   onboarding_first_run | onboarding_invite  the first-run flow / the invite's level check is done
--   tour                                      the tour was finished or skipped
--   invite_closed                             the course invite card was closed
--   offer                                     the next-pack pop-up showed today (for the current next pack)
--   gacha_hint                                the gacha hint after the first review showed
create or replace function public.course_mark(p_what text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Tokyo')::date;
  v_next  uuid;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_what is null or p_what not in ('onboarding_first_run', 'onboarding_invite', 'tour', 'invite_closed', 'offer', 'gacha_hint') then
    raise exception 'bad_mark';
  end if;
  insert into public.user_course (user_id) values (v_user) on conflict (user_id) do nothing;
  if p_what = 'offer' then
    v_next := (public.course_next_for(v_user) -> 'next' ->> 'deck_id')::uuid;
  end if;
  update public.user_course set
    onboarding_done_at = case when p_what like 'onboarding\_%' then coalesce(onboarding_done_at, now()) else onboarding_done_at end,
    onboarding_kind = case when p_what like 'onboarding\_%' then coalesce(onboarding_kind, substr(p_what, 12)) else onboarding_kind end,
    tour_done_at = case when p_what = 'tour' then now() else tour_done_at end,
    course_invite_closed_at = case when p_what = 'invite_closed' then coalesce(course_invite_closed_at, now()) else course_invite_closed_at end,
    gacha_hint_at = case when p_what = 'gacha_hint' then coalesce(gacha_hint_at, now()) else gacha_hint_at end,
    last_offer_on = case when p_what = 'offer' then v_today else last_offer_on end,
    last_offer_deck_id = case when p_what = 'offer' then v_next else last_offer_deck_id end,
    updated_at = now()
  where user_id = v_user;
end;
$$;

-- The level check's result: { v, levels: [{ id, score }], recommended, chosen, at }.
create or replace function public.course_save_placement(p_result jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_result is null or jsonb_typeof(p_result) <> 'object' or octet_length(p_result::text) > 2000 then
    raise exception 'bad_placement';
  end if;
  insert into public.user_course (user_id, placement) values (v_user, p_result)
  on conflict (user_id) do update set placement = excluded.placement, updated_at = now();
end;
$$;

-- Level check questions: p_count random words of one Core level (no phrases with ~ … / and no
-- past-form cards), each with 4 Japanese options (3 wrong ones from the same level: same part of
-- speech first, never the answer's Japanese, never two that look the same, never a word with the
-- same English or whose English is the other's accepted answer) and the right option's index.
-- [{ word_id, english, audio_path, pos, options: [4 texts], answer: 0–3 }]. Saves nothing.
create or replace function public.placement_questions(p_level uuid, p_count int default 5)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_count int := least(greatest(coalesce(p_count, 5), 1), public.course_setting('placement_max')::int);
  q       record;
  v_ans   int;
  v_opts  text[];
  v_out   jsonb := '[]'::jsonb;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_level is null or not public.course_is_level(p_level) then raise exception 'bad_level'; end if;

  for q in
    with pool as (
      select distinct on (w.id) w.id, w.english, w.japanese, w.pos, w.audio_path,
             lower(btrim(w.english)) as en,
             regexp_replace(normalize(w.japanese, NFKC), '\s', '', 'g') as ja,
             array(select lower(btrim(a)) from unnest(w.alt_answers) a) as alts
      from public.collection_decks cd
      join public.deck_words dw on dw.deck_id = cd.deck_id
      join public.words w on w.id = dw.word_id
      where cd.collection_id = p_level
        and w.english !~ '(~|～|…|\.\.\.|/)'
        and w.japanese !~ '過去(形|分詞)'
    ), picked as (
      select * from (select distinct on (p.en) p.* from pool p order by p.en, random()) x
      order by random() limit v_count * 2
    )
    select p.id, p.english, p.japanese, p.pos, p.audio_path,
           (select coalesce(array_agg(t.japanese order by t.ord), '{}')
            from (select d.japanese, row_number() over (order by d.same_pos desc, random()) as ord
                  from (select distinct on (o.ja) o.ja, o.japanese, coalesce(o.pos = p.pos, false) as same_pos
                        from pool o
                        where o.en <> p.en and o.ja <> p.ja
                          and not (o.en = any (p.alts)) and not (p.en = any (o.alts))
                        order by o.ja, coalesce(o.pos = p.pos, false) desc) d) t
            where t.ord <= 3) as wrong
    from picked p
  loop
    exit when jsonb_array_length(v_out) >= v_count;
    if cardinality(q.wrong) < 3 then continue; end if;
    v_ans := floor(random() * 4)::int;
    v_opts := q.wrong[1:v_ans] || array[q.japanese] || q.wrong[v_ans + 1:3];
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'word_id', q.id, 'english', q.english, 'audio_path', q.audio_path, 'pos', q.pos,
      'options', to_jsonb(v_opts), 'answer', v_ans));
  end loop;
  return v_out;
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Grants: internal helpers for nobody, RPCs for signed-in users only
-- ---------------------------------------------------------------------

revoke execute on function
  public.course_setting(text), public.course_sequence(), public.course_pack_progress(uuid, uuid),
  public.course_due_count(uuid), public.course_next_for(uuid), public.course_is_level(uuid)
from public, anon, authenticated;

revoke execute on function
  public.course_status(int), public.course_start(uuid), public.course_advance(uuid, int),
  public.course_set_paused(boolean), public.course_mark(text), public.course_save_placement(jsonb),
  public.placement_questions(uuid, int)
from public, anon, authenticated;
grant execute on function
  public.course_status(int), public.course_start(uuid), public.course_advance(uuid, int),
  public.course_set_paused(boolean), public.course_mark(text), public.course_save_placement(jsonb),
  public.placement_questions(uuid, int)
to authenticated;


-- Look: who is on which course and pack.
-- select u.email, c.name as level, d.name as pack, uc.paused, uc.started_at, uc.onboarding_kind,
--        uc.placement ->> 'recommended' as recommended
-- from public.user_course uc
-- join auth.users u on u.id = uc.user_id
-- left join public.collections c on c.id = uc.level_collection_id
-- left join public.decks d on d.id = uc.current_deck_id
-- order by uc.updated_at desc limit 50;
