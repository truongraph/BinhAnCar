-- =====================================================================
-- BÌNH AN CAR - MÀU XE MẶC ĐỊNH
-- Nạp danh sách màu ngoại thất thường gặp vào danh mục Màu sắc.
-- An toàn chạy lại nhiều lần: màu đã có thì bỏ qua, không tạo trùng.
--
-- Cột `value` và `label` để giống nhau vì màu không có mã hệ thống -
-- form quản trị chỉ hỏi một ô tên duy nhất.
-- =====================================================================

insert into public.catalog_options ("group", value, label, sort_order) values
  ('COLOR', 'Trắng',            'Trắng',            1),
  ('COLOR', 'Trắng ngọc trai',  'Trắng ngọc trai',  2),
  ('COLOR', 'Đen',              'Đen',              3),
  ('COLOR', 'Xám',              'Xám',              4),
  ('COLOR', 'Ghi xám',          'Ghi xám',          5),
  ('COLOR', 'Bạc',              'Bạc',              6),
  ('COLOR', 'Đỏ',               'Đỏ',               7),
  ('COLOR', 'Đỏ đô',            'Đỏ đô',            8),
  ('COLOR', 'Cam',              'Cam',              9),
  ('COLOR', 'Vàng',             'Vàng',             10),
  ('COLOR', 'Vàng cát',         'Vàng cát',         11),
  ('COLOR', 'Be',               'Be (kem)',         12),
  ('COLOR', 'Nâu',              'Nâu',              13),
  ('COLOR', 'Xanh dương',       'Xanh dương',       14),
  ('COLOR', 'Xanh navy',        'Xanh navy',        15),
  ('COLOR', 'Xanh ngọc',        'Xanh ngọc',        16),
  ('COLOR', 'Xanh lá',          'Xanh lá',          17),
  ('COLOR', 'Xanh rêu',         'Xanh rêu',         18),
  ('COLOR', 'Tím',              'Tím',              19),
  ('COLOR', 'Hồng',             'Hồng',             20),
  ('COLOR', 'Đồng',             'Đồng',             21),
  ('COLOR', 'Xám titan',        'Xám titan',        22)
on conflict ("group", value) do nothing;

-- Kiểm tra sau khi chạy:
--   SELECT count(*) FROM public.catalog_options WHERE "group" = 'COLOR';   -- kỳ vọng 22
