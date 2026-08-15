-- =====================================================================
-- Cấu hình email SMTP (Gmail App Password) - gửi xác nhận đặt xe.
-- Chạy trong Supabase SQL Editor. Cần đã chạy migrate-profiles.sql trước
-- (dùng hàm public.is_admin()).
-- =====================================================================
-- Bảng chỉ có 1 dòng (id = 1). Chứa App Password nên KHÔNG cho public đọc:
-- chỉ QUẢN TRỊ đọc/ghi; Edge Function dùng service_role để đọc khi gửi.

create table if not exists public.booking_email (
  id         smallint primary key default 1,
  enabled    boolean not null default false,
  smtp_host  text not null default 'smtp.gmail.com',
  smtp_port  int  not null default 465,
  smtp_user  text not null default '',   -- địa chỉ Gmail
  smtp_pass  text not null default '',   -- App Password (16 ký tự)
  mail_from  text not null default '',   -- tên hiển thị người gửi
  mail_to    text not null default '',   -- email quản trị nhận thông báo đặt xe (tuỳ chọn)
  updated_at timestamptz not null default now(),
  constraint booking_email_singleton check (id = 1)
);

alter table public.booking_email enable row level security;

-- Chỉ quản trị đọc/ghi (chứa mật khẩu → không mở cho public).
drop policy if exists "booking_email_admin_all" on public.booking_email;
create policy "booking_email_admin_all" on public.booking_email
  for all using (public.is_admin()) with check (public.is_admin());

-- Tạo sẵn 1 dòng cấu hình rỗng.
insert into public.booking_email (id) values (1) on conflict (id) do nothing;
