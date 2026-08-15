-- =====================================================================
-- LỊCH XE - đặt lịch (booking) + lịch bận (car_blocks) + khoá lịch web
-- Chạy trong Supabase SQL Editor. An toàn khi chạy lại (idempotent).
--
-- Quy trình (giống chothuexetulai):
--   • KHOÁ LỊCH WEBSITE = ĐƠN đã CHẮC CHẮN (status = deposit / renting, có ngày)
--                          ∪ LỊCH BẬN admin đặt (car_blocks).
--   • Đơn new/contacted (chưa cọc) KHÔNG khoá website - chỉ hiển thị ở lịch admin.
--   • Website đọc hàm public car_busy() để KHOÁ các khoảng đó trong bộ chọn ngày.
-- =====================================================================

-- 1) Lịch bận do admin đặt (bảo dưỡng / giữ xe riêng) - khoá lịch thuê.
create table if not exists public.car_blocks (
  id         uuid primary key default gen_random_uuid(),
  car_id     uuid not null references public.cars(id) on delete cascade,
  start_at   timestamptz not null,
  end_at     timestamptz not null,
  reason     text,
  created_at timestamptz not null default now()
);
create index if not exists car_blocks_car_idx on public.car_blocks (car_id, start_at, end_at);

alter table public.car_blocks enable row level security;

-- Lý do huỷ đơn (khi trạng thái = cancelled) - thêm nếu chưa có.
alter table public.inquiries add column if not exists cancel_reason text;
-- Tiền cọc đã nhận (VND) - cho luồng đặt cọc.
alter table public.inquiries add column if not exists deposit_amount numeric;

-- Chỉ QUẢN TRỊ đọc/ghi lịch bận.
drop policy if exists "car_blocks_admin_all" on public.car_blocks;
create policy "car_blocks_admin_all" on public.car_blocks
  for all using (public.is_admin()) with check (public.is_admin());

-- 2) Hàm PUBLIC trả về KHOẢNG BẬN của 1 xe (từ hiện tại trở đi).
--    Chỉ lộ ngày/giờ + loại + lý do - KHÔNG lộ thông tin khách hàng.
--    CHỈ khoá khi đơn đã CHẮC CHẮN: đã đặt cọc (deposit) hoặc đang thuê (renting).
create or replace function public.car_busy(p_car_id uuid)
returns table (start_at timestamptz, end_at timestamptz, kind text, reason text)
language sql
security definer
stable
set search_path = public
as $$
  select i.start_at, i.end_at, 'booking'::text, null::text
  from public.inquiries i
  where i.car_id = p_car_id
    and i.status in ('deposit', 'renting')
    and i.start_at is not null and i.end_at is not null
    and i.end_at > now()
  union all
  select b.start_at, b.end_at, 'block'::text, b.reason
  from public.car_blocks b
  where b.car_id = p_car_id
    and b.end_at > now()
  order by 1;
$$;

revoke all on function public.car_busy(uuid) from public;
grant execute on function public.car_busy(uuid) to anon, authenticated;

-- 3) ID các xe ĐANG BẬN NGAY BÂY GIỜ (đã cọc / đang thuê / lịch bận) - cho badge ở website.
create or replace function public.busy_car_ids()
returns setof uuid
language sql
security definer
stable
set search_path = public
as $$
  select i.car_id from public.inquiries i
  where i.status in ('deposit', 'renting')
    and i.start_at is not null and i.end_at is not null
    and i.start_at <= now() and i.end_at > now()
  union
  select b.car_id from public.car_blocks b
  where b.start_at <= now() and b.end_at > now();
$$;

revoke all on function public.busy_car_ids() from public;
grant execute on function public.busy_car_ids() to anon, authenticated;
