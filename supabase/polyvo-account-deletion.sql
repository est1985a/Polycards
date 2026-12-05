-- =====================================================================
-- Polyvo: account deletion (2026-12-05, branch feature/account-deletion)
-- Run in the Supabase SQL editor BEFORE deploying the Edge Function `delete-account` and before
-- merging the app code. Safe to run twice. Then run check-account-deletion.sql (every row PASS).
--
-- Why: Google Play needs an in-app way to delete an account, and the privacy policy says students
-- can delete their own account in Settings. The Edge Function (supabase/functions/delete-account)
-- does the deletion with the service role; this file holds the database side.
--
-- How a deletion works:
--   1. account_deletion_prepare(user)  (service role only): refuses teachers and admins
--      (teacher_account), returns the user's card report screenshot paths and whether they are in a
--      class. Changes nothing.
--   2. The Edge Function deletes the auth user (hard delete). Every per-user table has
--      ON DELETE CASCADE to auth.users, so the data goes with it.
--      Just before the user row goes, the trigger auth_users_roster_reset puts the teacher-entered
--      roster rows the student had claimed back to "not signed in yet" (same transaction):
--        * a roster row (kind 'roster'): claimed_by = null, claimed_at = null  (未ログイン again)
--        * an accepted invite (kind 'invite'): invite_status = 'pending', a fresh expires_at
--          (invite_days() from now), claimed_by / claimed_at / declined_at = null. That is the
--          state resend_class_invite makes, so every check constraint stays valid. It writes no
--          class_invite_log row (it never uses up the school's daily invite limit).
--      Signing in again with the same email: a roster row joins the class automatically
--      (claim_my_roster), an invite shows the normal 参加しますか？ pop-up. A new account.
--      The trigger also runs when an account is deleted by hand in Authentication → Users.
--      It can never stop a delete: any error becomes a warning.
--   3. The Edge Function removes the screenshot files (Storage API: storage.objects rows can't be
--      deleted with SQL) and writes one account_deletions row with account_deletion_log().
--
-- Teachers and admins are never deleted in the app: account_deletion_prepare refuses anyone in
-- public.teachers, public.platform_admins or with a PENDING or APPROVED school_teachers row
-- (declined / cancelled / removed ones may delete their own account). Andre deletes teacher
-- accounts by hand (snippet at the bottom).
--
-- account_deletions keeps NO user id, email or name: only that a deletion happened.
-- =====================================================================


-- 1. The log -----------------------------------------------------------------
create table if not exists public.account_deletions (
  id                   uuid primary key default gen_random_uuid(),
  deleted_at           timestamptz not null default now(),
  was_student_in_class boolean not null,
  source               text not null check (source in ('app', 'admin'))
);
alter table public.account_deletions enable row level security;
revoke all on public.account_deletions from public, anon, authenticated;


-- 2. The roster reset (internal: no grants) -------------------------------------
create or replace function public.account_roster_reset(p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.class_roster_entries
     set claimed_by = null, claimed_at = null
   where claimed_by = p_user and kind = 'roster';

  update public.class_roster_entries
     set invite_status = 'pending', expires_at = now() + make_interval(days => public.invite_days()),
         claimed_by = null, claimed_at = null, declined_at = null
   where claimed_by = p_user and kind = 'invite' and invite_status = 'accepted';
end;
$$;
revoke execute on function public.account_roster_reset(uuid) from public, anon, authenticated;

-- The trigger function: runs as its owner (the auth service deletes users as supabase_auth_admin,
-- which can't touch public tables). Never blocks the delete.
create or replace function public.auth_user_roster_reset()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  begin
    perform public.account_roster_reset(old.id);
  exception when others then
    raise warning 'account_roster_reset failed: %', sqlerrm;
  end;
  return old;
end;
$$;
revoke execute on function public.auth_user_roster_reset() from public, anon, authenticated;

-- The trigger itself. If the SQL editor isn't allowed to add a trigger to auth.users, the rest of
-- this file still runs and a WARNING says so: then the reset has to move into
-- account_deletion_prepare (tell Claude).
do $$
begin
  drop trigger if exists auth_users_roster_reset on auth.users;
  create trigger auth_users_roster_reset
    before delete on auth.users
    for each row execute function public.auth_user_roster_reset();
exception when insufficient_privilege then
  raise warning 'Could not create the trigger on auth.users (no permission). Tell Claude: the roster reset must move into account_deletion_prepare.';
end;
$$;


-- 3. Before deleting (service role only) -------------------------------------------
-- → { screenshots: [paths], in_class: bool }. Raises teacher_account for teachers and admins.
create or replace function public.account_deletion_prepare(p_user uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_user is null then raise exception 'bad_user'; end if;
  if exists (select 1 from public.teachers t where t.user_id = p_user)
     or exists (select 1 from public.platform_admins a where a.user_id = p_user)
     or exists (select 1 from public.school_teachers st
                 where st.user_id = p_user and st.status in ('pending', 'approved')) then
    raise exception 'teacher_account';
  end if;
  return jsonb_build_object(
    'screenshots', coalesce((select jsonb_agg(r.screenshot_path order by r.created_at)
                               from public.card_reports r
                              where r.user_id = p_user and r.screenshot_path is not null), '[]'::jsonb),
    'in_class', exists (select 1 from public.class_members m where m.student_id = p_user));
end;
$$;
revoke execute on function public.account_deletion_prepare(uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_prepare(uuid) to service_role;


-- 4. After deleting (service role only): one log row ----------------------------------
create or replace function public.account_deletion_log(p_was_student_in_class boolean, p_source text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_source is null or p_source not in ('app', 'admin') then raise exception 'bad_source'; end if;
  insert into public.account_deletions (was_student_in_class, source)
  values (coalesce(p_was_student_in_class, false), p_source);
end;
$$;
revoke execute on function public.account_deletion_log(boolean, text) from public, anon, authenticated;
grant execute on function public.account_deletion_log(boolean, text) to service_role;


-- =====================================================================
-- Snippets (run one at a time; replace the email)
--
-- A. Delete an account by hand (a teacher who asked, or someone who can't sign in):
--    1) Look first (in_class, screenshot paths). For a teacher, prepare refuses on purpose: skip
--       to 2) once you have dealt with their classes / school.
--      select public.account_deletion_prepare(u.id) from auth.users u
--       where lower(u.email) = lower('SOMEONE@example.com');
--    2) Authentication → Users → the user → Delete user. (The trigger resets their roster rows.)
--    3) Storage → report-screenshots → delete the folder named after their user id (if any).
--    4) Log it (true if they were in a class):
--      select public.account_deletion_log(true, 'admin');
--
-- B. Deletions so far:
--      select source, was_student_in_class, count(*), max(deleted_at)
--        from public.account_deletions group by 1, 2 order by 1, 2;
-- =====================================================================
