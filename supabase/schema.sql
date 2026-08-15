-- ============================================================
--  BÌNH AN CAR - CATALOG XE (chỉ xem) + FORM LIÊN HỆ
--  1 website, 1 tài khoản admin. Chạy toàn bộ file này trong
--  Supabase → SQL Editor → Run.  (Có thể chạy lại nhiều lần.)
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1) HÃNG XE  (Toyota, Kia, VinFast, ...)
-- ------------------------------------------------------------
create table if not exists public.brands (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  logo        text,                       -- URL logo (tuỳ chọn)
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2) LOẠI XE / KIỂU DÁNG  (Sedan, SUV, MPV, Bán tải, ...)
-- ------------------------------------------------------------
create table if not exists public.vehicle_types (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  seats       int,
  description text,
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3) MẪU / DÒNG XE  (thuộc 1 hãng - Vios, Morning, VF5, ...)
-- ------------------------------------------------------------
create table if not exists public.car_models (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.brands(id) on delete cascade,
  name        text not null,
  segment     text,                       -- phân khúc: "C-SUV", "Sedan hạng B", ...
  created_at  timestamptz not null default now(),
  unique (brand_id, name)
);

-- ------------------------------------------------------------
-- 4) TUỲ CHỌN DÙNG CHUNG cho form + bộ lọc
--    group ∈ SEATS | YEAR | TRANSMISSION | FUEL | FEATURE
-- ------------------------------------------------------------
create table if not exists public.catalog_options (
  id          uuid primary key default gen_random_uuid(),
  "group"     text not null,
  value       text not null,              -- "5", "2020", "AUTOMATIC", "GASOLINE", "Bluetooth"
  label       text not null,              -- "5 chỗ", "Số tự động", "Xăng"
  icon        text,                       -- tên icon lucide hoặc emoji
  sort_order  int  not null default 0,
  unique ("group", value)
);

-- ------------------------------------------------------------
-- 5) XE
-- ------------------------------------------------------------
create table if not exists public.cars (
  id               uuid primary key default gen_random_uuid(),
  brand_id         uuid not null references public.brands(id)        on delete restrict,
  model_id         uuid not null references public.car_models(id)    on delete restrict,
  vehicle_type_id  uuid          references public.vehicle_types(id) on delete set null,
  name             text,                  -- tên hiển thị tuỳ chọn (vd "Toyota Vios G")
  license_plate    text,                  -- biển số (tuỳ chọn)
  year             int  not null,
  color            text,
  seats            int  not null default 5,
  fuel             text not null default 'GASOLINE',   -- GASOLINE|DIESEL|ELECTRIC|HYBRID
  transmission     text not null default 'AUTOMATIC',  -- MANUAL|AUTOMATIC
  features         text[] not null default '{}',
  description      text,
  fuel_consumption int,                   -- lít/100km
  -- Giá tham khảo (chỉ để xem, không đặt lịch/thanh toán)
  daily_price      numeric,
  weekend_price    numeric,
  monthly_price    numeric,
  discount         int  not null default 0,
  discount_type    text,                  -- PERCENT|AMOUNT
  status           text not null default 'AVAILABLE',  -- AVAILABLE|HIDDEN
  sort_order       int  not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists cars_status_idx on public.cars (status, created_at desc);
create index if not exists cars_brand_idx  on public.cars (brand_id, model_id);

-- ------------------------------------------------------------
-- 6) ẢNH XE
-- ------------------------------------------------------------
create table if not exists public.car_images (
  id        uuid primary key default gen_random_uuid(),
  car_id    uuid not null references public.cars(id) on delete cascade,
  url       text not null,
  is_cover  boolean not null default false,
  sort_no   int not null default 0
);
create index if not exists car_images_car_idx on public.car_images (car_id, sort_no);

-- ------------------------------------------------------------
-- 7) LIÊN HỆ / YÊU CẦU TỪ KHÁCH (form gửi từ website)
-- ------------------------------------------------------------
create table if not exists public.inquiries (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text not null,
  email       text,
  car_id      uuid references public.cars(id) on delete set null,
  message     text,
  status      text not null default 'new',   -- new | contacted | done
  start_at    timestamptz,                   -- ngày khách muốn nhận xe
  end_at      timestamptz,                   -- ngày khách muốn trả xe
  pickup      text,                          -- 'self' | 'delivery'
  delivery_address text,                     -- địa chỉ giao xe (khi pickup='delivery')
  created_at  timestamptz not null default now()
);
create index if not exists inquiries_created_idx on public.inquiries (created_at desc);

-- ------------------------------------------------------------
-- 8) CẤU HÌNH WEBSITE (1 dòng duy nhất - tên, hotline, zalo, ...)
-- ------------------------------------------------------------
create table if not exists public.site_settings (
  id          int primary key default 1,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  constraint site_settings_single_row check (id = 1)
);
insert into public.site_settings (id, data) values (1, '{}'::jsonb)
  on conflict (id) do nothing;

-- tự cập nhật updated_at khi sửa xe
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists cars_touch on public.cars;
create trigger cars_touch before update on public.cars
  for each row execute function public.touch_updated_at();

-- ============================================================
--  ROW LEVEL SECURITY
--  Quy tắc: AI CŨNG ĐỌC ĐƯỢC (website public); chỉ tài khoản
--  ĐÃ ĐĂNG NHẬP (admin) mới thêm/sửa/xoá. Khách vãng lai chỉ
--  được GỬI form liên hệ (insert inquiries).
-- ============================================================
alter table public.brands          enable row level security;
alter table public.vehicle_types   enable row level security;
alter table public.car_models      enable row level security;
alter table public.catalog_options enable row level security;
alter table public.cars            enable row level security;
alter table public.car_images      enable row level security;
alter table public.inquiries       enable row level security;
alter table public.site_settings   enable row level security;

-- Helper: tạo bộ 4 policy "public đọc / authenticated ghi" cho 1 bảng
do $$
declare t text;
begin
  foreach t in array array[
    'brands','vehicle_types','car_models','catalog_options',
    'cars','car_images','site_settings'
  ]
  loop
    execute format('drop policy if exists %I_read   on public.%I', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format('create policy %I_read   on public.%I for select using (true)', t, t);
    execute format('create policy %I_insert on public.%I for insert to authenticated with check (true)', t, t);
    execute format('create policy %I_update on public.%I for update to authenticated using (true) with check (true)', t, t);
    execute format('create policy %I_delete on public.%I for delete to authenticated using (true)', t, t);
  end loop;
end $$;

-- inquiries: khách VÃNG LAI được GỬI; chỉ admin (đăng nhập) xem/sửa/xoá
drop policy if exists inq_insert on public.inquiries;
drop policy if exists inq_select on public.inquiries;
drop policy if exists inq_update on public.inquiries;
drop policy if exists inq_delete on public.inquiries;
create policy inq_insert on public.inquiries for insert to anon, authenticated with check (true);
create policy inq_select on public.inquiries for select to authenticated using (true);
create policy inq_update on public.inquiries for update to authenticated using (true) with check (true);
create policy inq_delete on public.inquiries for delete to authenticated using (true);

-- ============================================================
--  STORAGE: bucket ảnh xe (công khai đọc, admin ghi)
-- ============================================================
insert into storage.buckets (id, name, public)
values ('car-images', 'car-images', true)
on conflict (id) do nothing;

drop policy if exists carimg_read   on storage.objects;
drop policy if exists carimg_insert on storage.objects;
drop policy if exists carimg_update on storage.objects;
drop policy if exists carimg_delete on storage.objects;
create policy carimg_read   on storage.objects for select using (bucket_id = 'car-images');
create policy carimg_insert on storage.objects for insert to authenticated with check (bucket_id = 'car-images');
create policy carimg_update on storage.objects for update to authenticated using (bucket_id = 'car-images');
create policy carimg_delete on storage.objects for delete to authenticated using (bucket_id = 'car-images');

-- ============================================================
--  DỮ LIỆU MẪU cho các tuỳ chọn lọc (chạy 1 lần, bỏ qua nếu trùng)
-- ============================================================
insert into public.catalog_options ("group", value, label, icon, sort_order) values
  ('SEATS','4','4 chỗ','Users',1),
  ('SEATS','5','5 chỗ','Users',2),
  ('SEATS','7','7 chỗ','Users',3),
  ('SEATS','16','16 chỗ','Users',4),
  ('TRANSMISSION','AUTOMATIC','Số tự động','Cog',1),
  ('TRANSMISSION','MANUAL','Số sàn','Cog',2),
  ('FUEL','GASOLINE','Xăng','Fuel',1),
  ('FUEL','DIESEL','Dầu','Fuel',2),
  ('FUEL','ELECTRIC','Điện','Zap',3),
  ('FUEL','HYBRID','Hybrid','Leaf',4),
  ('FEATURE','Bluetooth','Bluetooth','Bluetooth',1),
  ('FEATURE','Camera lùi','Camera lùi','Camera',2),
  ('FEATURE','Camera 360','Camera 360','Aperture',3),
  ('FEATURE','Cảm biến lùi','Cảm biến lùi','Gauge',4),
  ('FEATURE','Định vị GPS','Định vị GPS','Navigation',5),
  ('FEATURE','Cửa sổ trời','Cửa sổ trời','Sun',6),
  ('FEATURE','Ghế da','Ghế da','Armchair',7),
  ('FEATURE','Màn hình DVD','Màn hình DVD','MonitorPlay',8),
  ('FEATURE','Khe cắm USB','Khe cắm USB','Usb',9),
  ('FEATURE','Túi khí an toàn','Túi khí an toàn','ShieldCheck',10),
  ('FEATURE','Lốp dự phòng','Lốp dự phòng','Disc',11),
  ('FEATURE','ETC thu phí','ETC thu phí','CreditCard',12)
on conflict ("group", value) do nothing;

insert into public.vehicle_types (name, slug, seats, sort_order) values
  ('Sedan','sedan',5,1),
  ('Hatchback','hatchback',5,2),
  ('SUV / Gầm cao','suv',5,3),
  ('MPV 7 chỗ','mpv',7,4),
  ('Bán tải','pickup',5,5),
  ('Minivan 16 chỗ','minivan',16,6)
on conflict (slug) do nothing;

-- ============================================================
--  TẠO TÀI KHOẢN ADMIN
--  Vào Authentication → Users → Add user → nhập email + mật khẩu
--  (bật "Auto Confirm User"). Bất kỳ user đăng nhập nào cũng là
--  admin - KHÔNG cần chạy thêm SQL.
-- ============================================================
