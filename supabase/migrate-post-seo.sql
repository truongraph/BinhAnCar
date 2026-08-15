-- =====================================================================
-- BÌNH AN CAR — SEO CHO BÀI VIẾT
-- Thêm tiêu đề & mô tả SEO riêng cho từng bài (Dịch vụ / Tin tức / Trang phụ).
-- Chạy SAU migrate-content.sql. An toàn chạy lại nhiều lần (idempotent).
--
-- Bỏ trống hai cột này thì website tự dùng tiêu đề bài và mô tả ngắn,
-- nên bài cũ không cần sửa gì.
-- =====================================================================

alter table public.posts
  add column if not exists seo_title       text not null default '',
  add column if not exists seo_description text not null default '';

-- Kiểm tra sau khi chạy:
--   SELECT title, seo_title, seo_description FROM public.posts LIMIT 5;
