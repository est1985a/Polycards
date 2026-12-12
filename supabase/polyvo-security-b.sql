-- =====================================================================
-- Polyvo: security hardening, part B (branch chore/security-hardening)
--
-- Run ONLY after the branch is merged AND the production deploy is live.
-- The old app writes these tables directly and breaks once this has run;
-- students who have the app open may see an error until they reload.
-- Run it at a quiet time. Undo: polyvo-security-b-rollback.sql.
-- Needs polyvo-security-a.sql (the functions the new app uses).
--
-- After this the browser can only READ its own user_cards, user_decks and
-- user_words rows. Every change goes through a SECURITY DEFINER function
-- (record_answer, add_pack, remove_pack, add_word, remove_words,
-- restore_mastered_card), which run as their owner, so these revokes and
-- policies don't affect them. user_cards_guard_level stays as a second layer.
-- Also drops the old per-deck `cards` table (28 test rows from 2026-10-07,
-- nothing points to it, no function or app code uses it).
-- Safe to run twice. Check: supabase/check-security.sql, section "after B".
-- =====================================================================

begin;

-- user_cards: read own rows only.
drop policy if exists "Users manage own card progress" on public.user_cards;
drop policy if exists "Read own cards" on public.user_cards;
create policy "Read own cards" on public.user_cards
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.user_cards from anon, authenticated;

-- user_decks: read own rows only.
drop policy if exists "Users manage own decks" on public.user_decks;
drop policy if exists "Users can delete own decks" on public.user_decks;
drop policy if exists "Read own decks" on public.user_decks;
create policy "Read own decks" on public.user_decks
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.user_decks from anon, authenticated;

-- user_words: keep "Read own single words", drop the write policies.
drop policy if exists "Add own single words" on public.user_words;
drop policy if exists "Remove own single words" on public.user_words;
revoke insert, update, delete on public.user_words from anon, authenticated;

-- The old per-deck table.
drop table if exists public.cards;

commit;


-- Optional look after running (read-only): only SELECT policies and SELECT grants left.
-- select tablename, policyname, cmd from pg_policies
-- where schemaname = 'public' and tablename in ('user_cards', 'user_decks', 'user_words');
-- select table_name, grantee, string_agg(privilege_type, ', ') from information_schema.table_privileges
-- where table_schema = 'public' and table_name in ('user_cards', 'user_decks', 'user_words')
--   and grantee in ('anon', 'authenticated') group by 1, 2;
