# Bình An Car - Website giới thiệu xe + Trang quản trị

Website xem xe (chỉ giới thiệu, **không** đặt lịch/thanh toán) kèm trang quản trị để thêm/sửa/xoá
xe, hãng xe, mẫu xe, loại xe, tiện ích và nhận liên hệ khách hàng. Dữ liệu lưu trên **Supabase**.

- **Frontend:** React 18 + Vite + TypeScript + Tailwind
- **Backend:** Supabase (PostgreSQL + Auth + Storage)
- **Màu thương hiệu:** navy `#011F52` (chính) + vàng đồng `#C49D47` (nhấn).
  Khai báo dạng token HSL trong [`src/index.css`](src/index.css) - dùng qua class Tailwind
  (`bg-primary`, `text-navy`, `bg-gold`…), **không** gõ hex trực tiếp trong component.

## 1. Cài đặt

```bash
npm install
```

## 2. Tạo project Supabase

1. Vào <https://supabase.com> → tạo project mới.
2. Mở **SQL Editor** → dán toàn bộ nội dung [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   Lệnh này tạo đầy đủ bảng, RLS, bucket ảnh và một ít dữ liệu mẫu (loại xe, tiện ích, số ghế…).
3. Tạo tài khoản quản trị **TRƯỚC**: **Authentication → Users → Add user** → nhập email +
   mật khẩu, bật **Auto Confirm User**.
4. Chạy [`supabase/setup-all.sql`](supabase/setup-all.sql) - gộp sẵn schema + toàn bộ
   migration + gán quyền admin + danh mục xe, dán 1 lần là xong.
   (Hoặc chạy từng file `migrate-*.sql` theo thứ tự: `profiles` → `inquiries` →
   `inquiry-avatar` → `email` → `favorites` → `schedule` → `admin`; cũng có thể bấm
   **Đồng bộ CSDL** ở `/admin/database` sau khi đã đăng nhập được.)

> **Quản trị viên** được gán theo ĐỊA CHỈ EMAIL trong
> [`supabase/migrate-admin.sql`](supabase/migrate-admin.sql) (mặc định
> `admin@binhancar.com`), không phải theo "tài khoản tạo sớm nhất". Đổi quản trị viên:
> sửa hằng số `admin_email` trong file đó rồi chạy lại. Mọi tài khoản khác đăng ký trên
> website đều là **khách hàng** và không vào được `/admin`.

## 3. Cấu hình biến môi trường

Sao chép `.env.example` thành `.env` rồi điền thông tin từ **Project Settings → API**:

```env
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_STORAGE_BUCKET=car-images
```

## 4. Chạy

```bash
npm run dev      # http://localhost:5173
npm run build    # build production → thư mục dist/
npm run preview  # xem thử bản build
```

## 5. Sử dụng

- **Website:** `/` (trang chủ), `/search` (tìm xe + bộ lọc), `/cars/:id` (chi tiết xe), `/lien-he` (liên hệ). Nút **"Chọn thuê"** ở trang chi tiết mở form **gửi thông tin liên hệ** (không đặt lịch/thanh toán).
- **Quản trị:** `/admin` (đăng nhập tại `/admin/login`).
  - **Tổng quan** - số liệu nhanh.
  - **Quản lý xe** - thêm/sửa/xoá/ẩn xe, tải ảnh (upload hoặc dán URL), chọn tiện ích, đặt giá tham khảo.
  - **Hãng / Mẫu / Loại** - quản lý hãng xe, mẫu xe, loại xe và danh sách tiện ích (dùng cho bộ lọc).
  - **Liên hệ** - xem/xử lý yêu cầu khách gửi từ form.
  - **Cấu hình website** - tên công ty, hotline, **Zalo**, địa chỉ, hero…
  - **Tài khoản** - đổi mật khẩu.

## Cấu trúc thư mục

```
src/
  lib/          supabase.ts (client) · backend.ts (CRUD) · format · constants · icons
  store/        auth.ts (Supabase Auth) · settings.ts
  components/ui shadcn tối giản (button, card, input, select, dialog…)
  site/         Website: SiteLayout, HomePage, CarsPage, CarDetailPage, ContactPage, CarCard, InquiryForm
  admin/        AdminLayout, Login, parts + pages/ (Dashboard, CarsAdmin, CarForm, Catalog, Inquiries, Settings, Account)
supabase/schema.sql   Toàn bộ schema + RLS + bucket + dữ liệu mẫu
```

## Ghi chú

- **Ảnh xe:** upload sẽ đẩy lên bucket `car-images` (công khai đọc). Cũng có thể dán URL ảnh bên ngoài.
- **RLS:** ai cũng **đọc** được (website), chỉ tài khoản **đã đăng nhập** mới thêm/sửa/xoá; khách vãng lai chỉ được **gửi form liên hệ**.
- Khi chưa cấu hình `.env`, website vẫn chạy nhưng hiện nhắc cấu hình Supabase.
- Deploy Vercel: đã có `vercel.json` (rewrite SPA). Nhớ khai báo biến môi trường `VITE_*` trên Vercel.
- **Logo & favicon hiện là bản TẠM** (chữ, sinh từ `public/logo.svg` + `public/icon.svg`).
  Thay logo thật ở **Admin → Cấu hình website → Logo**, hoặc ghi đè trực tiếp
  `public/logo.png` và bộ ảnh trong `public/favicon/`.
- **Tên miền** đang đặt tạm là `binhancar.vn` (trong `index.html`, `public/sitemap.xml`,
  `public/robots.txt`, `vite.config.ts`). Đổi lại khi có tên miền chính thức.
