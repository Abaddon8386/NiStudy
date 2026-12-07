-- Đồng hồ máy lệch nhanh không còn làm mất lượt ôn im lặng.
-- Trước đây `reviewed_at` ở tương lai quá 5 phút bị `rejected` và client bỏ lượt. Nay máy chủ kẹp
-- `v_at := least(v_at, now())` rồi chấp nhận; vẫn từ chối khi không hợp lệ hoặc không hữu hạn.
-- Lựa chọn study_date: kiểm lệch ±2 ngày theo `reviewed_at` ĐÃ KẸP (không theo giá trị gốc), nên lệch đồng hồ
-- lớn (study_date khác xa ngày UTC của now) vẫn bị rejected thay vì ghi study_date ở tương lai;
-- lệch nhỏ (vài giờ) được chấp nhận. Phần còn lại giữ nguyên bản 20261118000003.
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

    if v_ok and not exists (select 1 from public.cards c where c.id = v_card) then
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
