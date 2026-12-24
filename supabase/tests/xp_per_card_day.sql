-- Kiểm thủ công XP ôn thẻ theo thẻ khác nhau mỗi ngày học (get_dashboard).
-- Chạy trong SQL editor của project nihongo-dev SAU KHI áp migration 20261225000001_xp_per_card_day.sql.
-- Toàn bộ nằm trong một transaction và ROLLBACK ở cuối: không để lại dữ liệu.
-- Kết quả: xem thông báo NOTICE "OK ..."; bất kỳ lỗi nào là EXCEPTION "FAIL ...".

begin;

-- 0. Seed -------------------------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'xp-a@example.test');

insert into public.cards (id, kind, level, sort_order, published) values
  ('vocab:xp-1', 'vocab', 'N5', 999101, true),
  ('vocab:xp-2', 'vocab', 'N5', 999102, true);

insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, published)
values ('xp-rd-1', 'N5', 999101, 't', 't', 't', 't', true);

-- 1. Các ca (rev: [ngày, thẻ]); hôm nay = 2026-11-19, hôm qua = 2026-11-18 ------------------------------
reset role;

do $$
declare
  v_a constant uuid := '00000000-0000-0000-0000-0000000000d1';
  v_today constant date := date '2026-11-19';
  v_cases constant jsonb := $json$[
    {"name": "một thẻ 3 lượt cùng ngày → 1",
     "rev": [["2026-11-19", "vocab:xp-1"], ["2026-11-19", "vocab:xp-1"], ["2026-11-19", "vocab:xp-1"]],
     "quiz": [], "read": [], "bonus": [], "xp_total": 1, "xp_today": 1},
    {"name": "hai thẻ khác nhau cùng ngày → 2",
     "rev": [["2026-11-19", "vocab:xp-1"], ["2026-11-19", "vocab:xp-2"], ["2026-11-19", "vocab:xp-1"]],
     "quiz": [], "read": [], "bonus": [], "xp_total": 2, "xp_today": 2},
    {"name": "cùng thẻ ở hai ngày → total 2, today 1",
     "rev": [["2026-11-19", "vocab:xp-1"], ["2026-11-19", "vocab:xp-1"], ["2026-11-18", "vocab:xp-1"], ["2026-11-18", "vocab:xp-1"]],
     "quiz": [], "read": [], "bonus": [], "xp_total": 2, "xp_today": 1},
    {"name": "ngày khác không vào xp_today",
     "rev": [["2026-11-18", "vocab:xp-1"], ["2026-11-18", "vocab:xp-2"]],
     "quiz": [], "read": [], "bonus": [], "xp_total": 2, "xp_today": 0},
    {"name": "trắc nghiệm, đọc, thưởng cộng như cũ",
     "rev": [["2026-11-19", "vocab:xp-1"], ["2026-11-19", "vocab:xp-1"]],
     "quiz": [{"d": "2026-11-19", "c": 7}, {"d": "2026-11-18", "c": 3}],
     "read": [{"d": "2026-11-19", "c": 2}],
     "bonus": ["2026-11-19", "2026-11-18"],
     "xp_total": 23, "xp_today": 15}
  ]$json$::jsonb;
  v_case jsonb;
  v_i int;
  v_r jsonb;
  v_q jsonb;
  v_d text;
  v_res jsonb;
begin
  for v_case in select * from jsonb_array_elements(v_cases) loop
    reset role;
    delete from public.review_logs where user_id = v_a;
    delete from public.quiz_attempts where user_id = v_a;
    delete from public.reading_attempts where user_id = v_a;
    delete from public.daily_bonus where user_id = v_a;

    v_i := 0;
    for v_r in select * from jsonb_array_elements(v_case -> 'rev') loop
      v_i := v_i + 1;
      insert into public.review_logs
        (user_id, review_id, card_id, rating, reviewed_at, study_date, session_id, is_new, state_after)
      values
        (v_a, ('00000000-0000-0000-0000-' || lpad((700 + v_i)::text, 12, '0'))::uuid,
         v_r ->> 1, 3,
         (((v_r ->> 0)::date + time '12:00') at time zone 'utc') + make_interval(secs => v_i),
         (v_r ->> 0)::date, null, false, '{}'::jsonb);
    end loop;

    v_i := 0;
    for v_q in select * from jsonb_array_elements(v_case -> 'quiz') loop
      v_i := v_i + 1;
      insert into public.quiz_attempts (user_id, quiz_id, study_date, correct)
      values (v_a, ('22222222-2222-2222-2222-' || lpad(v_i::text, 12, '0'))::uuid,
              (v_q ->> 'd')::date, (v_q ->> 'c')::smallint);
    end loop;

    for v_q in select * from jsonb_array_elements(v_case -> 'read') loop
      insert into public.reading_attempts (user_id, passage_id, study_date, answers, correct, total)
      values (v_a, 'xp-rd-1', (v_q ->> 'd')::date, array[0, 1, 2]::smallint[], (v_q ->> 'c')::smallint, 3);
    end loop;

    for v_d in select jsonb_array_elements_text(v_case -> 'bonus') loop
      insert into public.daily_bonus (user_id, study_date) values (v_a, v_d::date);
    end loop;

    set local role authenticated;
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
    v_res := public.get_dashboard(v_today, (v_today + 1)::timestamptz);
    reset role;

    if (v_res ->> 'xp_total')::int is distinct from (v_case ->> 'xp_total')::int
       or (v_res ->> 'xp_today')::int is distinct from (v_case ->> 'xp_today')::int then
      raise exception 'FAIL ca "%": xp_total=% xp_today=%, mong đợi % và %',
        v_case ->> 'name', v_res ->> 'xp_total', v_res ->> 'xp_today',
        v_case ->> 'xp_total', v_case ->> 'xp_today';
    end if;
    raise notice 'OK ca "%"', v_case ->> 'name';
  end loop;
end $$;

rollback;
