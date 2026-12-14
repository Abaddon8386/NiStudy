-- Kiểm thẻ bị gỡ published: get_today_queue, get_dashboard (due_count), submit_reviews.
-- Chạy bằng workflow sql-tests.yml (Supabase CLI local) hoặc SQL editor sau khi áp migration
-- 20261214000001_unpublished_cards.sql. Toàn bộ nằm trong một transaction và ROLLBACK ở cuối.
-- Kết quả: NOTICE "OK ..."; bất kỳ lỗi nào là EXCEPTION "FAIL ...".

begin;

-- 0. Seed -------------------------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email)
values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'unpub-a@example.test');

insert into public.cards (id, kind, level, sort_order, published) values
  ('vocab:u-keep', 'vocab', 'N5', 1, true),
  ('vocab:u-pull', 'vocab', 'N5', 2, true),   -- sẽ bị gỡ published sau khi người dùng đã học
  ('vocab:u-draft', 'vocab', 'N5', 3, false); -- chưa từng published

insert into public.vocab_details (card_id, jmdict_seq, word, reading, meaning_vi) values
  ('vocab:u-keep', 910001, '学生', 'がくせい', 'sinh viên'),
  ('vocab:u-pull', 910002, '嘴',   'くちばし', 'mỏ chim'),
  ('vocab:u-draft', 910003, '水',  'みず',     'nước');

-- Người dùng đã học cả hai thẻ, đều đến hạn.
insert into public.card_states (user_id, card_id, due, stability, difficulty, elapsed_days,
                                scheduled_days, learning_steps, reps, lapses, state, last_review)
values
  ('00000000-0000-0000-0000-0000000000f1', 'vocab:u-keep', now() - interval '2 hours', 1, 5, 0, 1, 0, 1, 0, 2, now() - interval '1 day'),
  ('00000000-0000-0000-0000-0000000000f1', 'vocab:u-pull', now() - interval '1 hour',  1, 5, 0, 1, 0, 1, 0, 2, now() - interval '1 day');

-- Gỡ published thẻ đã học.
update public.cards set published = false where id = 'vocab:u-pull';

create function public.t_mk(p_id uuid, p_card text, p_rating int, p_at timestamptz,
                            p_date date, p_due timestamptz, p_reps int)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'review_id', p_id, 'card_id', p_card, 'rating', p_rating,
    'reviewed_at', p_at, 'study_date', p_date,
    'session_id', '99999999-9999-9999-9999-999999999999',
    'state_after', jsonb_build_object(
      'due', p_due, 'stability', 2.5, 'difficulty', 5.0, 'elapsed_days', 0,
      'scheduled_days', 1, 'learning_steps', 0, 'reps', p_reps, 'lapses', 0,
      'state', 2, 'last_review', p_at));
$$;
grant execute on function public.t_mk(uuid, text, int, timestamptz, date, timestamptz, int) to authenticated;

set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f1', 'role', 'authenticated')::text, true);

-- 1. Hàng đợi và due_count bỏ thẻ không published -----------------------------------------------------
do $$
declare
  today constant date := (now() at time zone 'utc')::date;
  q jsonb;
  ids text[];
  d jsonb;
begin
  q := public.get_today_queue(today, now() + interval '1 day');
  select coalesce(array_agg(e -> 'card' ->> 'id' order by e -> 'card' ->> 'id'), '{}') into ids
    from jsonb_array_elements(q -> 'due') e;
  if ids is distinct from array['vocab:u-keep'] then
    raise exception 'FAIL hàng đợi đến hạn phải chỉ có vocab:u-keep, nhận %', ids;
  end if;

  d := public.get_dashboard(today, now() + interval '1 day');
  if (d ->> 'due_count')::int <> 1 then
    raise exception 'FAIL due_count phải là 1 (không đếm thẻ gỡ published), nhận %', d ->> 'due_count';
  end if;
  raise notice 'OK get_today_queue và due_count bỏ thẻ không published';
end $$;

-- 2. submit_reviews: thẻ không published bị rejected, lượt khác trong lô vẫn ghi ----------------------
do $$
declare
  today constant date := (now() at time zone 'utc')::date;
  r_pull constant uuid := '33333333-3333-3333-3333-333333333301';
  r_draft constant uuid := '33333333-3333-3333-3333-333333333302';
  r_keep constant uuid := '33333333-3333-3333-3333-333333333303';
  due1 constant timestamptz := now() + interval '1 day';
  st_pull text;
  st_draft text;
  st_keep text;
  n int;
begin
  select max(s.status) filter (where s.review_id = r_pull),
         max(s.status) filter (where s.review_id = r_draft),
         max(s.status) filter (where s.review_id = r_keep)
    into st_pull, st_draft, st_keep
    from public.submit_reviews(jsonb_build_array(
      public.t_mk(r_pull,  'vocab:u-pull',  3, now() - interval '3 minutes', today, due1, 2),
      public.t_mk(r_draft, 'vocab:u-draft', 3, now() - interval '2 minutes', today, due1, 1),
      public.t_mk(r_keep,  'vocab:u-keep',  3, now() - interval '1 minute',  today, due1, 2))) s;
  if st_pull is distinct from 'rejected' or st_draft is distinct from 'rejected' then
    raise exception 'FAIL thẻ không published phải rejected: pull=%, draft=%', st_pull, st_draft;
  end if;
  if st_keep is distinct from 'accepted' then
    raise exception 'FAIL lượt hợp lệ trong cùng lô phải accepted, nhận %', st_keep;
  end if;

  select count(*) into n from public.review_logs where card_id in ('vocab:u-pull', 'vocab:u-draft');
  if n <> 0 then raise exception 'FAIL không được ghi review_logs cho thẻ không published (% dòng)', n; end if;
  if exists (select 1 from public.card_states where card_id = 'vocab:u-draft') then
    raise exception 'FAIL không được tạo card_states cho thẻ nháp';
  end if;
  if (select reps from public.card_states where card_id = 'vocab:u-pull') <> 1 then
    raise exception 'FAIL card_states của thẻ đã gỡ không được đổi';
  end if;
  if (select reps from public.card_states where card_id = 'vocab:u-keep') <> 2 then
    raise exception 'FAIL card_states của thẻ published phải được cập nhật';
  end if;
  raise notice 'OK submit_reviews từ chối thẻ không published, lô vẫn ghi lượt hợp lệ';
end $$;

-- 3. Lịch sử giữ nguyên: published lại thì thẻ trở lại hàng đợi ----------------------------------------
reset role;
update public.cards set published = true where id = 'vocab:u-pull';
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f1', 'role', 'authenticated')::text, true);

do $$
declare
  q jsonb;
begin
  q := public.get_today_queue((now() at time zone 'utc')::date, now() + interval '2 days');
  if not exists (select 1 from jsonb_array_elements(q -> 'due') e where e -> 'card' ->> 'id' = 'vocab:u-pull') then
    raise exception 'FAIL thẻ published lại phải trở về hàng đợi (lịch cũ còn)';
  end if;
  raise notice 'OK thẻ published lại trở về hàng đợi với lịch cũ';
end $$;

reset role;
rollback;
