-- =====================================================================
-- Polyvo: ライブクイズ / Live Quiz, Phase 1 (multiple choice) (2026-11-30)
-- Run once in the Supabase SQL editor BEFORE deploying the app code with the live quiz
-- (the preview shares the live database). Safe to run twice. Then run
-- check-live-quiz-security.sql: every row should say PASS.
--
-- NOTE (2026-12-28): once polyvo-school-packs-1.sql has been run, don't run this file again on its own:
-- it would put back the old live_quiz_create(), without the check that a teacher only uses library
-- packs and their own school's packs. If you do run it, run polyvo-school-packs-1.sql again right after.
--
-- A teacher-led race: the teacher picks a class and up to 5 packs, students join with a
-- 6-character code, answer 4-option questions at their own pace, and the first to the goal wins.
--
-- What it NEVER touches: user_cards, answer_log, user_study_*, user_gacha, ticket_*,
-- user_game_bests, record_answer. A live quiz is a game; it saves nothing about studying.
-- (The winner's ticket goes through the existing award_tickets(), pressed by the teacher.)
--
-- The database decides everything that matters:
--   * which option is right (live_quiz_current keeps it; the app only ever sees options 0–3
--     and their text, never a word id: every student can read public.words, so a word id
--     would give the answer away),
--   * the score, the 2-second lockout after a wrong answer, and the winner
--     (answers lock the quiz row, so only one student can reach the goal first).
--
-- Tables: RLS on, NO grants. Everything goes through the functions below.
--
-- Realtime (broadcast from the database, private channels):
--   live:<quiz id>:host    every join / score change / removal, for the class's teachers only
--                          { player_id (quiz-local id), nickname, avatar, score, removed, joined }
--   live:<quiz id>:status  lobby → playing → finished (and 'removed' { player_id }), for the
--                          class's members and teachers. Never scores, never user ids.
-- Read policies on realtime.messages decide who may listen; there is NO insert policy, so
-- nobody can broadcast from the browser. Optional: Supabase → Realtime → Settings → turn off
-- "Allow public access" (not required: private channels already use these policies).
--
-- Auto-close: every call finishes its own quiz 2 hours after it was created (timeout).
-- live_quiz_create also sweeps every quiz older than 2 hours and deletes finished quizzes
-- older than 7 days. live_quiz_cleanup() does the same by hand (SQL editor only):
--   select public.live_quiz_cleanup();
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tables (RLS on, no grants: only the functions below use them)
-- ---------------------------------------------------------------------

create table if not exists public.live_quizzes (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  teacher_id  uuid references auth.users (id) on delete set null,
  code        text not null check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$'),
  deck_ids    uuid[] not null,
  direction   text not null check (direction in ('en2jp', 'jp2en', 'mixed')),
  goal_mode   text not null check (goal_mode in ('points', 'clear')),
  goal_points int check (goal_points in (10, 15, 20, 30)),
  total_cards int not null default 0,   -- points: the goal; clear: words × directions
  status      text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  winner_ids  uuid[] not null default '{}',
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  ended_at    timestamptz,
  end_reason  text check (end_reason in ('goal', 'teacher', 'timeout')),
  constraint live_quizzes_goal check ((goal_mode = 'points') = (goal_points is not null))
);
-- A code is unique while its quiz is open (finished quizzes may share old codes).
create unique index if not exists live_quizzes_open_code on public.live_quizzes (code) where status <> 'finished';
create index if not exists live_quizzes_code_idx on public.live_quizzes (code, created_at desc);
create index if not exists live_quizzes_class_idx on public.live_quizzes (class_id, status);

-- The quiz's words, copied when it is created (the packs merged, a shared word once).
create table if not exists public.live_quiz_words (
  quiz_id     uuid not null references public.live_quizzes (id) on delete cascade,
  word_id     uuid not null,
  english     text not null,
  japanese    text not null,
  pos         text,
  alt_answers text[] not null default '{}',
  primary key (quiz_id, word_id)
);

-- One row per student per quiz. id is a quiz-local id: the only id the teacher's screen sees.
create table if not exists public.live_quiz_players (
  id           uuid primary key default gen_random_uuid(),
  quiz_id      uuid not null references public.live_quizzes (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  nickname     text not null,
  avatar       jsonb,                  -- leaderboard_avatar(): slug, rarity, image_url only
  score        int not null default 0,
  correct      int not null default 0,
  wrong        int not null default 0,
  combo        int not null default 0,
  best_combo   int not null default 0,
  locked_until timestamptz,
  reached_at   timestamptz,            -- when the current score was reached (ties on the board)
  removed      boolean not null default false,
  joined_at    timestamptz not null default now(),
  unique (quiz_id, user_id)
);

-- Each player's own shuffled stream of cards (word × direction).
--   clear:  every card once; a right answer clears it, a wrong one moves it to the back.
--   points: consumed as answered; a fresh shuffle is added when it runs out.
create table if not exists public.live_quiz_queue (
  player_id uuid not null references public.live_quiz_players (id) on delete cascade,
  pos       int  not null,
  word_id   uuid not null,
  direction text not null check (direction in ('en2jp', 'jp2en')),
  cleared   boolean not null default false,
  primary key (player_id, pos)
);

-- The question on the player's screen. options = 4 word ids in display order; the app only
-- ever gets their index (0–3) and text. seq goes up with every new question, so a double tap
-- can't answer the next question blind.
create table if not exists public.live_quiz_current (
  player_id uuid primary key references public.live_quiz_players (id) on delete cascade,
  seq       int  not null default 1,
  queue_pos int  not null,
  word_id   uuid not null,
  direction text not null check (direction in ('en2jp', 'jp2en')),
  options   uuid[] not null check (cardinality(options) = 4),
  shown_at  timestamptz not null default now()
);

alter table public.live_quizzes      enable row level security;
alter table public.live_quiz_words   enable row level security;
alter table public.live_quiz_players enable row level security;
alter table public.live_quiz_queue   enable row level security;
alter table public.live_quiz_current enable row level security;
revoke all on public.live_quizzes, public.live_quiz_words, public.live_quiz_players,
  public.live_quiz_queue, public.live_quiz_current from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. Internal helpers (no grants)
-- ---------------------------------------------------------------------

-- English for comparing, the same as normalizeEn() in src/lib/dictionary.js: NFKC, lower case,
-- curly apostrophes → ', ( ) and [ ] words removed, ~ … ... ? ! . , ; → space, spaces collapsed.
create or replace function public.live_quiz_norm_en(p_text text)
returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(
           regexp_replace(
             regexp_replace(
               regexp_replace(lower(normalize(coalesce(p_text, ''), NFKC)), '[’‘`´]', '''', 'g'),
             '\([^)]*\)|\[[^\]]*\]', ' ', 'g'),
           '\.{2,}|[~〜～…?!.,;]', ' ', 'g'),
         '\s+', ' ', 'g'))
$$;

-- Japanese for comparing, the same as normalizeJa(): NFKC, lower case, katakana → hiragana,
-- ～ ~ 〜 … ・ 「」『』 quotes and spaces removed.
create or replace function public.live_quiz_norm_ja(p_text text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(
           translate(lower(normalize(coalesce(p_text, ''), NFKC)),
             'ァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶ',
             'ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔゕゖ'),
           '\.{2,}|[～~〜…・「」『』"''[:space:]]', '', 'g')
$$;

-- Two words that must never be offered together: the same English, the same Japanese, or one's
-- English among the other's accepted alternates. The same rule as conflicts() in
-- src/lib/games/match.js (store 店 / store 蓄える, fast 速い / fast 断食).
create or replace function public.live_quiz_conflicts(p_a_en text, p_a_ja text, p_a_alts text[],
                                                      p_b_en text, p_b_ja text, p_b_alts text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(
       (nullif(public.live_quiz_norm_en(p_a_en), '') = public.live_quiz_norm_en(p_b_en))
    or (nullif(public.live_quiz_norm_ja(p_a_ja), '') = public.live_quiz_norm_ja(p_b_ja))
    or exists (select 1 from unnest(coalesce(p_a_alts, '{}')) x
               where public.live_quiz_norm_en(x) = public.live_quiz_norm_en(p_b_en))
    or exists (select 1 from unnest(coalesce(p_b_alts, '{}')) x
               where public.live_quiz_norm_en(x) = public.live_quiz_norm_en(p_a_en)),
    false)
$$;

-- What an option shows (en2jp: the Japanese; jp2en: the English), cleaned, for "no two options
-- look the same".
create or replace function public.live_quiz_option_key(p_direction text, p_en text, p_ja text)
returns text language sql immutable set search_path = '' as $$
  select case when p_direction = 'en2jp' then public.live_quiz_norm_ja(p_ja) else public.live_quiz_norm_en(p_en) end
$$;

create or replace function public.live_quiz_directions(p_direction text)
returns text[] language sql immutable set search_path = '' as $$
  select case p_direction when 'mixed' then array['en2jp', 'jp2en'] else array[p_direction] end
$$;

-- A new code for an open quiz (the class join-code alphabet: no 0/O, 1/I/L).
create or replace function public.live_quiz_code()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  v_chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_code  text;
begin
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.live_quizzes q where q.code = v_code and q.status <> 'finished');
  end loop;
  return v_code;
end;
$$;

-- 3 wrong options for one card, in random order: words of the same quiz that don't conflict with
-- the answer, never two that look the same, the same part of speech first.
create or replace function public.live_quiz_options(p_quiz uuid, p_word uuid, p_direction text)
returns uuid[] language sql volatile security definer set search_path = '' as $$
  select coalesce(array_agg(c.word_id), '{}') from (
    select d.word_id from (
      select distinct on (x.k) w.word_id, x.k, x.same_pos
      from public.live_quiz_words a
      join public.live_quiz_words w on w.quiz_id = a.quiz_id and w.word_id <> a.word_id
      cross join lateral (select public.live_quiz_option_key(p_direction, w.english, w.japanese) as k,
                                 (a.pos is not null and w.pos = a.pos) as same_pos) x
      where a.quiz_id = p_quiz and a.word_id = p_word and x.k <> ''
        and not public.live_quiz_conflicts(a.english, a.japanese, a.alt_answers, w.english, w.japanese, w.alt_answers)
      order by x.k, x.same_pos desc, random()
    ) d
    order by d.same_pos desc, random()
    limit 3
  ) c
$$;

-- Words of the quiz that can't get 3 fair wrong options in a direction that will be asked
-- (their English, A–Z). live_quiz_create refuses the quiz when there are any.
create or replace function public.live_quiz_shortage(p_quiz uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct s.english order by s.english), '{}') from (
    select a.english
    from public.live_quizzes q
    join public.live_quiz_words a on a.quiz_id = q.id
    cross join unnest(public.live_quiz_directions(q.direction)) dir(d)
    where q.id = p_quiz
      and (select count(distinct public.live_quiz_option_key(dir.d, w.english, w.japanese))
           from public.live_quiz_words w
           where w.quiz_id = a.quiz_id and w.word_id <> a.word_id
             and public.live_quiz_option_key(dir.d, w.english, w.japanese) <> ''
             and not public.live_quiz_conflicts(a.english, a.japanese, a.alt_answers, w.english, w.japanese, w.alt_answers)
          ) < 3
  ) s
$$;

-- Adds one shuffled round of every card (word × direction) to the end of a player's queue.
-- p_avoid (the card just shown) is put last, so a new round never starts with the same card.
create or replace function public.live_quiz_fill_queue(p_player uuid, p_avoid_word uuid default null, p_avoid_dir text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_quiz  public.live_quizzes;
  v_start int;
begin
  select q.* into v_quiz from public.live_quiz_players p join public.live_quizzes q on q.id = p.quiz_id where p.id = p_player;
  select coalesce(max(qq.pos), 0) into v_start from public.live_quiz_queue qq where qq.player_id = p_player;
  insert into public.live_quiz_queue (player_id, pos, word_id, direction)
  select p_player,
         v_start + row_number() over (order by (w.word_id = p_avoid_word and d.dir = p_avoid_dir) is true, random()),
         w.word_id, d.dir
  from public.live_quiz_words w
  cross join unnest(public.live_quiz_directions(v_quiz.direction)) d(dir)
  where w.quiz_id = v_quiz.id;
end;
$$;

-- Puts the player's next card on screen (live_quiz_current). Clear mode with nothing left: none.
create or replace function public.live_quiz_next(p_player uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_quiz public.live_quizzes;
  v_last record;
  v_item record;
  v_opts uuid[];
begin
  select q.* into v_quiz from public.live_quiz_players p join public.live_quizzes q on q.id = p.quiz_id where p.id = p_player;
  select c.word_id, c.direction into v_last from public.live_quiz_current c where c.player_id = p_player;

  select qq.pos, qq.word_id, qq.direction into v_item
  from public.live_quiz_queue qq where qq.player_id = p_player and not qq.cleared
  order by qq.pos limit 1;
  if not found then
    if v_quiz.goal_mode = 'clear' then
      delete from public.live_quiz_current c where c.player_id = p_player;
      return;
    end if;
    delete from public.live_quiz_queue qq where qq.player_id = p_player and qq.cleared;
    perform public.live_quiz_fill_queue(p_player, v_last.word_id, v_last.direction);
    select qq.pos, qq.word_id, qq.direction into v_item
    from public.live_quiz_queue qq where qq.player_id = p_player and not qq.cleared
    order by qq.pos limit 1;
  end if;

  v_opts := public.live_quiz_options(v_quiz.id, v_item.word_id, v_item.direction);
  if cardinality(v_opts) < 3 then raise exception 'not_enough_words'; end if;   -- create checks this first
  v_opts := array(select o from unnest(v_opts || v_item.word_id) o order by random());

  insert into public.live_quiz_current as c (player_id, seq, queue_pos, word_id, direction, options, shown_at)
  values (p_player, 1, v_item.pos, v_item.word_id, v_item.direction, v_opts, clock_timestamp())
  on conflict (player_id) do update
    set seq = c.seq + 1, queue_pos = excluded.queue_pos, word_id = excluded.word_id,
        direction = excluded.direction, options = excluded.options, shown_at = excluded.shown_at;
end;
$$;

-- The question as the student sees it: the prompt, its part of speech and the 4 options as
-- { id: 0–3, text }. Never a word id, never which option is right.
create or replace function public.live_quiz_question(p_player uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'seq', c.seq,
    'direction', c.direction,
    'prompt', case when c.direction = 'en2jp' then a.english else a.japanese end,
    'pos', a.pos,
    'options', (select jsonb_agg(jsonb_build_object('id', o.i - 1,
                                   'text', case when c.direction = 'en2jp' then w.japanese else w.english end)
                                 order by o.i)
                from unnest(c.options) with ordinality o(word_id, i)
                join public.live_quiz_words w on w.quiz_id = p.quiz_id and w.word_id = o.word_id))
  from public.live_quiz_current c
  join public.live_quiz_players p on p.id = c.player_id
  join public.live_quiz_words a on a.quiz_id = p.quiz_id and a.word_id = c.word_id
  where c.player_id = p_player
$$;

-- Ends a quiz once. goal: p_winner wins; teacher: the highest score wins (ties share, none at 0);
-- timeout: no winner.
create or replace function public.live_quiz_finish(p_quiz uuid, p_reason text, p_winner uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.live_quizzes q
  set status = 'finished', ended_at = clock_timestamp(), end_reason = p_reason,
      winner_ids = case p_reason
        when 'goal' then array[p_winner]
        when 'teacher' then coalesce((
          select array_agg(p.user_id) from public.live_quiz_players p
          where p.quiz_id = p_quiz and not p.removed and p.score > 0
            and p.score = (select max(p2.score) from public.live_quiz_players p2 where p2.quiz_id = p_quiz and not p2.removed)), '{}')
        else '{}'::uuid[] end
  where q.id = p_quiz and q.status <> 'finished';
  delete from public.live_quiz_current c
  where c.player_id in (select p.id from public.live_quiz_players p where p.quiz_id = p_quiz);
end;
$$;

-- Each call finishes its own quiz 2 hours after it was created.
create or replace function public.live_quiz_expire(p_quiz uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.live_quizzes q
             where q.id = p_quiz and q.status <> 'finished' and q.created_at < now() - interval '2 hours') then
    perform public.live_quiz_finish(p_quiz, 'timeout');
  end if;
end;
$$;

-- Every quiz older than 2 hours finished, finished quizzes older than 7 days deleted.
-- Run by live_quiz_create; by hand: select public.live_quiz_cleanup();  → quizzes deleted
create or replace function public.live_quiz_cleanup()
returns int language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_n int;
begin
  for v_id in select q.id from public.live_quizzes q
              where q.status <> 'finished' and q.created_at < now() - interval '2 hours' loop
    perform public.live_quiz_finish(v_id, 'timeout');
  end loop;
  delete from public.live_quizzes q
  where q.status = 'finished' and coalesce(q.ended_at, q.created_at) < now() - interval '7 days';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- The student's own numbers. place (1 = best, ties share) only once the quiz is finished.
create or replace function public.live_quiz_me(p_player uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'player_id', p.id, 'nickname', p.nickname, 'avatar', p.avatar,
    'score', p.score, 'correct', p.correct, 'wrong', p.wrong,
    'combo', p.combo, 'best_combo', p.best_combo,
    'progress', p.score, 'total', q.total_cards,
    'place', case when q.status = 'finished' then 1 + (
               select count(*) from public.live_quiz_players o
               where o.quiz_id = p.quiz_id and not o.removed and o.score > p.score) end,
    'winner', p.user_id = any (q.winner_ids))
  from public.live_quiz_players p join public.live_quizzes q on q.id = p.quiz_id
  where p.id = p_player
$$;

-- Everything a student's screen needs (also the reconnect / polling answer).
-- locked_ms = what is left of the lockout, measured on the server.
create or replace function public.live_quiz_state_for(p_player uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'quiz_id', q.id, 'status', q.status, 'end_reason', q.end_reason,
    'direction', q.direction, 'goal_mode', q.goal_mode, 'goal_points', q.goal_points,
    'total', q.total_cards, 'class_name', cl.name,
    'me', public.live_quiz_me(p.id),
    'locked_ms', greatest(0, ceil(extract(epoch from (coalesce(p.locked_until, '-infinity') - clock_timestamp())) * 1000))::int,
    'question', case when q.status = 'playing' then public.live_quiz_question(p.id) end)
  from public.live_quiz_players p
  join public.live_quizzes q on q.id = p.quiz_id
  join public.classes cl on cl.id = q.class_id
  where p.id = p_player
$$;

-- The teacher's board: settings, players (lobby: everyone by join time; later: the top 10),
-- the count and the winners. Nicknames, Polyavatar pictures and quiz-local ids only.
create or replace function public.live_quiz_board(p_quiz uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with ps as (
    select p.*, (rank() over (order by p.score desc))::int as place
    from public.live_quiz_players p where p.quiz_id = p_quiz and not p.removed
  )
  select jsonb_build_object(
    'quiz', jsonb_build_object('id', q.id, 'code', q.code, 'class_id', q.class_id, 'class_name', cl.name,
              'status', q.status, 'direction', q.direction, 'goal_mode', q.goal_mode, 'goal_points', q.goal_points,
              'total', q.total_cards, 'deck_count', cardinality(q.deck_ids),
              'word_count', (select count(*) from public.live_quiz_words w where w.quiz_id = q.id),
              'created_at', q.created_at, 'started_at', q.started_at, 'ended_at', q.ended_at, 'end_reason', q.end_reason),
    'player_count', (select count(*) from ps),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object('player_id', x.id, 'nickname', x.nickname, 'avatar', x.avatar,
                                          'score', x.score, 'progress', x.score, 'place', x.place)
                       order by x.ord)
      from (select ps.*, row_number() over (order by
                     case when q.status = 'lobby' then 0 else -ps.score end,
                     case when q.status = 'lobby' then null else ps.reached_at end nulls last,
                     ps.joined_at, ps.id) as ord
            from ps) x
      where q.status = 'lobby' or x.ord <= 10), '[]'::jsonb),
    'winners', coalesce((
      select jsonb_agg(jsonb_build_object('player_id', w.id, 'nickname', w.nickname, 'avatar', w.avatar, 'score', w.score)
                       order by w.nickname)
      from public.live_quiz_players w where w.quiz_id = q.id and w.user_id = any (q.winner_ids)), '[]'::jsonb))
  from public.live_quizzes q join public.classes cl on cl.id = q.class_id
  where q.id = p_quiz
$$;

-- A quiz the caller teaches (raises not_signed_in, quiz_not_found, not_teacher, not_class_teacher).
create or replace function public.live_quiz_for_teacher(p_quiz uuid)
returns public.live_quizzes language plpgsql security definer set search_path = '' as $$
declare v_quiz public.live_quizzes;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz;
  if not found then raise exception 'quiz_not_found'; end if;
  perform public.require_class_teacher(v_quiz.class_id);
  perform public.live_quiz_expire(p_quiz);
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz;
  return v_quiz;
end;
$$;

-- A code → its quiz: the open one, else the latest finished one with that code.
create or replace function public.live_quiz_by_code(p_code text)
returns uuid language sql stable security definer set search_path = '' as $$
  select q.id from public.live_quizzes q
  where q.code = public.clean_join_code(p_code)
  order by (q.status <> 'finished') desc, q.created_at desc
  limit 1
$$;

-- Sends one Realtime broadcast. A Realtime problem must never break an answer: errors become
-- warnings (like grant_special_avatars_trigger).
create or replace function public.live_quiz_send(p_topic text, p_event text, p_payload jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform realtime.send(p_payload, p_event, p_topic, true);
  exception when others then
    raise warning 'live_quiz_send: %', sqlerrm;
  end;
end;
$$;


-- ---------------------------------------------------------------------
-- 3. Broadcast triggers
-- ---------------------------------------------------------------------

-- Joins, score changes and removals → the teacher's topic only.
create or replace function public.live_quiz_players_broadcast()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.score = old.score and new.removed = old.removed and new.nickname = old.nickname then
    return null;
  end if;
  perform public.live_quiz_send('live:' || new.quiz_id || ':host', 'player',
    jsonb_build_object('player_id', new.id, 'nickname', new.nickname, 'avatar', new.avatar,
                       'score', new.score, 'removed', new.removed, 'joined', tg_op = 'INSERT'));
  if tg_op = 'UPDATE' and new.removed and not old.removed then
    perform public.live_quiz_send('live:' || new.quiz_id || ':status', 'removed',
      jsonb_build_object('player_id', new.id));
  end if;
  return null;
end;
$$;

drop trigger if exists live_quiz_players_broadcast on public.live_quiz_players;
create trigger live_quiz_players_broadcast
  after insert or update on public.live_quiz_players
  for each row execute function public.live_quiz_players_broadcast();

-- lobby → playing → finished → everyone in the class (no scores) and the teacher.
create or replace function public.live_quizzes_broadcast()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_payload jsonb;
begin
  if new.status is distinct from old.status then
    v_payload := jsonb_build_object('status', new.status, 'end_reason', new.end_reason);
    perform public.live_quiz_send('live:' || new.id || ':status', 'status', v_payload);
    perform public.live_quiz_send('live:' || new.id || ':host', 'status', v_payload);
  end if;
  return null;
end;
$$;

drop trigger if exists live_quizzes_broadcast on public.live_quizzes;
create trigger live_quizzes_broadcast
  after update on public.live_quizzes
  for each row execute function public.live_quizzes_broadcast();


-- ---------------------------------------------------------------------
-- 4. Teacher RPCs
-- ---------------------------------------------------------------------

-- New quiz for a class I teach → { id, code }.
-- Errors: class_archived, bad_packs (0 or more than 5), deck_not_found, bad_settings,
-- not_enough_words (DETAIL = JSON { count, words }: fewer than 8 words → words [];
-- else the words that can't get 3 fair wrong options, A–Z).
-- One open quiz per class: an older open quiz of the class is finished first.
create or replace function public.live_quiz_create(p_class_id uuid, p_deck_ids uuid[], p_direction text,
                                                   p_goal_mode text, p_goal_points int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
$$;

-- The teacher's board (also the polling fallback).
create or replace function public.live_quiz_host_board(p_quiz uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.live_quiz_for_teacher(p_quiz);
  return public.live_quiz_board(p_quiz);
end;
$$;

-- lobby → playing; everyone in the lobby gets their first question. Errors: quiz_finished,
-- quiz_not_lobby (already playing), no_players.
create or replace function public.live_quiz_start(p_quiz uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_quiz   public.live_quizzes;
  v_player uuid;
begin
  perform public.live_quiz_for_teacher(p_quiz);
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz for update;
  if v_quiz.status = 'finished' then raise exception 'quiz_finished'; end if;
  if v_quiz.status <> 'lobby' then raise exception 'quiz_not_lobby'; end if;
  if not exists (select 1 from public.live_quiz_players p where p.quiz_id = p_quiz and not p.removed) then
    raise exception 'no_players';
  end if;
  update public.live_quizzes q set status = 'playing', started_at = clock_timestamp() where q.id = p_quiz;
  for v_player in select p.id from public.live_quiz_players p where p.quiz_id = p_quiz and not p.removed loop
    perform public.live_quiz_next(v_player);
  end loop;
  return public.live_quiz_board(p_quiz);
end;
$$;

-- 終了する: the highest score wins (ties share). Ending a finished quiz just returns the board.
create or replace function public.live_quiz_end(p_quiz uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.live_quiz_for_teacher(p_quiz);
  perform 1 from public.live_quizzes q where q.id = p_quiz for update;
  perform public.live_quiz_finish(p_quiz, 'teacher');
  return public.live_quiz_board(p_quiz);
end;
$$;

-- × on the lobby / board. The student can't come back into this quiz. Error: player_not_found.
create or replace function public.live_quiz_remove_player(p_quiz uuid, p_player_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.live_quiz_for_teacher(p_quiz);
  perform 1 from public.live_quizzes q where q.id = p_quiz for update;
  update public.live_quiz_players p set removed = true where p.id = p_player_id and p.quiz_id = p_quiz;
  if not found then raise exception 'player_not_found'; end if;
  delete from public.live_quiz_current c where c.player_id = p_player_id;
  return public.live_quiz_board(p_quiz);
end;
$$;

-- For 優勝者にチケットを贈る only: [{ student_id, nickname }] (the teacher already sees these ids
-- in class_detail). Empty until the quiz is finished.
create or replace function public.live_quiz_winners(p_quiz uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_quiz public.live_quizzes;
begin
  v_quiz := public.live_quiz_for_teacher(p_quiz);
  if v_quiz.status <> 'finished' then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('student_id', p.user_id, 'nickname', p.nickname) order by p.nickname)
                   from public.live_quiz_players p
                   where p.quiz_id = p_quiz and p.user_id = any (v_quiz.winner_ids)), '[]'::jsonb);
end;
$$;


-- ---------------------------------------------------------------------
-- 5. Student RPCs
-- ---------------------------------------------------------------------

-- The code typed (any case, full-width, spaces / hyphens) → { quiz_id, class_id, class_name, status,
-- needs_nickname, joined } (class_id: the class I'm a member of, for set_my_nickname). Errors: quiz_not_found, not_in_class, removed_from_quiz,
-- quiz_finished (a student who played still gets the answer, to see their result).
create or replace function public.live_quiz_check(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me     uuid := auth.uid();
  v_id     uuid;
  v_quiz   public.live_quizzes;
  v_member public.class_members;
  v_player public.live_quiz_players;
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  v_id := public.live_quiz_by_code(p_code);
  if v_id is null then raise exception 'quiz_not_found'; end if;
  perform public.live_quiz_expire(v_id);
  select q.* into v_quiz from public.live_quizzes q where q.id = v_id;
  select m.* into v_member from public.class_members m where m.class_id = v_quiz.class_id and m.student_id = v_me;
  if not found then raise exception 'not_in_class'; end if;
  select p.* into v_player from public.live_quiz_players p where p.quiz_id = v_id and p.user_id = v_me;
  if found and v_player.removed then raise exception 'removed_from_quiz'; end if;
  if v_quiz.status = 'finished' and v_player.id is null then raise exception 'quiz_finished'; end if;
  return jsonb_build_object('quiz_id', v_quiz.id, 'class_id', v_quiz.class_id,   -- class_id: for set_my_nickname
                            'class_name', (select c.name from public.classes c where c.id = v_quiz.class_id),
                            'status', v_quiz.status, 'needs_nickname', v_member.nickname is null,
                            'joined', v_player.id is not null);
end;
$$;

-- Join (or come back: a refreshed iPad keeps its score and queue) → the same as live_quiz_state.
-- Joining while the quiz is playing is fine. Errors: as live_quiz_check, plus needs_nickname.
create or replace function public.live_quiz_join(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me     uuid := auth.uid();
  v_id     uuid;
  v_quiz   public.live_quizzes;
  v_member public.class_members;
  v_player public.live_quiz_players;
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  v_id := public.live_quiz_by_code(p_code);
  if v_id is null then raise exception 'quiz_not_found'; end if;
  perform public.live_quiz_expire(v_id);
  select q.* into v_quiz from public.live_quizzes q where q.id = v_id for update;
  select m.* into v_member from public.class_members m where m.class_id = v_quiz.class_id and m.student_id = v_me;
  if not found then raise exception 'not_in_class'; end if;
  select p.* into v_player from public.live_quiz_players p where p.quiz_id = v_id and p.user_id = v_me;
  if found then
    if v_player.removed then raise exception 'removed_from_quiz'; end if;
    if v_quiz.status = 'playing' and not exists (select 1 from public.live_quiz_current c where c.player_id = v_player.id) then
      perform public.live_quiz_next(v_player.id);
    end if;
    return public.live_quiz_state_for(v_player.id);
  end if;
  if v_quiz.status = 'finished' then raise exception 'quiz_finished'; end if;
  if v_member.nickname is null then raise exception 'needs_nickname'; end if;

  insert into public.live_quiz_players (quiz_id, user_id, nickname, avatar)
  values (v_id, v_me, v_member.nickname, public.leaderboard_avatar(v_me))
  returning * into v_player;
  perform public.live_quiz_fill_queue(v_player.id);
  if v_quiz.status = 'playing' then perform public.live_quiz_next(v_player.id); end if;
  return public.live_quiz_state_for(v_player.id);
end;
$$;

-- My screen: { quiz_id, status, end_reason, direction, goal_mode, goal_points, total, class_name,
-- me: { player_id, score, correct, combo, progress, total, place (finished), winner }, locked_ms,
-- question: { seq, direction, prompt, pos, options: [{ id 0–3, text }] } (while playing) }.
-- Errors: quiz_not_found, not_in_quiz, removed_from_quiz.
create or replace function public.live_quiz_state(p_quiz uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me     uuid := auth.uid();
  v_quiz   public.live_quizzes;
  v_player public.live_quiz_players;
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.live_quizzes q where q.id = p_quiz) then raise exception 'quiz_not_found'; end if;
  perform public.live_quiz_expire(p_quiz);
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz;
  select p.* into v_player from public.live_quiz_players p where p.quiz_id = p_quiz and p.user_id = v_me;
  if not found then raise exception 'not_in_quiz'; end if;
  if v_player.removed then raise exception 'removed_from_quiz'; end if;
  if v_quiz.status = 'playing' and not exists (select 1 from public.live_quiz_current c where c.player_id = v_player.id) then
    perform 1 from public.live_quizzes q where q.id = p_quiz for update;
    perform public.live_quiz_next(v_player.id);
  end if;
  return public.live_quiz_state_for(v_player.id);
end;
$$;

-- Answer the question on screen with its option id (0–3). p_seq = the question's seq (optional):
-- a stale tap (double tap) changes nothing and gets { stale: true } + the state.
-- While locked out: { locked: true, locked_ms } + the state, nothing changes.
-- Else: right → +1 point, combo +1 (clear mode: the card is cleared); wrong → combo 0, 2 s
-- lockout (clear mode: the card goes to the back). Reaching the goal finishes the quiz with this
-- student as the winner. → the state + { right, correct_option (0–3), correct_text }.
-- Errors: quiz_not_found, not_in_quiz, removed_from_quiz, quiz_not_playing, bad_option.
create or replace function public.live_quiz_answer(p_quiz uuid, p_option int, p_seq int default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_me      uuid := auth.uid();
  v_quiz    public.live_quizzes;
  v_player  public.live_quiz_players;
  v_cur     public.live_quiz_current;
  v_right   boolean;
  v_correct int;
  v_text    text;
  v_goal    boolean;
begin
  if v_me is null then raise exception 'not_signed_in'; end if;
  -- One answer at a time per quiz: only one student can reach the goal first.
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz for update;
  if not found then raise exception 'quiz_not_found'; end if;
  perform public.live_quiz_expire(p_quiz);
  select q.* into v_quiz from public.live_quizzes q where q.id = p_quiz;
  select p.* into v_player from public.live_quiz_players p where p.quiz_id = p_quiz and p.user_id = v_me;
  if not found then raise exception 'not_in_quiz'; end if;
  if v_player.removed then raise exception 'removed_from_quiz'; end if;
  if v_quiz.status <> 'playing' then raise exception 'quiz_not_playing'; end if;
  if p_option is null or p_option not between 0 and 3 then raise exception 'bad_option'; end if;

  if v_player.locked_until is not null and v_player.locked_until > clock_timestamp() then
    return public.live_quiz_state_for(v_player.id) || jsonb_build_object('locked', true);
  end if;

  select c.* into v_cur from public.live_quiz_current c where c.player_id = v_player.id;
  if not found then
    perform public.live_quiz_next(v_player.id);
    return public.live_quiz_state_for(v_player.id) || jsonb_build_object('stale', true);
  end if;
  if p_seq is not null and p_seq <> v_cur.seq then
    return public.live_quiz_state_for(v_player.id) || jsonb_build_object('stale', true);
  end if;

  v_right   := v_cur.options[p_option + 1] = v_cur.word_id;
  v_correct := array_position(v_cur.options, v_cur.word_id) - 1;
  select case when v_cur.direction = 'en2jp' then w.japanese else w.english end into v_text
  from public.live_quiz_words w where w.quiz_id = p_quiz and w.word_id = v_cur.word_id;

  if v_right then
    update public.live_quiz_players p
    set score = p.score + 1, correct = p.correct + 1, combo = p.combo + 1,
        best_combo = greatest(p.best_combo, p.combo + 1), reached_at = clock_timestamp()
    where p.id = v_player.id returning * into v_player;
    update public.live_quiz_queue qq set cleared = true
    where qq.player_id = v_player.id and qq.pos = v_cur.queue_pos;
  else
    update public.live_quiz_players p
    set wrong = p.wrong + 1, combo = 0, locked_until = clock_timestamp() + interval '2 seconds'
    where p.id = v_player.id returning * into v_player;
    if v_quiz.goal_mode = 'clear' then
      update public.live_quiz_queue qq
      set pos = (select max(q2.pos) + 1 from public.live_quiz_queue q2 where q2.player_id = v_player.id)
      where qq.player_id = v_player.id and qq.pos = v_cur.queue_pos;
    else
      update public.live_quiz_queue qq set cleared = true
      where qq.player_id = v_player.id and qq.pos = v_cur.queue_pos;
    end if;
  end if;

  v_goal := case when v_quiz.goal_mode = 'points' then v_player.score >= v_quiz.goal_points
                 else not exists (select 1 from public.live_quiz_queue qq where qq.player_id = v_player.id and not qq.cleared) end;
  if v_goal then
    perform public.live_quiz_finish(p_quiz, 'goal', v_me);
  else
    perform public.live_quiz_next(v_player.id);
  end if;

  return public.live_quiz_state_for(v_player.id)
    || jsonb_build_object('right', v_right, 'correct_option', v_correct, 'correct_text', v_text);
end;
$$;


-- ---------------------------------------------------------------------
-- 6. Realtime: who may listen (read policies on realtime.messages)
-- ---------------------------------------------------------------------

-- 'live:<uuid>:host' / 'live:<uuid>:status' → the quiz id, else null.
create or replace function public.live_quiz_topic_quiz(p_topic text)
returns uuid language sql immutable set search_path = '' as $$
  select case when p_topic ~ '^live:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(host|status)$'
              then substring(p_topic from 6 for 36)::uuid end
$$;

-- The host topic: teachers of the quiz's class.
create or replace function public.live_quiz_is_host(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(split_part(p_topic, ':', 3) = 'host' and exists (
    select 1 from public.live_quizzes q
    where q.id = public.live_quiz_topic_quiz(p_topic) and public.is_teacher_of_class(q.class_id)), false)
$$;

-- The status topic: members and teachers of the quiz's class.
create or replace function public.live_quiz_can_watch(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(split_part(p_topic, ':', 3) = 'status' and exists (
    select 1 from public.live_quizzes q
    where q.id = public.live_quiz_topic_quiz(p_topic)
      and (public.is_teacher_of_class(q.class_id)
           or exists (select 1 from public.class_members m where m.class_id = q.class_id and m.student_id = auth.uid()))), false)
$$;

drop policy if exists "Live quiz: teachers hear the host topic" on realtime.messages;
create policy "Live quiz: teachers hear the host topic" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and public.live_quiz_is_host((select realtime.topic())));

drop policy if exists "Live quiz: the class hears the status topic" on realtime.messages;
create policy "Live quiz: the class hears the status topic" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and public.live_quiz_can_watch((select realtime.topic())));
-- No insert policy: nobody broadcasts from the browser.


-- ---------------------------------------------------------------------
-- 7. Grants: internal helpers for nobody, RPCs for signed-in users only
-- ---------------------------------------------------------------------

revoke execute on function
  public.live_quiz_norm_en(text), public.live_quiz_norm_ja(text),
  public.live_quiz_conflicts(text, text, text[], text, text, text[]),
  public.live_quiz_option_key(text, text, text), public.live_quiz_directions(text),
  public.live_quiz_code(), public.live_quiz_options(uuid, uuid, text), public.live_quiz_shortage(uuid),
  public.live_quiz_fill_queue(uuid, uuid, text), public.live_quiz_next(uuid), public.live_quiz_question(uuid),
  public.live_quiz_finish(uuid, text, uuid), public.live_quiz_expire(uuid), public.live_quiz_cleanup(),
  public.live_quiz_me(uuid), public.live_quiz_state_for(uuid), public.live_quiz_board(uuid),
  public.live_quiz_for_teacher(uuid), public.live_quiz_by_code(text), public.live_quiz_send(text, text, jsonb),
  public.live_quiz_players_broadcast(), public.live_quizzes_broadcast(),
  public.live_quiz_topic_quiz(text)
from public, anon, authenticated;

revoke execute on function
  public.live_quiz_create(uuid, uuid[], text, text, int), public.live_quiz_host_board(uuid),
  public.live_quiz_start(uuid), public.live_quiz_end(uuid), public.live_quiz_remove_player(uuid, uuid),
  public.live_quiz_winners(uuid), public.live_quiz_check(text), public.live_quiz_join(text),
  public.live_quiz_state(uuid), public.live_quiz_answer(uuid, int, int),
  public.live_quiz_is_host(text), public.live_quiz_can_watch(text)
from public, anon, authenticated;
grant execute on function
  public.live_quiz_create(uuid, uuid[], text, text, int), public.live_quiz_host_board(uuid),
  public.live_quiz_start(uuid), public.live_quiz_end(uuid), public.live_quiz_remove_player(uuid, uuid),
  public.live_quiz_winners(uuid), public.live_quiz_check(text), public.live_quiz_join(text),
  public.live_quiz_state(uuid), public.live_quiz_answer(uuid, int, int),
  public.live_quiz_is_host(text), public.live_quiz_can_watch(text)    -- the two policy helpers
to authenticated;


-- Look: today's quizzes.
-- select q.created_at, c.name as class, q.code, q.status, q.goal_mode, q.goal_points, q.end_reason,
--        (select count(*) from public.live_quiz_players p where p.quiz_id = q.id) as players
-- from public.live_quizzes q join public.classes c on c.id = q.class_id
-- order by q.created_at desc limit 20;
