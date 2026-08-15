-- ============================================================
--  Bổ sung cột NGÀY THUÊ + hình thức nhận cho bảng liên hệ.
--  Chạy trong Supabase → SQL Editor → Run (an toàn chạy lại).
-- ============================================================
alter table public.inquiries add column if not exists start_at         timestamptz;
alter table public.inquiries add column if not exists end_at           timestamptz;
alter table public.inquiries add column if not exists pickup           text;   -- 'self' | 'delivery'
alter table public.inquiries add column if not exists delivery_address text;   -- địa chỉ giao xe (khi pickup='delivery')
