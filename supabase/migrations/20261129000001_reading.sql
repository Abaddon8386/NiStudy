-- Giai đoạn E (Đọc hiểu): bảng reading_passages (nội dung) và reading_attempts (lượt làm),
-- RPC submit_reading chấm phía máy chủ, và get_dashboard cộng điểm đọc vào XP.
-- Project tắt tự cấp quyền API nên cấp quyền rõ ràng. Ghi reading_passages chỉ bằng service role
-- (script data:import); reading_attempts chỉ ghi qua RPC. Bài đọc không phải thẻ FSRS.

-- 1. Nội dung bài đọc.
create table public.reading_passages (
  id text primary key,
  level text not null check (level in ('N5', 'N4')),
  sort int not null,
  title text not null,
  title_ja text not null,
  title_ruby text not null,
  topic text not null,
  paragraphs jsonb not null default '[]'::jsonb check (jsonb_typeof(paragraphs) = 'array'),
  glossary jsonb not null default '[]'::jsonb check (jsonb_typeof(glossary) = 'array'),
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array'),
  published boolean not null default false
);

alter table public.reading_passages enable row level security;

create policy reading_passages_select_published on public.reading_passages
  for select to anon, authenticated using (published);

revoke all on public.reading_passages from anon, authenticated;
grant select on public.reading_passages to anon, authenticated;
grant select, insert, update, delete on public.reading_passages to service_role;

-- 2. Lượt làm: mỗi bài tối đa một lượt tính điểm mỗi ngày (làm lại trong ngày không cộng XP).
create table public.reading_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  passage_id text not null references public.reading_passages (id) on delete cascade,
  study_date date not null,
  answers smallint[] not null,
  correct smallint not null check (correct >= 0),
  total smallint not null check (total > 0),
  finished_at timestamptz not null default now(),
  primary key (user_id, passage_id, study_date)
);

alter table public.reading_attempts enable row level security;

create policy reading_attempts_select_own on public.reading_attempts
  for select to authenticated using (user_id = (select auth.uid()));

revoke all on public.reading_attempts from anon, authenticated;
grant select on public.reading_attempts to authenticated;
grant select, insert, update, delete on public.reading_attempts to service_role;

-- 3. submit_reading: chấm từ questions[i].answer trên máy chủ.
create function public.submit_reading(p_passage_id text, p_study_date date, p_answers int[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_questions jsonb;
  v_total int;
  v_correct int;
  v_inserted int;
  v_saved public.reading_attempts%rowtype;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_passage_id is null or p_study_date is null or p_answers is null then
    raise exception 'p_passage_id, p_study_date and p_answers are required' using errcode = '22023';
  end if;
  if not isfinite(p_study_date)
     or abs(p_study_date - (now() at time zone 'utc')::date) > 2 then
    raise exception 'p_study_date is too far from today' using errcode = '22023';
  end if;

  select rp.questions into v_questions
    from public.reading_passages rp
    where rp.id = p_passage_id and rp.published;
  if not found then
    raise exception 'passage not found' using errcode = 'P0002';
  end if;

  v_total := jsonb_array_length(v_questions);
  if coalesce(array_length(p_answers, 1), 0) <> v_total or array_ndims(p_answers) <> 1 then
    raise exception 'p_answers must have one entry per question' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_answers) a where a is null or a < 0 or a > 3) then
    raise exception 'each answer must be between 0 and 3' using errcode = '22023';
  end if;

  select count(*) into v_correct
    from generate_series(1, v_total) i
    where p_answers[i] = (v_questions -> (i - 1) ->> 'answer')::int;

  insert into public.reading_attempts (user_id, passage_id, study_date, answers, correct, total)
  values (v_uid, p_passage_id, p_study_date, p_answers::smallint[], v_correct::smallint, v_total::smallint)
  on conflict (user_id, passage_id, study_date) do nothing;
  get diagnostics v_inserted = row_count;

  if v_inserted = 1 then
    return jsonb_build_object('status', 'accepted', 'correct', v_correct, 'total', v_total);
  end if;

  select * into v_saved from public.reading_attempts ra
    where ra.user_id = v_uid and ra.passage_id = p_passage_id and ra.study_date = p_study_date;
  return jsonb_build_object('status', 'duplicate', 'correct', v_saved.correct, 'total', v_saved.total);
end;
$$;

revoke execute on function public.submit_reading(text, date, int[]) from public, anon;
grant execute on function public.submit_reading(text, date, int[]) to authenticated;

-- 4. get_dashboard: chép từ 20261122000001_dashboard_study_days.sql, chỉ đổi hai biểu thức XP
--    (cộng sum(correct) của reading_attempts). Ngày học và chuỗi ngày không tính bài đọc.
create or replace function public.get_dashboard(p_study_date date, p_day_end timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles%rowtype;
  v_due int;
  v_new_done int;
  v_total_days int;
  v_anchor date;
  v_streak int;
  v_studied_today boolean;
  v_xp_total bigint;
  v_xp_today bigint;
  v_median double precision;
  v_study_days jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_study_date is null or p_day_end is null or not isfinite(p_study_date) then
    raise exception 'p_study_date and p_day_end are required' using errcode = '22023';
  end if;

  select * into v_prof from public.profiles p where p.user_id = v_uid;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  select count(*) into v_due
    from public.card_states cs
    where cs.user_id = v_uid and cs.due < p_day_end;

  select count(distinct l.study_date) into v_total_days
    from public.review_logs l
    where l.user_id = v_uid;

  select count(*) into v_new_done
    from public.review_logs l
    where l.user_id = v_uid and l.study_date = p_study_date and l.is_new;

  select exists (
    select 1 from public.review_logs l
    where l.user_id = v_uid and l.study_date = p_study_date
  ) into v_studied_today;

  -- Chuỗi (FR-22): mốc là hôm nay nếu đã học, nếu không thì hôm qua nếu hôm qua có học.
  if v_studied_today then
    v_anchor := p_study_date;
  elsif exists (
    select 1 from public.review_logs l
    where l.user_id = v_uid and l.study_date = p_study_date - 1
  ) then
    v_anchor := p_study_date - 1;
  end if;

  if v_anchor is null then
    v_streak := 0;
  else
    -- Các ngày khác nhau <= mốc, từ mới đến cũ; ngày thứ n (từ 1) liên tiếp khi mốc - ngày = n - 1.
    select count(*) into v_streak
      from (
        select d.study_date,
          row_number() over (order by d.study_date desc) as rn
        from (
          select distinct l.study_date
          from public.review_logs l
          where l.user_id = v_uid and l.study_date <= v_anchor
        ) d
      ) r
      where v_anchor - r.study_date = r.rn - 1;
  end if;

  -- XP (FR-23)
  select
    (select count(*) from public.review_logs l where l.user_id = v_uid)
    + (select coalesce(sum(q.correct), 0) from public.quiz_attempts q where q.user_id = v_uid)
    + (select coalesce(sum(r.correct), 0) from public.reading_attempts r where r.user_id = v_uid)
    + 5 * (select count(*) from public.daily_bonus b where b.user_id = v_uid),
    (select count(*) from public.review_logs l
       where l.user_id = v_uid and l.study_date = p_study_date)
    + (select coalesce(sum(q.correct), 0) from public.quiz_attempts q
         where q.user_id = v_uid and q.study_date = p_study_date)
    + (select coalesce(sum(r.correct), 0) from public.reading_attempts r
         where r.user_id = v_uid and r.study_date = p_study_date)
    + 5 * (select count(*) from public.daily_bonus b
             where b.user_id = v_uid and b.study_date = p_study_date)
  into v_xp_total, v_xp_today;

  -- Trung vị giây giữa hai lượt liên tiếp cùng session trong 7 ngày học gần nhất;
  -- bỏ khoảng > 300 giây; ít hơn 10 khoảng hợp lệ thì null.
  select case when count(*) >= 10
              then percentile_cont(0.5) within group (order by g.secs) end
    into v_median
    from (
      select extract(epoch from (w.reviewed_at - w.prev_at))::double precision as secs
      from (
        select l.reviewed_at,
          lag(l.reviewed_at) over (
            partition by l.session_id order by l.reviewed_at, l.review_id) as prev_at
        from public.review_logs l
        where l.user_id = v_uid
          and l.session_id is not null
          and l.study_date between p_study_date - 6 and p_study_date
      ) w
      where w.prev_at is not null
    ) g
    where g.secs <= 300;

  -- Dải 35 ngày gần nhất (tính cả hôm nay).
  select coalesce(jsonb_agg(to_char(d.study_date, 'YYYY-MM-DD') order by d.study_date), '[]'::jsonb)
    into v_study_days
    from (
      select distinct l.study_date
      from public.review_logs l
      where l.user_id = v_uid
        and l.study_date between p_study_date - 34 and p_study_date
    ) d;

  return jsonb_build_object(
    'due_count', v_due,
    'new_done_today', v_new_done,
    'new_per_day', v_prof.new_per_day,
    'review_limit', v_prof.review_limit,
    'streak', v_streak,
    'total_days', v_total_days,
    'xp_total', v_xp_total,
    'xp_today', v_xp_today,
    'median_seconds_7d', v_median,
    'exam_date', v_prof.exam_date,
    'studied_today', v_studied_today,
    'level', v_prof.level,
    'study_days_35', v_study_days
  );
end;
$$;

revoke execute on function public.get_dashboard(date, timestamptz) from public, anon;
grant execute on function public.get_dashboard(date, timestamptz) to authenticated;
