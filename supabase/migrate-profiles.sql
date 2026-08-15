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
