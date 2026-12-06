-- Polyvo: curated level-check bank (2026-12-06)
-- Replaces the random level-check words with a hand-picked bank:
-- 12 words per Core level, two forms of 6 (A = first attempt, B = retake, then alternate).
-- Safe to run more than once. Run the whole file in the Supabase SQL editor.

begin;

-- 1. Bank table (only reachable through SECURITY DEFINER functions)
create table if not exists public.placement_items (
  id                  bigint generated always as identity primary key,
  level_collection_id uuid not null references public.collections(id) on delete cascade,
  form                text not null check (form in ('A', 'B')),
  word_id             uuid not null references public.words(id) on delete cascade,
  answer_ja           text not null,
  distractors         text[] not null check (cardinality(distractors) = 3),
  active              boolean not null default true,
  created_at          timestamptz not null default now(),
  unique (level_collection_id, word_id)
);
alter table public.placement_items enable row level security;
revoke all on public.placement_items from anon, authenticated;

-- 2. Count finished level checks per student (picks form A / B)
alter table public.user_course add column if not exists placement_attempts int not null default 0;

-- 3. Seed the bank (word looked up by English inside its level)
with lv as (
  select id, split_part(name, ' / ', 2) as lvl
  from public.collections
  where parent_id = public.course_setting('core_root')::uuid
), src (lvl, form, en, ans, d1, d2, d3) as (values
  ('Beginner','A','believe','信じる','覚える','決める','答える'),
  ('Beginner','A','wife','妻','姉','娘','祖母'),
  ('Beginner','A','tomorrow','明日','昨日','今週','毎朝'),
  ('Beginner','A','busy','忙しい','静かな','眠い','若い'),
  ('Beginner','A','nose','鼻','口','耳','ほお'),
  ('Beginner','A','hurry','急ぐ','休む','待つ','笑う'),
  ('Beginner','B','strong','強い','速い','重い','古い'),
  ('Beginner','B','difference','違い','意見','理由','約束'),
  ('Beginner','B','funny','おかしい','悲しい','怖い','退屈な'),
  ('Beginner','B','bridge','橋','塔','道','門'),
  ('Beginner','B','hide','隠す','探す','集める','投げる'),
  ('Beginner','B','neighbor','近所の人','親せき','同級生','お客さん'),

  ('Intermediate','A','blood','血','骨','汗','涙'),
  ('Intermediate','A','realize','気づく','届ける','比べる','断る'),
  ('Intermediate','A','rumor','うわさ','秘密','冗談','言い訳'),
  ('Intermediate','A','worried','心配して','驚いて','退屈して','満足して'),
  ('Intermediate','A','passenger','乗客','運転手','市長','作家'),
  ('Intermediate','A','predict','予測する','説明する','記録する','発表する'),
  ('Intermediate','B','trust','信頼する','尊敬する','招待する','期待する'),
  ('Intermediate','B','structure','構造','表面','規則','方法'),
  ('Intermediate','B','separate','別々の','正確な','必要な','安全な'),
  ('Intermediate','B','citizen','市民','兵士','王','患者'),
  ('Intermediate','B','regret','後悔する','感謝する','我慢する','確認する'),
  ('Intermediate','B','thirsty','のどがかわいた','おなかがすいた','眠たい','疲れた'),

  ('Advanced','A','debt','借金','利益','給料','貯金'),
  ('Advanced','A','atmosphere','雰囲気','景色','習慣','態度'),
  ('Advanced','A','curious','好奇心の強い','責任感の強い','我慢強い','疑い深い'),
  ('Advanced','A','vary','異なる','続く','増える','含む'),
  ('Advanced','A','appetite','食欲','体力','睡眠','体重'),
  ('Advanced','A','cherish','大切にする','無視する','疑う','許す'),
  ('Advanced','B','era','時代','地域','政府','記念日'),
  ('Advanced','B','poverty','貧困','犯罪','戦争','病気'),
  ('Advanced','B','burden','負担','報酬','習慣','誇り'),
  ('Advanced','B','ashamed','恥じて','誇りに思って','安心して','あきれて'),
  ('Advanced','B','calculate','計算する','翻訳する','想像する','交換する'),
  ('Advanced','B','fluent','流ちょうな','正式な','丁寧な','正直な'),

  ('Expert','A','rural','田舎の','海外の','古代の','公共の'),
  ('Expert','A','genuine','本物の','新品の','高価な','有名な'),
  ('Expert','A','embassy','大使館','裁判所','税務署','研究所'),
  ('Expert','A','donate','寄付する','投資する','借りる','販売する'),
  ('Expert','A','conscience','良心','本能','偏見','記憶'),
  ('Expert','A','employ','雇う','訓練する','紹介する','解決する'),
  ('Expert','B','revenue','収益','損失','税金','資源'),
  ('Expert','B','fraud','詐欺','盗難','事故','争い'),
  ('Expert','B','mercy','慈悲','名誉','怒り','勇気'),
  ('Expert','B','prospect','見込み','結論','証拠','目標'),
  ('Expert','B','medieval','中世の','現代の','宗教の','王室の'),
  ('Expert','B','resign','辞職する','昇進する','出張する','就職する')
), found as (
  select distinct lv.id as level_id, s.form, w.id as word_id, s.ans, array[s.d1, s.d2, s.d3] as distractors
  from src s
  join lv on lv.lvl = s.lvl
  join public.collection_decks cd on cd.collection_id = lv.id
  join public.deck_words dw on dw.deck_id = cd.deck_id
  join public.words w on w.id = dw.word_id and lower(btrim(w.english)) = s.en
)
insert into public.placement_items (level_collection_id, form, word_id, answer_ja, distractors)
select level_id, form, word_id, ans, distractors from found
on conflict (level_collection_id, word_id) do update
  set form = excluded.form, answer_ja = excluded.answer_ja,
      distractors = excluded.distractors, active = true;

-- 4. Questions: from the bank (student's next form), old random pick only as a fallback
create or replace function public.placement_questions(p_level uuid, p_count integer default 5)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_user  uuid := auth.uid();
  v_count int := least(greatest(coalesce(p_count, 5), 1), public.course_setting('placement_max')::int);
  v_form  text;
  v_bank  int;
  q       record;
  v_ans   int;
  v_opts  text[];
  v_out   jsonb := '[]'::jsonb;
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_level is null or not public.course_is_level(p_level) then raise exception 'bad_level'; end if;

  -- form A on even attempts (0, 2, ...), B on odd
  select case when uc.placement_attempts % 2 = 0 then 'A' else 'B' end into v_form
  from public.user_course uc where uc.user_id = v_user;
  v_form := coalesce(v_form, 'A');

  select count(*) into v_bank from public.placement_items pi
  where pi.level_collection_id = p_level and pi.form = v_form and pi.active;

  if v_bank >= v_count then
    for q in
      select pi.word_id, pi.answer_ja, pi.distractors, w.english, w.pos, w.audio_path
      from public.placement_items pi
      join public.words w on w.id = pi.word_id
      where pi.level_collection_id = p_level and pi.form = v_form and pi.active
      order by random()
      limit v_count
    loop
      v_opts := array(select x from unnest(q.distractors || array[q.answer_ja]) x order by random());
      v_ans := array_position(v_opts, q.answer_ja) - 1;
      v_out := v_out || jsonb_build_array(jsonb_build_object(
        'word_id', q.word_id, 'english', q.english, 'audio_path', q.audio_path, 'pos', q.pos,
        'options', to_jsonb(v_opts), 'answer', v_ans));
    end loop;
    return v_out;
  end if;

  -- fallback (bank too small for this level): the original random pick
  for q in
    with pool as (
      select distinct on (w.id) w.id, w.english, w.japanese, w.pos, w.audio_path,
             lower(btrim(w.english)) as en,
             regexp_replace(normalize(w.japanese, NFKC), '\s', '', 'g') as ja,
             array(select lower(btrim(a)) from unnest(w.alt_answers) a) as alts
      from public.collection_decks cd
      join public.deck_words dw on dw.deck_id = cd.deck_id
      join public.words w on w.id = dw.word_id
      where cd.collection_id = p_level
        and w.english !~ '(~|～|…|\.\.\.|/)'
        and w.japanese !~ '過去(形|分詞)'
        and w.japanese !~ '[ァ-ヶ]'
    ), picked as (
      select * from (select distinct on (p.en) p.* from pool p order by p.en, random()) x
      order by random() limit v_count * 2
    )
    select p.id, p.english, p.japanese, p.pos, p.audio_path,
           (select coalesce(array_agg(t.japanese order by t.ord), '{}')
            from (select d.japanese, row_number() over (order by d.same_pos desc, random()) as ord
                  from (select distinct on (o.ja) o.ja, o.japanese, coalesce(o.pos = p.pos, false) as same_pos
                        from pool o
                        where o.en <> p.en and o.ja <> p.ja
                          and not (o.en = any (p.alts)) and not (p.en = any (o.alts))
                        order by o.ja, coalesce(o.pos = p.pos, false) desc) d) t
            where t.ord <= 3) as wrong
    from picked p
  loop
    exit when jsonb_array_length(v_out) >= v_count;
    if cardinality(q.wrong) < 3 then continue; end if;
    v_ans := floor(random() * 4)::int;
    v_opts := q.wrong[1:v_ans] || array[q.japanese] || q.wrong[v_ans + 1:3];
    v_out := v_out || jsonb_build_array(jsonb_build_object(
      'word_id', q.id, 'english', q.english, 'audio_path', q.audio_path, 'pos', q.pos,
      'options', to_jsonb(v_opts), 'answer', v_ans));
  end loop;
  return v_out;
end;
$function$;

-- 5. Saving a finished level check also moves the student to the other form next time
create or replace function public.course_save_placement(p_result jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_signed_in'; end if;
  if p_result is null or jsonb_typeof(p_result) <> 'object' or octet_length(p_result::text) > 2000 then
    raise exception 'bad_placement';
  end if;
  insert into public.user_course (user_id, placement, placement_attempts) values (v_user, p_result, 1)
  on conflict (user_id) do update
    set placement = excluded.placement,
        placement_attempts = public.user_course.placement_attempts + 1,
        updated_at = now();
end;
$function$;

-- 6. Check: every level must have 6 active items in each form
do $check$
declare r record; v_total int;
begin
  select count(*) into v_total from public.placement_items where active;
  if v_total <> 48 then raise exception 'placement bank has % active items, expected 48', v_total; end if;
  for r in
    select c.name, f.form, count(pi.id) n
    from public.collections c
    cross join (values ('A'), ('B')) f(form)
    left join public.placement_items pi on pi.level_collection_id = c.id and pi.form = f.form and pi.active
    where c.parent_id = public.course_setting('core_root')::uuid
    group by c.name, f.form
  loop
    if r.n <> 6 then raise exception '% form % has % items, expected 6', r.name, r.form, r.n; end if;
  end loop;
  raise notice 'placement bank OK: 48 items, 6 per form per level';
end
$check$;

commit;
