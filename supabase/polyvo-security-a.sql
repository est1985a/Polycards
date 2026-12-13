-- =====================================================================
-- Polyvo: security hardening, part A (2026-12-12, branch chore/security-hardening)
--
-- Run in the Supabase SQL editor BEFORE deploying the app code of this branch.
-- Safe while the current app is live: it only ADDS functions and a size check,
-- and removes table privileges the app never uses (TRUNCATE, REFERENCES,
-- TRIGGER, MAINTAIN). Safe to run twice.
--
-- After this branch the browser no longer writes user_cards, user_decks or
-- user_words itself; every change goes through these functions:
--   add_pack(p_deck)                        ＋ マイデッキに追加 (word list, drill, course, 課題)
--   remove_pack(p_deck)                     × on a My Deck pack
--   add_word(p_word)                        dictionary pop-up ＋ マイデッキに追加
--   remove_words(p_word default null)       dictionary 外す (one word) / 追加した単語 × (all)
--   restore_mastered_card(p_word, p_dir)    Mastered list 復習に戻す
-- Part B (polyvo-security-b.sql, run after the merge is live) then takes the
-- browser's write access to those three tables away.
--
-- Every function: SECURITY DEFINER (owner postgres, so user_cards_guard_level,
-- which only checks the roles authenticated / anon, lets it through, like
-- record_answer), search_path '', works only on auth.uid()'s own rows, takes no
-- user id, raises not_signed_in when signed out, callable by authenticated only.
-- Nothing here raises a level: new cards start at level 0, restore only lowers.
-- Deleting cards never lowers the peak (user_stats only goes up).
-- Check: supabase/check-security.sql, section "after A".
-- =====================================================================


-- 1. add_pack: adds a pack to My Deck in one transaction (no half-added pack).
-- Creates both directions of every word of the deck at level 0, due now; a card the
-- student already has (from another pack or the dictionary) is kept as it is.
-- → { word_ids: [all of the deck's words], owned_word_ids: [the ones the student
--    already had BEFORE this call] } (for the pack opening's 所持済み cards).
-- Errors: not_signed_in, deck_not_found, deck_empty.
create or replace function public.add_pack(p_deck uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
end $$;


-- 2. remove_pack: removes a pack from My Deck. Cards are deleted only for the pack's
-- words that are NOT in another pack the student still has and NOT added on their
-- own from the dictionary (user_words), the same rule the app used before.
-- A pack that isn't in My Deck: nothing happens at all (no cards deleted, no error).
-- Errors: not_signed_in.
create or replace function public.remove_pack(p_deck uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in'; end if;

  delete from public.user_decks ud
  where ud.user_id = v_me and ud.deck_id = p_deck;
  if not found then return; end if;   -- not my pack: delete nothing

  -- The user_decks row is already gone, so "my other packs" = every pack I still have.
  delete from public.user_cards uc
  where uc.user_id = v_me
    and uc.word_id in (select dw.word_id from public.deck_words dw where dw.deck_id = p_deck)
    and not exists (
      select 1
      from public.user_decks od
      join public.deck_words odw on odw.deck_id = od.deck_id
      where od.user_id = v_me and odw.word_id = uc.word_id
    )
    and not exists (
      select 1 from public.user_words uw
      where uw.user_id = v_me and uw.word_id = uc.word_id
    );
end $$;


-- 3. add_word: adds one word on its own (dictionary pop-up): its two cards at
-- level 0, due now (a card the student already has is kept), and the user_words row.
-- Errors: not_signed_in, word_not_found.
create or replace function public.add_word(p_word uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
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
end $$;


-- 4. remove_words: removes words added on their own: one (p_word) or all of them
-- (null, the 追加した単語 row's ×). Cards are deleted only for words that are not in
-- a pack the student still has. A word that isn't one of my added words: nothing happens.
-- Errors: not_signed_in.
create or replace function public.remove_words(p_word uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me    uuid := auth.uid();
  v_words uuid[];
begin
  if v_me is null then raise exception 'not_signed_in'; end if;

  with gone as (
    delete from public.user_words uw
    where uw.user_id = v_me and (p_word is null or uw.word_id = p_word)
    returning uw.word_id
  )
  select coalesce(array_agg(word_id), '{}') into v_words from gone;
  if cardinality(v_words) = 0 then return; end if;

  delete from public.user_cards uc
  where uc.user_id = v_me
    and uc.word_id = any (v_words)
    and not exists (
      select 1
      from public.user_decks ud
      join public.deck_words dw on dw.deck_id = ud.deck_id
      where ud.user_id = v_me and dw.word_id = uc.word_id
    );
end $$;


-- 5. restore_mastered_card: puts one of my Mastered cards back into reviews
-- (level 1, due now, mastered_at cleared; = restoreUpdate() in src/lib/srs.js).
-- Only a Mastered card (level 8): it is never due, so the gacha review counter
-- doesn't count this change.
-- Errors: not_signed_in, card_not_found (no such Mastered card of mine).
create or replace function public.restore_mastered_card(p_word uuid, p_direction text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'not_signed_in'; end if;

  update public.user_cards uc
  set level = 1, next_review_at = now(), mastered_at = null, updated_at = now()
  where uc.user_id = v_me
    and uc.word_id = p_word
    and uc.direction = p_direction
    and uc.level = 8;
  if not found then raise exception 'card_not_found'; end if;
end $$;


-- Signed-in users only.
revoke execute on function public.add_pack(uuid)                    from public, anon;
revoke execute on function public.remove_pack(uuid)                 from public, anon;
revoke execute on function public.add_word(uuid)                    from public, anon;
revoke execute on function public.remove_words(uuid)                from public, anon;
revoke execute on function public.restore_mastered_card(uuid, text) from public, anon;
grant execute on function public.add_pack(uuid)                    to authenticated;
grant execute on function public.remove_pack(uuid)                 to authenticated;
grant execute on function public.add_word(uuid)                    to authenticated;
grant execute on function public.remove_words(uuid)                to authenticated;
grant execute on function public.restore_mastered_card(uuid, text) to authenticated;


-- 6. Table privileges the browser never needs. TRUNCATE ignores RLS and would empty a
-- table for everyone (PostgREST can't send it today, but it shouldn't be granted).
-- select / insert / update / delete are NOT touched here (part B handles the three
-- study tables). service_role is left alone.
revoke truncate, references, trigger, maintain on all tables in schema public from anon, authenticated;

-- New tables made by postgres (the SQL editor) get nothing for anon / authenticated:
-- each new table needs its own explicit grant (and RLS). The supabase_admin defaults
-- can't be changed from the SQL editor, so they are left as they are.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;


-- 7. user_settings: a hard cap on the raw size, so the row can't be used to store
-- large data. (The existing check measures pg_column_size, which can be the
-- compressed size.) The largest row was 132 bytes on 2026-12-12.
alter table public.user_settings drop constraint if exists user_settings_size_check;
alter table public.user_settings
  add constraint user_settings_size_check check (octet_length(settings::text) <= 4096);


-- Optional look after running (read-only): the five functions and their grants.
-- select p.proname, p.prosecdef, p.proconfig,
--        has_function_privilege('anon', p.oid, 'execute') as anon_can,
--        has_function_privilege('authenticated', p.oid, 'execute') as auth_can
-- from pg_proc p
-- where p.pronamespace = 'public'::regnamespace
--   and p.proname in ('add_pack', 'remove_pack', 'add_word', 'remove_words', 'restore_mastered_card');
