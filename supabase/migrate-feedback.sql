-- =====================================================================
-- BÌNH AN CAR — ĐÁNH GIÁ XE & BÌNH LUẬN BÀI VIẾT
-- Chạy SAU migrate-content.sql và migrate-profiles.sql (dùng public.is_admin()).
-- An toàn chạy lại nhiều lần (idempotent).
--
-- Luồng kiểm duyệt: khách gửi → trạng thái 'pending' (chưa hiện trên web)
-- → quản trị Duyệt ('approved') thì mới hiển thị, hoặc Từ chối ('rejected').
-- =====================================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1) ĐÁNH GIÁ XE — mỗi đánh giá gắn với một xe cụ thể
-- ------------------------------------------------------------
create table if not exists public.car_reviews (
  id          uuid primary key default gen_random_uuid(),
  car_id      uuid not null references public.cars(id) on delete cascade,
  name        text not null,
  phone       text not null default '',
  rating      int  not null check (rating between 1 and 5),
  content     text not null default '',
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- Phản hồi của chủ xe, hiện ngay dưới đánh giá trên website.
  admin_reply text not null default '',
  replied_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists car_reviews_car_idx on public.car_reviews (car_id, status, created_at desc);
create index if not exists car_reviews_status_idx on public.car_reviews (status, created_at desc);

-- ------------------------------------------------------------
-- 2) BÌNH LUẬN BÀI VIẾT — dùng cho cả Dịch vụ / Tin tức / Trang phụ
--    `parent_id` để trả lời một bình luận khác (một cấp).
-- ------------------------------------------------------------
create table if not exists public.post_comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts(id) on delete cascade,
  parent_id   uuid references public.post_comments(id) on delete cascade,
  name        text not null,
  email       text not null default '',
  content     text not null,
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  /** true = do quản trị viết (trả lời khách) — hiện huy hiệu "Quản trị". */
  is_admin    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, status, created_at);
create index if not exists post_comments_status_idx on public.post_comments (status, created_at desc);

-- ------------------------------------------------------------
-- 3) RLS — khách GỬI được, chỉ ĐỌC bản đã duyệt; quản trị toàn quyền
-- ------------------------------------------------------------
alter table public.car_reviews   enable row level security;
alter table public.post_comments enable row level security;

drop policy if exists car_reviews_insert on public.car_reviews;
create policy car_reviews_insert on public.car_reviews
  for insert to anon, authenticated with check (status = 'pending');

drop policy if exists car_reviews_read on public.car_reviews;
create policy car_reviews_read on public.car_reviews
  for select using (status = 'approved' or public.is_admin());

drop policy if exists car_reviews_admin on public.car_reviews;
create policy car_reviews_admin on public.car_reviews
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists post_comments_insert on public.post_comments;
create policy post_comments_insert on public.post_comments
  for insert to anon, authenticated with check (status = 'pending' and is_admin = false);

drop policy if exists post_comments_read on public.post_comments;
create policy post_comments_read on public.post_comments
  for select using (status = 'approved' or public.is_admin());

drop policy if exists post_comments_admin on public.post_comments;
create policy post_comments_admin on public.post_comments
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- 4) ĐIỂM TRUNG BÌNH CỦA XE — cột đệm trên bảng cars, tự cập nhật
--    bằng trigger để trang danh sách không phải đếm lại mỗi lần tải.
-- ------------------------------------------------------------
alter table public.cars
  add column if not exists rating_avg   numeric(2,1) not null default 0,
  add column if not exists rating_count int          not null default 0;

create or replace function public.sync_car_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  target := coalesce(new.car_id, old.car_id);
  update public.cars c
  set rating_avg = coalesce((
        select round(avg(r.rating)::numeric, 1) from public.car_reviews r
        where r.car_id = target and r.status = 'approved'), 0),
      rating_count = (
        select count(*) from public.car_reviews r
        where r.car_id = target and r.status = 'approved')
  where c.id = target;
  return null;
end $$;

drop trigger if exists car_reviews_sync on public.car_reviews;
create trigger car_reviews_sync
  after insert or update or delete on public.car_reviews
  for each row execute function public.sync_car_rating();

-- Tính lại một lượt cho dữ liệu đã có.
update public.cars c set
  rating_avg = coalesce((select round(avg(r.rating)::numeric, 1) from public.car_reviews r
                         where r.car_id = c.id and r.status = 'approved'), 0),
  rating_count = (select count(*) from public.car_reviews r
                  where r.car_id = c.id and r.status = 'approved');

-- Kiểm tra sau khi chạy:
--   SELECT status, count(*) FROM public.car_reviews GROUP BY status;
--   SELECT status, count(*) FROM public.post_comments GROUP BY status;
--   SELECT name, rating_avg, rating_count FROM public.cars LIMIT 5;
