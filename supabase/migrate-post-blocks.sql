-- =====================================================================
-- BÌNH AN CAR — THÂN BÀI DẠNG KHỐI
-- Thêm cột `blocks` để lưu thân bài theo từng khối (đoạn văn, ảnh, danh
-- sách, bảng…) thay cho một đoạn HTML dài.
-- Chạy SAU migrate-content.sql. An toàn chạy lại nhiều lần (idempotent).
--
-- Bài cũ giữ nguyên: `blocks` rỗng thì website vẫn hiển thị cột `content`
-- (HTML) như trước. Khi soạn lại bằng khối, hệ thống ghi cả hai:
--   • blocks  → nguồn chính để hiển thị và chỉnh sửa
--   • content → bản chụp HTML, dùng cho SEO và tương thích ngược
-- =====================================================================

alter table public.posts
  add column if not exists blocks jsonb not null default '[]'::jsonb;

-- Kiểm tra sau khi chạy:
--   SELECT title, jsonb_array_length(blocks) AS so_khoi FROM public.posts LIMIT 5;
