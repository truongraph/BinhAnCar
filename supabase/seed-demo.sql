-- ============================================================
--  DỮ LIỆU MẪU (DEMO) - để website có sẵn xe xem thử.
--  Chạy trong Supabase → SQL Editor → Run (SAU khi đã chạy schema.sql).
--  An toàn chạy lại nhiều lần (dùng ON CONFLICT / NOT EXISTS).
--  Muốn xoá sạch demo: xem đoạn cuối file.
-- ============================================================

-- 1) HÃNG XE (logo từ CDN car-logos-dataset)
insert into public.brands (name, logo, sort_order) values
  ('Toyota',     'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/toyota.png', 1),
  ('Kia',        'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/kia.png', 2),
  ('Hyundai',    'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/hyundai.png', 3),
  ('Mazda',      'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mazda.png', 4),
  ('Ford',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/ford.png', 5),
  ('Honda',      'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/honda.png', 6),
  ('Mitsubishi', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mitsubishi.png', 7),
  ('VinFast',    null, 8)
on conflict (name) do nothing;

-- 2) MẪU XE
insert into public.car_models (brand_id, name, segment)
select b.id, m.name, m.segment
from (values
  ('Toyota','Vios','Sedan hạng B'),
  ('Toyota','Innova','MPV'),
  ('Kia','Morning','Hatchback hạng A'),
  ('Kia','Carnival','MPV cao cấp'),
  ('Hyundai','Accent','Sedan hạng B'),
  ('Hyundai','Santa Fe','SUV 7 chỗ'),
  ('Mazda','CX-5','C-SUV'),
  ('Ford','Ranger','Bán tải'),
  ('Honda','City','Sedan hạng B'),
  ('Mitsubishi','Xpander','MPV')
) as m(brand, name, segment)
join public.brands b on b.name = m.brand
on conflict (brand_id, name) do nothing;

-- 3) XE DEMO
--    Mỗi dòng dưới đây: hãng | mẫu | loại xe | biển số | tên | năm | số ghế | màu |
--    nhiên liệu | hộp số | tiêu hao | giá ngày | giá cuối tuần | giá tháng |
--    giảm | kiểu giảm | tiện ích
insert into public.cars (
  brand_id, model_id, vehicle_type_id, license_plate, name, year, seats, color,
  fuel, transmission, fuel_consumption, daily_price, weekend_price, monthly_price,
  discount, discount_type, features, description, status, sort_order
)
select
  b.id, mo.id, vt.id, d.plate, d.name, d.year, d.seats, d.color,
  d.fuel, d.trans, d.consume, d.daily, d.weekend, d.monthly,
  d.discount, d.disc_type, d.features, d.descr, 'AVAILABLE', d.sortn
from (values
  ('Toyota','Vios','Sedan','51A-101.01','Toyota Vios G 2023',2023,5,'Trắng','GASOLINE','AUTOMATIC',7,480000,560000,11000000,0,null,
     array['Bluetooth','Camera lùi','Túi khí an toàn','Khe cắm USB'],'Xe gia đình tiết kiệm, máy êm, nội thất rộng rãi.',1),
  ('Kia','Morning','Hatchback','51A-102.02','Kia Morning 2022',2022,5,'Đỏ','GASOLINE','AUTOMATIC',6,400000,470000,9500000,0,null,
     array['Bluetooth','Camera lùi','Cảm biến lùi'],'Xe nhỏ gọn, dễ lái, hợp đi phố.',2),
  ('Hyundai','Accent','Sedan','51A-103.03','Hyundai Accent 2023',2023,5,'Bạc','GASOLINE','AUTOMATIC',6,520000,600000,12000000,0,null,
     array['Bluetooth','Camera lùi','Định vị GPS','Túi khí an toàn'],'Sedan hạng B bán chạy, tiện nghi đầy đủ.',3),
  ('Mazda','CX-5','SUV / Gầm cao','51A-104.04','Mazda CX-5 2022',2022,5,'Xanh','GASOLINE','AUTOMATIC',8,800000,920000,19000000,10,'PERCENT',
     array['Bluetooth','Camera 360','Cửa sổ trời','Ghế da','Định vị GPS','Túi khí an toàn'],'SUV gầm cao, cách âm tốt, thiết kế đẹp.',4),
  ('Ford','Ranger','Bán tải','51C-105.05','Ford Ranger XLS 2023',2023,5,'Cam','DIESEL','AUTOMATIC',9,900000,1050000,21000000,0,null,
     array['Bluetooth','Camera lùi','Định vị GPS','Lốp dự phòng','ETC thu phí'],'Bán tải mạnh mẽ, hợp chở hàng và đi xa.',5),
  ('Toyota','Innova','MPV 7 chỗ','51A-106.06','Toyota Innova 2022',2022,7,'Nâu','GASOLINE','AUTOMATIC',9,850000,980000,20000000,0,null,
     array['Bluetooth','Camera lùi','Màn hình DVD','Túi khí an toàn'],'MPV 7 chỗ bền bỉ, khoang hành lý rộng.',6),
  ('Honda','City','Sedan','51A-107.07','Honda City RS 2023',2023,5,'Đen','GASOLINE','AUTOMATIC',6,550000,640000,13000000,0,null,
     array['Bluetooth','Camera lùi','Cửa sổ trời','Định vị GPS'],'Sedan trẻ trung, vận hành mượt.',7),
  ('Mitsubishi','Xpander','MPV 7 chỗ','51A-108.08','Mitsubishi Xpander 2023',2023,7,'Trắng','GASOLINE','AUTOMATIC',7,700000,820000,16500000,0,null,
     array['Bluetooth','Camera lùi','Khe cắm USB','Túi khí an toàn'],'MPV 7 chỗ tiết kiệm xăng, phổ biến.',8),
  ('Hyundai','Santa Fe','MPV 7 chỗ','51A-109.09','Hyundai Santa Fe 2022',2022,7,'Đen','DIESEL','AUTOMATIC',8,1200000,1400000,28000000,0,null,
     array['Bluetooth','Camera 360','Cửa sổ trời','Ghế da','Định vị GPS','Túi khí an toàn'],'SUV 7 chỗ cao cấp, nhiều tiện nghi.',9),
  ('Kia','Carnival','MPV 7 chỗ','51A-110.10','Kia Carnival 2023',2023,7,'Xám','DIESEL','AUTOMATIC',9,1500000,1750000,35000000,100000,'AMOUNT',
     array['Bluetooth','Camera 360','Cửa sổ trời','Ghế da','Màn hình DVD','Định vị GPS','Túi khí an toàn'],'MPV hạng sang, không gian cực rộng.',10)
) as d(brand, model, vtype, plate, name, year, seats, color, fuel, trans, consume, daily, weekend, monthly, discount, disc_type, features, descr, sortn)
join public.brands b        on b.name = d.brand
join public.car_models mo   on mo.brand_id = b.id and mo.name = d.model
left join public.vehicle_types vt on vt.name = d.vtype
where not exists (select 1 from public.cars c where c.license_plate = d.plate);

-- 4) ẢNH BÌA (placeholder - luôn hiển thị được; thay ảnh thật trong admin sau)
insert into public.car_images (car_id, url, is_cover, sort_no)
select c.id,
  'https://placehold.co/640x400/e2e8f0/475569?text=' ||
    replace(coalesce(c.name, 'Xe'), ' ', '+'),
  true, 0
from public.cars c
where c.license_plate like '51%'
  and not exists (select 1 from public.car_images ci where ci.car_id = c.id);

-- ============================================================
--  (Tuỳ chọn) XOÁ SẠCH DỮ LIỆU DEMO - bỏ dấu comment 2 dòng dưới rồi Run:
-- delete from public.cars   where license_plate like '51%';
-- delete from public.brands where name in ('Toyota','Kia','Hyundai','Mazda','Ford','Honda','Mitsubishi','VinFast');
-- ============================================================
