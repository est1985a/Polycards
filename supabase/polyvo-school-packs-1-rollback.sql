-- =====================================================================
-- Polyvo: take back polyvo-school-packs-1.sql (school packs, phase 1) (2026-12-28)
--
-- Only needed if something goes wrong after polyvo-school-packs-1.sql. It puts back everything
-- that file changed: the read rules, the ten functions as they were on 2026-12-28, the old index
-- words_unique_pair, and it removes the new columns, tables and helper functions.
--
-- The app works with or without phase 1, so the code can stay as it is. The new import tool needs
-- phase 1: after this file, use the tool from before feature/teacher-packs.
--
-- It is ONE transaction: words are readable the whole time. It STOPS and changes nothing while any
-- school word or school pack exists, because they would become public. In phase 1 there are none.
-- Look first:
--   select s.name, count(*) from public.words w join public.schools s on s.id = w.school_id group by 1;
--   select s.name, d.name from public.decks d join public.schools s on s.id = d.school_id;
-- To delete the TEST school's words and packs (this also deletes the test students' cards for them):
--   delete from public.decks where school_id = 'f3000000-0000-4000-8000-000000000001';
--   delete from public.words where school_id = 'f3000000-0000-4000-8000-000000000001';
-- Don't use this file once phase 2 is live: its functions need these tables.
-- =====================================================================

begin;
set local lock_timeout = '5s';
lock table public.words, public.decks in access exclusive mode;   -- nothing can be added while it checks

do $$
begin
  -- (Phase 1 already taken back: nothing to check.)
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'words' and column_name = 'school_id') then
    if exists (select 1 from public.words where school_id is not null)
       or exists (select 1 from public.decks where school_id is not null) then
      raise exception 'There are still school words or school packs. Nothing was changed (see the top of this file).';
    end if;
  end if;
end $$;

-- 1. The old read rules (new ones first removed, in the same transaction)
drop policy if exists "Enable read access for all users" on public.words;
drop policy if exists "Enable read access for all users" on public.decks;
drop policy if exists "Enable read access for all users" on public.deck_words;
create policy "Enable read access for all users" on public.words for select to public using (true);
create policy "Enable read access for all users" on public.decks for select to public using (true);
create policy "Enable read access for all users" on public.deck_words for select to public using (true);
drop policy if exists "Read the words of readable packs" on public.deck_words;
drop policy if exists "Read library words" on public.words;
drop policy if exists "Read library, school and own words" on public.words;
drop policy if exists "Read library packs" on public.decks;
drop policy if exists "Read library, school and own packs" on public.decks;

-- 2. The old index
create unique index if not exists words_unique_pair on public.words (lower(btrim(english)), btrim(japanese));
drop index if exists public.words_library_pair;
drop index if exists public.words_school_pair;

-- 3. The ten functions as they were
CREATE OR REPLACE FUNCTION public.add_pack(p_deck uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_me    uuid := auth.uid();
  v_words uuid[];
  v_owned uuid[];
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  if p_deck is null or not exists (select 1 from public.decks d where d.id = p_deck) then
    raise exception 'deck_not_found';
  end if;

  select coalesce(array_agg(distinct dw.word_id), '{}') into v_words
  from public.deck_words dw
  where dw.deck_id = p_deck;
  if cardinality(v_words) = 0 then raise exception 'deck_empty'; end if;

  -- Before the insert below, which would make every word look owned.
  select coalesce(array_agg(distinct uc.word_id), '{}') into v_owned
  from public.user_cards uc
  where uc.user_id = v_me and uc.word_id = any (v_words);

  insert into public.user_cards (user_id, word_id, direction, level, next_review_at)
  select v_me, w, d, 0, now()
  from unnest(v_words) w
  cross join (values ('en2jp'), ('jp2en')) dirs(d)
  on conflict (user_id, word_id, direction) do nothing;

  insert into public.user_decks (user_id, deck_id)
  values (v_me, p_deck)
  on conflict (user_id, deck_id) do nothing;

  return jsonb_build_object('word_ids', to_jsonb(v_words), 'owned_word_ids', to_jsonb(v_owned));
end $function$;

CREATE OR REPLACE FUNCTION public.add_word(p_word uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  if p_word is null or not exists (select 1 from public.words w where w.id = p_word) then
    raise exception 'word_not_found';
  end if;

  insert into public.user_cards (user_id, word_id, direction, level, next_review_at)
  values (v_me, p_word, 'en2jp', 0, now()), (v_me, p_word, 'jp2en', 0, now())
  on conflict (user_id, word_id, direction) do nothing;

  insert into public.user_words (user_id, word_id)
  values (v_me, p_word)
  on conflict (user_id, word_id) do nothing;
end $function$;

CREATE OR REPLACE FUNCTION public.class_trouble_words(p_class_id uuid, p_days integer DEFAULT 7, p_limit integer DEFAULT 20)
 RETURNS TABLE(word_id uuid, english text, japanese text, pos text, student_count integer, misses integer, students jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
#variable_conflict use_column
declare
  v_from timestamptz := public.jst_period_start(p_days)::timestamp at time zone 'Asia/Tokyo';
begin
  perform public.require_class_teacher(p_class_id);
  return query
    with members as (
      select m.student_id, m.real_name, m.student_number
      from public.class_members m where m.class_id = p_class_id
    ),
    missed as (
      select a.user_id, a.word_id, count(*)::int as n
      from public.answer_log a
      join members s on s.student_id = a.user_id
      where a.is_repeat = false and a.result in ('not_yet', 'dont_know') and a.answered_at >= v_from
      group by a.user_id, a.word_id
    ),
    still as (
      select x.* from missed x
      where (select min(c.level) from public.user_cards c
             where c.user_id = x.user_id and c.word_id = x.word_id) < 8
    )
    select w.id, w.english, w.japanese, w.pos, count(*)::int, sum(x.n)::int,
           jsonb_agg(jsonb_build_object('student_id', s.student_id, 'real_name', s.real_name,
                                        'student_number', s.student_number, 'misses', x.n)
                     order by x.n desc, s.student_number nulls last, s.real_name)
    from still x
    join members s on s.student_id = x.user_id
    join public.words w on w.id = x.word_id
    group by w.id, w.english, w.japanese, w.pos
    order by count(*) desc, sum(x.n) desc, w.english
    limit greatest(least(coalesce(p_limit, 20), 50), 1);
end;
$function$;

CREATE OR REPLACE FUNCTION public.create_assignment(p_class_id uuid, p_deck_id uuid, p_due_date date DEFAULT NULL::date, p_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_note text;
begin
  perform public.require_class_teacher(p_class_id);
  if (select c.archived from public.classes c where c.id = p_class_id) then raise exception 'class_archived'; end if;
  if not exists (select 1 from public.decks d where d.id = p_deck_id) then raise exception 'deck_not_found'; end if;
  if p_due_date is not null and p_due_date not between date '2000-01-01' and date '2100-12-31' then
    raise exception 'bad_due_date';
  end if;
  v_note := public.clean_assignment_note(p_note);
  insert into public.class_assignments (class_id, deck_id, due_date, note, created_by)
  values (p_class_id, p_deck_id, p_due_date, v_note, auth.uid())
  on conflict (class_id, deck_id) do nothing
  returning id into v_id;
  if v_id is null then raise exception 'already_assigned'; end if;
  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.deck_source(p_deck_id uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(
    (select tb.name || ' · ' || u.name
     from public.decks d
     join public.units u on u.id = d.unit_id
     join public.textbooks tb on tb.id = u.textbook_id
     where d.id = p_deck_id),
    (select c.name from public.collection_decks cd
     join public.collections c on c.id = cd.collection_id
     where cd.deck_id = p_deck_id order by c.id limit 1))
$function$;

CREATE OR REPLACE FUNCTION public.live_quiz_create(p_class_id uuid, p_deck_ids uuid[], p_direction text, p_goal_mode text, p_goal_points integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_decks uuid[];
  v_id    uuid;
  v_code  text;
  v_n     int;
  v_short text[];
  v_open  uuid;
begin
  perform public.require_class_teacher(p_class_id);
  if exists (select 1 from public.classes c where c.id = p_class_id and c.archived) then
    raise exception 'class_archived';
  end if;
  v_decks := array(select distinct d from unnest(coalesce(p_deck_ids, '{}')) d where d is not null);
  if cardinality(v_decks) not between 1 and 5 then raise exception 'bad_packs'; end if;
  if exists (select 1 from unnest(v_decks) d where not exists (select 1 from public.decks k where k.id = d)) then
    raise exception 'deck_not_found';
  end if;
  if p_direction is null or p_direction not in ('en2jp', 'jp2en', 'mixed')
     or p_goal_mode is null or p_goal_mode not in ('points', 'clear')
     or (p_goal_mode = 'points' and (p_goal_points is null or p_goal_points not in (10, 15, 20, 30))) then
    raise exception 'bad_settings';
  end if;

  perform public.live_quiz_cleanup();
  for v_open in select q.id from public.live_quizzes q where q.class_id = p_class_id and q.status <> 'finished' loop
    perform public.live_quiz_finish(v_open, 'teacher');
  end loop;

  v_code := public.live_quiz_code();
  insert into public.live_quizzes (class_id, teacher_id, code, deck_ids, direction, goal_mode, goal_points)
  values (p_class_id, auth.uid(), v_code, v_decks, p_direction, p_goal_mode,
          case when p_goal_mode = 'points' then p_goal_points end)
  returning id into v_id;

  insert into public.live_quiz_words (quiz_id, word_id, english, japanese, pos, alt_answers)
  select distinct on (w.id) v_id, w.id, w.english, w.japanese, w.pos, coalesce(w.alt_answers, '{}')
  from public.deck_words dw join public.words w on w.id = dw.word_id
  where dw.deck_id = any (v_decks)
  order by w.id;
  get diagnostics v_n = row_count;

  if v_n < 8 then
    raise exception 'not_enough_words' using detail = jsonb_build_object('count', v_n, 'words', '[]'::jsonb)::text;
  end if;
  v_short := public.live_quiz_shortage(v_id);
  if cardinality(v_short) > 0 then
    raise exception 'not_enough_words' using detail = jsonb_build_object('count', v_n, 'words', to_jsonb(v_short))::text;
  end if;

  update public.live_quizzes q
  set total_cards = case when p_goal_mode = 'points' then p_goal_points
                         else v_n * cardinality(public.live_quiz_directions(p_direction)) end
  where q.id = v_id;
  return jsonb_build_object('id', v_id, 'code', v_code);
end;
$function$;

CREATE OR REPLACE FUNCTION public.other_meaning_check(p_word_id uuid, p_typed text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_typed    text := public.spelling_normalize(left(p_typed, 200));
  v_meanings text[];
  v_answers  text[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if v_typed = '' then return false; end if;

  select public.japanese_meanings(w.japanese), public.spelling_answers(w.english, w.alt_answers)
    into v_meanings, v_answers
  from public.words w where w.id = p_word_id;
  if v_typed = any (coalesce(v_answers, '{}')) then return false; end if;
  if v_meanings is null or cardinality(v_meanings) = 0 then return false; end if;

  return exists (
    select 1 from public.words w
    where w.id <> p_word_id
      and v_typed = any (public.spelling_answers(w.english, w.alt_answers))
      and public.japanese_meanings(w.japanese) && v_meanings
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.save_game_result(p_deck_id uuid, p_game text, p_score integer, p_ms integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.student_detail(p_class_id uuid, p_student_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_m public.class_members;
  v_u auth.users;
begin
  perform public.require_class_teacher(p_class_id);
  select * into v_m from public.class_members m where m.class_id = p_class_id and m.student_id = p_student_id;
  if not found then raise exception 'not_member'; end if;
  select * into v_u from auth.users u where u.id = p_student_id;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'student_id', v_m.student_id, 'real_name', v_m.real_name, 'student_number', v_m.student_number,
      'display_name', public.user_display_name(p_student_id), 'email', v_u.email,
      'last_sign_in_at', v_u.last_sign_in_at),
    'last_studied_at', (select max(a.answered_at) from public.answer_log a where a.user_id = p_student_id),
    'avatar', (select jsonb_build_object('id', a.id, 'slug', a.slug, 'name_ja', a.name_ja, 'name_en', a.name_en,
                                         'rarity', a.rarity, 'image_url', a.image_url)
               from public.user_gacha g join public.avatars a on a.id = g.equipped_avatar_id
               where g.user_id = p_student_id),
    'peak_points',  coalesce((select s.peak_points  from public.user_stats s        where s.user_id = p_student_id), 0),
    'bonus_points', coalesce((select t.bonus_points from public.user_study_totals t where t.user_id = p_student_id), 0),
    'player_level', public.gacha_player_level(p_student_id),
    'tickets',      coalesce(public.gacha_tickets_available(p_student_id), 0),
    'level_counts', (select jsonb_agg(coalesce(c.n, 0) order by l.level)
                     from generate_series(0, 8) as l(level)
                     left join (select uc.level, count(*)::int as n from public.user_cards uc
                                where uc.user_id = p_student_id group by uc.level) c on c.level = l.level),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d.day, 'reviews', d.reviews,
                                                          'spelled_correctly', d.spelled_correctly,
                                                          'bonus_points', d.bonus_points) order by d.day)
                      from public.user_study_daily d where d.user_id = p_student_id), '[]'::jsonb),
    'totals', jsonb_build_object(
      'reviews',           coalesce((select t.reviews from public.user_study_totals t where t.user_id = p_student_id), 0),
      'spelled_correctly', coalesce((select t.spelled_correctly from public.user_study_totals t where t.user_id = p_student_id), 0),
      'bonus_points',      coalesce((select t.bonus_points from public.user_study_totals t where t.user_id = p_student_id), 0)),
    'trouble', coalesce((select jsonb_agg(to_jsonb(tw) order by tw.misses desc, tw.last_missed desc)
                         from public.trouble_words_for(p_student_id) tw), '[]'::jsonb),
    'packs', coalesce((select jsonb_agg(jsonb_build_object(
                         'deck_id', d.id, 'name', d.name, 'added_at', ud.added_at,
                         'source', coalesce(tb.name || ' · ' || u.name,
                                            (select c.name from public.collection_decks cd
                                             join public.collections c on c.id = cd.collection_id
                                             where cd.deck_id = d.id order by c.id limit 1)))
                       order by ud.added_at)
                       from public.user_decks ud
                       join public.decks d on d.id = ud.deck_id
                       left join public.units u on u.id = d.unit_id
                       left join public.textbooks tb on tb.id = u.textbook_id
                       where ud.user_id = p_student_id), '[]'::jsonb),
    'awards', coalesce((select jsonb_agg(jsonb_build_object(
                          'id', a.id, 'teacher_name', public.teacher_name(a.teacher_id), 'amount', a.amount,
                          'message', a.message, 'created_at', a.created_at, 'seen', a.seen_at is not null,
                          'class_name', (select c.name from public.classes c where c.id = a.class_id))
                        order by a.created_at desc)
                        from (select * from public.ticket_awards x where x.student_id = p_student_id
                              order by x.created_at desc limit 50) a), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_card_report(p_word_id uuid, p_direction text, p_deck_id uuid, p_source text, p_reason text, p_note text DEFAULT NULL::text, p_submitted_answer text DEFAULT NULL::text, p_answer_mode text DEFAULT NULL::text, p_context jsonb DEFAULT NULL::jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user   uuid := auth.uid();
  v_day    date := (now() at time zone 'Asia/Tokyo')::date;
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
  v_answer text := nullif(btrim(coalesce(p_submitted_answer, '')), '');
  v_deck   uuid;
  v_ctx    jsonb := '{}'::jsonb;
  v_id     uuid;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_reason is null or p_reason not in ('spelling', 'meaning', 'example', 'accept_answer',
                                          'handwriting', 'audio', 'pos', 'display', 'other')
     or p_source is null or p_source not in ('review', 'drill', 'word_list')
     or (p_direction is not null and p_direction not in ('en2jp', 'jp2en'))
     or (p_answer_mode is not null and p_answer_mode not in ('tap', 'typing', 'handwriting')) then
    raise exception 'bad_report';
  end if;
  if char_length(v_note) > 500 then raise exception 'note_too_long'; end if;
  if char_length(v_answer) > 100 then raise exception 'answer_too_long'; end if;
  if not exists (select 1 from public.words w where w.id = p_word_id) then raise exception 'word_not_found'; end if;
  -- A deck that doesn't exist (any more) is simply left out.
  select d.id into v_deck from public.decks d where d.id = p_deck_id;
  -- Only the context keys the app sends, each cut to 300 characters.
  if jsonb_typeof(p_context) = 'object' then
    v_ctx := jsonb_strip_nulls(jsonb_build_object(
      'theme',     left(p_context->>'theme', 300),
      'lang',      left(p_context->>'lang', 300),
      'viewport',  left(p_context->>'viewport', 300),
      'userAgent', left(p_context->>'userAgent', 300),
      'commit',    left(p_context->>'commit', 300),
      'page',      left(p_context->>'page', 300)));
  end if;

  -- One student at a time, so two quick taps can't both slip under the daily limit.
  perform pg_advisory_xact_lock(hashtext('card_reports:' || v_user::text));
  if exists (select 1 from public.card_reports r
             where r.user_id = v_user and r.word_id = p_word_id and coalesce(r.direction, '') = coalesce(p_direction, '')
               and r.reason = p_reason and r.status = 'open') then
    raise exception 'already_reported';
  end if;
  if (select count(*) from public.card_reports r
      where r.user_id = v_user and r.created_at >= (v_day::timestamp at time zone 'Asia/Tokyo')) >= 20 then
    raise exception 'report_limit';
  end if;

  begin
    insert into public.card_reports (user_id, word_id, direction, deck_id, source, reason, note,
                                     submitted_answer, answer_mode, context)
    values (v_user, p_word_id, p_direction, v_deck, p_source, p_reason, v_note, v_answer, p_answer_mode, v_ctx)
    returning id into v_id;
  exception when unique_violation then
    raise exception 'already_reported';
  end;
  return v_id;
end;
$function$;

-- 4. The helpers, tables and columns
drop function if exists public.can_use_word(uuid);
drop function if exists public.can_use_deck(uuid);
drop function if exists public.deck_open_to(uuid, uuid[]);
drop function if exists public.class_pack_schools(uuid);
drop function if exists public.my_pack_schools();
drop function if exists public.school_packs_on(uuid);
drop table if exists public.school_word_log;
drop table if exists public.school_pack_info;
drop index if exists public.decks_school_idx;
alter table public.decks drop constraint if exists decks_school_pack_has_no_unit;
alter table public.decks drop column if exists school_id;
alter table public.words drop column if exists school_id;

notify pgrst, 'reload schema';
commit;

-- Look (read-only): should say 3 old rules, 1 old index, 0 new columns.
select (select count(*) from pg_policies where schemaname = 'public' and tablename in ('words', 'decks', 'deck_words')
          and policyname = 'Enable read access for all users') as old_rules,
       (select count(*) from pg_indexes where schemaname = 'public' and indexname = 'words_unique_pair') as old_index,
       (select count(*) from information_schema.columns where table_schema = 'public'
          and table_name in ('words', 'decks') and column_name = 'school_id') as new_columns;
