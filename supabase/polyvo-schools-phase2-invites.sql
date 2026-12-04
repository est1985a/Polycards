-- =====================================================================
-- Polyvo: Schools Phase 2 — invite students by email (2026-12-04, branch feature/schools-phase2-invites)
--
-- Run AFTER polyvo-schools-phase1.sql (and polycards-roster-prefill.sql). Safe to run twice.
-- Can be run BEFORE the app code: add_roster_entries() still answers with the same array, the old
-- statuses keep their meaning, and only rows that used to be refused (outside_school_domain) now
-- come back as 'invited'. Then run supabase/check-invites.sql (every row PASS, all rolled back).
--
-- What changes:
--   - A teacher at ANY school can add students by email (名簿を貼り付け). Per row:
--       * an email whose domain is exactly a verified domain of the class's school = a roster row
--         (kind 'roster'): exactly as before (joins at once, or at sign-in through claim_my_roster());
--       * any other email = an invite (kind 'invite'): nothing joins until the student signs in
--         with that exact Google address and taps 参加する (accept_class_invite()). No email is sent.
--   - Before a student accepts, the teacher learns nothing about the account behind an invite
--     email (roster_account_for() is never called for an invite row).
--   - An invite lasts invite_days() (30) days. Expired = pending and expires_at < now() (worked
--     out, never stored).
--   - At most invite_daily_limit() (100) invites per school per Japan day: a new invite, a re-invite
--     by paste, 再送, and changing the address of a pending invite all count (class_invite_log);
--     cancelling never gives a slot back; roster rows never count.
--   - A paste never re-invites a student who declined (status 'declined'); only 再送 does.
--   - Every time an invite is (re)issued, created_by = the teacher who did it, so the student's
--     pop-up names the teacher who invited most recently.
--   - Lock order everywhere: the school row, then the class row (lock_class_school()), both
--     FOR NO KEY UPDATE so a class_members insert (its foreign key) is never blocked by a paste.
--
-- Tables: class_roster_entries gets kind / invite_status / expires_at / declined_at /
-- cancelled_at (every existing row becomes 'roster': on 2026-12-04 all 57 were on their school's
-- domain); new class_invite_log (RLS on, no policies, no grants).
-- Changed (rebuilt from the live definitions of 2026-12-04): add_roster_entries,
-- update_roster_entry, remove_roster_entry (an invite row is cancelled, not deleted),
-- class_roster_pending and teacher_roster_pending_counts (roster rows only), claim_my_roster
-- (roster rows on a still-verified domain only; never an invite).
-- New RPCs (signed-in users): teacher class_invites, class_invite_quota, cancel_class_invite,
-- resend_class_invite; student my_class_invites, accept_class_invite, decline_class_invite.
-- New error codes: invite_not_found, invite_expired, invite_limit.
-- =====================================================================


-- 1. Table changes -------------------------------------------------------
alter table public.class_roster_entries
  add column if not exists kind text not null default 'roster',
  add column if not exists invite_status text,
  add column if not exists expires_at timestamptz,
  add column if not exists declined_at timestamptz,
  add column if not exists cancelled_at timestamptz;

alter table public.class_roster_entries drop constraint if exists class_roster_entries_kind_check;
alter table public.class_roster_entries add constraint class_roster_entries_kind_check
  check (kind in ('roster', 'invite'));
alter table public.class_roster_entries drop constraint if exists class_roster_entries_invite_status_check;
alter table public.class_roster_entries add constraint class_roster_entries_invite_status_check
  check (invite_status is null or invite_status in ('pending', 'accepted', 'declined', 'cancelled'));
-- A roster row has no invite fields; an invite row always has a status and an end date.
alter table public.class_roster_entries drop constraint if exists class_roster_entries_kind_fields_check;
alter table public.class_roster_entries add constraint class_roster_entries_kind_fields_check
  check ((kind = 'roster' and invite_status is null and expires_at is null and declined_at is null and cancelled_at is null)
      or (kind = 'invite' and invite_status is not null and expires_at is not null));
-- An invite is claimed exactly when it was accepted.
alter table public.class_roster_entries drop constraint if exists class_roster_entries_invite_claim_check;
alter table public.class_roster_entries add constraint class_roster_entries_invite_claim_check
  check (kind = 'roster' or ((invite_status = 'accepted') = (claimed_at is not null)));

create index if not exists class_roster_entries_pending_invite_idx
  on public.class_roster_entries (email) where kind = 'invite' and invite_status = 'pending';

-- One row per invite issued (new, re-invite, 再送, address change). Only the functions use it.
create table if not exists public.class_invite_log (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  class_id   uuid references public.classes(id) on delete set null,
  entry_id   uuid references public.class_roster_entries(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists class_invite_log_school_idx on public.class_invite_log (school_id, created_at);
alter table public.class_invite_log enable row level security;
revoke all on public.class_invite_log from public, anon, authenticated;

do $$
declare v_n int;
begin
  select count(*) into v_n from public.class_roster_entries e join public.classes c on c.id = e.class_id
  where e.kind = 'roster' and not exists (select 1 from public.school_domains d
                                          where d.school_id = c.school_id and d.domain = public.email_domain(e.email));
  if v_n > 0 then
    raise notice '% roster row(s) are not on a verified domain of their school (they stay roster rows, but claim_my_roster() will not use them)', v_n;
  end if;
end $$;


-- 2. Internal helpers (no grants) -----------------------------------------
-- The daily invite limit per school: the only place the number lives.
create or replace function public.invite_daily_limit()
returns int language sql immutable set search_path = '' as $$ select 100 $$;

-- How long an invite lasts.
create or replace function public.invite_days()
returns int language sql immutable set search_path = '' as $$ select 30 $$;

-- Midnight today, Japan time (the daily limit resets then).
create or replace function public.jst_day_start()
returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('day', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
$$;

-- Invites this school issued today (Japan time).
create or replace function public.invites_used_today(p_school uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.class_invite_log l
  where l.school_id = p_school and l.created_at >= public.jst_day_start()
$$;

-- 'roster' only when the email's domain is exactly a verified domain of the class's school.
create or replace function public.roster_kind_for(p_class uuid, p_email text)
returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.school_domains d join public.classes c on c.school_id = d.school_id
                           where c.id = p_class and d.domain = public.email_domain(p_email))
              then 'roster' else 'invite' end
$$;

-- What the teacher sees: pending | expired | declined | accepted | cancelled.
create or replace function public.invite_view_status(p_status text, p_expires timestamptz)
returns text language sql stable set search_path = '' as $$
  select case when p_status = 'pending' and p_expires < now() then 'expired' else p_status end
$$;

-- Locks the class's school row, then the class row (always in this order), and returns the school.
-- FOR NO KEY UPDATE: two pastes / re-sends at one school wait for each other, but a class_members
-- insert (which only takes a key-share lock through its foreign key) is never blocked.
create or replace function public.lock_class_school(p_class uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_school uuid;
begin
  select c.school_id into v_school from public.classes c where c.id = p_class;
  perform 1 from public.schools s where s.id = v_school for no key update;
  perform 1 from public.classes c where c.id = p_class for no key update;
  return v_school;
end;
$$;

-- Raises invite_limit when p_new more invites would go over today's limit.
create or replace function public.check_invite_limit(p_school uuid, p_new int)
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_new > 0 and public.invites_used_today(p_school) + p_new > public.invite_daily_limit() then
    raise exception 'invite_limit';
  end if;
end;
$$;

create or replace function public.log_invite(p_school uuid, p_class uuid, p_entry uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.class_invite_log (school_id, class_id, entry_id, created_by)
  values (p_school, p_class, p_entry, auth.uid())
$$;

revoke execute on function public.invite_daily_limit() from public, anon, authenticated;
revoke execute on function public.invite_days() from public, anon, authenticated;
revoke execute on function public.jst_day_start() from public, anon, authenticated;
revoke execute on function public.invites_used_today(uuid) from public, anon, authenticated;
revoke execute on function public.roster_kind_for(uuid, text) from public, anon, authenticated;
revoke execute on function public.invite_view_status(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.lock_class_school(uuid) from public, anon, authenticated;
revoke execute on function public.check_invite_limit(uuid, int) from public, anon, authenticated;
revoke execute on function public.log_invite(uuid, uuid, uuid) from public, anon, authenticated;


-- 3. add_roster_entries (rebuilt from the live definition) -------------------
-- Same answer as before: [{ row, email, status, reason }] in paste order. Statuses:
--   roster rows (verified domain): added_member | added_pending | updated | already_member | error
--   invite rows (any other domain): invited (new, or a cancelled / expired / removed one again;
--     counts) | updated (a pending invite: name / number only) | already_member (this class has an
--     accepted / claimed row for the email and that account is still a member) | declined (the
--     student declined: nothing changes; only 再送 re-invites) | error
-- Errors per row: bad_email, bad_name, bad_number, duplicate_email, already_claimed. Whole call:
-- class_archived, bad_rows, no_rows, too_many_rows, invite_limit (a real paste that would go over
-- today's limit: nothing is saved). p_dry_run: the same answers, nothing written, nothing counted.
create or replace function public.add_roster_entries(p_class_id uuid, p_rows jsonb, p_dry_run boolean default false)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_row     jsonb;
  v_i       int := 0;
  v_plan    jsonb := '[]'::jsonb;
  v_p       jsonb;
  v_out     jsonb := '[]'::jsonb;
  v_dupes   text[];
  v_email   text;
  v_name    text;
  v_raw     text;
  v_num     int;
  v_entry   public.class_roster_entries;
  v_account uuid;
  v_status  text;
  v_reason  text;
  v_act     text;
  v_school  uuid;
  v_new     int := 0;
  v_id      uuid;
begin
  perform public.require_class_teacher(p_class_id);
  if (select c.archived from public.classes c where c.id = p_class_id) then raise exception 'class_archived'; end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then raise exception 'bad_rows'; end if;
  if jsonb_array_length(p_rows) = 0 then raise exception 'no_rows'; end if;
  if jsonb_array_length(p_rows) > 200 then raise exception 'too_many_rows'; end if;
  -- One paste / re-send at a time per school (the daily count can't race), then the class.
  v_school := public.lock_class_school(p_class_id);

  -- Emails that appear more than once in this paste: every copy is an error.
  select coalesce(array_agg(d.e), '{}') into v_dupes
  from (select lower(btrim(normalize(coalesce(r->>'email', ''), NFKC))) as e
        from jsonb_array_elements(p_rows) r
        where jsonb_typeof(r) = 'object'
        group by 1 having count(*) > 1) d;

  -- Pass 1: decide every row (nothing written).
  for v_row in select r from jsonb_array_elements(p_rows) r loop
    v_i := v_i + 1; v_status := null; v_reason := null; v_email := null; v_act := 'none';
    v_account := null; v_entry := null; v_name := null; v_num := null;

    begin
      if jsonb_typeof(v_row) <> 'object' then raise exception 'bad_rows'; end if;
      v_email := public.clean_roster_email(v_row->>'email');
      v_name  := public.clean_real_name(v_row->>'real_name');
      v_raw   := nullif(btrim(normalize(coalesce(v_row->>'student_number', ''), NFKC)), '');
      if v_raw is not null and v_raw !~ '^[0-9]{1,2}$' then raise exception 'bad_number'; end if;
      v_num   := public.check_student_number(v_raw::int);
      if v_email = any(v_dupes) then raise exception 'duplicate_email'; end if;
    exception when others then
      v_status := 'error';
      v_reason := coalesce((select c from unnest(array['bad_email', 'bad_name', 'bad_number', 'duplicate_email']) c
                            where position(c in sqlerrm) > 0 limit 1), 'bad_rows');
    end;

    if v_status is null then
      select * into v_entry from public.class_roster_entries e where e.class_id = p_class_id and e.email = v_email;

      if v_entry.id is not null and v_entry.kind = 'invite' and v_entry.invite_status = 'declined' then
        v_status := 'declined';          -- the student said no: only 再送 asks again

      elsif public.roster_kind_for(p_class_id, v_email) = 'roster' then
        -- Verified domain: exactly as before.
        v_account := public.roster_account_for(v_email);
        if v_account is not null and exists (select 1 from public.class_members m
                                             where m.class_id = p_class_id and m.student_id = v_account) then
          v_status := 'already_member';
          if v_entry.id is not null and v_entry.claimed_at is null then v_act := 'claim_entry'; end if;
        elsif v_account is not null then
          v_status := 'added_member'; v_act := 'add_member';
        elsif v_entry.id is not null and v_entry.claimed_at is not null then
          v_status := 'error'; v_reason := 'already_claimed';
        elsif v_entry.id is not null then
          v_status := 'updated'; v_act := 'update_roster';
        else
          v_status := 'added_pending'; v_act := 'insert_roster';
        end if;

      else
        -- Invite: never look up an account (the teacher must learn nothing before acceptance).
        if v_entry.id is not null and v_entry.claimed_at is not null
           and exists (select 1 from public.class_members m
                       where m.class_id = p_class_id and m.student_id = v_entry.claimed_by) then
          v_status := 'already_member';
        elsif v_entry.id is not null and v_entry.kind = 'invite' and v_entry.invite_status = 'pending'
              and v_entry.expires_at >= now() then
          v_status := 'updated'; v_act := 'update_invite';
        elsif v_entry.id is not null then
          v_status := 'invited'; v_act := 'reinvite'; v_new := v_new + 1;
        else
          v_status := 'invited'; v_act := 'invite_new'; v_new := v_new + 1;
        end if;
      end if;
    end if;

    v_plan := v_plan || jsonb_build_object('row', v_i, 'email', v_email, 'status', v_status, 'reason', v_reason,
                                           'act', v_act, 'entry', v_entry.id, 'account', v_account,
                                           'name', v_name, 'num', v_num);
    v_out := v_out || jsonb_build_object('row', v_i, 'email', v_email, 'status', v_status, 'reason', v_reason);
  end loop;

  if p_dry_run then return v_out; end if;

  -- The whole paste or nothing: over today's limit → refused before anything is written.
  perform public.check_invite_limit(v_school, v_new);

  -- Pass 2: write.
  for v_p in select p from jsonb_array_elements(v_plan) p loop
    v_act := v_p->>'act';
    v_id := (v_p->>'entry')::uuid;
    v_email := v_p->>'email';
    v_name := v_p->>'name';
    v_num := (v_p->>'num')::int;
    v_account := (v_p->>'account')::uuid;

    if v_act = 'claim_entry' then
      update public.class_roster_entries
         set kind = 'roster', invite_status = null, expires_at = null, declined_at = null, cancelled_at = null,
             claimed_by = v_account, claimed_at = now()
       where id = v_id;

    elsif v_act = 'add_member' then
      insert into public.class_members (class_id, student_id, real_name, student_number)
      values (p_class_id, v_account, v_name, v_num);
      insert into public.class_roster_entries (class_id, email, real_name, student_number, created_by, claimed_by, claimed_at)
      values (p_class_id, v_email, v_name, v_num, auth.uid(), v_account, now())
      on conflict (class_id, email) do update
        set real_name = excluded.real_name, student_number = excluded.student_number,
            claimed_by = excluded.claimed_by, claimed_at = excluded.claimed_at,
            kind = 'roster', invite_status = null, expires_at = null, declined_at = null, cancelled_at = null;

    elsif v_act = 'update_roster' then
      update public.class_roster_entries
         set real_name = v_name, student_number = v_num,
             kind = 'roster', invite_status = null, expires_at = null, declined_at = null, cancelled_at = null
       where id = v_id;

    elsif v_act = 'insert_roster' then
      insert into public.class_roster_entries (class_id, email, real_name, student_number, created_by)
      values (p_class_id, v_email, v_name, v_num, auth.uid());

    elsif v_act = 'update_invite' then
      update public.class_roster_entries set real_name = v_name, student_number = v_num where id = v_id;

    elsif v_act = 'reinvite' then
      update public.class_roster_entries
         set kind = 'invite', invite_status = 'pending', expires_at = now() + make_interval(days => public.invite_days()),
             declined_at = null, cancelled_at = null, claimed_by = null, claimed_at = null,
             real_name = v_name, student_number = v_num, created_by = auth.uid()
       where id = v_id;
      perform public.log_invite(v_school, p_class_id, v_id);

    elsif v_act = 'invite_new' then
      insert into public.class_roster_entries (class_id, email, real_name, student_number, created_by,
                                               kind, invite_status, expires_at)
      values (p_class_id, v_email, v_name, v_num, auth.uid(),
              'invite', 'pending', now() + make_interval(days => public.invite_days()))
      returning id into v_id;
      perform public.log_invite(v_school, p_class_id, v_id);
    end if;
  end loop;

  return v_out;
end;
$$;
revoke execute on function public.add_roster_entries(uuid, jsonb, boolean) from public, anon;
grant execute on function public.add_roster_entries(uuid, jsonb, boolean) to authenticated;


-- 4. update_roster_entry (rebuilt from the live definition) -----------------
-- Open rows only: an unclaimed roster row, or a pending invite (expired included). The kind is
-- decided again from the new address. It counts toward the daily limit when the row becomes an
-- invite, or when a pending invite's address changes (a new invite: 30 days from now, and the
-- pop-up names this teacher).
create or replace function public.update_roster_entry(p_entry_id uuid, p_real_name text, p_student_number integer, p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_class  uuid;
  v_school uuid;
  v_e      public.class_roster_entries;
  v_email  text;
  v_name   text;
  v_num    int;
  v_kind   text;
  v_counts boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  select e.class_id into v_class from public.class_roster_entries e where e.id = p_entry_id;
  if v_class is null then raise exception 'roster_entry_not_found'; end if;
  perform public.require_class_teacher(v_class);
  v_school := public.lock_class_school(v_class);
  select * into v_e from public.class_roster_entries e where e.id = p_entry_id for update;
  -- A claimed / accepted / declined / cancelled row can't be changed: same answer whatever the new email is
  if v_e.id is null or not ((v_e.kind = 'roster' and v_e.claimed_at is null)
                            or (v_e.kind = 'invite' and v_e.invite_status = 'pending')) then
    raise exception 'roster_entry_not_found';
  end if;
  v_email := public.clean_roster_email(p_email);
  v_name  := public.clean_real_name(p_real_name);
  v_num   := public.check_student_number(p_student_number);
  v_kind  := public.roster_kind_for(v_class, v_email);
  v_counts := v_kind = 'invite' and (v_e.kind = 'roster' or v_email <> v_e.email);
  if v_counts then perform public.check_invite_limit(v_school, 1); end if;
  begin
    update public.class_roster_entries
       set real_name = v_name, student_number = v_num, email = v_email, kind = v_kind,
           invite_status = case when v_kind = 'invite' then 'pending' end,
           expires_at = case when v_kind <> 'invite' then null
                             when v_counts then now() + make_interval(days => public.invite_days())
                             else v_e.expires_at end,
           declined_at = null, cancelled_at = null,
           created_by = case when v_counts then auth.uid() else created_by end
     where id = p_entry_id;
  exception when unique_violation then raise exception 'roster_email_taken';
  end;
  if v_counts then perform public.log_invite(v_school, v_class, p_entry_id); end if;
end;
$$;
revoke execute on function public.update_roster_entry(uuid, text, integer, text) from public, anon;
grant execute on function public.update_roster_entry(uuid, text, integer, text) to authenticated;


-- 5. remove_roster_entry (rebuilt): a roster row is deleted as before; an invite row is cancelled
--    (soft delete, so the daily count stays right). An accepted invite → roster_entry_not_found.
create or replace function public.remove_roster_entry(p_entry_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_class uuid; v_kind text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  select e.class_id, e.kind into v_class, v_kind from public.class_roster_entries e where e.id = p_entry_id;
  if v_class is null then raise exception 'roster_entry_not_found'; end if;
  perform public.require_class_teacher(v_class);
  if v_kind = 'invite' then
    update public.class_roster_entries set invite_status = 'cancelled', cancelled_at = now()
     where id = p_entry_id and invite_status in ('pending', 'declined');
  else
    delete from public.class_roster_entries where id = p_entry_id and kind = 'roster' and claimed_at is null;
  end if;
  if not found then raise exception 'roster_entry_not_found'; end if;
end;
$$;
revoke execute on function public.remove_roster_entry(uuid) from public, anon;
grant execute on function public.remove_roster_entry(uuid) to authenticated;


-- 6. 未ログイン (roster rows only; rebuilt) -------------------------------------
create or replace function public.class_roster_pending(p_class_id uuid)
returns table (id uuid, email text, real_name text, student_number integer, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_class_teacher(p_class_id);
  return query
    select e.id, e.email, e.real_name, e.student_number, e.created_at
    from public.class_roster_entries e
    where e.class_id = p_class_id and e.kind = 'roster' and e.claimed_at is null
    order by e.student_number nulls last, e.real_name;
end;
$$;
revoke execute on function public.class_roster_pending(uuid) from public, anon;
grant execute on function public.class_roster_pending(uuid) to authenticated;

create or replace function public.teacher_roster_pending_counts()
returns table (class_id uuid, pending integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  return query
    select e.class_id, count(*)::int
    from public.class_roster_entries e
    join public.class_teachers ct on ct.class_id = e.class_id and ct.teacher_id = auth.uid()
    join public.classes c on c.id = e.class_id and c.school_id = public.my_school_id()
    where e.kind = 'roster' and e.claimed_at is null
    group by e.class_id;
end;
$$;
revoke execute on function public.teacher_roster_pending_counts() from public, anon;
grant execute on function public.teacher_roster_pending_counts() to authenticated;


-- 7. claim_my_roster (rebuilt): roster rows only, and only while their domain is still a verified
--    domain of the class's school. Never an invite.
create or replace function public.claim_my_roster()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text;
  v_e     record;
  v_n     int;
  v_out   jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  v_email := public.my_roster_email();
  if v_email is null then return v_out; end if;

  for v_e in
    select e.id, e.class_id, e.real_name, e.student_number, c.name
    from public.class_roster_entries e join public.classes c on c.id = e.class_id
    where e.email = v_email and e.kind = 'roster' and e.claimed_at is null and not c.archived
      and exists (select 1 from public.school_domains d
                  where d.school_id = c.school_id and d.domain = public.email_domain(e.email))
    order by e.created_at
    for update of e
  loop
    -- Left this class before: never put back automatically. Marked claimed, so the teacher sees
    -- them under ぬけた生徒 instead of 未ログイン.
    if exists (select 1 from public.class_leaves l where l.class_id = v_e.class_id and l.student_id = auth.uid()) then
      update public.class_roster_entries set claimed_by = auth.uid(), claimed_at = now() where id = v_e.id;
      continue;
    end if;
    insert into public.class_members (class_id, student_id, real_name, student_number)
    values (v_e.class_id, auth.uid(), v_e.real_name, v_e.student_number)
    on conflict (class_id, student_id) do nothing;
    get diagnostics v_n = row_count;
    update public.class_roster_entries set claimed_by = auth.uid(), claimed_at = now() where id = v_e.id;
    if v_n > 0 then
      v_out := v_out || jsonb_build_object('id', v_e.class_id, 'name', v_e.name, 'needs_nickname', true);
    end if;
  end loop;

  -- Roster classes (claimed now or earlier, added by a teacher's paste, or an accepted invite)
  -- still without a nickname.
  v_out := v_out || coalesce((
    select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'needs_nickname', true) order by m.joined_at)
    from public.class_members m join public.classes c on c.id = m.class_id
    where m.student_id = auth.uid() and m.nickname is null and not c.archived
      and exists (select 1 from public.class_roster_entries e where e.class_id = m.class_id and e.claimed_by = auth.uid())
      and not v_out @> jsonb_build_array(jsonb_build_object('id', c.id))), '[]'::jsonb);
  return v_out;
end;
$$;
revoke execute on function public.claim_my_roster() from public, anon;
grant execute on function public.claim_my_roster() to authenticated;


-- 8. Teacher: the class's invites, today's count, cancel, re-send ---------------
-- Every invite of the class except cancelled ones. status: pending | expired | declined | accepted.
create or replace function public.class_invites(p_class_id uuid)
returns table (id uuid, email text, real_name text, student_number integer, status text,
               expires_at timestamptz, created_at timestamptz, declined_at timestamptz, claimed_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_class_teacher(p_class_id);
  return query
    select e.id, e.email, e.real_name, e.student_number, public.invite_view_status(e.invite_status, e.expires_at),
           e.expires_at, e.created_at, e.declined_at, e.claimed_at
    from public.class_roster_entries e
    where e.class_id = p_class_id and e.kind = 'invite' and e.invite_status <> 'cancelled'
    order by e.student_number nulls last, e.real_name;
end;
$$;
revoke execute on function public.class_invites(uuid) from public, anon;
grant execute on function public.class_invites(uuid) to authenticated;

-- Today's invites for the class's school: { limit, used, left }.
create or replace function public.class_invite_quota(p_class_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_school uuid; v_used int;
begin
  perform public.require_class_teacher(p_class_id);
  select c.school_id into v_school from public.classes c where c.id = p_class_id;
  v_used := public.invites_used_today(v_school);
  return jsonb_build_object('limit', public.invite_daily_limit(), 'used', v_used,
                            'left', greatest(public.invite_daily_limit() - v_used, 0));
end;
$$;
revoke execute on function public.class_invite_quota(uuid) from public, anon;
grant execute on function public.class_invite_quota(uuid) to authenticated;

-- 取り消す: a pending (expired included) or declined invite → cancelled. Never frees a slot.
create or replace function public.cancel_class_invite(p_entry_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_class uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  select e.class_id into v_class from public.class_roster_entries e where e.id = p_entry_id and e.kind = 'invite';
  if v_class is null then raise exception 'invite_not_found'; end if;
  perform public.require_class_teacher(v_class);
  update public.class_roster_entries set invite_status = 'cancelled', cancelled_at = now()
   where id = p_entry_id and kind = 'invite' and invite_status in ('pending', 'declined');
  if not found then raise exception 'invite_not_found'; end if;
end;
$$;
revoke execute on function public.cancel_class_invite(uuid) from public, anon;
grant execute on function public.cancel_class_invite(uuid) to authenticated;

-- 再送: a declined or expired invite → pending again for 30 days, named after this teacher. Counts.
create or replace function public.resend_class_invite(p_entry_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_class uuid; v_school uuid; v_e public.class_roster_entries;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not public.is_teacher() then raise exception 'not_teacher'; end if;
  select e.class_id into v_class from public.class_roster_entries e where e.id = p_entry_id and e.kind = 'invite';
  if v_class is null then raise exception 'invite_not_found'; end if;
  perform public.require_class_teacher(v_class);
  if (select c.archived from public.classes c where c.id = v_class) then raise exception 'class_archived'; end if;
  v_school := public.lock_class_school(v_class);
  select * into v_e from public.class_roster_entries e where e.id = p_entry_id for update;
  if not (v_e.invite_status = 'declined' or (v_e.invite_status = 'pending' and v_e.expires_at < now())) then
    raise exception 'invite_not_found';
  end if;
  perform public.check_invite_limit(v_school, 1);
  update public.class_roster_entries
     set invite_status = 'pending', expires_at = now() + make_interval(days => public.invite_days()),
         declined_at = null, created_by = auth.uid()
   where id = p_entry_id;
  perform public.log_invite(v_school, v_class, p_entry_id);
end;
$$;
revoke execute on function public.resend_class_invite(uuid) from public, anon;
grant execute on function public.resend_class_invite(uuid) to authenticated;


-- 9. Student: my invites, accept, decline -------------------------------------
-- Open invites for my Google address (my_roster_email(): test / password accounts get none):
-- pending, not expired, class not archived. Only { id, class_name, school_name, teacher_name }:
-- never the real name, 出席番号 or email the teacher typed. teacher_name is null when the inviting
-- teacher's account is gone. An invite for a class I'm already in is marked accepted and left out
-- (that's why this function is VOLATILE).
create or replace function public.my_class_invites()
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_email text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  v_email := public.my_roster_email();
  if v_email is null then return '[]'::jsonb; end if;

  update public.class_roster_entries e
     set invite_status = 'accepted', claimed_by = auth.uid(), claimed_at = now()
   where e.kind = 'invite' and e.invite_status = 'pending' and e.email = v_email
     and exists (select 1 from public.class_members m where m.class_id = e.class_id and m.student_id = auth.uid());

  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', e.id, 'class_name', c.name, 'school_name', s.name,
             'teacher_name', case when e.created_by is null then null else public.teacher_name(e.created_by) end)
           order by e.created_at, e.id)
    from public.class_roster_entries e
    join public.classes c on c.id = e.class_id
    join public.schools s on s.id = c.school_id
    where e.kind = 'invite' and e.invite_status = 'pending' and e.expires_at >= now()
      and e.email = v_email and not c.archived), '[]'::jsonb);
end;
$$;
revoke execute on function public.my_class_invites() from public, anon;
grant execute on function public.my_class_invites() to authenticated;

-- 参加する. Not mine / missing / cancelled / declined → invite_not_found (one answer, nothing
-- leaks); then class_archived; then invite_expired. Joins with the invite's name and number
-- (a student who left before rejoins: they chose to), or just marks it accepted when I'm already a
-- member. Pressing it twice gives the same answer. → { id, name, needs_nickname }
create or replace function public.accept_class_invite(p_entry_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_email text; v_e public.class_roster_entries; v_c public.classes; v_nick text; v_member boolean;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  v_email := public.my_roster_email();
  select * into v_e from public.class_roster_entries e where e.id = p_entry_id and e.kind = 'invite' for update;
  if v_e.id is null or v_email is null or v_e.email <> v_email then raise exception 'invite_not_found'; end if;
  select * into v_c from public.classes c where c.id = v_e.class_id;

  if v_e.invite_status = 'accepted' and v_e.claimed_by = auth.uid() then
    select true, m.nickname into v_member, v_nick from public.class_members m
     where m.class_id = v_e.class_id and m.student_id = auth.uid();
    if v_member then
      return jsonb_build_object('id', v_c.id, 'name', v_c.name, 'needs_nickname', v_nick is null);
    end if;
    raise exception 'invite_not_found';
  end if;
  if v_e.invite_status <> 'pending' then raise exception 'invite_not_found'; end if;
  if v_c.archived then raise exception 'class_archived'; end if;
  if v_e.expires_at < now() then raise exception 'invite_expired'; end if;

  insert into public.class_members (class_id, student_id, real_name, student_number)
  values (v_e.class_id, auth.uid(), v_e.real_name, v_e.student_number)
  on conflict (class_id, student_id) do nothing;
  update public.class_roster_entries set invite_status = 'accepted', claimed_by = auth.uid(), claimed_at = now()
   where id = p_entry_id;
  select m.nickname into v_nick from public.class_members m where m.class_id = v_e.class_id and m.student_id = auth.uid();
  return jsonb_build_object('id', v_c.id, 'name', v_c.name, 'needs_nickname', v_nick is null);
end;
$$;
revoke execute on function public.accept_class_invite(uuid) from public, anon;
grant execute on function public.accept_class_invite(uuid) to authenticated;

-- 参加しない: my pending invite → declined. The student sees it again only after 再送.
create or replace function public.decline_class_invite(p_entry_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare v_email text; v_e public.class_roster_entries;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  v_email := public.my_roster_email();
  select * into v_e from public.class_roster_entries e where e.id = p_entry_id and e.kind = 'invite' for update;
  if v_e.id is null or v_email is null or v_e.email <> v_email or v_e.invite_status <> 'pending' then
    raise exception 'invite_not_found';
  end if;
  update public.class_roster_entries set invite_status = 'declined', declined_at = now() where id = p_entry_id;
end;
$$;
revoke execute on function public.decline_class_invite(uuid) from public, anon;
grant execute on function public.decline_class_invite(uuid) to authenticated;


-- ---------------------------------------------------------------------
-- Snippets (run one on its own when needed; read-only unless it says so)
-- A. Invites of every class, newest first:
-- select c.name as class, e.email, e.real_name, e.student_number,
--        public.invite_view_status(e.invite_status, e.expires_at) as status, e.expires_at, e.created_at
-- from public.class_roster_entries e join public.classes c on c.id = e.class_id
-- where e.kind = 'invite' order by e.created_at desc;
-- B. Invites issued today per school:
-- select s.name, public.invites_used_today(s.id) as used, public.invite_daily_limit() as "limit"
-- from public.schools s where public.invites_used_today(s.id) > 0;
