-- =====================================================================
-- Dữ liệu sẵn cho danh mục "Phiên bản" (trim của dòng xe).
-- Chạy trong Supabase SQL Editor. Sau đó vào Admin › Danh mục › Phiên bản
-- để thêm/sửa/xoá; và chọn khi thêm xe.
-- Chạy lại an toàn (on conflict do nothing).
-- =====================================================================
insert into public.catalog_options ("group", value, label, icon, sort_order) values
  -- Chung / theo cấp bậc
  ('VERSION','Standard','Standard',null,1),
  ('VERSION','Base','Base',null,2),
  ('VERSION','Deluxe','Deluxe',null,3),
  ('VERSION','Luxury','Luxury',null,4),
  ('VERSION','Premium','Premium',null,5),
  ('VERSION','Premium Exclusive','Premium Exclusive',null,6),
  ('VERSION','Signature','Signature',null,7),
  ('VERSION','Signature X-Line','Signature X-Line',null,8),
  ('VERSION','X-Line','X-Line',null,9),
  ('VERSION','Prestige','Prestige',null,10),
  ('VERSION','Exclusive','Exclusive',null,11),
  ('VERSION','Limited','Limited',null,12),
  ('VERSION','Elegant','Elegant',null,13),
  ('VERSION','Ultimate','Ultimate',null,14),
  ('VERSION','Special','Special Edition',null,15),
  ('VERSION','Plus','Plus',null,16),

  -- Thể thao / hiệu năng
  ('VERSION','Sport','Sport',null,20),
  ('VERSION','GT','GT',null,21),
  ('VERSION','GT-Line','GT-Line',null,22),
  ('VERSION','RS','RS',null,23),
  ('VERSION','GR-Sport','GR-Sport',null,24),
  ('VERSION','GR-S','GR-S',null,25),
  ('VERSION','Cross','Cross',null,26),
  ('VERSION','Adventure','Adventure',null,27),
  ('VERSION','AMG','AMG',null,28),
  ('VERSION','M-Sport','M-Sport',null,29),

  -- Toyota / Honda
  ('VERSION','E','E',null,40),
  ('VERSION','G','G',null,41),
  ('VERSION','V','V',null,42),
  ('VERSION','Q','Q',null,43),
  ('VERSION','L','L',null,44),
  ('VERSION','G-Sensing','G (Honda Sensing)',null,45),

  -- Ford
  ('VERSION','Ambiente','Ambiente',null,50),
  ('VERSION','Trend','Trend',null,51),
  ('VERSION','Titanium','Titanium',null,52),
  ('VERSION','Titanium Plus','Titanium+',null,53),
  ('VERSION','Sport (Ford)','Sport',null,54),
  ('VERSION','Wildtrak','Wildtrak',null,55),
  ('VERSION','Raptor','Raptor',null,56),
  ('VERSION','XLS','XLS',null,57),
  ('VERSION','XLT','XLT',null,58),

  -- Mitsubishi / Suzuki / MG / Nissan
  ('VERSION','GLX','GLX',null,60),
  ('VERSION','GLS','GLS',null,61),
  ('VERSION','GA','GA',null,62),
  ('VERSION','GL','GL',null,63),
  ('VERSION','EL','EL',null,64),
  ('VERSION','VL','VL',null,65),
  ('VERSION','COM','COM',null,66),
  ('VERSION','LUX','LUX',null,67),

  -- Mazda
  ('VERSION','6.5','6.5',null,70),
  ('VERSION','6.5 AT','6.5 AT',null,71),

  -- VinFast / bản Việt hoá
  ('VERSION','Eco','Eco',null,80),
  ('VERSION','Nâng cao','Bản nâng cao',null,81),
  ('VERSION','Cao cấp','Bản cao cấp',null,82),
  ('VERSION','Tiêu chuẩn','Bản tiêu chuẩn',null,83),
  ('VERSION','Đặc biệt','Bản đặc biệt',null,84),

  -- Hộp số / dẫn động / động cơ
  ('VERSION','MT','Số sàn (MT)',null,90),
  ('VERSION','AT','Số tự động (AT)',null,91),
  ('VERSION','CVT','CVT',null,92),
  ('VERSION','4x2','4x2 (1 cầu)',null,93),
  ('VERSION','4x4','4x4 (2 cầu)',null,94),
  ('VERSION','AWD','AWD',null,95),
  ('VERSION','Turbo','Turbo',null,96),
  ('VERSION','Hybrid','Hybrid',null,97),
  ('VERSION','Plug-in Hybrid','Plug-in Hybrid',null,98),
  ('VERSION','Electric','Thuần điện',null,99)
on conflict ("group", value) do nothing;
