-- =====================================================================
-- Polyvo: take back school packs, phase 2 (polyvo-school-packs-2.sql) (2026-12-28)
--
-- Only if something is wrong. Take the app code back first (or teachers see "couldn't save").
-- It removes the functions of phase 2 and nothing else: phase 2 made no table and changed no
-- existing function, so everything is exactly as after phase 1.
--
-- Packs and words teachers already made are NOT deleted. Students who have such a pack keep it, and
-- it still works; teachers just can't open or change it until phase 2 is run again.
-- One transaction, safe to run twice.
-- =====================================================================

begin;
set local lock_timeout = '5s';

drop function if exists public.delete_school_pack(uuid);
drop function if exists public.update_school_word(uuid, jsonb);
drop function if exists public.save_school_pack(uuid, text, jsonb, timestamptz);
drop function if exists public.school_pack(uuid);
drop function if exists public.school_packs();
drop function if exists public.tidy_school_words(uuid);
drop function if exists public.school_words_left(uuid);
drop function if exists public.pack_student_now(uuid, uuid);
drop function if exists public.pack_teacher_name(uuid);
drop function if exists public.require_pack_teacher();
drop function if exists public.clean_pack_word(jsonb, int);
drop function if exists public.kana_pack_reading(text);
drop function if exists public.clean_pack_english(text);
drop function if exists public.clean_pack_text(text);
drop function if exists public.school_pack_setting(text);

notify pgrst, 'reload schema';
commit;

-- Look (read-only): 0 functions left, and the packs and words teachers made so far.
select (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace
          and p.proname in ('delete_school_pack', 'update_school_word', 'save_school_pack', 'school_pack', 'school_packs')) as phase2_functions_left,
       (select count(*) from public.decks where school_id is not null) as school_packs_kept,
       (select count(*) from public.words where school_id is not null) as school_words_kept;
