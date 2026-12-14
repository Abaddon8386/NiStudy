-- Thẻ bị gỡ published (vd vocab:1565560 はし ghép nhầm) không còn trong hàng đợi, không đếm đến hạn
-- và không nhận lượt ôn mới. Không xóa card_states/review_logs: lịch sử giữ nguyên, thẻ published lại
-- thì người đã học tiếp tục từ lịch cũ. Thân hàm chép từ bản mới nhất, chỉ thêm điều kiện published:
--   get_today_queue: 20261128000001_grammar.sql; get_dashboard: 20261129000001_reading.sql;
--   submit_reviews:  20261207000001_review_clock_skew.sql (thẻ không published/không tồn tại => 'rejected').

-- 1. get_today_queue: hàng đến hạn chỉ lấy thẻ published (thẻ mới đã lọc published từ trước).
create or replace function public.get_today_queue(p_study_date date, p_day_end timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_prof public.profiles%rowtype;
  v_due jsonb;
  v_done int;
  v_new jsonb;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_study_date is null or p_day_end is null then
    raise exception 'p_study_date and p_day_end are required' using errcode = '22023';
  end if;

  select * into v_prof from public.profiles p where p.user_id = v_uid;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  select coalesce(jsonb_agg(x.item order by x.due, x.card_id), '[]'::jsonb)
    into v_due
    from (
      select cs.due, cs.card_id,
        public.card_payload(cs.card_id)
          || jsonb_build_object('state', to_jsonb(cs) - array['user_id', 'card_id']) as item
      from public.card_states cs
      where cs.user_id = v_uid and cs.due < p_day_end
        and exists (select 1 from public.cards c where c.id = cs.card_id and c.published)
      order by cs.due, cs.card_id
      limit v_prof.review_limit
    ) x;

  select count(*) into v_done
    from public.review_logs l
    where l.user_id = v_uid and l.study_date = p_study_date and l.is_new;

  select coalesce(jsonb_agg(y.payload order by y.ord, y.sort_order, y.id), '[]'::jsonb)
    into v_new
    from (
      select r.id, r.sort_order,
        case r.kind when 'kana' then 1 when 'kanji' then 2 when 'vocab' then 3 else 4 end as ord,
        public.card_payload(r.id) as payload
      from (
        select c.id, c.kind, c.sort_order,
          row_number() over (partition by c.kind order by c.sort_order, c.id) as rn
        from public.cards c
        where c.published
          and not exists (
            select 1 from public.card_states cs where cs.user_id = v_uid and cs.card_id = c.id)
          and (
            (c.kind = 'kana' and not v_prof.knows_kana)
            or (c.kind in ('kanji', 'vocab', 'grammar') and c.level = v_prof.level)
          )
      ) r
      where r.rn <= v_prof.new_per_day
    ) y;

  return jsonb_build_object('due', v_due, 'new_done_today', v_done, 'new_candidates', v_new);
end;
$$;

revoke execute on function public.get_today_queue(date, timestamptz) from public, anon;
grant execute on function public.get_today_queue(date, timestamptz) to authenticated;

-- 2. get_dashboard: due_count chỉ đếm thẻ published.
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
    where cs.user_id = v_uid and cs.due < p_day_end
      and exists (select 1 from public.cards c where c.id = cs.card_id and c.published);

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

-- 3. submit_reviews: lượt cho thẻ không published bị 'rejected' (client đã xử lý), không làm hỏng lô.
create or replace function public.submit_reviews(p_reviews jsonb)
returns table (review_id uuid, status text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_n int;
  v_ids uuid[] := '{}';
  v_keys timestamptz[] := '{}';
  v_order int[];
  v_i int;
  v_item jsonb;
  v_rid uuid;
  v_ok boolean;
  v_card text;
  v_rating numeric;
  v_at timestamptz;
  v_date date;
  v_session uuid;
  v_before jsonb;
  v_after jsonb;
  v_is_new boolean;
  v_inserted int;
  v_dates date[] := '{}';
  v_d date;
  v_npd int;
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_reviews is null or jsonb_typeof(p_reviews) <> 'array' then
    raise exception 'p_reviews must be a json array' using errcode = '22023';
  end if;
  v_n := jsonb_array_length(p_reviews);
  if v_n > 200 then
    raise exception 'too many reviews in one batch (max 200)' using errcode = '22023';
  end if;
  if v_n = 0 then
    return;
  end if;

  -- Tuần tự hóa các lô của cùng một người dùng (is_new và upsert phụ thuộc thứ tự).
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));

  -- Lượt 1: đọc review_id (không đọc được là lỗi client: raise) và khóa sắp xếp reviewed_at.
  for v_i in 1..v_n loop
    v_item := p_reviews -> (v_i - 1);
    if jsonb_typeof(v_item) is distinct from 'object'
       or jsonb_typeof(v_item -> 'review_id') is distinct from 'string' then
      raise exception 'review at index % has no readable review_id', v_i - 1 using errcode = '22023';
    end if;
    begin
      v_rid := (v_item ->> 'review_id')::uuid;
    exception
      when invalid_text_representation then
        raise exception 'review at index % has an invalid review_id', v_i - 1 using errcode = '22023';
    end;
    v_ids[v_i] := v_rid;

    begin
      if jsonb_typeof(v_item -> 'reviewed_at') = 'string' then
        v_at := (v_item ->> 'reviewed_at')::timestamptz;
        if not isfinite(v_at) then v_at := null; end if;
      else
        v_at := null;
      end if;
    exception
      when data_exception then
        v_at := null;
    end;
    v_keys[v_i] := v_at; -- lượt không đọc được reviewed_at sẽ bị rejected ở lượt 2
  end loop;

  select array_agg(t.i order by t.k nulls first, t.i)
    into v_order
    from unnest(v_keys) with ordinality as t(k, i);

  -- Lượt 2: xử lý theo reviewed_at tăng dần.
  foreach v_i in array v_order loop
    v_item := p_reviews -> (v_i - 1);
    v_rid := v_ids[v_i];
    v_ok := true;
    v_card := null;
    v_before := null;
    v_after := null;
    v_session := null;

    begin
      -- card_id
      if jsonb_typeof(v_item -> 'card_id') is distinct from 'string' then
        v_ok := false;
      else
        v_card := v_item ->> 'card_id';
      end if;

      -- rating nguyên 1..4
      if v_ok then
        if jsonb_typeof(v_item -> 'rating') is distinct from 'number' then
          v_ok := false;
        else
          v_rating := (v_item ->> 'rating')::numeric;
          if v_rating not in (1, 2, 3, 4) then v_ok := false; end if;
        end if;
      end if;

      -- reviewed_at hợp lệ; ở tương lai (đồng hồ máy nhanh) thì kẹp về now() thay vì từ chối
      if v_ok then
        if jsonb_typeof(v_item -> 'reviewed_at') is distinct from 'string' then
          v_ok := false;
        else
          v_at := (v_item ->> 'reviewed_at')::timestamptz;
          if not isfinite(v_at) then
            v_ok := false;
          else
            v_at := least(v_at, now());
          end if;
        end if;
      end if;

      -- study_date lệch tối đa 2 ngày so với ngày UTC của reviewed_at
      if v_ok then
        if jsonb_typeof(v_item -> 'study_date') is distinct from 'string' then
          v_ok := false;
        else
          v_date := (v_item ->> 'study_date')::date;
          if not isfinite(v_date)
             or abs(v_date - (v_at at time zone 'utc')::date) > 2 then
            v_ok := false;
          end if;
        end if;
      end if;

      -- session_id: bỏ trống được; nếu có thì phải là uuid
      if v_ok and coalesce(jsonb_typeof(v_item -> 'session_id'), 'null') <> 'null' then
        if jsonb_typeof(v_item -> 'session_id') <> 'string' then
          v_ok := false;
        else
          v_session := (v_item ->> 'session_id')::uuid;
        end if;
      end if;

      -- state_after bắt buộc; state_before tùy chọn (không hợp lệ thì bỏ)
      if v_ok then
        v_after := public.normalize_card_state(v_item -> 'state_after');
        if v_after is null then v_ok := false; end if;
        v_before := public.normalize_card_state(v_item -> 'state_before');
      end if;
    exception
      when data_exception then
        v_ok := false;
    end;

    if v_ok and not exists (
      select 1 from public.cards c where c.id = v_card and c.published) then
      v_ok := false;
    end if;

    if not v_ok then
      review_id := v_rid;
      status := 'rejected';
      return next;
      continue;
    end if;

    -- is_new do máy chủ suy ra, tính trước khi ghi card_states.
    v_is_new := not exists (
      select 1 from public.card_states cs where cs.user_id = v_uid and cs.card_id = v_card);

    insert into public.review_logs
      (user_id, review_id, card_id, rating, reviewed_at, study_date, session_id,
       is_new, state_before, state_after)
    values
      (v_uid, v_rid, v_card, v_rating::smallint, v_at, v_date, v_session,
       v_is_new, v_before, v_after || jsonb_build_object('last_review', v_at))
    on conflict on constraint review_logs_pkey do nothing;
    get diagnostics v_inserted = row_count;

    if v_inserted = 0 then
      review_id := v_rid;
      status := 'duplicate';
      return next;
      continue;
    end if;

    -- Lượt mới hơn thắng (FR-27): chỉ ghi đè khi reviewed_at mới hơn last_review hiện có.
    insert into public.card_states as cs
      (user_id, card_id, due, stability, difficulty, elapsed_days, scheduled_days,
       learning_steps, reps, lapses, state, last_review)
    values
      (v_uid, v_card,
       (v_after ->> 'due')::timestamptz,
       (v_after ->> 'stability')::double precision,
       (v_after ->> 'difficulty')::double precision,
       (v_after ->> 'elapsed_days')::int,
       (v_after ->> 'scheduled_days')::int,
       (v_after ->> 'learning_steps')::int,
       (v_after ->> 'reps')::int,
       (v_after ->> 'lapses')::int,
       (v_after ->> 'state')::smallint,
       v_at)
    on conflict (user_id, card_id) do update set
      due = excluded.due,
      stability = excluded.stability,
      difficulty = excluded.difficulty,
      elapsed_days = excluded.elapsed_days,
      scheduled_days = excluded.scheduled_days,
      learning_steps = excluded.learning_steps,
      reps = excluded.reps,
      lapses = excluded.lapses,
      state = excluded.state,
      last_review = excluded.last_review
    where cs.last_review is null or excluded.last_review > cs.last_review;

    v_dates := array_append(v_dates, v_date);
    review_id := v_rid;
    status := 'accepted';
    return next;
  end loop;

  -- Mốc +5 XP (FR-23): mỗi study_date bị ảnh hưởng đạt new_per_day lượt mới.
  select p.new_per_day into v_npd from public.profiles p where p.user_id = v_uid;
  if v_npd is not null then
    for v_d in select distinct u.d from unnest(v_dates) as u(d) loop
      if (select count(*) from public.review_logs l
           where l.user_id = v_uid and l.study_date = v_d and l.is_new) >= v_npd then
        insert into public.daily_bonus (user_id, study_date)
        values (v_uid, v_d)
        on conflict do nothing;
      end if;
    end loop;
  end if;

  return;
end;
$$;

revoke execute on function public.submit_reviews(jsonb) from public, anon;
grant execute on function public.submit_reviews(jsonb) to authenticated;
