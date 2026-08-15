-- =====================================================================
-- BÌNH AN CAR - NỘI DUNG WEBSITE: bài viết (Dịch vụ / Tin tức) + thư viện ảnh
-- Chạy SAU migrate-profiles.sql (dùng hàm public.is_admin()).
-- An toàn chạy lại nhiều lần (idempotent).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1) BÀI VIẾT - dùng chung cho trang Dịch vụ và trang Tin tức,
--    phân biệt bằng cột `type`. Nội dung lưu HTML do trình soạn
--    thảo sinh ra (đã lọc thẻ ở phía trình soạn thảo).
-- ------------------------------------------------------------
create table if not exists public.posts (
  id           uuid primary key default gen_random_uuid(),
  type         text not null check (type in ('service', 'news')),
  title        text not null,
  slug         text not null,
  excerpt      text not null default '',        -- mô tả ngắn hiện ở danh sách
  cover_url    text not null default '',        -- ảnh đại diện
  content      text not null default '',        -- HTML thân bài
  published    boolean not null default false,  -- false = bản nháp, chưa lên web
  published_at timestamptz,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (type, slug)
);
create index if not exists posts_type_idx on public.posts (type, published, published_at desc);

-- ------------------------------------------------------------
-- 2) THƯ VIỆN ẢNH - ảnh giao xe cho khách và ảnh hoạt động khác.
-- ------------------------------------------------------------
create table if not exists public.gallery_images (
  id         uuid primary key default gen_random_uuid(),
  url        text not null,
  caption    text not null default '',
  taken_at   date,                              -- ngày chụp / ngày giao xe
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gallery_sort_idx on public.gallery_images (sort_order, created_at desc);

-- Tự cập nhật updated_at khi sửa bài.
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------
-- 3) RLS - khách đọc bài ĐÃ ĐĂNG; quản trị toàn quyền.
-- ------------------------------------------------------------
alter table public.posts          enable row level security;
alter table public.gallery_images enable row level security;

drop policy if exists posts_read_published on public.posts;
create policy posts_read_published on public.posts
  for select using (published or public.is_admin());

drop policy if exists posts_admin_all on public.posts;
create policy posts_admin_all on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists gallery_read on public.gallery_images;
create policy gallery_read on public.gallery_images
  for select using (true);

drop policy if exists gallery_admin_all on public.gallery_images;
create policy gallery_admin_all on public.gallery_images
  for all using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- 4) STORAGE - bucket riêng cho ảnh bài viết & thư viện.
--    Tách khỏi `car-images` để dọn dẹp ảnh xe không đụng ảnh bài.
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists media_read   on storage.objects;
drop policy if exists media_insert on storage.objects;
drop policy if exists media_update on storage.objects;
drop policy if exists media_delete on storage.objects;
create policy media_read   on storage.objects for select using (bucket_id = 'media');
create policy media_insert on storage.objects for insert to authenticated with check (bucket_id = 'media');
create policy media_update on storage.objects for update to authenticated using (bucket_id = 'media');
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'media');

-- Kiểm tra sau khi chạy:
--   SELECT type, count(*) FROM public.posts GROUP BY type;
--   SELECT count(*) FROM public.gallery_images;
