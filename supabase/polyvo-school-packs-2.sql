-- =====================================================================
-- Polyvo: school packs (学校のパック), phase 2: teachers make packs (2026-12-28)
--
-- Run AFTER polyvo-school-packs-1.sql. It can be run before the app code is merged: it only adds
-- new functions (no table, no index, no existing function changes), and nothing calls them yet.
-- Then run check-school-packs-2.sql (every row should say PASS).
-- Safe to run twice, one transaction. To take it back: polyvo-school-packs-2-rollback.sql.
--
-- Still only Polyvo テスト学校: school_packs_on() (phase 1) is the switch and is not changed here.
--
-- What the browser can call (signed-in people only):
--   school_packs()                              the list. Teachers of the school also see who made a pack.
--                                               Students of a current class get it too, without that.
--   school_pack(deck)                           one pack for the editor
--   save_school_pack(deck, name, rows, last_seen)   make a pack (deck empty) or save a changed one
--   update_school_word(word, data)              fix a word of my school
--   delete_school_pack(deck)
-- Everything except school_packs() asks first: signed in? approved teacher? is my school switched
-- on? A pack or word of the library or of another school gets the same answer as one that doesn't
-- exist (deck_not_found / word_not_found).
-- =====================================================================

begin;
set local lock_timeout = '5s';

-- 1. The numbers, in one place (a test checks that src/lib/packCheck.js has the same) ---------
create or replace function public.school_pack_setting(p_key text)
returns int language sql immutable set search_path to ''
as $$
  select case p_key
    when 'pack_words'    then 50    -- words in one pack
    when 'daily_words'   then 100   -- new words per school per Japan day
    when 'name_chars'    then 40
    when 'word_chars'    then 80    -- English, Japanese, one other answer, one verb form
    when 'example_chars' then 300
    when 'alt_answers'   then 10    -- other answers per word
  end
$$;

-- 2. Cleaning what a teacher typed or pasted (the same rules as cleanText() / cleanEnglish() in
--    src/lib/packCheck.js). Invisible characters go, every kind of space becomes one space.
create or replace function public.clean_pack_text(p_text text)
returns text language sql immutable set search_path to ''
as $$
  select btrim(regexp_replace(
    regexp_replace(coalesce(p_text, ''), '[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]', '', 'g'),
    '[\u0001-\u0020\u007f-\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+', ' ', 'g'))
$$;

-- English also gets normal letters and quotes instead of full-width and curly ones, as in the library.
create or replace function public.clean_pack_english(p_text text)
returns text language sql immutable set search_path to ''
as $$
  select public.clean_pack_text(translate(replace(
    regexp_replace(coalesce(p_text, ''), '[\u2018\u2019]', '''', 'g'), U&'\2026', '...'),
    U&'\FF01\FF02\FF03\FF04\FF05\FF06\FF07\FF08\FF09\FF0A\FF0B\FF0C\FF0D\FF0E\FF0F\FF10\FF11\FF12\FF13\FF14\FF15\FF16\FF17\FF18\FF19\FF1A\FF1B\FF1C\FF1D\FF1E\FF1F\FF20'
    || U&'\FF21\FF22\FF23\FF24\FF25\FF26\FF27\FF28\FF29\FF2A\FF2B\FF2C\FF2D\FF2E\FF2F\FF30\FF31\FF32\FF33\FF34\FF35\FF36\FF37\FF38\FF39\FF3A'
    || U&'\FF41\FF42\FF43\FF44\FF45\FF46\FF47\FF48\FF49\FF4A\FF4B\FF4C\FF4D\FF4E\FF4F\FF50\FF51\FF52\FF53\FF54\FF55\FF56\FF57\FF58\FF59\FF5A\201C\201D',
    '!"#$%&''()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz""'))
$$;

-- The reading (よみ), only when the meaning is all kana (no kanji, no letters): katakana is written
-- as hiragana, the same as the library. Anything else: empty (Andre fills it in when he checks words).
create or replace function public.kana_pack_reading(p_japanese text)
returns text language sql immutable set search_path to ''
as $$
  select case
    when p_japanese ~ '[\u3400-\u9fff\uf900-\ufaff\u3005-\u3007A-Za-z\uff21-\uff3a\uff41-\uff5a]' then null
    when p_japanese !~ '[\u3041-\u30fa]' then null
    else (select string_agg(case when ascii(c) between 12449 and 12534 then chr(ascii(c) - 96) else c end, '' order by i)
          from regexp_split_to_table(p_japanese, '') with ordinality x(c, i))
  end
$$;

-- One new or changed word, cleaned. Stops with bad_pack_word and DETAIL { row, reason } when a rule
-- is broken. The reasons are the same codes as in src/lib/packCheck.js.
create or replace function public.clean_pack_word(p_data jsonb, p_row int default null)
returns jsonb language plpgsql stable set search_path to ''
as $$
declare
  v_en    text; v_ja text; v_pos text; v_exen text; v_exja text;
  v_alts  text[] := '{}'; v_alt text; v_forms jsonb := '{}'; v_key text; v_form text;
  v_bad   text;
  v_max   int := public.school_pack_setting('word_chars');
  v_maxex int := public.school_pack_setting('example_chars');
  c_ja    constant text := '[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]';   -- kana and kanji
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    raise exception 'bad_pack_word' using detail = jsonb_build_object('row', p_row, 'reason', 'no_english')::text;
  end if;
  v_en := public.clean_pack_english(p_data->>'english');
  v_ja := public.clean_pack_text(p_data->>'japanese');
  v_pos := nullif(p_data->>'pos', '');
  v_exen := public.clean_pack_english(p_data->>'example_en');
  v_exja := public.clean_pack_text(p_data->>'example_ja');
  v_bad := case
    when v_en = '' then 'no_english'
    when v_ja = '' then 'no_japanese'
    when char_length(v_en) > v_max then 'english_long'
    when char_length(v_ja) > v_max then 'japanese_long'
    when v_en ~ c_ja then 'english_japanese'
    when v_pos is null or v_pos not in ('noun', 'verb', 'adjective', 'adverb', 'preposition', 'pronoun',
         'conjunction', 'auxiliary', 'article', 'interjection', 'number', 'phrase') then 'no_pos'
    when (v_exen = '') <> (v_exja = '') then 'example_pair'
    when char_length(v_exen) > v_maxex or char_length(v_exja) > v_maxex then 'example_long'
  end;

  -- Other accepted answers: English only, never the main word, no repeats.
  if v_bad is null and jsonb_typeof(p_data->'alt_answers') = 'array' then
    for v_alt in select public.clean_pack_english(a.v) from jsonb_array_elements_text(p_data->'alt_answers') with ordinality a(v, i) order by a.i loop
      if v_alt = '' or lower(v_alt) = lower(v_en) or exists (select 1 from unnest(v_alts) x where lower(x) = lower(v_alt)) then continue; end if;
      if char_length(v_alt) > v_max then v_bad := 'alt_long'; exit; end if;
      if v_alt ~ c_ja then v_bad := 'alt_japanese'; exit; end if;
      v_alts := v_alts || v_alt;
    end loop;
    if v_bad is null and cardinality(v_alts) > public.school_pack_setting('alt_answers') then v_bad := 'alt_many'; end if;
  end if;

  -- Verb forms: only on a verb.
  if v_bad is null then
    foreach v_key in array array['verb_past', 'verb_pp', 'verb_ing', 'verb_third'] loop
      v_form := case when v_pos = 'verb' then nullif(public.clean_pack_english(p_data->>v_key), '') end;
      if char_length(v_form) > v_max then v_bad := 'form_long'; exit; end if;
      if v_form ~ c_ja then v_bad := 'form_japanese'; exit; end if;
      v_forms := v_forms || jsonb_build_object(v_key, v_form);
    end loop;
  end if;

  if v_bad is not null then
    raise exception 'bad_pack_word' using detail = jsonb_build_object('row', p_row, 'reason', v_bad)::text;
  end if;
  return jsonb_build_object('english', v_en, 'japanese', v_ja, 'pos', v_pos,
    'example_en', nullif(v_exen, ''), 'example_ja', nullif(v_exja, ''), 'alt_answers', to_jsonb(v_alts)) || v_forms;
end;
$$;

-- 3. Who may do it ---------------------------------------------------------------------------
-- My school's id, when I'm an approved teacher there and it is switched on. Every function that
-- shows or changes a pack for a teacher starts with this.
create or replace function public.require_pack_teacher()
returns uuid language plpgsql stable security definer set search_path to ''
as $$
declare v_school uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  v_school := public.my_school_id();
  if v_school is null or not public.school_packs_on(v_school) then raise exception 'school_packs_off'; end if;
  return v_school;
end;
$$;

-- A name for "made by": display name, else username / Google name + 先生, else nothing. Never an
-- email address (teacher_name() can fall back to one).
create or replace function public.pack_teacher_name(p_user uuid)
returns text language sql stable security definer set search_path to ''
as $$
  select coalesce(
    (select nullif(btrim(t.display_name), '') from public.teachers t where t.user_id = p_user and position('@' in t.display_name) = 0),
    (select btrim(a.v) || '先生'
     from auth.users u
     cross join lateral unnest(array[u.raw_user_meta_data->>'username', u.raw_user_meta_data->>'full_name',
                                     u.raw_user_meta_data->>'name']) with ordinality as a(v, i)
     where u.id = p_user and nullif(btrim(a.v), '') is not null and position('@' in a.v) = 0
     order by a.i limit 1))
$$;

-- Is this person a student in a current (not archived) class of the school? (student_in_school()
-- also says yes for archived classes.)
create or replace function public.pack_student_now(p_user uuid, p_school uuid)
returns boolean language sql stable security definer set search_path to ''
as $$
  select exists (select 1 from public.class_members m join public.classes c on c.id = m.class_id and not c.archived
                 where m.student_id = p_user and c.school_id = p_school)
$$;

-- How many new words my school may still make today (Japan time). Counted from the log, so deleting
-- a word never gives a place back.
create or replace function public.school_words_left(p_school uuid)
returns int language sql stable security definer set search_path to ''
as $$
  select greatest(0, public.school_pack_setting('daily_words')
    - (select count(*) from public.school_word_log l where l.school_id = p_school and l.created_at >= public.jst_day_start()))::int
$$;

-- 4. Words nobody needs any more: a school's word that is in no pack, on no card, in nobody's
--    追加した単語 and in no card report is deleted. Library words are never touched.
create or replace function public.tidy_school_words(p_school uuid)
returns void language plpgsql security definer set search_path to ''
as $$
declare v_ids uuid[];
begin
  if p_school is null then return; end if;
  -- Lock first, then look again: someone may have added the word a moment ago.
  select array_agg(x.id) into v_ids from (
    select w.id from public.words w
    where w.school_id = p_school
      and not exists (select 1 from public.deck_words dw where dw.word_id = w.id)
      and not exists (select 1 from public.user_cards uc where uc.word_id = w.id)
    order by w.id for update of w) x;
  if v_ids is null then return; end if;
  delete from public.words w
  where w.id = any (v_ids) and w.school_id = p_school
    and not exists (select 1 from public.deck_words dw where dw.word_id = w.id)
    and not exists (select 1 from public.user_cards uc where uc.word_id = w.id)
    and not exists (select 1 from public.user_words uw where uw.word_id = w.id)
    and not exists (select 1 from public.card_reports cr where cr.word_id = w.id);
end;
$$;

-- 5. Reading ---------------------------------------------------------------------------------
-- { can_edit, school_id, words_left, schools: [{ id, name }], packs: [{ deck_id, school_id, name, word_count, … }] }
-- The packs of every switched-on school I belong to now (as a teacher, or as a student in a current
-- class). Who made a pack and when: only for teachers of that school.
create or replace function public.school_packs()
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare
  v_schools uuid[];
  v_mine    uuid;      -- the school where I'm a teacher, if it is switched on
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  v_schools := public.my_pack_schools();
  if public.is_teacher() then
    v_mine := public.my_school_id();
    if not public.school_packs_on(v_mine) then v_mine := null; end if;
  end if;
  return jsonb_build_object(
    'can_edit', v_mine is not null,
    'school_id', v_mine,
    'words_left', case when v_mine is not null then public.school_words_left(v_mine) end,
    'schools', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) order by s.name, s.id)
                         from public.schools s where s.id = any (v_schools)), '[]'::jsonb),
    'packs', coalesce((
      select jsonb_agg(
        jsonb_build_object('deck_id', d.id, 'school_id', d.school_id, 'name', d.name,
          'word_count', (select count(*) from public.deck_words dw where dw.deck_id = d.id))
        || case when d.school_id = v_mine then jsonb_build_object(
             'made_by', public.pack_teacher_name(i.created_by), 'made_at', i.created_at,
             'edited_by', public.pack_teacher_name(i.updated_by), 'edited_at', i.updated_at)
           else '{}'::jsonb end
        order by i.created_at desc, d.id)
      from public.decks d
      join public.school_pack_info i on i.deck_id = d.id
      where d.school_id = any (v_schools) and i.retired_at is null), '[]'::jsonb));
end;
$$;

-- One pack for the editor. students: students in a current class of the school who have it in My
-- Deck. classes: the current classes that have it as 課題 (names).
-- words[].packs: how many of the school's packs have this word (a fix changes all of them).
create or replace function public.school_pack(p_deck uuid)
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare
  v_school uuid := public.require_pack_teacher();
  v_out    jsonb;
begin
  select jsonb_build_object(
    'deck_id', d.id, 'name', d.name, 'last_seen', i.updated_at,
    'made_by', public.pack_teacher_name(i.created_by), 'made_at', i.created_at,
    'edited_by', public.pack_teacher_name(i.updated_by), 'edited_at', i.updated_at,
    'words_left', public.school_words_left(v_school),
    'students', (select count(*) from public.user_decks ud
                 where ud.deck_id = d.id and public.pack_student_now(ud.user_id, v_school)),
    'classes', coalesce((select jsonb_agg(c.name order by c.school_year desc, c.name, c.id)
                         from public.class_assignments a join public.classes c on c.id = a.class_id
                         where a.deck_id = d.id and not c.archived), '[]'::jsonb),
    'words', coalesce((
      select jsonb_agg(jsonb_build_object(
          'word_id', w.id, 'library', w.school_id is null, 'english', w.english, 'japanese', w.japanese, 'pos', w.pos,
          'example_en', w.example_en, 'example_ja', w.example_ja, 'alt_answers', to_jsonb(w.alt_answers),
          'verb_past', w.verb_past, 'verb_pp', w.verb_pp, 'verb_ing', w.verb_ing, 'verb_third', w.verb_third,
          'packs', case when w.school_id is null then 0 else (
            select count(*) from public.deck_words o join public.decks od on od.id = o.deck_id
            where o.word_id = w.id and od.school_id = v_school
              and not exists (select 1 from public.school_pack_info oi where oi.deck_id = od.id and oi.retired_at is not null)) end)
        order by dw.position, w.english, w.id)
      from public.deck_words dw join public.words w on w.id = dw.word_id where dw.deck_id = d.id), '[]'::jsonb))
  into v_out
  from public.decks d join public.school_pack_info i on i.deck_id = d.id
  where d.id = p_deck and d.school_id = v_school and i.retired_at is null;
  if v_out is null then raise exception 'deck_not_found'; end if;
  return v_out;
end;
$$;

-- 6. Making and changing packs ----------------------------------------------------------------
-- p_deck empty = a new pack. p_rows = the whole list, in order. Each row is either
--   { "word_id": … }                       a library word, or a word of my own school
--   { "english", "japanese", "pos", … }    a word typed in (see clean_pack_word)
-- p_last_seen = the last_seen from school_pack(): if a colleague saved in between, pack_changed.
-- All or nothing. Returns { deck_id, last_seen, word_count, new_words, words_left }.
create or replace function public.save_school_pack(p_deck uuid, p_name text, p_rows jsonb, p_last_seen timestamptz default null)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  v_me      uuid := auth.uid();
  v_school  uuid := public.require_pack_teacher();
  v_name    text := public.clean_pack_text(p_name);
  v_deck    uuid;
  v_seen    timestamptz;
  v_retired timestamptz;
  v_left    int;
  v_made    int := 0;
  v_ids     uuid[] := '{}';
  v_old     uuid[] := '{}';
  v_added   uuid[];
  v_removed uuid[];
  v_id      uuid;
  v_word    jsonb;
  r         record;
begin
  if v_name = '' or char_length(v_name) > public.school_pack_setting('name_chars') then raise exception 'bad_pack_name'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then raise exception 'pack_empty'; end if;
  if jsonb_array_length(p_rows) > 1000 then raise exception 'too_many_words'; end if;

  -- One save at a time per school (the limits below are counted after the lock).
  perform 1 from public.schools s where s.id = v_school for no key update;

  if p_deck is not null then
    -- The pack, locked: a student who is adding it right now is waited for.
    select d.id, i.updated_at, i.retired_at into v_deck, v_seen, v_retired
    from public.decks d join public.school_pack_info i on i.deck_id = d.id
    where d.id = p_deck and d.school_id = v_school
    for update of d, i;
    if v_deck is null or v_retired is not null then raise exception 'deck_not_found'; end if;
    if p_last_seen is distinct from v_seen then raise exception 'pack_changed'; end if;
    select coalesce(array_agg(dw.word_id), '{}') into v_old from public.deck_words dw where dw.deck_id = v_deck;
  end if;

  -- The rows. Only library words and my own school's words, whatever the browser sends.
  v_left := public.school_words_left(v_school);
  for r in select t.v as data, t.i::int as i from jsonb_array_elements(p_rows) with ordinality t(v, i) order by t.i loop
    v_id := null;
    if jsonb_typeof(r.data) = 'object' and nullif(r.data->>'word_id', '') is not null then
      begin
        select w.id into v_id from public.words w
        where w.id = (r.data->>'word_id')::uuid and (w.school_id is null or w.school_id = v_school);
      exception when invalid_text_representation then v_id := null;
      end;
      if v_id is null then raise exception 'word_not_found' using detail = jsonb_build_object('row', r.i)::text; end if;
    else
      v_word := public.clean_pack_word(r.data, r.i);
      -- The same English and Japanese already exists: use that word. The school's own copy comes
      -- first, so a pack never moves to the library's word when the library gets the same pair later.
      select w.id into v_id from public.words w
      where (w.school_id is null or w.school_id = v_school)
        and lower(btrim(w.english)) = lower(v_word->>'english') and btrim(w.japanese) = v_word->>'japanese'
      order by w.school_id nulls last limit 1;
      if v_id is null then
        if v_made >= v_left then raise exception 'word_limit'; end if;
        insert into public.words (english, japanese, pos, example_en, example_ja, alt_answers, reading,
                                  verb_past, verb_pp, verb_ing, verb_third, school_id)
        values (v_word->>'english', v_word->>'japanese', v_word->>'pos', v_word->>'example_en', v_word->>'example_ja',
                array(select jsonb_array_elements_text(v_word->'alt_answers')), public.kana_pack_reading(v_word->>'japanese'),
                v_word->>'verb_past', v_word->>'verb_pp', v_word->>'verb_ing', v_word->>'verb_third', v_school)
        returning id into v_id;
        insert into public.school_word_log (school_id, word_id, created_by) values (v_school, v_id, v_me);
        v_made := v_made + 1;
      end if;
    end if;
    if not v_id = any (v_ids) then   -- the same word twice is kept once
      v_ids := v_ids || v_id;
      if cardinality(v_ids) > public.school_pack_setting('pack_words') then raise exception 'too_many_words'; end if;
    end if;
  end loop;

  v_seen := clock_timestamp();
  if v_deck is null then
    insert into public.decks (name, school_id) values (v_name, v_school) returning id into v_deck;
    insert into public.school_pack_info (deck_id, created_by, created_at, updated_by, updated_at) values (v_deck, v_me, v_seen, v_me, v_seen);
  else
    update public.decks d set name = v_name where d.id = v_deck;
    update public.school_pack_info i set updated_by = v_me, updated_at = v_seen where i.deck_id = v_deck;
  end if;

  v_added := array(select x from unnest(v_ids) x where not x = any (v_old));
  v_removed := array(select x from unnest(v_old) x where not x = any (v_ids));
  delete from public.deck_words dw where dw.deck_id = v_deck;
  insert into public.deck_words (deck_id, word_id, position) select v_deck, x, i from unnest(v_ids) with ordinality t(x, i);

  if cardinality(v_old) > 0 and cardinality(v_added) + cardinality(v_removed) > 0 then
    -- Everyone who has the pack, held until the end (a student removing the pack right now waits).
    perform 1 from public.user_decks ud where ud.deck_id = v_deck order by ud.user_id for share;
  end if;

  -- Words that were added: two Lv0 cards, due now, for people who have the pack and are still at the
  -- school (students in a current class, approved teachers). A card they already have stays as it is.
  if cardinality(v_old) > 0 and cardinality(v_added) > 0 then
    insert into public.user_cards (user_id, word_id, direction, level, next_review_at)
    select ud.user_id, w, dirs.d, 0, now()
    from public.user_decks ud
    cross join unnest(v_added) w
    cross join (values ('en2jp'), ('jp2en')) dirs(d)
    where ud.deck_id = v_deck
      and (public.pack_student_now(ud.user_id, v_school)
           or (public.user_is_teacher(ud.user_id) and public.user_school_id(ud.user_id) = v_school))
    order by 1, 2, 3
    on conflict (user_id, word_id, direction) do nothing;
  end if;

  -- Words that were taken out, for everyone who has the pack.
  if cardinality(v_removed) > 0 then
    -- Hold their cards, so an answer being saved right now is counted first.
    perform 1 from public.user_cards uc
    where uc.word_id = any (v_removed)
      and exists (select 1 from public.user_decks ud where ud.deck_id = v_deck and ud.user_id = uc.user_id)
    order by uc.user_id, uc.word_id, uc.direction for update;

    -- A studied word moves to 追加した単語 and keeps its two cards. Studied = either card is above
    -- Lv0, or has an answer since the card was made: a まだ leaves a new card at Lv0, but it is in
    -- answer_log (record_answer gives the answer and the card's updated_at the same time). An answer
    -- from before the student removed and added the pack again doesn't count.
    insert into public.user_words (user_id, word_id)
    select distinct uc.user_id, uc.word_id
    from public.user_cards uc
    join public.user_decks ud on ud.deck_id = v_deck and ud.user_id = uc.user_id
    where uc.word_id = any (v_removed)
      and not exists (select 1 from public.user_decks od join public.deck_words odw on odw.deck_id = od.deck_id
                      where od.user_id = uc.user_id and odw.word_id = uc.word_id)
      and (uc.level > 0
           or exists (select 1 from public.answer_log l
                      where l.user_id = uc.user_id and l.word_id = uc.word_id and l.direction = uc.direction
                        and l.answered_at >= uc.updated_at))
    on conflict (user_id, word_id) do nothing;

    -- The rest was never answered: the cards go. Never one that is also in another of the person's
    -- packs or in 追加した単語 (this pack's list no longer has the word, so any match is another pack).
    delete from public.user_cards uc
    where uc.word_id = any (v_removed)
      and exists (select 1 from public.user_decks ud where ud.deck_id = v_deck and ud.user_id = uc.user_id)
      and not exists (select 1 from public.user_decks od join public.deck_words odw on odw.deck_id = od.deck_id
                      where od.user_id = uc.user_id and odw.word_id = uc.word_id)
      and not exists (select 1 from public.user_words uw where uw.user_id = uc.user_id and uw.word_id = uc.word_id);

    perform public.tidy_school_words(v_school);
  end if;

  return jsonb_build_object('deck_id', v_deck, 'last_seen', v_seen, 'word_count', cardinality(v_ids),
    'new_words', v_made, 'words_left', public.school_words_left(v_school));
end;
$$;

-- Fix a word of my school. The same word stays, so every card keeps its level; it changes in every
-- pack that has it. Doesn't count toward the daily limit.
-- If the new English + Japanese already exists: word_exists, with that word in DETAIL.
create or replace function public.update_school_word(p_word uuid, p_data jsonb)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  v_school uuid := public.require_pack_teacher();
  v_old    public.words;
  v_new    jsonb;
  v_twin   jsonb;
begin
  perform 1 from public.schools s where s.id = v_school for no key update;
  select * into v_old from public.words w where w.id = p_word and w.school_id = v_school for update;
  if v_old.id is null then raise exception 'word_not_found'; end if;
  v_new := public.clean_pack_word(p_data);

  if lower(btrim(v_old.english)) <> lower(v_new->>'english') or btrim(v_old.japanese) <> v_new->>'japanese' then
    select jsonb_build_object('word_id', w.id, 'library', w.school_id is null, 'english', w.english, 'japanese', w.japanese) into v_twin
    from public.words w
    where (w.school_id is null or w.school_id = v_school) and w.id <> v_old.id
      and lower(btrim(w.english)) = lower(v_new->>'english') and btrim(w.japanese) = v_new->>'japanese'
    order by w.school_id nulls last limit 1;
    if v_twin is not null then raise exception 'word_exists' using detail = v_twin::text; end if;
  end if;

  update public.words w
  set english = v_new->>'english', japanese = v_new->>'japanese', pos = v_new->>'pos',
      example_en = v_new->>'example_en', example_ja = v_new->>'example_ja',
      alt_answers = array(select jsonb_array_elements_text(v_new->'alt_answers')),
      verb_past = v_new->>'verb_past', verb_pp = v_new->>'verb_pp', verb_ing = v_new->>'verb_ing', verb_third = v_new->>'verb_third',
      reading = case when v_new->>'japanese' = v_old.japanese then w.reading else public.kana_pack_reading(v_new->>'japanese') end
  where w.id = v_old.id;
  return v_new || jsonb_build_object('word_id', v_old.id, 'library', false);
end;
$$;

-- Delete a pack. Not while a current class has it as 課題 (pack_assigned, the class names in DETAIL).
-- Someone has it in My Deck (or an archived class had it as 課題): it only leaves the school's list
-- (retired) and stays in their My Decks. Nobody has it: it is really deleted, with the words no one
-- needs any more. Returns { retired }.
create or replace function public.delete_school_pack(p_deck uuid)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  v_school  uuid := public.require_pack_teacher();
  v_deck    uuid;
  v_classes jsonb;
  v_retire  boolean;
begin
  perform 1 from public.schools s where s.id = v_school for no key update;
  select d.id into v_deck
  from public.decks d join public.school_pack_info i on i.deck_id = d.id
  where d.id = p_deck and d.school_id = v_school and i.retired_at is null
  for update of d, i;
  if v_deck is null then raise exception 'deck_not_found'; end if;

  select jsonb_agg(c.name order by c.school_year desc, c.name, c.id) into v_classes
  from public.class_assignments a join public.classes c on c.id = a.class_id
  where a.deck_id = v_deck and not c.archived;
  if v_classes is not null then raise exception 'pack_assigned' using detail = v_classes::text; end if;

  v_retire := exists (select 1 from public.user_decks ud where ud.deck_id = v_deck)
           or exists (select 1 from public.class_assignments a where a.deck_id = v_deck);
  if v_retire then
    update public.school_pack_info i set retired_at = now(), updated_by = auth.uid(), updated_at = clock_timestamp() where i.deck_id = v_deck;
  else
    delete from public.decks d where d.id = v_deck and d.school_id = v_school;
    perform public.tidy_school_words(v_school);
  end if;
  return jsonb_build_object('retired', v_retire);
end;
$$;

-- 7. Who may call what ------------------------------------------------------------------------
revoke all on function public.school_pack_setting(text), public.clean_pack_text(text), public.clean_pack_english(text),
  public.kana_pack_reading(text), public.clean_pack_word(jsonb, int), public.require_pack_teacher(),
  public.pack_teacher_name(uuid), public.pack_student_now(uuid, uuid), public.school_words_left(uuid), public.tidy_school_words(uuid),
  public.school_packs(), public.school_pack(uuid), public.save_school_pack(uuid, text, jsonb, timestamptz),
  public.update_school_word(uuid, jsonb), public.delete_school_pack(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.school_packs(), public.school_pack(uuid), public.save_school_pack(uuid, text, jsonb, timestamptz),
  public.update_school_word(uuid, jsonb), public.delete_school_pack(uuid) to authenticated;

notify pgrst, 'reload schema';
commit;

-- Look (read-only): the switched-on schools and what they have.
select s.name,
       (select count(*) from public.decks d where d.school_id = s.id) as packs,
       (select count(*) from public.words w where w.school_id = s.id) as school_words,
       public.school_words_left(s.id) as new_words_left_today
from public.schools s where public.school_packs_on(s.id);
