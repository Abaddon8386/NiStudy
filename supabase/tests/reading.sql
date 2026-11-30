-- Kiểm thủ công đọc hiểu: RLS reading_passages/reading_attempts, RPC submit_reading, XP trong get_dashboard.
-- Chạy trong SQL editor của project nihongo-dev SAU KHI áp migration 20261129000001_reading.sql
-- (và các migration trước nó). Toàn bộ nằm trong một transaction và ROLLBACK ở cuối.
-- Kết quả: xem thông báo NOTICE "OK ..."; bất kỳ lỗi nào là EXCEPTION "FAIL ...".
-- Bài thử dùng id "t-rd-..." để không lẫn với nội dung thật trên dev.

begin;

-- 0. Seed (vai trò hiện tại, thường là postgres) ------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email)
values
  ('00000000-0000-0000-0000-0000000000f6', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'read-a@example.test'),
  ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'read-b@example.test');

-- 3 câu hỏi, đáp án đúng lần lượt 0, 1, 2.
insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, paragraphs, glossary, questions, published)
select v.id, 'N5', v.sort, 'Bài thử ' || v.id, 'わたしの 名前', 'わたしの 名前[なまえ]', 'thử',
  '[[{"ja":"はじめまして。","ruby":"はじめまして。","vi":"Xin chào."}]]'::jsonb,
  '[{"word":"名前","reading":"なまえ","vi":"tên"}]'::jsonb,
  '[{"prompt_ja":"q1","prompt_ruby":"q1","prompt_vi":"c1","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":0,"explain_vi":"e"},
    {"prompt_ja":"q2","prompt_ruby":"q2","prompt_vi":"c2","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":1,"explain_vi":"e"},
    {"prompt_ja":"q3","prompt_ruby":"q3","prompt_vi":"c3","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":2,"explain_vi":"e"}]'::jsonb,
  v.pub
from (values ('t-rd-1', -3, true), ('t-rd-2', -2, true), ('t-rd-draft', -1, false)) as v(id, sort, pub);

-- Hồ sơ do trigger on_auth_user_created tạo khi chèn auth.users.

-- 1. anon: chỉ thấy bài published, không ghi được, không gọi được RPC ---------------------------
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

do $$
declare n int;
begin
  select count(*) into n from public.reading_passages where id like 't-rd-%';
  if n <> 2 then raise exception 'FAIL anon thấy % bài (mong đợi 2 bài published)', n; end if;
  raise notice 'OK anon chỉ thấy bài published';
  begin
    insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic)
    values ('t-rd-evil', 'N5', 1, 't', 't', 't', 't');
    raise exception 'FAIL anon ghi được reading_passages';
  exception when insufficient_privilege then
    raise notice 'OK anon không INSERT được reading_passages';
  end;
  begin
    update public.reading_passages set title = 'x';
    raise exception 'FAIL anon sửa được reading_passages';
  exception when insufficient_privilege then
    raise notice 'OK anon không UPDATE được reading_passages';
  end;
  begin
    delete from public.reading_passages;
    raise exception 'FAIL anon xóa được reading_passages';
  exception when insufficient_privilege then
    raise notice 'OK anon không DELETE được reading_passages';
  end;
  begin
    perform 1 from public.reading_attempts;
    raise exception 'FAIL anon đọc được reading_attempts';
  exception when insufficient_privilege then
    raise notice 'OK anon không đọc được reading_attempts';
  end;
  begin
    perform public.submit_reading('t-rd-1', (now() at time zone 'utc')::date, array[0, 1, 2]);
    raise exception 'FAIL anon gọi được submit_reading';
  exception when insufficient_privilege then
    raise notice 'OK anon không gọi được submit_reading';
  end;
end $$;

-- 2. authenticated không có sub: từ chối -----------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated')::text, true);

do $$
begin
  begin
    perform public.submit_reading('t-rd-1', (now() at time zone 'utc')::date, array[0, 1, 2]);
    raise exception 'FAIL submit_reading chạy khi auth.uid() null';
  exception when invalid_authorization_specification then
    raise notice 'OK submit_reading từ chối khi auth.uid() null';
  end;
end $$;

-- 3. User A: đọc, không ghi trực tiếp, chấm điểm ---------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f6', 'role', 'authenticated')::text, true);

do $$
declare
  n int;
  today date := (now() at time zone 'utc')::date;
  r jsonb;
begin
  select count(*) into n from public.reading_passages where id like 't-rd-%';
  if n <> 2 then raise exception 'FAIL authenticated thấy % bài (mong đợi 2)', n; end if;
  raise notice 'OK authenticated chỉ thấy bài published';

  begin
    insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic)
    values ('t-rd-evil', 'N5', 1, 't', 't', 't', 't');
    raise exception 'FAIL authenticated ghi được reading_passages';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không INSERT được reading_passages';
  end;
  begin
    insert into public.reading_attempts (user_id, passage_id, study_date, answers, correct, total)
    values ('00000000-0000-0000-0000-0000000000f6', 't-rd-1', today, array[0, 1, 2]::smallint[], 3, 3);
    raise exception 'FAIL authenticated ghi trực tiếp được reading_attempts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không INSERT được reading_attempts';
  end;
  begin
    update public.reading_attempts set correct = 3;
    raise exception 'FAIL authenticated sửa được reading_attempts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không UPDATE được reading_attempts';
  end;
  begin
    delete from public.reading_attempts;
    raise exception 'FAIL authenticated xóa được reading_attempts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không DELETE được reading_attempts';
  end;

  -- chấm đúng: đáp án 0,1,2 đúng cả ba; lần đầu 2/3 (câu 3 sai)
  r := public.submit_reading('t-rd-1', today, array[0, 1, 0]);
  if r ->> 'status' <> 'accepted' or (r ->> 'correct')::int <> 2 or (r ->> 'total')::int <> 3 then
    raise exception 'FAIL submit_reading lần đầu trả %', r;
  end if;
  raise notice 'OK submit_reading chấm 2/3 và accepted';

  -- trùng cùng ngày: trả điểm đã lưu, không thêm dòng, không đổi điểm dù đáp án khác
  r := public.submit_reading('t-rd-1', today, array[0, 1, 2]);
  if r ->> 'status' <> 'duplicate' or (r ->> 'correct')::int <> 2 or (r ->> 'total')::int <> 3 then
    raise exception 'FAIL submit_reading trùng ngày trả %', r;
  end if;
  select count(*) into n from public.reading_attempts where passage_id = 't-rd-1';
  if n <> 1 then raise exception 'FAIL duplicate thêm dòng (% dòng)', n; end if;
  raise notice 'OK submit_reading cùng ngày trả duplicate với điểm đã lưu, không thêm dòng';

  -- ngày khác (hôm qua): lượt mới
  r := public.submit_reading('t-rd-1', today - 1, array[0, 1, 2]);
  if r ->> 'status' <> 'accepted' or (r ->> 'correct')::int <> 3 then
    raise exception 'FAIL submit_reading ngày khác trả %', r;
  end if;
  raise notice 'OK submit_reading ngày khác là lượt mới';

  -- đầu vào sai
  begin
    perform public.submit_reading('t-rd-2', today, array[0, 1]);
    raise exception 'FAIL submit_reading nhận sai độ dài (thiếu)';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối thiếu đáp án';
  end;
  begin
    perform public.submit_reading('t-rd-2', today, array[0, 1, 2, 3]);
    raise exception 'FAIL submit_reading nhận sai độ dài (thừa)';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối thừa đáp án';
  end;
  begin
    perform public.submit_reading('t-rd-2', today, array[0, 1, 4]);
    raise exception 'FAIL submit_reading nhận đáp án 4';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối đáp án > 3';
  end;
  begin
    perform public.submit_reading('t-rd-2', today, array[0, -1, 2]);
    raise exception 'FAIL submit_reading nhận đáp án âm';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối đáp án âm';
  end;
  begin
    perform public.submit_reading('t-rd-2', today, array[0, null, 2]);
    raise exception 'FAIL submit_reading nhận đáp án null';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối đáp án null';
  end;
  begin
    perform public.submit_reading('t-rd-2', today, null);
    raise exception 'FAIL submit_reading nhận mảng null';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối tham số null';
  end;
  begin
    perform public.submit_reading('t-rd-2', today + 10, array[0, 1, 2]);
    raise exception 'FAIL submit_reading nhận ngày lệch > 2';
  exception when invalid_parameter_value then
    raise notice 'OK submit_reading từ chối ngày lệch > 2';
  end;
  begin
    perform public.submit_reading('t-rd-draft', today, array[0, 1, 2]);
    raise exception 'FAIL submit_reading nhận bài unpublished';
  exception when no_data_found then
    raise notice 'OK submit_reading từ chối bài unpublished';
  end;
  begin
    perform public.submit_reading('t-rd-khong-co', today, array[0, 1, 2]);
    raise exception 'FAIL submit_reading nhận bài không tồn tại';
  exception when no_data_found then
    raise notice 'OK submit_reading từ chối bài không tồn tại';
  end;
  select count(*) into n from public.reading_attempts where passage_id in ('t-rd-2', 't-rd-draft');
  if n <> 0 then raise exception 'FAIL lỗi vẫn để lại % dòng attempts', n; end if;
end $$;

-- 4. get_dashboard: XP = điểm đọc (2 hôm nay + 3 hôm qua), chưa có ôn/trắc nghiệm ------------------
do $$
declare
  today date := (now() at time zone 'utc')::date;
  d jsonb;
begin
  d := public.get_dashboard(today, now() + interval '1 day');
  if (d ->> 'xp_total')::int <> 5 then raise exception 'FAIL xp_total = % (mong đợi 5)', d ->> 'xp_total'; end if;
  if (d ->> 'xp_today')::int <> 2 then raise exception 'FAIL xp_today = % (mong đợi 2)', d ->> 'xp_today'; end if;
  if (d ->> 'streak')::int <> 0 or (d ->> 'total_days')::int <> 0 or (d ->> 'studied_today')::boolean then
    raise exception 'FAIL bài đọc không được tính vào ngày học/chuỗi: %', d;
  end if;
  raise notice 'OK get_dashboard cộng điểm đọc vào XP, không tính ngày học/chuỗi';
end $$;

-- 5. User B không thấy attempt của A, lượt của B độc lập ------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f7', 'role', 'authenticated')::text, true);

do $$
declare
  n int;
  r jsonb;
begin
  select count(*) into n from public.reading_attempts;
  if n <> 0 then raise exception 'FAIL user B thấy % attempt của người khác', n; end if;
  raise notice 'OK user B không thấy attempt của A';
  r := public.submit_reading('t-rd-1', (now() at time zone 'utc')::date, array[0, 1, 2]);
  if r ->> 'status' <> 'accepted' or (r ->> 'correct')::int <> 3 then
    raise exception 'FAIL user B nộp bị ảnh hưởng bởi A: %', r;
  end if;
  raise notice 'OK user B nộp độc lập với A';
end $$;

-- 6. Xóa user cascade attempts --------------------------------------------------------------------------
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000f6';

do $$
declare n int;
begin
  select count(*) into n from public.reading_attempts where user_id = '00000000-0000-0000-0000-0000000000f6';
  if n <> 0 then raise exception 'FAIL xóa user còn % attempt', n; end if;
  select count(*) into n from public.reading_attempts where user_id = '00000000-0000-0000-0000-0000000000f7';
  if n <> 1 then raise exception 'FAIL xóa user A làm mất attempt của B (% dòng)', n; end if;
  raise notice 'OK xóa user cascade reading_attempts';
end $$;

rollback;
