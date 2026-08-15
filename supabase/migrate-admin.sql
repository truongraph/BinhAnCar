-- =====================================================================
-- BÌNH AN CAR - CHỈ ĐỊNH TÀI KHOẢN QUẢN TRỊ
-- Chạy SAU migrate-profiles.sql. An toàn chạy lại nhiều lần (idempotent).
--
-- migrate-profiles.sql gán quyền admin theo "tài khoản được tạo SỚM NHẤT".
-- Cách đó dễ sai nếu sau này có khách đăng ký trước khi bạn kịp tạo admin.
-- File này gán quyền theo ĐÚNG ĐỊA CHỈ EMAIL nên luôn cho kết quả đúng,
-- không phụ thuộc thứ tự tạo tài khoản.
--
-- Đổi quản trị viên: sửa hằng số email bên dưới rồi chạy lại file này.
-- =====================================================================

DO $$
DECLARE
  admin_email  text := 'admin@binhancar.com';
  admin_id     uuid;
BEGIN
  SELECT id INTO admin_id
  FROM auth.users
  WHERE lower(email) = lower(admin_email)
  LIMIT 1;

  IF admin_id IS NULL THEN
    RAISE EXCEPTION
      'Chưa có tài khoản % trong Authentication → Users. Hãy tạo tài khoản đó trước rồi chạy lại file này.',
      admin_email;
  END IF;

  -- Bảo đảm có hồ sơ (trigger handle_new_user không chạy nếu tài khoản
  -- được tạo TRƯỚC khi bảng profiles tồn tại).
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (admin_id, admin_email, 'Quản trị viên')
  ON CONFLICT (id) DO NOTHING;

  -- Đúng một tài khoản quản trị: bật cho email trên, tắt cho tất cả còn lại.
  UPDATE public.profiles SET is_admin = (id = admin_id);

  RAISE NOTICE 'Đã gán quyền quản trị cho % (id=%)', admin_email, admin_id;
END $$;

-- Kiểm tra sau khi chạy:
--   SELECT email, is_admin FROM public.profiles ORDER BY is_admin DESC;
