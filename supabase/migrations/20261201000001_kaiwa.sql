-- Giai đoạn G (Nói): kịch bản kaiwa. Bảng nội dung chỉ đọc cho client; ghi bằng service role
-- (script data:import). Không RPC, không bảng người dùng: tiến độ và bản ghi âm lưu cục bộ.
-- Project tắt tự cấp quyền API nên cấp quyền rõ ràng.

create table public.kaiwa_scripts (
  id text primary key,
  level text not null check (level in ('N5', 'N4')),
  sort int not null,
  title text not null,
  title_ja text not null,
  title_ruby text not null,
  scene_vi text not null,
  role_vi text not null,
  speakers jsonb not null default '[]'::jsonb check (jsonb_typeof(speakers) = 'array'),
  turns jsonb not null default '[]'::jsonb check (jsonb_typeof(turns) = 'array'),
  published boolean not null default false
);

create index kaiwa_scripts_level_sort_idx on public.kaiwa_scripts (level, sort);

alter table public.kaiwa_scripts enable row level security;

create policy kaiwa_scripts_select_published on public.kaiwa_scripts
  for select to anon, authenticated using (published);

revoke all on public.kaiwa_scripts from anon, authenticated;
grant select on public.kaiwa_scripts to anon, authenticated;
grant select, insert, update, delete on public.kaiwa_scripts to service_role;
