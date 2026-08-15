-- ============================================================
--  BÌNH AN CAR - CÀI ĐẶT CSDL ĐẦY ĐỦ (chạy 1 lần)
--  Dán toàn bộ file này vào Supabase -> SQL Editor -> Run.
--  YÊU CẦU: tài khoản admin@binhancar.com phải TỒN TẠI trước khi chạy.
-- ============================================================


-- ############################################################
-- ##  schema.sql
-- ############################################################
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


-- ############################################################
-- ##  migrate-profiles.sql
-- ############################################################
-- =====================================================================
-- Tài khoản khách hàng (profiles) - chạy trong Supabase SQL Editor
-- (An toàn khi chạy lại nhiều lần - idempotent.)
-- =====================================================================
-- Tách quyền:
--   • Tài khoản ĐẦU TIÊN (quản trị, tạo trước) → is_admin = true.
--   • Mọi tài khoản đăng ký sau → is_admin = false (khách hàng).
--   • Khu vực /admin chỉ cho phép is_admin = true.
--   • Khách hàng chỉ đọc/sửa hồ sơ của CHÍNH MÌNH; quản trị đọc/sửa tất cả.
-- =====================================================================

create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  phone      text not null default '',
  email      text not null default '',
  is_admin   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cột địa chỉ (Tỉnh/Thành → Phường/Xã + số nhà) - thêm nếu chưa có.
alter table public.profiles
  add column if not exists province_code  text not null default '',
  add column if not exists province_name  text not null default '',
  add column if not exists ward_code      text not null default '',
  add column if not exists ward_name      text not null default '',
  add column if not exists address_detail text not null default '',
  -- Ảnh đại diện (data URL base64 đã thu nhỏ, hoặc URL ảnh).
  add column if not exists avatar_url     text not null default '',
  -- Khoá tài khoản: true → khách không đăng nhập được (đăng nhập sẽ báo đã bị khoá).
  add column if not exists locked         boolean not null default false;

alter table public.profiles enable row level security;

-- Mỗi người chỉ thao tác trên hồ sơ của chính mình
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Hàm kiểm tra quản trị (SECURITY DEFINER để KHÔNG bị đệ quy RLS trên chính bảng profiles)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Quản trị đọc TOÀN BỘ hồ sơ khách hàng (cho trang "Khách hàng" trong admin).
drop policy if exists "profiles_admin_read_all" on public.profiles;
create policy "profiles_admin_read_all" on public.profiles
  for select using (public.is_admin());

-- Quản trị được SỬA hồ sơ khách hàng (đổi thông tin, khoá/mở khoá).
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- Quản trị được XOÁ hồ sơ khách hàng (xoá tài khoản → đăng nhập báo không tồn tại).
drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete" on public.profiles
  for delete using (public.is_admin());

-- Tự tạo hồ sơ khi có user mới đăng ký (mặc định KHÔNG phải admin)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Bảo đảm mọi auth user đều có hồ sơ (không đụng tới is_admin của hồ sơ đã có).
insert into public.profiles (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;

-- Chỉ tài khoản ĐẦU TIÊN (quản trị, được tạo trước tiên) là admin; còn lại là khách hàng.
-- Chạy lại an toàn: luôn tự sửa đúng, kể cả khi trước đó lỡ nâng nhầm khách thành admin.
update public.profiles
set is_admin = (id = (select id from auth.users order by created_at asc limit 1));

-- =====================================================================
-- Cho phép QUẢN TRỊ đặt lại mật khẩu cho tài khoản KHÁCH HÀNG.
-- (Đổi trực tiếp trong auth.users bằng pgcrypto - chạy dưới quyền definer.)
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;

create or replace function public.admin_set_customer_password(target_id uuid, new_password text)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  if not public.is_admin() then
    raise exception 'Không có quyền thực hiện';
  end if;
  if length(coalesce(new_password, '')) < 8 then
    raise exception 'Mật khẩu tối thiểu 8 ký tự';
  end if;
  -- Chỉ đổi cho tài khoản khách hàng, KHÔNG đổi cho quản trị.
  if exists (select 1 from public.profiles p where p.id = target_id and p.is_admin) then
    raise exception 'Không thể đổi mật khẩu của tài khoản quản trị';
  end if;
  update auth.users
  set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
      updated_at = now()
  where id = target_id;
  if not found then
    raise exception 'Không tìm thấy tài khoản';
  end if;
end;
$$;

revoke all on function public.admin_set_customer_password(uuid, text) from public, anon;
grant execute on function public.admin_set_customer_password(uuid, text) to authenticated;


-- ############################################################
-- ##  migrate-inquiries.sql
-- ############################################################
-- ============================================================
--  Bổ sung cột NGÀY THUÊ + hình thức nhận cho bảng liên hệ.
--  Chạy trong Supabase → SQL Editor → Run (an toàn chạy lại).
-- ============================================================
alter table public.inquiries add column if not exists start_at         timestamptz;
alter table public.inquiries add column if not exists end_at           timestamptz;
alter table public.inquiries add column if not exists pickup           text;   -- 'self' | 'delivery'
alter table public.inquiries add column if not exists delivery_address text;   -- địa chỉ giao xe (khi pickup='delivery')


-- ############################################################
-- ##  migrate-inquiry-avatar.sql
-- ############################################################
-- =====================================================================
-- Bổ sung cho bảng inquiries: ảnh khách + liên kết tài khoản khách.
-- Chạy trong Supabase SQL Editor (an toàn chạy lại). Cần đã chạy
-- migrate-profiles.sql trước (dùng hàm public.is_admin()).
-- =====================================================================

-- Ảnh đại diện khách (để hiện trong admin).
alter table public.inquiries
  add column if not exists avatar_url text not null default '';

-- Liên kết đơn với tài khoản khách đã đăng nhập (để khách xem "Lịch hẹn của tôi").
alter table public.inquiries
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists inquiries_user_idx on public.inquiries (user_id);

-- RLS đọc: QUẢN TRỊ đọc tất cả; KHÁCH chỉ đọc đơn của CHÍNH MÌNH.
-- (Trước đây mọi tài khoản đăng nhập đều đọc được tất cả - đã siết lại.)
drop policy if exists inq_select on public.inquiries;
create policy inq_select on public.inquiries
  for select to authenticated
  using (public.is_admin() or auth.uid() = user_id);

-- =====================================================================
-- BACKFILL: gán user_id cho các đơn CŨ theo email / số điện thoại khớp
-- với tài khoản khách, để chúng hiện trong "Lịch hẹn của tôi".
-- (Chạy được nhiều lần - chỉ đụng đơn chưa gán.)
-- =====================================================================
-- Theo email
update public.inquiries i
set user_id = p.id
from public.profiles p
where i.user_id is null
  and coalesce(i.email, '') <> ''
  and lower(i.email) = lower(coalesce(p.email, ''));

-- Theo số điện thoại (bỏ ký tự không phải số)
update public.inquiries i
set user_id = p.id
from public.profiles p
where i.user_id is null
  and coalesce(p.phone, '') <> ''
  and regexp_replace(coalesce(i.phone, ''), '\D', '', 'g') = regexp_replace(p.phone, '\D', '', 'g');


-- ############################################################
-- ##  migrate-email.sql
-- ############################################################
-- =====================================================================
-- Cấu hình email SMTP (Gmail App Password) - gửi xác nhận đặt xe.
-- Chạy trong Supabase SQL Editor. Cần đã chạy migrate-profiles.sql trước
-- (dùng hàm public.is_admin()).
-- =====================================================================
-- Bảng chỉ có 1 dòng (id = 1). Chứa App Password nên KHÔNG cho public đọc:
-- chỉ QUẢN TRỊ đọc/ghi; Edge Function dùng service_role để đọc khi gửi.

create table if not exists public.booking_email (
  id         smallint primary key default 1,
  enabled    boolean not null default false,
  smtp_host  text not null default 'smtp.gmail.com',
  smtp_port  int  not null default 465,
  smtp_user  text not null default '',   -- địa chỉ Gmail
  smtp_pass  text not null default '',   -- App Password (16 ký tự)
  mail_from  text not null default '',   -- tên hiển thị người gửi
  mail_to    text not null default '',   -- email quản trị nhận thông báo đặt xe (tuỳ chọn)
  updated_at timestamptz not null default now(),
  constraint booking_email_singleton check (id = 1)
);

alter table public.booking_email enable row level security;

-- Chỉ quản trị đọc/ghi (chứa mật khẩu → không mở cho public).
drop policy if exists "booking_email_admin_all" on public.booking_email;
create policy "booking_email_admin_all" on public.booking_email
  for all using (public.is_admin()) with check (public.is_admin());

-- Tạo sẵn 1 dòng cấu hình rỗng.
insert into public.booking_email (id) values (1) on conflict (id) do nothing;


-- ############################################################
-- ##  migrate-favorites.sql
-- ############################################################
-- =====================================================================
-- Xe yêu thích theo tài khoản khách hàng - chạy trong Supabase SQL Editor.
-- =====================================================================
create table if not exists public.favorites (
  user_id    uuid not null references auth.users(id) on delete cascade,
  car_id     uuid not null references public.cars(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, car_id)
);

alter table public.favorites enable row level security;

-- Mỗi người chỉ đọc/ghi danh sách yêu thích của CHÍNH MÌNH.
drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- ############################################################
-- ##  migrate-schedule.sql
-- ############################################################
-- =====================================================================
-- LỊCH XE - đặt lịch (booking) + lịch bận (car_blocks) + khoá lịch web
-- Chạy trong Supabase SQL Editor. An toàn khi chạy lại (idempotent).
--
-- Quy trình (giống chothuexetulai):
--   • KHOÁ LỊCH WEBSITE = ĐƠN đã CHẮC CHẮN (status = deposit / renting, có ngày)
--                          ∪ LỊCH BẬN admin đặt (car_blocks).
--   • Đơn new/contacted (chưa cọc) KHÔNG khoá website - chỉ hiển thị ở lịch admin.
--   • Website đọc hàm public car_busy() để KHOÁ các khoảng đó trong bộ chọn ngày.
-- =====================================================================

-- 1) Lịch bận do admin đặt (bảo dưỡng / giữ xe riêng) - khoá lịch thuê.
create table if not exists public.car_blocks (
  id         uuid primary key default gen_random_uuid(),
  car_id     uuid not null references public.cars(id) on delete cascade,
  start_at   timestamptz not null,
  end_at     timestamptz not null,
  reason     text,
  created_at timestamptz not null default now()
);
create index if not exists car_blocks_car_idx on public.car_blocks (car_id, start_at, end_at);

alter table public.car_blocks enable row level security;

-- Lý do huỷ đơn (khi trạng thái = cancelled) - thêm nếu chưa có.
alter table public.inquiries add column if not exists cancel_reason text;
-- Tiền cọc đã nhận (VND) - cho luồng đặt cọc.
alter table public.inquiries add column if not exists deposit_amount numeric;

-- Chỉ QUẢN TRỊ đọc/ghi lịch bận.
drop policy if exists "car_blocks_admin_all" on public.car_blocks;
create policy "car_blocks_admin_all" on public.car_blocks
  for all using (public.is_admin()) with check (public.is_admin());

-- 2) Hàm PUBLIC trả về KHOẢNG BẬN của 1 xe (từ hiện tại trở đi).
--    Chỉ lộ ngày/giờ + loại + lý do - KHÔNG lộ thông tin khách hàng.
--    CHỈ khoá khi đơn đã CHẮC CHẮN: đã đặt cọc (deposit) hoặc đang thuê (renting).
create or replace function public.car_busy(p_car_id uuid)
returns table (start_at timestamptz, end_at timestamptz, kind text, reason text)
language sql
security definer
stable
set search_path = public
as $$
  select i.start_at, i.end_at, 'booking'::text, null::text
  from public.inquiries i
  where i.car_id = p_car_id
    and i.status in ('deposit', 'renting')
    and i.start_at is not null and i.end_at is not null
    and i.end_at > now()
  union all
  select b.start_at, b.end_at, 'block'::text, b.reason
  from public.car_blocks b
  where b.car_id = p_car_id
    and b.end_at > now()
  order by 1;
$$;

revoke all on function public.car_busy(uuid) from public;
grant execute on function public.car_busy(uuid) to anon, authenticated;

-- 3) ID các xe ĐANG BẬN NGAY BÂY GIỜ (đã cọc / đang thuê / lịch bận) - cho badge ở website.
create or replace function public.busy_car_ids()
returns setof uuid
language sql
security definer
stable
set search_path = public
as $$
  select i.car_id from public.inquiries i
  where i.status in ('deposit', 'renting')
    and i.start_at is not null and i.end_at is not null
    and i.start_at <= now() and i.end_at > now()
  union
  select b.car_id from public.car_blocks b
  where b.start_at <= now() and b.end_at > now();
$$;

revoke all on function public.busy_car_ids() from public;
grant execute on function public.busy_car_ids() to anon, authenticated;


-- ############################################################
-- ##  migrate-content.sql
-- ############################################################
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


-- ############################################################
-- ##  migrate-pages.sql
-- ############################################################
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


-- ############################################################
-- ##  migrate-admin.sql
-- ############################################################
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


-- ############################################################
-- ##  seed-catalog.sql
-- ############################################################
-- ============================================================
--  BÌNH AN CAR - DANH MỤC XE (đồng bộ từ website votruong)
--  Gồm: loại xe, hãng xe, mẫu xe, tuỳ chọn (số ghế/năm/hộp số/nhiên liệu/tiện ích).
--  KHÔNG gồm xe thật, ảnh xe, khách hàng hay đơn đặt.
--
--  Giữ nguyên id gốc để quan hệ khoá ngoại (car_models.brand_id) khớp chính xác.
--  Xoá sạch danh mục mẫu do schema.sql tạo trước khi nạp, tránh đụng
--  ràng buộc UNIQUE trên brands.name / vehicle_types.slug / catalog_options("group", value).
--
--  An toàn chạy lại nhiều lần (idempotent).
-- ============================================================

BEGIN;

-- Chỉ cho phép chạy khi CHƯA có xe nào - tránh xoá nhầm danh mục đang được xe tham chiếu.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.cars LIMIT 1) THEN
    RAISE EXCEPTION 'Bảng cars đã có dữ liệu - dừng lại để không phá vỡ tham chiếu danh mục. Hãy xoá xe trước hoặc nhập danh mục thủ công.';
  END IF;
END $$;

DELETE FROM public.catalog_options;
DELETE FROM public.car_models;
DELETE FROM public.brands;
DELETE FROM public.vehicle_types;

-- ------------------------------------------------------------
-- vehicle_types - 18 dòng
-- ------------------------------------------------------------
INSERT INTO public.vehicle_types (id, name, slug, seats, description, sort_order) VALUES
  ('50c75319-03ae-4ef1-9fa3-c7a4ffcf1d9a', '4 chỗ (Mini)', 'mini-4', 4, NULL, 1),
  ('c70967ee-cf1a-4a31-b164-bb63bd9b6824', 'Sedan', 'sedan', 5, NULL, 1),
  ('41d7b825-d9c4-45a6-bd2f-9ce41a22a36e', '4 chỗ (Sedan)', 'sedan-4', 4, NULL, 2),
  ('006a1ead-83ae-412e-9e29-db9da8ad38a4', 'Hatchback', 'hatchback', 5, NULL, 2),
  ('62a32395-345d-49ac-8508-6512cea8c728', '5 chỗ (CUV Gầm cao)', 'cuv-5', 5, NULL, 3),
  ('f7921cdc-ac4f-42f0-8d90-a3047739c486', 'SUV / Gầm cao', 'suv', 5, NULL, 3),
  ('6fdc2fe2-23aa-4d13-936a-3b442cdf2478', '7 chỗ (SUV Gầm cao)', 'suv-7', 7, NULL, 4),
  ('6e5996fe-bfe2-43ce-8ab6-b2109870fbad', 'MPV 7 chỗ', 'mpv', 7, NULL, 4),
  ('4143a760-6b05-4b64-a6c7-d5f3944a14ae', '7 chỗ (MPV Gầm thấp)', 'mpv-7', 7, NULL, 5),
  ('7f993db6-6241-435f-8786-5fd5647494a3', 'Bán tải', 'pickup', 5, NULL, 6),
  ('f4fb30b5-bab0-4f58-b3e0-2c5fef783878', 'Minivan', 'minivan', 8, NULL, 7),
  ('11464b34-add1-43da-9389-d46b8a496a0e', 'Xe 16 chỗ', 'bus-16', 16, NULL, 8),
  ('a9ef10cb-f0dd-4297-a3c2-e6eb8c50e330', 'Xe van', 'van', 7, NULL, 9),
  ('61bfa1c9-08c8-4d36-8b0f-528a921217c3', 'Xe tải', 'truck', 3, NULL, 10),
  ('4384ee7a-c278-4235-9b71-3bf93c7f0e5d', 'Xe khách 30-45 chỗ', 'coach-45', 45, NULL, 11),
  ('e16f3498-21fe-482e-8edd-af704d7e8cb4', 'Coupe (Thể thao)', 'coupe', 4, NULL, 20),
  ('63991560-a4ac-4b18-b6d6-b734fc5853bb', 'Mui trần (Convertible)', 'convertible', 2, NULL, 21),
  ('d906918f-8aa2-46b5-b149-0c170b36ccb4', 'Siêu xe', 'supercar', 2, NULL, 22)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, slug = EXCLUDED.slug, seats = EXCLUDED.seats, description = EXCLUDED.description, sort_order = EXCLUDED.sort_order;

-- ------------------------------------------------------------
-- brands - 46 dòng
-- ------------------------------------------------------------
INSERT INTO public.brands (id, name, logo, sort_order) VALUES
  ('17772469-9863-4103-94f9-f71804e56e45', 'Audi', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/audi.png', 1),
  ('bd2bc19f-14b7-443d-ada0-b804ab9b6c0b', 'Baic', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/baic-motor.png', 2),
  ('f5182352-d24f-473e-a659-3d64925184ef', 'BMW', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/bmw.png', 3),
  ('117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'BYD', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/byd.png', 4),
  ('a2d53b12-d171-4a3b-9150-f65227465f96', 'Chevrolet', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/chevrolet.png', 5),
  ('19fca715-b1a8-4cfa-824a-74d948e76f09', 'Daewoo', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/daewoo.png', 6),
  ('05a80df7-6087-4479-bf4b-e473aafce860', 'Ford', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/ford.png', 7),
  ('9073199e-27d5-47a7-9de5-060ce27b8b79', 'GAC', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/gac-group.png', 8),
  ('720ea11a-24a4-4b44-b387-b60443214095', 'Geely', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/geely.png', 9),
  ('f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Honda', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/honda.png', 10),
  ('d524022d-270e-4187-bd20-16be8c83c081', 'Hyundai', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/hyundai.png', 11),
  ('ccc6f4f3-8390-457a-adbc-83ce0293cfad', 'Isuzu', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/isuzu.png', 12),
  ('cd9287d4-511d-4b52-a3bc-07a11bd0cfc8', 'JaeCoo', NULL, 13),
  ('eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Kia', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/kia.png', 14),
  ('2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Land Rover', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/land-rover.png', 15),
  ('69a07217-57dd-474d-9a35-ee04cd2df040', 'Luxgen', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/luxgen.png', 16),
  ('23c99d75-5565-49be-9a8d-4b1044ff3bba', 'Mazda', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mazda.png', 17),
  ('2847a89a-68d6-4fd9-aed2-54efc8041321', 'Mercedes', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mercedes-benz.png', 18),
  ('a7c9b571-ac45-4990-a276-7f811291a996', 'Mitsubishi', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mitsubishi.png', 19),
  ('7c8681a7-1329-435c-8525-93d0430a6d9d', 'Morris Garages (MG)', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mg.png', 20),
  ('de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Nissan', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/nissan.png', 21),
  ('8be4019e-540f-419a-9acc-b8d138af0783', 'Omoda', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/omoda.png', 22),
  ('97c00418-dc04-4e87-8d10-e58ccbcff662', 'Peugeot', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/peugeot.png', 23),
  ('2b4fb57e-23a0-4ba7-b26b-840ed8257a4a', 'Skoda', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/skoda.png', 24),
  ('033e06e2-b814-45f1-927c-dbfe49eda625', 'Subaru', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/subaru.png', 25),
  ('501945e2-36a6-4c1d-9c85-3833170aad83', 'Suzuki', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/suzuki.png', 26),
  ('670d7599-75a4-4e02-b042-c52d7ca2db62', 'Toyota', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/toyota.png', 27),
  ('536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VinFast', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/vinfast.png', 28),
  ('e207efcb-3407-4312-8454-71a7fd708a7b', 'Volkswagen', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/volkswagen.png', 29),
  ('57718928-29c3-40b4-b183-aba37dd50894', 'Wuling', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/wuling.png', 30),
  ('9dfd676b-1077-4640-9265-f45c1797bd96', 'Zotye', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/zotye.png', 31),
  ('6f37027f-222e-49d4-af1d-13f8aa018456', 'Porsche', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/porsche.png', 40),
  ('1a138361-9289-4660-86a7-89f5ef806581', 'Lamborghini', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lamborghini.png', 41),
  ('147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'Ferrari', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/ferrari.png', 42),
  ('501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'Lexus', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lexus.png', 43),
  ('8c08d59d-e458-4dbb-bb08-1bcba240cb92', 'Bentley', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/bentley.png', 44),
  ('ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Rolls-Royce', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/rolls-royce.png', 45),
  ('3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'Maserati', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/maserati.png', 46),
  ('457ad2bd-f961-4362-86b7-45072c7ef928', 'Aston Martin', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/aston-martin.png', 47),
  ('05854582-5dac-4e1b-a4c9-f1e64039fd2f', 'McLaren', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mclaren.png', 48),
  ('6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'Jaguar', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/jaguar.png', 49),
  ('c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'Volvo', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/volvo.png', 50),
  ('b142a086-921a-4246-9d55-16599e37adf3', 'MINI', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mini.png', 51),
  ('8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'Genesis', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/genesis.png', 52),
  ('b5eb264d-7630-44ce-ae2a-1b4b03ecf983', 'Cadillac', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/cadillac.png', 53),
  ('d6fd4da4-e5f0-4cf8-9bd5-5cff02e21c7b', 'Lincoln', 'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lincoln.png', 54)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, logo = EXCLUDED.logo, sort_order = EXCLUDED.sort_order;

-- ------------------------------------------------------------
-- car_models - 286 dòng
-- ------------------------------------------------------------
INSERT INTO public.car_models (id, brand_id, name, segment) VALUES
  ('f02d3062-9d3e-4ffa-88d2-d4da0826b57e', '17772469-9863-4103-94f9-f71804e56e45', 'e-tron', 'SUV'),
  ('c25ab7a9-50d0-40d9-9c5a-cf0d489815b5', '17772469-9863-4103-94f9-f71804e56e45', 'Q8', 'SUV'),
  ('c9e0f441-f1de-4d0e-93e2-7a44c64d20fd', '17772469-9863-4103-94f9-f71804e56e45', 'Q7', 'SUV'),
  ('76cd4b9e-44cf-4d1c-bbd2-b7680ddcdc4f', '17772469-9863-4103-94f9-f71804e56e45', 'Q5', 'SUV'),
  ('4d74c7f7-ae7c-4891-8af3-d4f67288ffe4', '17772469-9863-4103-94f9-f71804e56e45', 'Q3', 'SUV'),
  ('385aa727-5581-4412-9e6e-ae229c8e8f30', '17772469-9863-4103-94f9-f71804e56e45', 'Q2', 'SUV'),
  ('d1b2d891-1eb9-414b-a274-70662caedbb5', '17772469-9863-4103-94f9-f71804e56e45', 'A8', 'Sedan'),
  ('45e74d9b-0033-4d2f-91db-26872a24eb25', '17772469-9863-4103-94f9-f71804e56e45', 'A6', 'Sedan'),
  ('35476bd1-8386-417c-bc6a-3c43ace4248c', '17772469-9863-4103-94f9-f71804e56e45', 'A4', 'Sedan'),
  ('8b528a6e-c895-49df-9021-7218eaff7f02', '17772469-9863-4103-94f9-f71804e56e45', 'A3', 'Sedan'),
  ('c8234872-0238-4865-a33f-7c1e9cfe2c4a', 'bd2bc19f-14b7-443d-ada0-b804ab9b6c0b', 'Beijing U5 Plus', 'Sedan'),
  ('386103ab-4f28-4ce4-be6f-d77d537e1bcd', 'bd2bc19f-14b7-443d-ada0-b804ab9b6c0b', 'Beijing X55', 'SUV'),
  ('cab57177-38cb-4067-b85e-88b66cf20afc', 'f5182352-d24f-473e-a659-3d64925184ef', 'Z4', 'Coupe'),
  ('b06fd3cd-44a3-4bfb-a7f7-d14a5c2ffe6a', 'f5182352-d24f-473e-a659-3d64925184ef', 'X7', 'SUV'),
  ('4b462ffc-405f-4bc5-990f-2e218ba7ba35', 'f5182352-d24f-473e-a659-3d64925184ef', 'X6', 'SUV'),
  ('e40e267e-93f6-4824-ae17-c91cb100fec4', 'f5182352-d24f-473e-a659-3d64925184ef', 'X5', 'SUV'),
  ('afae93c7-8177-4379-bdda-37962845274b', 'f5182352-d24f-473e-a659-3d64925184ef', 'X4', 'SUV'),
  ('161ac4f1-8a03-4185-8d02-375aa3121de1', 'f5182352-d24f-473e-a659-3d64925184ef', 'X3', 'SUV'),
  ('e26636a6-2081-485d-8f2a-986810e529df', 'f5182352-d24f-473e-a659-3d64925184ef', 'X1', 'SUV'),
  ('ebbc7645-e2ac-47dd-b7f1-cd7460944988', 'f5182352-d24f-473e-a659-3d64925184ef', '7 Series', 'Sedan'),
  ('8e328a60-f0da-4849-b2e2-ce5ce76d1df8', 'f5182352-d24f-473e-a659-3d64925184ef', '5 Series', 'Sedan'),
  ('7bfe5ac6-728b-427e-b70a-826001bf2f47', 'f5182352-d24f-473e-a659-3d64925184ef', '3 Series', 'Sedan'),
  ('5dc547bf-cb42-4e6c-9861-2d4ae1e80a79', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Seagull', 'Hatchback'),
  ('11c7ed43-608d-4533-b872-bf4e046fddc0', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'M6', 'MPV'),
  ('f9d87ecb-7c79-4dac-bc3c-369c497a7515', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Tang', 'SUV'),
  ('8d726f8a-f0dd-4119-ba89-c3fb153593c6', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Han', 'Sedan'),
  ('cd3554c5-462e-49a7-9f38-22295a6a612b', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Seal', 'Sedan'),
  ('e663e6f6-517a-41c2-afab-7e58ff3b6723', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Dolphin', 'Hatchback'),
  ('fa71aa14-00c7-418e-ad15-7946770332a3', '117695d1-b1ab-4f21-894a-2995ecfb0c3b', 'Atto 3', 'SUV'),
  ('2efc6978-f76c-4847-bf8b-d0abd9b3b1a7', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Orlando', 'MPV'),
  ('06806808-d03d-4525-9bd2-c72a8c3b263c', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Captiva', 'SUV'),
  ('81c31f41-762d-45f3-9912-a23dcc2afe2d', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Trailblazer', 'SUV'),
  ('0d3d00b2-025c-4e33-84f2-55088d08bb1e', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Colorado', 'Bán tải'),
  ('192d7367-cd90-48b9-b734-57110c3dcd59', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Cruze', 'Sedan'),
  ('28527ce3-8ded-48c2-aace-71f1f0ca3622', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Aveo', 'Sedan'),
  ('bd512c9a-046e-4597-b23b-f50d2c50b834', 'a2d53b12-d171-4a3b-9150-f65227465f96', 'Spark', 'Hatchback'),
  ('e92765c6-ce97-406c-8806-2c9fd6acd072', '19fca715-b1a8-4cfa-824a-74d948e76f09', 'Nubira', 'Sedan'),
  ('c4d1214a-b32f-4734-a5d0-a059ed78163e', '19fca715-b1a8-4cfa-824a-74d948e76f09', 'Lanos', 'Sedan'),
  ('0729ec34-16a0-4426-bbee-487da222be0c', '19fca715-b1a8-4cfa-824a-74d948e76f09', 'Gentra', 'Sedan'),
  ('74b17291-fbca-40a4-919b-4c7801674fb8', '19fca715-b1a8-4cfa-824a-74d948e76f09', 'Lacetti', 'Sedan'),
  ('69e68fe6-81b9-463f-894f-9e975f80f055', '19fca715-b1a8-4cfa-824a-74d948e76f09', 'Matiz', 'Hatchback'),
  ('c9ee05e8-2d34-48fb-a097-d669a5cc224f', '05a80df7-6087-4479-bf4b-e473aafce860', 'Tourneo', 'Minivan'),
  ('a8409129-2992-4122-a731-26f11392d31c', '05a80df7-6087-4479-bf4b-e473aafce860', 'Transit', 'Minivan'),
  ('a6f142e2-1778-450b-857d-6de225f0aa26', '05a80df7-6087-4479-bf4b-e473aafce860', 'Fiesta', 'Hatchback'),
  ('93c64b8a-af47-488a-ab8f-80f59587ccde', '05a80df7-6087-4479-bf4b-e473aafce860', 'Focus', 'Hatchback'),
  ('a2675a27-4af7-4397-af4a-f4e06b368e99', '05a80df7-6087-4479-bf4b-e473aafce860', 'Escape', 'SUV'),
  ('c78f751d-9615-4d95-886d-035dbaca09e3', '05a80df7-6087-4479-bf4b-e473aafce860', 'EcoSport', 'SUV'),
  ('0c83315b-9e1c-44b9-bbd0-784a09804eb2', '05a80df7-6087-4479-bf4b-e473aafce860', 'Explorer', 'SUV'),
  ('060bef36-492d-4db5-8e2c-730a6a665c45', '05a80df7-6087-4479-bf4b-e473aafce860', 'Territory', 'SUV'),
  ('a9534699-62e4-4790-a2bf-786391950575', '05a80df7-6087-4479-bf4b-e473aafce860', 'Everest', 'SUV'),
  ('431b8c03-0e31-401b-bab1-554692373190', '05a80df7-6087-4479-bf4b-e473aafce860', 'Ranger Raptor', 'Bán tải'),
  ('59d2fd13-692f-426b-8b91-fda98c7969df', '05a80df7-6087-4479-bf4b-e473aafce860', 'Ranger', 'Bán tải'),
  ('d7a2cd9e-7dfe-4e00-9015-0c2122b87694', '9073199e-27d5-47a7-9de5-060ce27b8b79', 'M6 Pro', 'MPV'),
  ('214a353e-a866-4bcb-a65d-c26602b70c51', '9073199e-27d5-47a7-9de5-060ce27b8b79', 'M8', 'MPV'),
  ('ef8a4a81-e7b8-4b73-a480-543ae7643559', '9073199e-27d5-47a7-9de5-060ce27b8b79', 'GS3', 'SUV'),
  ('beacf28d-e98d-4f82-b1e6-48b2ec1d9ded', '9073199e-27d5-47a7-9de5-060ce27b8b79', 'GS8', 'SUV'),
  ('cf72582f-c801-4b29-8c9e-4877bf7e2d5b', '720ea11a-24a4-4b44-b387-b60443214095', 'Emgrand', 'Sedan'),
  ('f963f622-ba28-4179-8896-c6a437488868', '720ea11a-24a4-4b44-b387-b60443214095', 'Monjaro', 'SUV'),
  ('1851dd3e-68c3-4f9a-994d-6bd001daa8b8', '720ea11a-24a4-4b44-b387-b60443214095', 'Coolray', 'SUV'),
  ('94e81bf9-5c05-4490-a0c6-57e7d91270c2', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Odyssey', 'Minivan'),
  ('4696773f-7fd0-45a0-b17e-430e928116f0', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Jazz', 'Hatchback'),
  ('d5b8c6c3-e4d8-402b-a51b-26b1fb788d59', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'BR-V', 'MPV'),
  ('ba8f44bb-67b0-4ad0-91d9-1e602cb20aac', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'CR-V', 'SUV'),
  ('c1f5545f-8991-466e-a98d-bd1928c4b972', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'HR-V', 'SUV'),
  ('a9004efa-cc78-48da-99f2-b8fbccf92835', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Accord', 'Sedan'),
  ('5ba646a2-0f71-4677-b010-db63e637faab', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Civic', 'Sedan'),
  ('49e4be37-5a47-4cd5-88b2-cbfc9ad9670f', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'City', 'Sedan'),
  ('f71bbb5c-3e94-4d22-9c12-b707089ccbb6', 'f10c8a34-5f8c-4f80-a672-550d3547a55e', 'Brio', 'Hatchback'),
  ('9d39e05c-9991-4712-91a0-03210d5a7227', 'd524022d-270e-4187-bd20-16be8c83c081', 'Custin', 'MPV'),
  ('1af65da7-3eea-45a2-80b1-cc2abfee54ed', 'd524022d-270e-4187-bd20-16be8c83c081', 'Stargazer', 'MPV'),
  ('c8a0a5e1-9b1d-4c72-a699-e20f7c6314a9', 'd524022d-270e-4187-bd20-16be8c83c081', 'Palisade', 'SUV'),
  ('00b43eba-9e1a-4ed4-be5a-c180a952d496', 'd524022d-270e-4187-bd20-16be8c83c081', 'Santa Fe', 'SUV'),
  ('ffc387b8-badb-412e-ac5c-ca62f15fcd96', 'd524022d-270e-4187-bd20-16be8c83c081', 'Tucson', 'SUV'),
  ('b5bd37d6-ac79-49e4-86f5-c5a4c80192ea', 'd524022d-270e-4187-bd20-16be8c83c081', 'Creta', 'SUV'),
  ('1af11343-463f-4bbe-939f-2f36149bbef8', 'd524022d-270e-4187-bd20-16be8c83c081', 'Kona', 'SUV'),
  ('e92c67db-c671-4ee0-ad1a-55cfa99b84d9', 'd524022d-270e-4187-bd20-16be8c83c081', 'Venue', 'SUV'),
  ('2628942d-c64c-4aae-bf48-5f56933c39b4', 'd524022d-270e-4187-bd20-16be8c83c081', 'Elantra', 'Sedan'),
  ('fdfec32a-cfc2-4618-84be-105d0a5ebf66', 'd524022d-270e-4187-bd20-16be8c83c081', 'Accent', 'Sedan'),
  ('5f8f7709-71bb-452d-83c9-140f166c7cd6', 'd524022d-270e-4187-bd20-16be8c83c081', 'Grand i10', 'Hatchback'),
  ('35639989-0165-49d8-874f-b82c0dbcebae', 'ccc6f4f3-8390-457a-adbc-83ce0293cfad', 'mu-X', 'SUV'),
  ('1df70f09-25fa-4e3d-bfa2-677c15f82125', 'ccc6f4f3-8390-457a-adbc-83ce0293cfad', 'D-Max', 'Bán tải'),
  ('7540b457-9e81-4a94-b4ab-a13e9a68ece8', 'cd9287d4-511d-4b52-a3bc-07a11bd0cfc8', 'J8', 'SUV'),
  ('9ceb9de9-a241-400c-88f1-369dcc13a69a', 'cd9287d4-511d-4b52-a3bc-07a11bd0cfc8', 'J7', 'SUV'),
  ('433b8f55-0f43-4e6c-b52e-454ab84a4102', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Carnival', 'MPV'),
  ('1aedfcb7-9313-4465-9407-2f4467823e26', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Carens', 'MPV'),
  ('aff4b548-6fe3-46b8-a0e9-5fcc3c8f73a9', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Sorento', 'SUV'),
  ('30d8907b-bd5c-4ec0-8396-30d27fe1c54a', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Sportage', 'SUV'),
  ('2af76ebd-e8b6-4ae4-b0ae-5a37b9440918', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Seltos', 'SUV'),
  ('5800273d-57d6-4a50-9b72-06ceb8d88bc3', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Sonet', 'SUV'),
  ('80b47dd7-9f2b-4a56-b18b-77115ba521e6', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'K5', 'Sedan'),
  ('4ef28937-6dcd-4637-80de-d3fbe58102a5', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'K3', 'Sedan'),
  ('e1caa11c-aacf-4754-8e18-14656d27fad9', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Soluto', 'Sedan'),
  ('954c25af-b8b8-423c-8301-9690636c0b9a', 'eefc4652-70d8-4d96-b9bc-d20a3aea9045', 'Morning', 'Hatchback'),
  ('09b6a2ab-7aa7-44c7-b12d-b08386d0d967', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Defender', 'SUV'),
  ('3fd2c411-7a46-46bb-b95e-c1788951e48b', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Discovery Sport', 'SUV'),
  ('407f4a55-66d1-4850-9532-6eaf132eb3b1', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Discovery', 'SUV'),
  ('607ee7fa-4d6b-42c3-ab42-a311667d6be7', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Range Rover Velar', 'SUV'),
  ('e5f2b903-cbf7-40f7-879e-bbb7cfdabf1a', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Range Rover Evoque', 'SUV'),
  ('f3f3b397-a255-459a-8584-ac0017e4f611', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Range Rover Sport', 'SUV'),
  ('aa17871b-8869-408b-826d-358a18ff6e66', '2b59158f-ae4a-49d6-942c-53ef787a0c06', 'Range Rover', 'SUV'),
  ('687d178d-ed8c-40ca-a9a1-199056316dcc', '69a07217-57dd-474d-9a35-ee04cd2df040', 'U6', 'SUV'),
  ('cd09ec4c-1982-429e-a976-c72ef9554c1b', '69a07217-57dd-474d-9a35-ee04cd2df040', 'U5', 'SUV'),
  ('adc7f199-3e00-48d3-8aa6-494e83753332', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'BT-50', 'Bán tải'),
  ('1de0ceca-9ccb-454a-b448-4be72c9d3edf', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'CX-9', 'SUV'),
  ('e552e416-5441-435d-a508-5081b78cd8ff', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'CX-8', 'SUV'),
  ('39432764-d5e2-4d2e-a9b9-e278d311898b', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'CX-5', 'SUV'),
  ('ce5bd695-7308-4978-a6d1-59806892accf', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'CX-30', 'SUV'),
  ('a8f8bc39-aa27-4643-8c40-b461f28aa987', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'CX-3', 'SUV'),
  ('534401fc-4261-4747-8db4-932e1955bf7c', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'Mazda6', 'Sedan'),
  ('ffacecde-5346-4586-ab88-a2be88617340', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'Mazda3', 'Sedan'),
  ('e47392d6-069a-48cf-a4ab-4afda05b4413', '23c99d75-5565-49be-9a8d-4b1044ff3bba', 'Mazda2', 'Sedan'),
  ('7705fd71-f3c4-48d1-a4be-2e9c6999de56', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'V-Class', 'Minivan'),
  ('1079e618-c715-466e-817a-aeacd5be4d0d', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'GLS', 'SUV'),
  ('4af14f8d-6ee5-4aa4-9c87-8ef28c2b7f82', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'GLE', 'SUV'),
  ('c4e45933-1760-45aa-bd36-7631187e5573', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'GLC', 'SUV'),
  ('66f5ec7c-2d0b-4c8c-a734-17bee83382e5', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'GLB', 'SUV'),
  ('a1766b46-1660-42d5-82fb-d0d70b4b303e', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'GLA', 'SUV'),
  ('2c753f61-46e6-4ee4-851e-b6b096f7d1f9', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'CLA', 'Sedan'),
  ('825ec8b6-c710-46b8-b9a1-05157ccf06d4', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'S-Class', 'Sedan'),
  ('286570e4-d409-402e-a883-31ef66afa526', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'E-Class', 'Sedan'),
  ('655433d2-3d87-4863-81b2-18446b18b6f5', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'C-Class', 'Sedan'),
  ('24cd6ed6-7e6a-4afa-af2b-3e2b3da80570', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'A-Class', 'Sedan'),
  ('37edb1fb-cdc2-43d4-822b-3e94175f8ab3', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Triton', 'Bán tải'),
  ('5dc8034b-ea38-43cf-b441-9076da618e9b', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Pajero Sport', 'SUV'),
  ('68e7c4fa-f755-4503-adb9-430fdbce73f3', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Outlander', 'SUV'),
  ('69e7a169-2526-4102-88e1-bc1abaa3ce8b', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Xforce', 'SUV'),
  ('92730639-ea12-4bf3-aeaa-37bb3df33a03', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Xpander Cross', 'MPV'),
  ('785a03ea-888f-457b-bb6a-91f1adb8d7d4', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Xpander', 'MPV'),
  ('cd33da5a-5a8f-4199-8b1d-ed591d314c98', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Mirage', 'Hatchback'),
  ('73ad0c79-5061-4da2-a6fe-bb7886233f29', 'a7c9b571-ac45-4990-a276-7f811291a996', 'Attrage', 'Sedan'),
  ('4f79a64a-7ac8-4ac8-a480-cf1b75bfc728', '7c8681a7-1329-435c-8525-93d0430a6d9d', 'RX5', 'SUV'),
  ('77a145b4-87b5-4961-acd1-a26fefdd9632', '7c8681a7-1329-435c-8525-93d0430a6d9d', 'HS', 'SUV'),
  ('698eb7ee-b8d2-4ce6-9c6e-02b59aacf487', '7c8681a7-1329-435c-8525-93d0430a6d9d', 'ZS', 'SUV'),
  ('34b8fb2f-aadd-49b3-9bf6-d1072d2e2f65', '7c8681a7-1329-435c-8525-93d0430a6d9d', 'MG7', 'Sedan'),
  ('045eb943-fb05-4e50-841a-fa3df3e182db', '7c8681a7-1329-435c-8525-93d0430a6d9d', 'MG5', 'Sedan'),
  ('ad4576f7-134c-414c-9d1b-abef57c64341', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Navara', 'Bán tải'),
  ('14b98d4f-9296-456c-9248-d38a474bcd0b', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Terra', 'SUV'),
  ('b03c17f5-cc7a-4316-bd13-b6ff2ce3771b', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'X-Trail', 'SUV'),
  ('f3d9a907-5e9c-4652-a566-90ad606ef692', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Kicks', 'SUV'),
  ('a933ed2a-b01a-477f-a59b-a6d632791f6c', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Sunny', 'Sedan'),
  ('2d968076-5306-418c-8c50-ebb497996b27', 'de5e73ff-e08d-4fb9-9bc1-f70edb5ddb0a', 'Almera', 'Sedan'),
  ('2c8a0292-f22f-49a0-bd87-1beb26acc71b', '8be4019e-540f-419a-9acc-b8d138af0783', 'Omoda 5', 'SUV'),
  ('7b372eee-1eae-4e70-a910-d8e0ac0cfb69', '8be4019e-540f-419a-9acc-b8d138af0783', 'C5', 'SUV'),
  ('86d8508c-c602-400a-9edb-25ae03b25090', '97c00418-dc04-4e87-8d10-e58ccbcff662', 'Traveller', 'Minivan'),
  ('4c4203c4-23f1-4db6-9417-3cf68f8d79bb', '97c00418-dc04-4e87-8d10-e58ccbcff662', '408', 'Sedan'),
  ('0243c121-0aac-457a-80c2-da7ac20d1d02', '97c00418-dc04-4e87-8d10-e58ccbcff662', '5008', 'SUV'),
  ('67629fed-e7a3-47c2-8a05-7406973b3644', '97c00418-dc04-4e87-8d10-e58ccbcff662', '3008', 'SUV'),
  ('9e73fb1f-748b-4afd-8dbc-fe9aaa061f53', '97c00418-dc04-4e87-8d10-e58ccbcff662', '2008', 'SUV'),
  ('9364f780-3a5f-45aa-843f-78043fc516dd', '2b4fb57e-23a0-4ba7-b26b-840ed8257a4a', 'Kodiaq', 'SUV'),
  ('c6babc50-6748-42fe-a4a9-96b88cc1f968', '2b4fb57e-23a0-4ba7-b26b-840ed8257a4a', 'Karoq', 'SUV'),
  ('be2a5878-8ebe-42db-91e1-73aa73e66c40', '2b4fb57e-23a0-4ba7-b26b-840ed8257a4a', 'Kushaq', 'SUV'),
  ('6a31c907-e3b0-45ae-a796-a760c2f2a78b', '2b4fb57e-23a0-4ba7-b26b-840ed8257a4a', 'Slavia', 'Sedan'),
  ('fbf4b080-ad4c-4033-a09a-4610e4aeed0b', '033e06e2-b814-45f1-927c-dbfe49eda625', 'WRX', 'Sedan'),
  ('1a0f462e-9264-4c46-b705-a43e14b130da', '033e06e2-b814-45f1-927c-dbfe49eda625', 'BRZ', 'Coupe'),
  ('3a6450a4-bedf-4490-8570-aa3ab338741c', '033e06e2-b814-45f1-927c-dbfe49eda625', 'XV', 'SUV'),
  ('eef99c78-4e6f-4691-bfac-a96bcda4fc2f', '033e06e2-b814-45f1-927c-dbfe49eda625', 'Outback', 'SUV'),
  ('d8c3d0b4-83a4-4d4a-831a-25b837d8a720', '033e06e2-b814-45f1-927c-dbfe49eda625', 'Forester', 'SUV'),
  ('449a7dd8-6d3a-4227-bf9c-66d8cd32c6a3', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Carry', 'Bán tải'),
  ('f0210bca-cf97-4114-9557-54fd5abea8e1', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Jimny', 'SUV'),
  ('ec56fdb9-225e-4d1b-8c84-8bb64aac3a28', '501945e2-36a6-4c1d-9c85-3833170aad83', 'XL7', 'MPV'),
  ('4d194582-d239-4011-9999-24d41c221e7a', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Ertiga', 'MPV'),
  ('01c604ac-5b9c-4c5b-9c65-016f81f0e851', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Ciaz', 'Sedan'),
  ('990ba323-50f9-483f-9844-06cf57be15b2', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Celerio', 'Hatchback'),
  ('f21f1dba-d867-4583-a94e-dc5e9bdfc04e', '501945e2-36a6-4c1d-9c85-3833170aad83', 'Swift', 'Hatchback'),
  ('a4aaa941-7d5b-4ed9-b20e-e81da705aa1b', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Alphard', 'Minivan'),
  ('f6ca2b1a-69e0-43df-9959-02e4ef2cf971', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Hilux', 'Bán tải'),
  ('6d99285d-72d8-4134-aadc-9c6b0bac475b', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Innova Cross', 'MPV'),
  ('654a698d-6ea3-4bd6-be56-b1443e25a66e', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Innova', 'MPV'),
  ('919c1953-bb9e-467a-a48f-5ac321cec930', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Avanza Premio', 'MPV'),
  ('c70564bb-01d0-4a43-8b3a-f8858ff2cc3e', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Veloz Cross', 'MPV'),
  ('507d5e88-b13e-4f94-8537-c16cb7b96692', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Rush', 'SUV'),
  ('f3eb1b0e-0b2d-4109-9023-0ee06812d13c', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Land Cruiser', 'SUV'),
  ('c3adf146-372b-471d-a9fc-b4eee1c30b2d', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Land Cruiser Prado', 'SUV'),
  ('62a2b539-f8e8-489d-81a8-ee025dd03c8c', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Fortuner', 'SUV'),
  ('28699ab6-e099-49b4-aa05-2d8dcb3992f7', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Corolla Cross', 'SUV'),
  ('68572b31-7682-456b-8e68-0afb7a46f66c', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Yaris Cross', 'SUV'),
  ('84ea3004-e489-4422-a929-fc24915fa76e', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Raize', 'SUV'),
  ('4ae42fd1-5883-490f-a770-26c85485bac5', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Camry', 'Sedan'),
  ('0377bf12-c141-44cf-8b54-8cdcfcc583f1', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Corolla Altis', 'Sedan'),
  ('ba2a664c-747d-4b08-97aa-ad1dfec7e959', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Vios', 'Sedan'),
  ('d673338e-be91-459c-b7bb-16fbbe3ea858', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Yaris', 'Hatchback'),
  ('5a882625-7193-4351-9d1b-d20303349807', '670d7599-75a4-4e02-b042-c52d7ca2db62', 'Wigo', 'Hatchback'),
  ('9aa9dcf1-7943-437b-8c4a-1fe80c70922c', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'Lux SA2.0', 'SUV'),
  ('cabf3a34-aeea-41c4-9bdd-f469491e3d9d', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'Lux A2.0', 'Sedan'),
  ('9c96118a-9b74-4f52-9f7a-163f6403a931', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'Fadil', 'Hatchback'),
  ('c48152a5-e859-4f48-83bf-57fe6bbd1f6a', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF e34', 'SUV'),
  ('aad66d17-4271-42eb-9c16-c495cca36606', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 9', 'SUV'),
  ('24610fe6-9094-444c-a8e0-dd1c6c7ca4cc', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 8', 'SUV'),
  ('ad2d7067-3ab4-4d8d-9fcb-c1ee026f47e0', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 7', 'SUV'),
  ('7583062e-b28f-40e8-86d6-a360c341c29b', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 6', 'SUV'),
  ('661958c5-b2e1-46e3-af8c-f24f6657798f', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 5', 'SUV'),
  ('79274630-3c3b-4261-83fc-7e9b899257f5', '536ac15b-d59b-4ea8-9139-19cdb8ffcf23', 'VF 3', 'Mini SUV'),
  ('e2cda6b2-c953-4226-a7b9-24b0006e8146', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Viloran', 'Minivan'),
  ('ad82a4cf-5fe5-4cfe-8104-81c872cbf0e0', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Touareg', 'SUV'),
  ('da344601-4255-4359-b948-c89c82f231c6', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Teramont', 'SUV'),
  ('bf5b4229-f6c5-45ec-839a-c157da9a2cb3', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Tiguan', 'SUV'),
  ('5cc33890-5f5f-4df8-a9fc-89b405d0ebfb', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'T-Cross', 'SUV'),
  ('8e8b25bb-33c0-4012-a7dc-fd3b781aa1db', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Passat', 'Sedan'),
  ('9e323a4c-fa7a-47a4-9145-f647a8a7fade', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Virtus', 'Sedan'),
  ('36b1e5a7-3c71-4954-80f2-982267a61b78', 'e207efcb-3407-4312-8454-71a7fd708a7b', 'Polo', 'Hatchback'),
  ('c452a369-b0c2-440b-b8ab-31628651d1b1', '57718928-29c3-40b4-b183-aba37dd50894', 'Bingo', 'Hatchback'),
  ('542f714e-4e52-430c-8af8-0bbaf8e6be0d', '57718928-29c3-40b4-b183-aba37dd50894', 'HongGuang MiniEV', 'Hatchback'),
  ('a9d5eac4-b4cf-4249-a1c3-e9053133ed08', '9dfd676b-1077-4640-9265-f45c1797bd96', 'T600', 'SUV'),
  ('3ea783ef-ba5b-45b8-a0f5-429549a045a8', '9dfd676b-1077-4640-9265-f45c1797bd96', 'Z8', 'SUV'),
  ('3df6bffd-4267-426c-9a50-a20f764ac35f', '2847a89a-68d6-4fd9-aed2-54efc8041321', 'C300', NULL),
  ('72529540-43bd-402c-a911-a747965ba315', '6f37027f-222e-49d4-af1d-13f8aa018456', '911', 'Coupe'),
  ('a7a8a313-0f56-45a0-b8fb-6900f27cb914', '6f37027f-222e-49d4-af1d-13f8aa018456', '718 Cayman', 'Coupe'),
  ('6304231b-e565-4d9c-994a-18b5242cab5b', '6f37027f-222e-49d4-af1d-13f8aa018456', '718 Boxster', 'Convertible'),
  ('0db538bb-d3eb-4833-a5c7-aaea8c816054', '6f37027f-222e-49d4-af1d-13f8aa018456', 'Cayenne', 'SUV'),
  ('98eb8a98-ed20-4a23-8658-c5a6d82960f4', '6f37027f-222e-49d4-af1d-13f8aa018456', 'Macan', 'SUV'),
  ('6a9a1283-97eb-4241-bb3e-07b277fb7810', '6f37027f-222e-49d4-af1d-13f8aa018456', 'Panamera', 'Sedan'),
  ('aec4beff-ac81-4340-b0b5-1b3aabcc560c', '6f37027f-222e-49d4-af1d-13f8aa018456', 'Taycan', 'Sedan'),
  ('49ab6b95-3d70-447b-8a47-cc6a8846f161', '1a138361-9289-4660-86a7-89f5ef806581', 'Urus', 'SUV'),
  ('4f254e58-62ab-4c59-b5de-eb8b40698e18', '1a138361-9289-4660-86a7-89f5ef806581', 'Huracán', 'Coupe'),
  ('0a9f03be-a5c3-499f-a630-a4f43daa8a45', '1a138361-9289-4660-86a7-89f5ef806581', 'Aventador', 'Coupe'),
  ('f13f08b9-6b8b-4399-a35f-56319104dddc', '1a138361-9289-4660-86a7-89f5ef806581', 'Revuelto', 'Coupe'),
  ('9afbc25d-4368-4fa0-be6b-4abc51ac9cbd', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', '488', 'Coupe'),
  ('8221c57d-679d-4a9b-a216-1b23b9494b01', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'F8 Tributo', 'Coupe'),
  ('ca4029a3-2bf5-47f1-bec3-740ce07ad90e', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'Roma', 'Coupe'),
  ('46880177-a612-4a2f-b4b3-2b17f3b1641a', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'Portofino', 'Convertible'),
  ('a869b4cb-ebb5-4e24-9aa9-04ee322bc8dc', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'SF90 Stradale', 'Coupe'),
  ('a2a6a48f-37b6-4610-9bd4-5f25ac7ab7d4', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', '296 GTB', 'Coupe'),
  ('7aeab8cb-201a-4fec-b5be-d5d25f034d3a', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', '812 Superfast', 'Coupe'),
  ('eb4b14e9-5f0e-4c44-929d-ecfd5eb66407', '147fa140-c088-49c1-b049-f1fe3bf6a9a9', 'Purosangue', 'SUV'),
  ('1cea6abd-ab97-45ae-b442-a988c5a4b3d9', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'ES', 'Sedan'),
  ('7768c03a-cfee-42cd-8ee0-f91ff82d6179', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'IS', 'Sedan'),
  ('69e54a13-1201-465b-b30d-d8f3e3febd88', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'LS', 'Sedan'),
  ('04fbd405-cfe3-4005-aecd-1df83c13f8e3', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'UX', 'SUV'),
  ('527c9690-156a-436f-964f-c36ec2457e21', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'NX', 'SUV'),
  ('0886b3d0-a45f-4369-91c9-b502ce061596', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'RX', 'SUV'),
  ('fde4e6d4-dcd8-4595-9f11-7eb2a096d334', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'GX', 'SUV'),
  ('3733ce3d-ce9b-4660-9103-1e70dfaed2c4', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'LX', 'SUV'),
  ('473aedcc-31e2-40ba-a081-a6f60ac26aa9', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'RC', 'Coupe'),
  ('79dc27da-f428-4df9-8a9e-d85232d7f1ee', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'LC', 'Coupe'),
  ('f1e55663-10b7-49a2-aaa2-6e4b0778e384', '501dcfcd-8551-4a3f-b5c3-a2813da480f3', 'LM', 'MPV'),
  ('daa6b9e6-3d78-433b-bbeb-b683b1e9db5a', '8c08d59d-e458-4dbb-bb08-1bcba240cb92', 'Continental GT', 'Coupe'),
  ('417d1e78-1581-4d16-813a-440ea0807f52', '8c08d59d-e458-4dbb-bb08-1bcba240cb92', 'Flying Spur', 'Sedan'),
  ('649d15e6-c27c-4793-afd9-df4b0be394a3', '8c08d59d-e458-4dbb-bb08-1bcba240cb92', 'Bentayga', 'SUV'),
  ('494c335f-3432-4fd5-88c0-eb9adb0c5714', 'ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Ghost', 'Sedan'),
  ('649672c1-d4de-4b31-bfd0-023937039ced', 'ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Phantom', 'Sedan'),
  ('32f88478-6d2b-4e6c-ba92-0f2bd836798c', 'ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Cullinan', 'SUV'),
  ('08847a1a-c2e1-48ef-96ef-01abb68bb6f1', 'ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Wraith', 'Coupe'),
  ('ca9ea630-9db8-4402-9f49-126a7384e6e7', 'ee51baf5-90cf-4f2d-af96-fa32d2324e67', 'Spectre', 'Coupe'),
  ('0d54238b-e3e7-49de-bada-49493f84fb73', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'Ghibli', 'Sedan'),
  ('f9d315d6-e1cc-457e-94c0-eb2bf9d25ceb', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'Quattroporte', 'Sedan'),
  ('05408472-1c5a-4314-a5ac-b55c893760a9', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'Levante', 'SUV'),
  ('1a33e8cb-b751-400f-bc1f-b0902dc6c70a', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'Grecale', 'SUV'),
  ('3fe96d9e-9611-41f1-8284-e284988fc7d0', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'MC20', 'Coupe'),
  ('6f878b25-b9cc-445e-a4bd-db3dfe93c265', '3b29cbee-1953-43a5-8a94-1a14cfef8fba', 'GranTurismo', 'Coupe'),
  ('704b035e-94ef-4671-8cc0-658c28ea8883', '457ad2bd-f961-4362-86b7-45072c7ef928', 'DB11', 'Coupe'),
  ('c3a63a7c-7f1a-446e-8bce-321267f9e764', '457ad2bd-f961-4362-86b7-45072c7ef928', 'DB12', 'Coupe'),
  ('37ceddc0-069f-44d8-b23c-589f85b52ae2', '457ad2bd-f961-4362-86b7-45072c7ef928', 'Vantage', 'Coupe'),
  ('6f6c958c-9e9a-43a2-b727-cb4db119a8e3', '457ad2bd-f961-4362-86b7-45072c7ef928', 'DBS', 'Coupe'),
  ('57e0cbaf-26f6-4cb0-b23b-dba6c94eb2fa', '457ad2bd-f961-4362-86b7-45072c7ef928', 'DBX', 'SUV'),
  ('a7266f94-c791-4d36-aec7-53dd5f68695f', '05854582-5dac-4e1b-a4c9-f1e64039fd2f', '720S', 'Coupe'),
  ('a930cb16-4a4c-4d6e-bdca-a511c0ed4624', '05854582-5dac-4e1b-a4c9-f1e64039fd2f', '750S', 'Coupe'),
  ('2f5437c2-7793-4891-8f13-60ddec608707', '05854582-5dac-4e1b-a4c9-f1e64039fd2f', 'Artura', 'Coupe'),
  ('4df3102b-c659-47d4-887a-1b0a2a588cea', '05854582-5dac-4e1b-a4c9-f1e64039fd2f', 'GT', 'Coupe'),
  ('3f5e64de-52cd-4e67-b600-4198e73a9d97', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'XE', 'Sedan'),
  ('5547d892-c948-402c-ba1c-8b3673265afe', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'XF', 'Sedan'),
  ('2d04a394-5baa-4335-b083-70823e2afa4d', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'E-Pace', 'SUV'),
  ('74267ebd-f7ef-4967-96d7-da93110fd9e6', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'F-Pace', 'SUV'),
  ('9f52ee0c-9b8c-46fb-a104-98e56466c334', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'I-Pace', 'SUV'),
  ('8dc3c658-4be2-47f7-9559-d4076dbc0374', '6f3ef157-d865-4f1e-8a22-0efe444bf18f', 'F-Type', 'Coupe'),
  ('f560f8b6-2bd4-4e4b-902a-18787465e324', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'S60', 'Sedan'),
  ('2eeb3e39-7dac-41cf-b313-9ab51ca3cfca', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'S90', 'Sedan'),
  ('4eec76cf-bbea-4410-998b-13a148c05112', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'XC40', 'SUV'),
  ('2efc054b-9fa4-45e4-a586-004c8b4022cd', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'XC60', 'SUV'),
  ('667b19be-6b15-40e5-91ed-bb3f6bb69294', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'XC90', 'SUV'),
  ('217e1805-c09b-4ae4-ab80-df710fa19b02', 'c5fb1cb8-b3b3-458d-a894-ddf5ff3a85a6', 'C40', 'SUV'),
  ('ae8c164b-51a3-40c1-bbfd-70b29d46e098', 'b142a086-921a-4246-9d55-16599e37adf3', 'Cooper', 'Hatchback'),
  ('cbe182e1-fed4-4b03-b231-e1fde07d656a', 'b142a086-921a-4246-9d55-16599e37adf3', 'Clubman', 'Hatchback'),
  ('504c2a89-9609-4c80-b5c0-c491302b4760', 'b142a086-921a-4246-9d55-16599e37adf3', 'Countryman', 'SUV'),
  ('ae94c067-6547-4045-bc11-4ec419cdfa0a', '8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'G70', 'Sedan'),
  ('d1f8fafa-fd69-4faa-ac33-df8fcb6d73b9', '8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'G80', 'Sedan'),
  ('d5d52966-e5ac-47d4-aa11-9ff05e45716c', '8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'G90', 'Sedan'),
  ('fac30017-e20f-4286-97a4-feb85933e09a', '8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'GV70', 'SUV'),
  ('da16f3c5-e22f-422b-bbcb-7f811b9c0315', '8eb3edf2-8bea-4d2e-bca8-1691922aff2d', 'GV80', 'SUV'),
  ('b289f796-078c-485d-9c59-2270ca349fea', 'b5eb264d-7630-44ce-ae2a-1b4b03ecf983', 'CT5', 'Sedan'),
  ('d71bf7fd-6286-4f5a-b37d-00919d26db80', 'b5eb264d-7630-44ce-ae2a-1b4b03ecf983', 'Escalade', 'SUV'),
  ('0c9d3e97-542b-4046-94c5-df8fff12fca7', 'b5eb264d-7630-44ce-ae2a-1b4b03ecf983', 'XT5', 'SUV'),
  ('69fb8269-6f61-43de-8fbd-fff444724619', 'b5eb264d-7630-44ce-ae2a-1b4b03ecf983', 'Lyriq', 'SUV'),
  ('09020047-069f-4649-a443-4f8f0a062ee4', 'd6fd4da4-e5f0-4cf8-9bd5-5cff02e21c7b', 'Navigator', 'SUV'),
  ('a4c108c3-5e56-4717-9ca5-e5d2d1683516', 'd6fd4da4-e5f0-4cf8-9bd5-5cff02e21c7b', 'Aviator', 'SUV'),
  ('17edf9f3-688f-41ad-9dc2-2acf5b6b6a32', 'd6fd4da4-e5f0-4cf8-9bd5-5cff02e21c7b', 'Nautilus', 'SUV'),
  ('dcb4f1f5-37d7-4f84-8066-69aeda723285', 'd6fd4da4-e5f0-4cf8-9bd5-5cff02e21c7b', 'Corsair', 'SUV')
ON CONFLICT (id) DO UPDATE SET brand_id = EXCLUDED.brand_id, name = EXCLUDED.name, segment = EXCLUDED.segment;

-- ------------------------------------------------------------
-- catalog_options - 95 dòng
-- ------------------------------------------------------------
INSERT INTO public.catalog_options (id, "group", value, label, icon, sort_order) VALUES
  ('80ccfe59-0fbe-4d2e-a72b-735986635add', 'FEATURE', 'Bản đồ', 'Bản đồ', 'Map', 1),
  ('133b41e7-b2a2-4db6-82e6-9c885a9daa98', 'FEATURE', 'Bluetooth', 'Bluetooth', 'Bluetooth', 2),
  ('67d14f60-9e16-4bbf-b17d-d4869846c43e', 'FEATURE', 'Camera 360', 'Camera 360', 'Aperture', 3),
  ('7152ed61-32c0-4a21-989c-dd3153ba8326', 'FEATURE', 'Camera hành trình', 'Camera hành trình', 'Video', 4),
  ('07b48832-5e86-47e0-845b-74a591dec276', 'FEATURE', 'Camera lùi', 'Camera lùi', 'Camera', 5),
  ('dbfae8a0-4423-4cc3-bafe-420df3da7693', 'FEATURE', 'Cảm biến lốp', 'Cảm biến lốp', 'Gauge', 6),
  ('5820f867-7e00-460f-b729-b28681f242fa', 'FEATURE', 'Cảm biến va chạm', 'Cảm biến va chạm', 'ShieldAlert', 7),
  ('4e09a4d5-18e1-469f-97d5-1a86e1c3a0b9', 'FEATURE', 'Cảnh báo tốc độ', 'Cảnh báo tốc độ', 'AlertTriangle', 8),
  ('b6353d4e-731e-4a77-999b-7fca65916850', 'FEATURE', 'Cửa sổ trời', 'Cửa sổ trời', 'Sun', 9),
  ('9141be6a-78f7-4e32-9f58-e26e6619c22f', 'FEATURE', 'Định vị GPS', 'Định vị GPS', 'Navigation', 10),
  ('686267e9-debe-4f33-a9d0-9858be8c0d8f', 'FEATURE', 'Ghế trẻ em', 'Ghế trẻ em', 'Baby', 11),
  ('fed3e748-4b50-448d-9e4c-58aae16836be', 'FEATURE', 'Khe cắm USB', 'Khe cắm USB', 'Usb', 12),
  ('3ac3f50b-f0fd-4aa8-94bf-ec87800c0108', 'FEATURE', 'Lốp dự phòng', 'Lốp dự phòng', 'Disc', 13),
  ('2b5e58ab-3129-41a4-8a8e-f190ccfb0a99', 'FEATURE', 'Màn hình DVD', 'Màn hình DVD', 'MonitorPlay', 14),
  ('e01c93c8-4e6f-459a-94e7-070b3056242d', 'FEATURE', 'ETC', 'ETC', 'CreditCard', 15),
  ('c53aa479-9f12-4d53-8eb7-6451424bcfbb', 'FEATURE', 'Túi khí an toàn', 'Túi khí an toàn', 'ShieldCheck', 16),
  ('1cce4293-6863-4a76-8e38-d630c83fa7d5', 'SEATS', '4', '4 chỗ', 'Users', 1),
  ('28ce0118-4094-477b-9b0f-39dda73a059e', 'SEATS', '5', '5 chỗ', 'Users', 2),
  ('7f08a1d8-93ef-453e-8b6d-f4eca64fe12e', 'SEATS', '7', '7 chỗ', 'Users', 3),
  ('776156d0-eff4-4aab-bf38-b6d5cfb17f2f', 'SEATS', '16', '16 chỗ', 'Users', 4),
  ('1f20b126-503f-4f50-bbc5-bb65f6bbb8ec', 'TRANSMISSION', 'AUTOMATIC', 'Số tự động', 'Cog', 1),
  ('a6ff8cc9-f50b-4cc4-967a-19729b375d9c', 'TRANSMISSION', 'MANUAL', 'Số sàn', 'Cog', 2),
  ('752e3420-1dc8-4080-9dd8-4dd0aa6deaad', 'FUEL', 'GASOLINE', 'Xăng', 'Fuel', 1),
  ('fe5e59d5-6c10-4ea7-b370-3fb67d973b35', 'FUEL', 'DIESEL', 'Dầu', 'Fuel', 2),
  ('140ef035-f298-4d63-b1a7-f4d4d5f20843', 'FUEL', 'ELECTRIC', 'Điện', 'Zap', 3),
  ('e0cf26c7-2530-44db-8e56-67a0cdb6cf1a', 'FUEL', 'HYBRID', 'Hybrid', 'Leaf', 4),
  ('55b6580a-1762-421e-9562-c9fb3ed969dc', 'VERSION', 'Standard', 'Standard', NULL, 1),
  ('06958566-f027-44db-9aed-1a75d416c788', 'VERSION', 'Base', 'Base', NULL, 2),
  ('6d8a55f1-4c72-4d4a-bfcc-1c24087ee92c', 'VERSION', 'Deluxe', 'Deluxe', NULL, 3),
  ('521491c6-1342-48d3-bc35-e5b763c11bea', 'VERSION', 'Luxury', 'Luxury', NULL, 4),
  ('abcc1b67-3074-42c7-b2d1-557633793e0c', 'VERSION', 'Premium', 'Premium', NULL, 5),
  ('778ec803-cb1a-40a9-a24e-66e759ea4976', 'VERSION', 'Premium Exclusive', 'Premium Exclusive', NULL, 6),
  ('8a8d78e6-74ac-4889-a7f1-287a8edb97be', 'VERSION', 'Signature', 'Signature', NULL, 7),
  ('9cd737cf-0fcb-44cd-ae48-d452a1d57042', 'VERSION', 'Signature X-Line', 'Signature X-Line', NULL, 8),
  ('626406a6-e7eb-410d-acf8-17223e5ad432', 'VERSION', 'X-Line', 'X-Line', NULL, 9),
  ('33d7f275-1c8a-4e90-b478-4d3176e1dfd4', 'VERSION', 'Prestige', 'Prestige', NULL, 10),
  ('2c0db41a-3c8c-4d87-8db1-568c940cf669', 'VERSION', 'Exclusive', 'Exclusive', NULL, 11),
  ('6a6adf11-b2e6-41b9-84f0-1500b7576878', 'VERSION', 'Limited', 'Limited', NULL, 12),
  ('4a41ab03-5202-4e23-9221-ed35e9537865', 'VERSION', 'Elegant', 'Elegant', NULL, 13),
  ('ebbc84a0-abae-42e0-94d5-de8850e4f844', 'VERSION', 'Ultimate', 'Ultimate', NULL, 14),
  ('2e577207-2aee-4cad-9d52-77b29c8a3e7d', 'VERSION', 'Special', 'Special Edition', NULL, 15),
  ('5f344fc0-2c5d-46f0-9efe-11294218c2fa', 'VERSION', 'Plus', 'Plus', NULL, 16),
  ('95840121-1419-4957-9ab4-343e04c53228', 'VERSION', 'Sport', 'Sport', NULL, 20),
  ('f85dde02-a6b8-47ff-b160-a57e59da5eea', 'VERSION', 'GT', 'GT', NULL, 21),
  ('d4c3c14a-7244-414a-ba31-ce890cc444c2', 'VERSION', 'GT-Line', 'GT-Line', NULL, 22),
  ('51349f49-ebf6-4893-ba71-ff579f641980', 'VERSION', 'RS', 'RS', NULL, 23),
  ('3de97a6e-3d37-444f-91db-715cde5531c9', 'VERSION', 'GR-Sport', 'GR-Sport', NULL, 24),
  ('bc2fc6db-c5f6-4a10-887d-a18dca4379a9', 'VERSION', 'GR-S', 'GR-S', NULL, 25),
  ('1a5a756b-df82-4837-a2da-05dc4b7eea86', 'VERSION', 'Cross', 'Cross', NULL, 26),
  ('0d0b5901-59f6-49c0-b8dc-de9a7b28a848', 'VERSION', 'Adventure', 'Adventure', NULL, 27),
  ('fad04984-9dc2-40c4-9cf6-01cc946b4a76', 'VERSION', 'AMG', 'AMG', NULL, 28),
  ('d4bf2b61-d946-4c05-89bb-0469642cb52d', 'VERSION', 'M-Sport', 'M-Sport', NULL, 29),
  ('6c371629-b6c1-4748-979a-5c59116ac3cc', 'VERSION', 'E', 'E', NULL, 40),
  ('3cf184fe-80da-49a8-a26d-c3656e6ba122', 'VERSION', 'G', 'G', NULL, 41),
  ('04ab3871-fca7-4f2c-86db-ee1778f4a3cc', 'VERSION', 'V', 'V', NULL, 42),
  ('5e5ebc04-8d28-4dd7-a3e2-b39140bb2409', 'VERSION', 'Q', 'Q', NULL, 43),
  ('6a49fe2c-4527-40c8-98dc-5f8a89f5d8d2', 'VERSION', 'L', 'L', NULL, 44),
  ('8125ee2e-2a62-454b-b8e1-cbf7b2354566', 'VERSION', 'G-Sensing', 'G (Honda Sensing)', NULL, 45),
  ('76a38851-4dd5-421c-a5da-9b67e6c1789c', 'VERSION', 'Ambiente', 'Ambiente', NULL, 50),
  ('ae811044-8683-4204-9466-2e1b38bcbc3d', 'VERSION', 'Trend', 'Trend', NULL, 51),
  ('08a52d71-e7da-46d9-88a0-f0a351a7fd97', 'VERSION', 'Titanium', 'Titanium', NULL, 52),
  ('172c7a4b-2791-4978-bf86-4a8c9c834455', 'VERSION', 'Titanium Plus', 'Titanium+', NULL, 53),
  ('ae8e770c-7446-4a7a-96c5-1d7d2c5b104f', 'VERSION', 'Sport (Ford)', 'Sport', NULL, 54),
  ('97404b6f-5aea-4729-826d-e0c6f83f5176', 'VERSION', 'Wildtrak', 'Wildtrak', NULL, 55),
  ('f0d97757-13e3-4082-b929-db584bafe029', 'VERSION', 'Raptor', 'Raptor', NULL, 56),
  ('d57b9e09-87e7-4292-b6b4-6c2aa6901163', 'VERSION', 'XLS', 'XLS', NULL, 57),
  ('8af17c3f-2c14-4d1b-8013-6bc5106e09a8', 'VERSION', 'XLT', 'XLT', NULL, 58),
  ('43e3e2d4-4c9b-4670-b5d9-84ece47d2826', 'VERSION', 'GLX', 'GLX', NULL, 60),
  ('454edb12-49f7-4667-9cdf-f89f6433e0e7', 'VERSION', 'GLS', 'GLS', NULL, 61),
  ('e6485c07-54ba-4618-8f94-a0397e55d1e2', 'VERSION', 'GA', 'GA', NULL, 62),
  ('3f608ac4-a091-40e9-9f53-29f748958ea8', 'VERSION', 'GL', 'GL', NULL, 63),
  ('85c2c7bd-7b85-4e20-9697-94b035d352ab', 'VERSION', 'EL', 'EL', NULL, 64),
  ('5e2d1ae1-a114-4855-b123-b38dc77deb05', 'VERSION', 'VL', 'VL', NULL, 65),
  ('f5599cce-dcef-412f-a16b-ac51cb7bb656', 'VERSION', 'COM', 'COM', NULL, 66),
  ('2a91ee43-4c0f-4b7a-b7e4-d492cf1d0158', 'VERSION', 'LUX', 'LUX', NULL, 67),
  ('0ab976b1-2bb5-4b92-9dfa-99e504c29144', 'VERSION', '6.5', '6.5', NULL, 70),
  ('6db0cd7d-1fdc-44d1-8d4f-f62b7952a453', 'VERSION', '6.5 AT', '6.5 AT', NULL, 71),
  ('b8df7b27-7034-4198-85ba-d570da4f8145', 'VERSION', 'Eco', 'Eco', NULL, 80),
  ('ca4b4e21-a03f-4649-9c5d-71824029f037', 'VERSION', 'Nâng cao', 'Bản nâng cao', NULL, 81),
  ('cb82d643-bd2b-4f10-b10f-58f9b91e9e55', 'VERSION', 'Cao cấp', 'Bản cao cấp', NULL, 82),
  ('f73ff3ad-ba99-454d-a11c-8fb84d0b3800', 'VERSION', 'Tiêu chuẩn', 'Bản tiêu chuẩn', NULL, 83),
  ('45002f6a-205c-48f2-b30e-78eacbd45366', 'VERSION', 'Đặc biệt', 'Bản đặc biệt', NULL, 84),
  ('ab10bb03-125f-4058-bd2e-4da2bd40432f', 'VERSION', 'MT', 'Số sàn (MT)', NULL, 90),
  ('96b0c1d9-179c-490f-9394-d768b7b3bd21', 'VERSION', 'AT', 'Số tự động (AT)', NULL, 91),
  ('57170332-425b-4575-a6c5-720ace4a807d', 'VERSION', 'CVT', 'CVT', NULL, 92),
  ('af7e878b-ee5b-4d13-830a-558cfb8faf4c', 'VERSION', '4x2', '4x2 (1 cầu)', NULL, 93),
  ('19e42acc-83ea-4972-8e29-c84640feeff7', 'VERSION', '4x4', '4x4 (2 cầu)', NULL, 94),
  ('aa4b7661-76d4-4387-99c3-ad3df5cfa953', 'VERSION', 'AWD', 'AWD', NULL, 95),
  ('758c6425-52d2-486e-914d-8a32c46be767', 'VERSION', 'Turbo', 'Turbo', NULL, 96),
  ('cfe42717-10bf-4765-8484-9b1d239e97d7', 'VERSION', 'Hybrid', 'Hybrid', NULL, 97),
  ('de100dfc-8f62-4547-8ab4-2ab64ee4a488', 'VERSION', 'Plug-in Hybrid', 'Plug-in Hybrid', NULL, 98),
  ('71501dd5-335a-4731-99b2-3bc72fe464b8', 'VERSION', 'Electric', 'Thuần điện', NULL, 99),
  ('99483a53-28c0-48b3-81a0-27067df94b7a', 'SEATS', '2', '2 chỗ', 'Users', 0),
  ('259fb6a9-d783-4d54-ad1a-e00fe732bb27', 'SEATS', '9', '9 chỗ', 'Users', 5),
  ('705ead60-88cb-46b7-8b2a-a21fabc5b092', 'SEATS', '8', '8 chỗ', NULL, 6)
ON CONFLICT (id) DO UPDATE SET "group" = EXCLUDED."group", value = EXCLUDED.value, label = EXCLUDED.label, icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order;

COMMIT;

-- Kiểm tra nhanh sau khi chạy:
--   SELECT 'vehicle_types' t, count(*) FROM public.vehicle_types
--   UNION ALL SELECT 'brands', count(*) FROM public.brands
--   UNION ALL SELECT 'car_models', count(*) FROM public.car_models
--   UNION ALL SELECT 'catalog_options', count(*) FROM public.catalog_options;
-- Kỳ vọng: 18 / 46 / 286 / 95

