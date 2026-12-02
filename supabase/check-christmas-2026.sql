-- =====================================================================
-- Polyvo: check the Christmas 2026 event and the "event sets only during
-- their own event" rule (2026-12-02)
-- Run AFTER polycards-christmas-2026.sql. Changes nothing: every check that
-- writes something (tickets, pulls, owned Polyavatars, a pretend end date)
-- is undone at once.
--
-- 1. Put a student's username (or full email) on the line marked  <-- STUDENT
--    (a TEST account, e.g. aiden; not a teacher).
-- 2. Run the whole file (takes a few seconds: several hundred pretend pulls).
--    One row per check: PASS or FAIL (INFO rows are just information).
--    Every PASS/FAIL row should say PASS.
-- Run it while the Christmas event is on (before 2026-12-30 23:59 Japan
-- time): after that the boost checks say FAIL on purpose (no boost then).
-- =====================================================================

do $$
declare
  v_who       text := 'aiden';   -- <-- STUDENT
  v_student   uuid;
  v_out       text := '';
  v_n         int;
  v_m         numeric;
  v_left      int;
  v_hits      int;
  v_halloween int;
  v_pulls     int := 200;
  v_json      jsonb;
  v_status    jsonb;
  v_text      text;
  v_ids       bigint[];
  v_specials  int;
  v_dupes     int;
  v_expected  int;
  v_ok        boolean;
  i           int;
begin
  select u.id into v_student from auth.users u
  where lower(u.raw_user_meta_data->>'username') = lower(v_who) or lower(u.email) = lower(v_who);
  if v_student is null then raise exception 'No account found for "%"', v_who; end if;

  -- 1. The six avatars
  select count(*) into v_n from public.avatars a
  where a.series = 'Christmas 2026' and a.active and not a.is_starter and a.unlock_rank is null
    and a.image_url = '/avatars/' || a.slug || '.svg'
    and (a.slug, a.rarity) in (('christmas-santa', 'super_rare'), ('christmas-reindeer', 'rare'),
                               ('christmas-snowman', 'rare'), ('christmas-tree', 'normal'),
                               ('christmas-cake', 'normal'), ('christmas-gingerbread', 'normal'));
  v_out := v_out || (case when v_n = 6 then 'PASS' else 'FAIL' end) || '  six Christmas 2026 Polyavatars, right rarity and picture (found ' || v_n || ')' || E'\n';

  -- 2. Event settings
  select count(*) into v_n from public.gacha_events e
  where (e.series = 'Halloween 2026' and e.ends_at = timestamptz '2026-11-08 23:59:59+09' and e.share = 0.5)
     or (e.series = 'Christmas 2026' and e.ends_at = timestamptz '2026-12-30 23:59:59+09' and e.share = 0.5
         and e.starts_at <= now());
  v_out := v_out || (case when v_n = 2 then 'PASS' else 'FAIL' end) || '  events: Halloween ended 2026-11-08, Christmas started and ends 2026-12-30 23:59:59 Japan time, share 50%' || E'\n';
  v_out := v_out || (case when exists (select 1 from public.gacha_events e
                                       where e.series = 'Christmas 2026' and now() between e.starts_at and e.ends_at)
                          then 'INFO  the Christmas event is on now' else 'INFO  the Christmas event is NOT on now' end) || E'\n';
  v_out := v_out || (case when not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                           where n.nspname = 'public' and p.proname = 'gacha_event_setting')
                          then 'PASS' else 'FAIL' end) || '  the old gacha_event_setting() is gone' || E'\n';

  -- 3. The boost (start from nothing but the starter, so both parts of the pool are there)
  begin
    insert into public.ticket_gifts (user_id, tickets, note)
    select v_student, 50, 'check-christmas-2026 (undone)' from generate_series(1, 10);
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and not a.is_starter and a.rarity <> 'special';

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_status := public.gacha_status();
    reset role;

    v_hits := 0;
    v_halloween := 0;
    for i in 1 .. v_pulls loop
      update public.user_gacha set pulls_since_secret = 0 where user_id = v_student;
      set local role authenticated;
      v_json := public.gacha_pull();
      reset role;
      if v_json #>> '{avatar,series}' = 'Christmas 2026' then v_hits := v_hits + 1; end if;
      if v_json #>> '{avatar,series}' = 'Halloween 2026' then v_halloween := v_halloween + 1; end if;
      delete from public.user_avatars
      where user_id = v_student and avatar_id = (v_json #>> '{avatar,id}')::bigint;
    end loop;
    raise exception 'undo';
  exception when others then
    v_text := sqlerrm;
  end;
  v_out := v_out || (case when v_text = 'undo' and v_status #>> '{event,series}' = 'Christmas 2026'
                               and (v_status #>> '{event,active}')::boolean
                               and (v_status #>> '{event,share}')::numeric = 50
                               and (v_status #>> '{event,total}')::int = 6
                               and (v_status #>> '{event,owned}')::int = 0
                               and v_status #>> '{event,ends_at}' is not null
                          then 'PASS' else 'FAIL' end)
                 || '  gacha_status: Christmas on, share 50%, 6 in the set (' || coalesce(v_status->>'event', 'no event') || ')' || E'\n';
  select coalesce(sum(value::numeric), 0) into v_m from jsonb_each_text(v_status->'odds');
  v_out := v_out || (case when v_m between 99 and 101 then 'PASS' else 'FAIL' end)
                 || '  odds add up to 100% (' || coalesce(v_status->>'odds', '?') || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and v_hits between v_pulls * 0.35 and v_pulls * 0.65 then 'PASS' else 'FAIL' end)
                 || '  about half the pulls are Christmas (' || coalesce(v_hits, 0) || ' of ' || v_pulls || '; ' || v_text || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and v_halloween = 0 then 'PASS' else 'FAIL' end)
                 || '  no Halloween Polyavatar is ever pulled now (' || coalesce(v_halloween, -1) || ' of ' || v_pulls || ')' || E'\n';

  -- 4. Never a duplicate: pull until the collection is complete, then N / N
  v_text := null;
  begin
    insert into public.ticket_gifts (user_id, tickets, note)
    select v_student, 50, 'check-christmas-2026 (undone)' from generate_series(1, 10);
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and not a.is_starter and a.rarity <> 'special';
    select coalesce(sum(r.remaining), 0) into v_left from public.gacha_remaining(v_student) r;

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    v_ids := '{}';
    v_dupes := 0;
    v_specials := 0;
    v_halloween := 0;
    for i in 1 .. v_left loop
      set local role authenticated;
      v_json := public.gacha_pull();
      reset role;
      if (v_json #>> '{avatar,id}')::bigint = any (v_ids) then v_dupes := v_dupes + 1; end if;
      if v_json #>> '{avatar,rarity}' = 'special' then v_specials := v_specials + 1; end if;
      if v_json #>> '{avatar,series}' = 'Halloween 2026' then v_halloween := v_halloween + 1; end if;
      v_ids := v_ids || (v_json #>> '{avatar,id}')::bigint;
    end loop;

    set local role authenticated;
    v_status := public.gacha_status();
    reset role;

    begin
      set local role authenticated;
      perform public.gacha_pull();
      reset role;
      v_text := 'pulled again';
    exception when others then
      v_text := sqlerrm;
    end;
    reset role;
    raise exception 'undo';
  exception when others then
    if sqlerrm <> 'undo' then v_text := sqlerrm; end if;
  end;
  v_out := v_out || (case when v_dupes = 0 and v_specials = 0 and v_halloween = 0
                               and coalesce(array_length(v_ids, 1), 0) = v_left and v_left > 0
                          then 'PASS' else 'FAIL' end)
                 || '  ' || coalesce(array_length(v_ids, 1), 0) || ' pulls, ' || v_dupes || ' duplicates, '
                 || v_specials || ' Specials, ' || v_halloween || ' Halloween (expected ' || v_left || ', 0, 0, 0)' || E'\n';
  v_out := v_out || (case when v_text = 'collection_complete' then 'PASS' else 'FAIL' end)
                 || '  one more pull says collection_complete (' || coalesce(v_text, '?') || ')' || E'\n';
  v_out := v_out || (case when (v_status->>'remaining')::int = 0
                               and (v_status->>'owned')::int + coalesce((select count(*) from public.avatars a
                                                                         where a.active and a.rarity = 'special'
                                                                           and not exists (select 1 from public.user_avatars ua
                                                                                           where ua.user_id = v_student and ua.avatar_id = a.id)), 0)
                                   = (v_status->>'total')::int
                          then 'PASS' else 'FAIL' end)
                 || '  a student who missed Halloween can still complete the rest (remaining ' || coalesce(v_status->>'remaining', '?')
                 || ', owned ' || coalesce(v_status->>'owned', '?') || ' / ' || coalesce(v_status->>'total', '?') || ', Specials not reached aside)' || E'\n';

  -- 5. Halloween now: the student owns 2 of the 6
  begin
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and a.series = 'Halloween 2026';
    insert into public.user_avatars (user_id, avatar_id)
    select v_student, a.id from public.avatars a where a.slug in ('halloween-pumpkin-jack', 'halloween-bat');

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_status := public.gacha_status();
    select count(*) filter (where c.series = 'Halloween 2026'),
           count(*) filter (where c.series = 'Halloween 2026' and c.owned and c.slug in ('halloween-pumpkin-jack', 'halloween-bat')),
           count(*) filter (where c.rarity <> 'secret' or c.owned)
    into v_n, v_left, v_hits
    from public.gacha_collection() c;
    reset role;

    -- expected total, worked out here without the helpers: active avatars the student owns
    -- + unowned non-Secrets of series with no event or a running one
    select count(*) into v_expected
    from public.avatars a
    left join public.user_avatars ua on ua.avatar_id = a.id and ua.user_id = v_student
    where a.active
      and (ua.avatar_id is not null
           or (a.rarity <> 'secret' and a.series not in ('Halloween 2026')
               and (a.series <> 'Christmas 2026'
                    or exists (select 1 from public.gacha_events e where e.series = 'Christmas 2026'
                               and now() between e.starts_at and e.ends_at))));
    raise exception 'undo';
  exception when others then
    v_text := sqlerrm;
  end;
  v_out := v_out || (case when v_text = 'undo' and v_n = 2 and v_left = 2 then 'PASS' else 'FAIL' end)
                 || '  gacha_collection: the 2 owned Halloween Polyavatars only (' || coalesce(v_n, -1) || ' rows, ' || coalesce(v_left, -1) || ' owned; ' || v_text || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and (v_status->>'total')::int = v_expected and v_hits = v_expected then 'PASS' else 'FAIL' end)
                 || '  total leaves out the 4 missing Halloween ones (status ' || coalesce(v_status->>'total', '?')
                 || ', collection ' || coalesce(v_hits, -1) || ', expected ' || coalesce(v_expected, -1) || ')' || E'\n';

  -- 6. After the Christmas end date (pretend: the event ended a second ago, then undone).
  --    The student owns the Christmas Tree and nothing else from the set.
  begin
    update public.gacha_events
    set starts_at = now() - interval '2 days', ends_at = now() - interval '1 second'
    where series = 'Christmas 2026';
    insert into public.ticket_gifts (user_id, tickets, note)
    select v_student, 50, 'check-christmas-2026 (undone)' from generate_series(1, 10);
    delete from public.user_avatars ua using public.avatars a
    where ua.avatar_id = a.id and ua.user_id = v_student and not a.is_starter and a.rarity <> 'special';
    insert into public.user_avatars (user_id, avatar_id)
    select v_student, a.id from public.avatars a where a.slug = 'christmas-tree';

    -- expected remaining without the helpers: unowned, non-starter, non-Special, non-Secret avatars
    -- outside both event series (Secrets count as 1 at most, if any active one is missing)
    select count(*) into v_expected
    from public.avatars a
    where a.active and not a.is_starter and a.rarity not in ('special', 'secret')
      and a.series not in ('Halloween 2026', 'Christmas 2026')
      and not exists (select 1 from public.user_avatars ua where ua.user_id = v_student and ua.avatar_id = a.id);
    v_expected := v_expected + (case when exists (select 1 from public.avatars a
                                                  where a.active and a.rarity = 'secret'
                                                    and a.series not in ('Halloween 2026', 'Christmas 2026')
                                                    and not exists (select 1 from public.user_avatars ua
                                                                    where ua.user_id = v_student and ua.avatar_id = a.id))
                                     then 1 else 0 end);

    perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
    set local role authenticated;
    v_status := public.gacha_status();
    select count(*) filter (where c.series = 'Christmas 2026'),
           count(*) filter (where c.series = 'Christmas 2026' and c.owned and c.slug = 'christmas-tree'),
           count(*) filter (where c.rarity <> 'secret' or c.owned)
    into v_n, v_left, v_m
    from public.gacha_collection() c;
    reset role;

    v_hits := 0;
    v_halloween := 0;
    for i in 1 .. v_pulls loop
      update public.user_gacha set pulls_since_secret = 0 where user_id = v_student;
      set local role authenticated;
      v_json := public.gacha_pull();
      reset role;
      if v_json #>> '{avatar,series}' = 'Christmas 2026' then v_hits := v_hits + 1; end if;
      if v_json #>> '{avatar,series}' = 'Halloween 2026' then v_halloween := v_halloween + 1; end if;
      delete from public.user_avatars
      where user_id = v_student and avatar_id = (v_json #>> '{avatar,id}')::bigint;
    end loop;
    raise exception 'undo';
  exception when others then
    v_text := sqlerrm;
  end;
  v_out := v_out || (case when v_text = 'undo' and v_status->'event' = 'null'::jsonb then 'PASS' else 'FAIL' end)
                 || '  after the end: no event in gacha_status (' || coalesce(v_status->>'event', 'null') || '; ' || v_text || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and v_hits = 0 and v_halloween = 0 then 'PASS' else 'FAIL' end)
                 || '  after the end: no Christmas or Halloween Polyavatar pulled (' || coalesce(v_hits, -1) || ' and '
                 || coalesce(v_halloween, -1) || ' of ' || v_pulls || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and (v_status->>'remaining')::int = v_expected then 'PASS' else 'FAIL' end)
                 || '  after the end: remaining leaves out the unowned Christmas ones (' || coalesce(v_status->>'remaining', '?')
                 || ', expected ' || coalesce(v_expected, -1) || ')' || E'\n';
  v_out := v_out || (case when v_text = 'undo' and v_n = 1 and v_left = 1 and (v_status->>'total')::int = v_m then 'PASS' else 'FAIL' end)
                 || '  after the end: the owned Christmas Tree still shows and counts, the other 5 don''t (' || coalesce(v_n, -1)
                 || ' rows, total ' || coalesce(v_status->>'total', '?') || ' = collection ' || coalesce(v_m, -1) || ')' || E'\n';
  select (e.ends_at = timestamptz '2026-12-30 23:59:59+09' and e.starts_at <= now() and e.starts_at > now() - interval '60 days')
  into v_ok from public.gacha_events e where e.series = 'Christmas 2026';
  v_out := v_out || (case when v_ok then 'PASS' else 'FAIL' end) || '  the real Christmas dates are back after the pretend ones' || E'\n';

  -- 7. Students can't read the events or call the internal helpers
  perform set_config('request.jwt.claims', json_build_object('sub', v_student, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach v_text in array array[
    'select * from public.gacha_events',
    'select public.gacha_series_open(''Christmas 2026'')',
    'select * from public.gacha_current_event()',
    format('select * from public.gacha_pool(%L)', v_student),
    'select public.gacha_avatar_counted(''normal'', ''Christmas 2026'', false)',
    format('select * from public.gacha_remaining_split(%L)', v_student),
    format('select public.gacha_event_boost_on(%L)', v_student),
    format('select public.gacha_odds(%L)', v_student)]
  loop
    begin
      execute v_text;
      v_out := v_out || 'FAIL  student could run: ' || v_text || E'\n';
    exception when others then
      v_out := v_out || (case when sqlerrm like '%permission denied%' then 'PASS' else 'FAIL' end)
                     || '  student can''t run ' || split_part(split_part(v_text, 'public.', 2), '(', 1) || ' (' || sqlerrm || ')' || E'\n';
    end;
  end loop;
  reset role;

  perform set_config('polycards.check_result', v_out, false);
  raise notice '%', v_out;
end;
$$;

select line as result
from unnest(string_to_array(rtrim(current_setting('polycards.check_result'), E'\n'), E'\n')) as line;
