-- =====================================================================
-- Bổ sung cho bảng inquiries: ảnh khách + liên kết tài khoản khách.
-- Chạy trong Supabase SQL Editor (an toàn chạy lại). Cần đã chạy
-- migrate-profiles.sql trước (dùng hàm public.is_admin()).
-- =====================================================================

-- Ảnh đại diện khách (để hiện trong admin).
alter table public.inquiries
  add column if not exists avatar_url text not null default '';

-- Liên kết đơn với tài khoản khách đã đăng nhập (để khách xem "Lịch hẹn của tôi").
alter table public.inquiries
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists inquiries_user_idx on public.inquiries (user_id);

-- RLS đọc: QUẢN TRỊ đọc tất cả; KHÁCH chỉ đọc đơn của CHÍNH MÌNH.
-- (Trước đây mọi tài khoản đăng nhập đều đọc được tất cả - đã siết lại.)
drop policy if exists inq_select on public.inquiries;
create policy inq_select on public.inquiries
  for select to authenticated
  using (public.is_admin() or auth.uid() = user_id);

-- =====================================================================
-- BACKFILL: gán user_id cho các đơn CŨ theo email / số điện thoại khớp
-- với tài khoản khách, để chúng hiện trong "Lịch hẹn của tôi".
-- (Chạy được nhiều lần - chỉ đụng đơn chưa gán.)
-- =====================================================================
-- Theo email
update public.inquiries i
set user_id = p.id
from public.profiles p
where i.user_id is null
  and coalesce(i.email, '') <> ''
  and lower(i.email) = lower(coalesce(p.email, ''));

-- Theo số điện thoại (bỏ ký tự không phải số)
update public.inquiries i
set user_id = p.id
from public.profiles p
where i.user_id is null
  and coalesce(p.phone, '') <> ''
  and regexp_replace(coalesce(i.phone, ''), '\D', '', 'g') = regexp_replace(p.phone, '\D', '', 'g');
