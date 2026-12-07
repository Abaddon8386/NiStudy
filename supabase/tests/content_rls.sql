-- Kiểm thủ công RLS nội dung: anon/authenticated chỉ đọc thẻ published và chi tiết của thẻ đó.
-- Chạy trong SQL editor của project nihongo-dev SAU KHI áp migration 20261207000002_content_published_only.sql.
-- Một transaction, ROLLBACK ở cuối. Thẻ thử dùng id "*:t-rls-*", sort_order âm.

begin;

insert into auth.users (id, instance_id, aud, role, email)
values ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-000000000000',
        'authenticated', 'authenticated', 'content-rls@example.test');

insert into public.cards (id, kind, level, sort_order, published) values
  ('kana:t-rls-pub',  'kana',    null, -9001, true),
  ('kana:t-rls-draft','kana',    null, -9002, false),
  ('vocab:t-rls-pub', 'vocab',   'N5', -9001, true),
  ('vocab:t-rls-draft','vocab',  'N5', -9002, false),
  ('kanji:t-rls-pub', 'kanji',   'N5', -9001, true),
  ('kanji:t-rls-draft','kanji',  'N5', -9002, false),
  ('grammar:t-rls-pub','grammar','N5', -9001, true),
  ('grammar:t-rls-draft','grammar','N5', -9002, false);

insert into public.kana_details (card_id, script, kana, romaji, grp) values
  ('kana:t-rls-pub', 'hira', 'あ', 'a', 'basic'), ('kana:t-rls-draft', 'hira', 'い', 'i', 'basic');
insert into public.vocab_details (card_id, jmdict_seq, word, reading, meaning_vi) values
  ('vocab:t-rls-pub', 900101, '本', 'ほん', 'sách'), ('vocab:t-rls-draft', 900102, '水', 'みず', 'nước');
insert into public.kanji_details (card_id, kanji) values
  ('kanji:t-rls-pub', '日'), ('kanji:t-rls-draft', '月');
insert into public.grammar_details (card_id, point_id, level, sort, title, pattern, meaning_vi)
select c.id, substr(c.id, 9), 'N5', c.sort_order, 't', 'N は N です', 'N là N'
from public.cards c where c.kind = 'grammar' and c.id like '%t-rls-%';

create function public.t_rls_check(p_who text) returns void
language plpgsql set search_path = '' as $$
declare n int;
begin
  select count(*) into n from public.cards where id like '%:t-rls-%';
  if n <> 4 then raise exception 'FAIL % thấy % thẻ (mong đợi 4 published)', p_who, n; end if;
  select count(*) into n from public.cards where id like '%:t-rls-draft';
  if n <> 0 then raise exception 'FAIL % đọc được thẻ nháp', p_who; end if;

  select count(*) into n from public.kana_details where card_id like '%:t-rls-%';
  if n <> 1 then raise exception 'FAIL % thấy % kana_details (mong đợi 1)', p_who, n; end if;
  select count(*) into n from public.vocab_details where card_id like '%:t-rls-%';
  if n <> 1 then raise exception 'FAIL % thấy % vocab_details (mong đợi 1)', p_who, n; end if;
  select count(*) into n from public.kanji_details where card_id like '%:t-rls-%';
  if n <> 1 then raise exception 'FAIL % thấy % kanji_details (mong đợi 1)', p_who, n; end if;
  select count(*) into n from public.grammar_details where card_id like '%:t-rls-%';
  if n <> 1 then raise exception 'FAIL % thấy % grammar_details (mong đợi 1)', p_who, n; end if;

  select count(*) into n from public.vocab_details where card_id = 'vocab:t-rls-draft';
  if n <> 0 then raise exception 'FAIL % đọc được chi tiết của thẻ nháp', p_who; end if;
  raise notice 'OK % chỉ thấy thẻ published và chi tiết của nó', p_who;
end $$;
grant execute on function public.t_rls_check(text) to anon, authenticated;

-- 1. anon ---------------------------------------------------------------------------------------
set local role anon;
select set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
select public.t_rls_check('anon');

-- 2. authenticated ------------------------------------------------------------------------------
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000a7', 'role', 'authenticated')::text, true);
select public.t_rls_check('authenticated');

-- 3. service_role vẫn thấy cả nháp (script import) ---------------------------------------------------
reset role;
set local role service_role;
do $$
declare n int;
begin
  select count(*) into n from public.cards where id like '%:t-rls-%';
  if n <> 8 then raise exception 'FAIL service_role thấy % thẻ (mong đợi 8 gồm nháp)', n; end if;
  raise notice 'OK service_role thấy cả thẻ nháp';
end $$;

rollback;
