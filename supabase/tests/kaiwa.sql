-- Kiểm thủ công kaiwa: bảng kaiwa_scripts, RLS (published), quyền ghi.
-- Chạy trong SQL editor của project nihongo-dev SAU KHI áp migration 20261201000001_kaiwa.sql.
-- Toàn bộ nằm trong một transaction và ROLLBACK ở cuối.
-- Kết quả: xem thông báo NOTICE "OK ..."; bất kỳ lỗi nào là EXCEPTION "FAIL ...".
-- Kịch bản thử dùng id "t-kw-..." để không lẫn với nội dung thật trên dev.

begin;

-- 0. Seed (vai trò hiện tại, thường là postgres) ------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000000f9', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'kaiwa-a@example.test');

insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi, speakers, turns, published)
select v.id, 'N5', v.sort, 'Kịch bản thử ' || v.id, 'コンビニで', 'コンビニで', 'Bạn mua đồ.', 'Bạn là khách hàng.',
  '[{"id":"p","name":"てんいん","name_vi":"Nhân viên"},{"id":"u","name":"あなた","name_vi":"Bạn"}]'::jsonb,
  '[{"speaker":"p","ja":"いらっしゃいませ。","ruby":"いらっしゃいませ。","vi":"Xin mời."},
    {"speaker":"u","options":[
      {"ja":"これを ください。","ruby":"これを ください。","vi":"Cho tôi cái này.","correct":true,"feedback_vi":"Đúng."},
      {"ja":"これが ください。","ruby":"これが ください。","vi":"Sai trợ từ.","correct":false,"feedback_vi":"Dùng を."},
      {"ja":"さようなら。","ruby":"さようなら。","vi":"Tạm biệt.","correct":false,"feedback_vi":"Lạc đề."}]}]'::jsonb,
  v.pub
from (values ('t-kw-1', -3, true), ('t-kw-draft', -2, false)) as v(id, sort, pub);

do $$
begin
  begin
    insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi)
    values ('t-kw-bad', 'N3', 1, 't', 't', 't', 't', 't');
    raise exception 'FAIL level lạ được chấp nhận';
  exception when check_violation then
    raise notice 'OK level lạ bị từ chối';
  end;
  begin
    insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi, turns)
    values ('t-kw-bad2', 'N5', 1, 't', 't', 't', 't', 't', '{"a":1}'::jsonb);
    raise exception 'FAIL turns không phải mảng được chấp nhận';
  exception when check_violation then
    raise notice 'OK turns không phải mảng bị từ chối';
  end;
  begin
    insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi)
    values ('t-kw-bad3', 'N5', 1, 't', 't', 't', null, 't');
    raise exception 'FAIL scene_vi null được chấp nhận';
  exception when not_null_violation then
    raise notice 'OK scene_vi bắt buộc';
  end;
end $$;

-- 1. anon: thấy published, không thấy nháp, không ghi được ---------------------------------------
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);

do $$
declare n int; tn int;
begin
  select count(*) into n from public.kaiwa_scripts where id like 't-kw-%';
  if n <> 1 then raise exception 'FAIL anon thấy % kịch bản (mong đợi 1 bản published)', n; end if;
  select jsonb_array_length(turns) into tn from public.kaiwa_scripts where id = 't-kw-1';
  if tn <> 2 then raise exception 'FAIL anon không đọc được turns'; end if;
  raise notice 'OK anon đọc được kịch bản published, không thấy bản nháp';
  begin
    insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi, published)
    values ('t-kw-anon', 'N5', 9, 't', 't', 't', 't', 't', true);
    raise exception 'FAIL anon INSERT được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK anon không INSERT được';
  end;
  begin
    update public.kaiwa_scripts set title = 'x' where id = 't-kw-1';
    raise exception 'FAIL anon UPDATE được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK anon không UPDATE được';
  end;
  begin
    delete from public.kaiwa_scripts where id = 't-kw-1';
    raise exception 'FAIL anon DELETE được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK anon không DELETE được';
  end;
end $$;

-- 2. authenticated: cùng quyền đọc, không ghi được -----------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f9', 'role', 'authenticated')::text, true);

do $$
declare n int;
begin
  select count(*) into n from public.kaiwa_scripts where id like 't-kw-%';
  if n <> 1 then raise exception 'FAIL authenticated thấy % kịch bản (mong đợi 1)', n; end if;
  raise notice 'OK authenticated đọc được kịch bản published, không thấy bản nháp';
  begin
    insert into public.kaiwa_scripts (id, level, sort, title, title_ja, title_ruby, scene_vi, role_vi, published)
    values ('t-kw-auth', 'N5', 9, 't', 't', 't', 't', 't', true);
    raise exception 'FAIL authenticated INSERT được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không INSERT được';
  end;
  begin
    update public.kaiwa_scripts set published = true where id = 't-kw-draft';
    raise exception 'FAIL authenticated UPDATE được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không UPDATE được';
  end;
  begin
    delete from public.kaiwa_scripts where id = 't-kw-1';
    raise exception 'FAIL authenticated DELETE được kaiwa_scripts';
  exception when insufficient_privilege then
    raise notice 'OK authenticated không DELETE được';
  end;
end $$;

-- 3. service_role: ghi được và thấy cả bản nháp ----------------------------------------------------
reset role;
set local role service_role;

do $$
declare n int;
begin
  select count(*) into n from public.kaiwa_scripts where id like 't-kw-%';
  if n <> 2 then raise exception 'FAIL service_role thấy % kịch bản (mong đợi 2 gồm bản nháp)', n; end if;
  update public.kaiwa_scripts set title = 'đã sửa' where id = 't-kw-draft';
  raise notice 'OK service_role đọc cả bản nháp và ghi được';
end $$;

rollback;
