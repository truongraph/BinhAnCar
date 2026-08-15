-- =====================================================================
-- BÌNH AN CAR - TRANG PHỤ (Giới thiệu, Chính sách, Tuyển dụng…)
-- Chạy SAU migrate-content.sql. An toàn chạy lại nhiều lần (idempotent).
--
-- Trang phụ dùng CHUNG bảng `posts` với bài Dịch vụ / Tin tức, chỉ khác
-- cột `type` = 'page'. Nhờ vậy dùng lại được trình soạn thảo, ảnh đại diện,
-- đường dẫn và trạng thái nháp/đăng mà không phải thêm bảng mới.
-- =====================================================================

-- Ràng buộc cũ chỉ cho 'service' | 'news' → mở rộng thêm 'page'.
alter table public.posts drop constraint if exists posts_type_check;
alter table public.posts
  add constraint posts_type_check check (type in ('service', 'news', 'page'));

-- Kiểm tra sau khi chạy:
--   SELECT type, count(*) FROM public.posts GROUP BY type;
--   -- thử: INSERT INTO public.posts (type, title, slug) VALUES ('page','Thử','thu');
