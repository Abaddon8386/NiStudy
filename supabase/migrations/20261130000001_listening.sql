-- Giai đoạn F (Nghe hội thoại): bài nghe dùng chung bảng reading_passages (kind = 'listening'),
-- chung RPC submit_reading và reading_attempts. Không đổi policy, grant hay RPC.

alter table public.reading_passages
  add column kind text not null default 'reading' check (kind in ('reading', 'listening')),
  add column scene_vi text,
  add column speakers jsonb not null default '[]'::jsonb check (jsonb_typeof(speakers) = 'array');

create index reading_passages_kind_level_sort_idx on public.reading_passages (kind, level, sort);
