-- Kiểm thủ công nghe hội thoại: cột kind/scene_vi/speakers của reading_passages, RLS, submit_reading với bài nghe.
-- Chạy trong SQL editor của project nihongo-dev SAU KHI áp migration 20261130000001_listening.sql
-- (và các migration trước nó). Toàn bộ nằm trong một transaction và ROLLBACK ở cuối.
-- Kết quả: xem thông báo NOTICE "OK ..."; bất kỳ lỗi nào là EXCEPTION "FAIL ...".
-- Bài thử dùng id "t-ls-..." để không lẫn với nội dung thật trên dev.

begin;

-- 0. Seed (vai trò hiện tại, thường là postgres) ------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000000f8', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'listen-a@example.test');

-- Bài nghe: 2 người nói, 3 câu hỏi (đáp án đúng 0, 1, 2).
insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, kind, scene_vi, speakers, paragraphs, glossary, questions, published)
select v.id, 'N5', v.sort, 'Bài nghe thử ' || v.id, 'コンビニで', 'コンビニで', 'thử', 'listening', 'Hai người nói chuyện.',
  '[{"id":"a","name":"てんいん","name_vi":"Nhân viên"},{"id":"b","name":"ミン","name_vi":"Minh"}]'::jsonb,
  '[[{"speaker":"a","ja":"いらっしゃいませ。","ruby":"いらっしゃいませ。","vi":"Xin mời."},{"speaker":"b","ja":"これを ください。","ruby":"これを ください。","vi":"Cho tôi cái này."}]]'::jsonb,
  '[{"word":"これ","reading":"これ","vi":"cái này"}]'::jsonb,
  '[{"prompt_ja":"q1","prompt_ruby":"q1","prompt_vi":"c1","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":0,"explain_vi":"e"},
    {"prompt_ja":"q2","prompt_ruby":"q2","prompt_vi":"c2","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":1,"explain_vi":"e"},
    {"prompt_ja":"q3","prompt_ruby":"q3","prompt_vi":"c3","choices":["a","b","c","d"],"choices_vi":["a","b","c","d"],"answer":2,"explain_vi":"e"}]'::jsonb,
  v.pub
from (values ('t-ls-1', -3, true), ('t-ls-draft', -2, false)) as v(id, sort, pub);

-- Bài đọc thử không chỉ định kind: phải nhận mặc định 'reading'.
insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, published)
values ('t-ls-rd', 'N5', -1, 'Bài đọc thử', 't', 't', 'thử', true);

do $$
declare k text; sc text; sp jsonb;
begin
  select kind, scene_vi, speakers into k, sc, sp from public.reading_passages where id = 't-ls-rd';
  if k <> 'reading' or sc is not null or sp <> '[]'::jsonb then
    raise exception 'FAIL bài đọc mặc định: kind=%, scene_vi=%, speakers=%', k, sc, sp;
  end if;
  raise notice 'OK bài không chỉ định kind có kind=reading, scene_vi null, speakers []';

  begin
    insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, kind)
    values ('t-ls-bad', 'N5', 1, 't', 't', 't', 't', 'video');
    raise exception 'FAIL kind lạ được chấp nhận';
  exception when check_violation then
    raise notice 'OK kind lạ bị từ chối';
  end;
  begin
    insert into public.reading_passages (id, level, sort, title, title_ja, title_ruby, topic, speakers)
    values ('t-ls-bad2', 'N5', 1, 't', 't', 't', 't', '{"a":1}'::jsonb);
    raise exception 'FAIL speakers không phải mảng được chấp nhận';
  exception when check_violation then
    raise notice 'OK speakers không phải mảng bị từ chối';
  end;
end $$;

-- 1. anon: thấy bài nghe published, không thấy bản nháp, không ghi được -------------------------
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

do $$
declare n int; sp jsonb;
begin
  select count(*) into n from public.reading_passages where id like 't-ls-%' and kind = 'listening';
  if n <> 1 then raise exception 'FAIL anon thấy % bài nghe (mong đợi 1 bài published)', n; end if;
  select speakers into sp from public.reading_passages where id = 't-ls-1';
  if jsonb_array_length(sp) <> 2 then raise exception 'FAIL anon không đọc được speakers'; end if;
  raise notice 'OK anon đọc được bài nghe published (kind, speakers), không thấy bản nháp';
  select count(*) into n from public.reading_passages where id like 't-ls-%' and kind = 'reading';
  if n <> 1 then raise exception 'FAIL anon lọc kind=reading thấy % bài (mong đợi 1)', n; end if;
  raise notice 'OK lọc theo kind tách được bài đọc và bài nghe';
  begin
    update public.reading_passages set kind = 'listening' where id = 't-ls-rd';
    raise exception 'FAIL anon đổi được kind';
  exception when insufficient_privilege then
    raise notice 'OK anon không UPDATE được reading_passages';
  end;
end $$;

-- 2. authenticated: submit_reading chấm bài nghe và cộng XP như bài đọc -------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f8', 'role', 'authenticated')::text, true);

do $$
declare
  today date := (now() at time zone 'utc')::date;
  r jsonb;
  d jsonb;
  n int;
begin
  r := public.submit_reading('t-ls-1', today, array[0, 1, 0]);
  if r ->> 'status' <> 'accepted' or (r ->> 'correct')::int <> 2 or (r ->> 'total')::int <> 3 then
    raise exception 'FAIL submit_reading bài nghe trả %', r;
  end if;
  raise notice 'OK submit_reading chấm bài nghe 2/3 và accepted';

  r := public.submit_reading('t-ls-1', today, array[0, 1, 2]);
  if r ->> 'status' <> 'duplicate' or (r ->> 'correct')::int <> 2 then
    raise exception 'FAIL submit_reading bài nghe cùng ngày trả %', r;
  end if;
  select count(*) into n from public.reading_attempts where passage_id = 't-ls-1';
  if n <> 1 then raise exception 'FAIL duplicate bài nghe thêm dòng (% dòng)', n; end if;
  raise notice 'OK bài nghe cùng ngày trả duplicate, không thêm dòng';

  d := public.get_dashboard(today, now() + interval '1 day');
  if (d ->> 'xp_today')::int <> 2 or (d ->> 'xp_total')::int <> 2 then
    raise exception 'FAIL XP bài nghe: today=%, total=%', d ->> 'xp_today', d ->> 'xp_total';
  end if;
  if (d ->> 'streak')::int <> 0 or (d ->> 'total_days')::int <> 0 or (d ->> 'studied_today')::boolean then
    raise exception 'FAIL bài nghe không được tính vào ngày học/chuỗi: %', d;
  end if;
  raise notice 'OK bài nghe cộng XP, không tính ngày học/chuỗi';

  begin
    perform public.submit_reading('t-ls-draft', today, array[0, 1, 2]);
    raise exception 'FAIL submit_reading nhận bài nghe unpublished';
  exception when no_data_found then
    raise notice 'OK submit_reading từ chối bài nghe unpublished';
  end;
end $$;

rollback;
