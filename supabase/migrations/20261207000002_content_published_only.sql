-- Nội dung nháp không được lộ cho anon/authenticated: chỉ đọc thẻ published và chi tiết của thẻ đó.
-- Các RPC SECURITY DEFINER (get_today_queue, get_dashboard, submit_reviews, submit_quiz) chạy bằng
-- quyền chủ sở hữu nên không bị ảnh hưởng; card_payload đã bị thu hồi execute với client.
-- service_role bỏ qua RLS (script import ghi và đọc đủ cả nháp).

drop policy if exists cards_select_all on public.cards;
create policy cards_select_published on public.cards
  for select to anon, authenticated using (published);

drop policy if exists kana_details_select_all on public.kana_details;
create policy kana_details_select_published on public.kana_details
  for select to anon, authenticated
  using (exists (select 1 from public.cards c where c.id = kana_details.card_id and c.published));

drop policy if exists vocab_details_select_all on public.vocab_details;
create policy vocab_details_select_published on public.vocab_details
  for select to anon, authenticated
  using (exists (select 1 from public.cards c where c.id = vocab_details.card_id and c.published));

drop policy if exists kanji_details_select_all on public.kanji_details;
create policy kanji_details_select_published on public.kanji_details
  for select to anon, authenticated
  using (exists (select 1 from public.cards c where c.id = kanji_details.card_id and c.published));

drop policy if exists grammar_details_select_all on public.grammar_details;
create policy grammar_details_select_published on public.grammar_details
  for select to anon, authenticated
  using (exists (select 1 from public.cards c where c.id = grammar_details.card_id and c.published));
