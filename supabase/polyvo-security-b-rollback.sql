-- =====================================================================
-- Polyvo: ROLLBACK of security hardening part B (polyvo-security-b.sql)
--
-- Run only if something breaks after part B. Puts the policies and grants
-- of user_cards, user_decks and user_words back exactly as they were on
-- 2026-12-12 (read from the live database), so the old app's direct writes
-- work again. It does NOT bring back the old `cards` table (nothing uses it),
-- and does not grant TRUNCATE (removed by part A on purpose).
-- The part A functions stay; the new app keeps working either way.
-- Safe to run twice.
-- =====================================================================

begin;

-- user_cards
drop policy if exists "Read own cards" on public.user_cards;
drop policy if exists "Users manage own card progress" on public.user_cards;
create policy "Users manage own card progress" on public.user_cards
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant insert, update, delete on public.user_cards to authenticated;

-- user_decks
drop policy if exists "Read own decks" on public.user_decks;
drop policy if exists "Users manage own decks" on public.user_decks;
drop policy if exists "Users can delete own decks" on public.user_decks;
create policy "Users manage own decks" on public.user_decks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete own decks" on public.user_decks
  for delete to public
  using (auth.uid() = user_id);
grant insert, update, delete on public.user_decks to authenticated;

-- user_words ("Read own single words" was never removed)
drop policy if exists "Add own single words" on public.user_words;
drop policy if exists "Remove own single words" on public.user_words;
create policy "Add own single words" on public.user_words
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Remove own single words" on public.user_words
  for delete to authenticated
  using ((select auth.uid()) = user_id);
grant insert, delete on public.user_words to authenticated;   -- it never had UPDATE

commit;
