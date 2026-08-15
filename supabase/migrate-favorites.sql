-- =====================================================================
-- Xe yêu thích theo tài khoản khách hàng - chạy trong Supabase SQL Editor.
-- =====================================================================
create table if not exists public.favorites (
  user_id    uuid not null references auth.users(id) on delete cascade,
  car_id     uuid not null references public.cars(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, car_id)
);

alter table public.favorites enable row level security;

-- Mỗi người chỉ đọc/ghi danh sách yêu thích của CHÍNH MÌNH.
drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
