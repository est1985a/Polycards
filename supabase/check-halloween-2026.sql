-- =====================================================================
-- Polyvo: check the Halloween 2026 set AFTER its event (updated 2026-12-02)
-- Since polycards-christmas-2026.sql, an event set can be pulled only during
-- its own event. Halloween ended on 2026-11-08, so its Polyavatars must never
-- be pulled now; students keep (and see) the ones they own.
-- Run AFTER polycards-christmas-2026.sql. Changes nothing: every check that
-- writes something (tickets, pulls, owned Polyavatars) is undone at once.
-- The full check of the event rules is check-christmas-2026.sql.
--
-- 1. Put a student's username (or full email) on the line marked  <-- STUDENT
--    (a TEST account, e.g. aiden; not a teacher).
-- 2. Run the whole file. One row per check: PASS or FAIL.
--    Every row should say PASS.
-- =====================================================================

do $$
declare
  v_who       text := 'aiden';   -- <-- STUDENT
  v_student   uuid;
  v_out       text := '';
  v_n         int;
  v_owned     int;
  v_hits      int;
  v_pulls     int := 200;
  v_json      jsonb;
  v_status    jsonb;
  v_text      text;
  i           int;
begin
  select u.id into v_student from auth.users u
  where lower(u.raw_user_meta_data->>'username') = lower(v_who) or lower(u.email) = lower(v_who);
  if v_student is null then raise exception 'No account found for "%"', v_who; end if;

  -- 1. The six avatars are still there (and still active, so owned ones show)
  select count(*) into v_n from public.avatars a
  where a.series = 'Halloween 2026' and a.active and not a.is_starter and a.unlock_rank is null
    and a.image_url = '/avatars/' || a.slug || '.svg'
    and (a.slug, a.rarity) in (('halloween-pumpkin-jack', 'super_rare'), ('halloween-skeleton', 'rare'),
                               ('halloween-ghost', 'rare'), ('halloween-black-cat', 'normal'),
                               ('halloween-bat', 'normal'), ('halloween-cauldron', 'normal'));
  v_out := v_out || (case when v_n = 6 then 'PASS' else 'FAIL' end) || '  six Halloween 2026 Polyavatars, right rarity and picture (found ' || v_n || ')' || E'\n';

  -- 2. Its event row: ended 2026-11-08 23:59:59 Japan time
  select count(*) into v_n from public.gacha_events e
  where e.series = 'Halloween 2026' and e.ends_at = timestamptz '2026-11-08 23:59:59+09' and e.ends_at < now();
  v_out := v_out || (case when v_n = 1 then 'PASS' else 'FAIL' end) || '  the Halloween event ended 2026-11-08 23:59:59 Japan time' || E'\n';

  -- 3. Never pulled now (start from nothing but the starter, pull 200 times)
  begin
    insert into public.ticket_gifts (user_id, tickets, note)
    select v_student, 50, 'check-halloween-2026 (undone)' from generate_series(1, 10);
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and not a.is_starter and a.rarity <> 'special';

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    v_hits := 0;
    for i in 1 .. v_pulls loop
      update public.user_gacha set pulls_since_secret = 0 where user_id = v_student;
      set local role authenticated;
      v_json := public.gacha_pull();
      reset role;
      if v_json #>> '{avatar,series}' = 'Halloween 2026' then v_hits := v_hits + 1; end if;
      delete from public.user_avatars
      where user_id = v_student and avatar_id = (v_json #>> '{avatar,id}')::bigint;
    end loop;
    raise exception 'undo';
  exception when others then
    v_text := sqlerrm;
  end;
  v_out := v_out || (case when v_text = 'undo' and v_hits = 0 then 'PASS' else 'FAIL' end)
                 || '  no Halloween Polyavatar pulled now (' || coalesce(v_hits, -1) || ' of ' || v_pulls || '; ' || v_text || ')' || E'\n';

  -- 4. Owned ones stay in the 図鑑; the unowned ones don't show or count
  begin
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and a.series = 'Halloween 2026';
    insert into public.user_avatars (user_id, avatar_id)
    select v_student, a.id from public.avatars a where a.slug in ('halloween-ghost', 'halloween-black-cat');

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*), count(*) filter (where c.owned) into v_n, v_owned
    from public.gacha_collection() c where c.series = 'Halloween 2026';
    v_status := public.gacha_status();
    reset role;
    raise exception 'undo';
  exception when others then
    v_text := sqlerrm;
  end;
  v_out := v_out || (case when v_text = 'undo' and v_n = 2 and v_owned = 2 then 'PASS' else 'FAIL' end)
                 || '  an owner of 2 sees exactly those 2 in gacha_collection (' || coalesce(v_n, -1) || ' rows, ' || coalesce(v_owned, -1) || ' owned)' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and coalesce(v_status #>> '{event,series}', '') <> 'Halloween 2026' then 'PASS' else 'FAIL' end)
                 || '  gacha_status event is not Halloween (' || coalesce(v_status->>'event', 'null') || ')' || E'\n';

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
