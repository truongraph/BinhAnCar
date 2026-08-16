# Đưa website lên tên miền binhancar.vn + bật kho ảnh R2

Làm đúng thứ tự dưới đây. Tổng thời gian thao tác ~30 phút, cộng thời gian chờ
tên miền chuyển sang Cloudflare (thường 5-30 phút, chậm nhất 24 giờ).

Tên miền đang mua tại **Mắt Bão**, website đang chạy trên **Vercel**, kho ảnh sẽ
đặt tại **Cloudflare R2**.

---

## Bước 1 — Đưa tên miền về Cloudflare quản lý DNS

R2 chỉ gắn được tên miền riêng khi tên miền đó do Cloudflare quản lý DNS. Nên
việc đầu tiên là đổi nameserver.

1. Vào <https://dash.cloudflare.com> → đăng ký tài khoản (gói **Free**).
2. **Add a site** → gõ `binhancar.vn` → chọn gói **Free** → **Continue**.
3. Cloudflare quét các bản ghi DNS đang có. Nếu hiện đang trỏ đi đâu đó (email,
   web cũ…) thì **giữ nguyên** những bản ghi đó, đừng xoá.
4. Cloudflare hiện **2 nameserver**, dạng:
   ```
   xxx.ns.cloudflare.com
   yyy.ns.cloudflare.com
   ```
   Chép lại hai dòng này.

5. Sang Mắt Bão: <https://id.matbao.net> → **Quản lý tên miền** → chọn
   `binhancar.vn` → mục **Nameserver (DNS)** → chọn **Sử dụng nameserver khác /
   Đổi nameserver** → xoá nameserver của Mắt Bão, dán 2 nameserver Cloudflare vào
   → **Lưu**.

6. Quay lại Cloudflare bấm **Check nameservers now**. Khi trạng thái tên miền
   chuyển thành **Active** là xong bước này.

> ⚠️ Nếu tên miền đang dùng **email theo tên miền** (vd `info@binhancar.vn`),
> nhớ kiểm tra Cloudflare có giữ đủ bản ghi **MX** và **TXT (SPF/DKIM)** không.
> Thiếu là mất email — đây là lỗi hay gặp nhất khi đổi nameserver.

---

## Bước 2 — Trỏ tên miền vào website trên Vercel

1. Vercel → Project → **Settings** → **Domains** → **Add**:
   - `binhancar.vn`
   - `www.binhancar.vn`
2. Vercel hiện bản ghi cần tạo (một bản ghi `A` cho tên miền gốc và một `CNAME`
   cho `www`). **Chép đúng giá trị Vercel hiện ra** — địa chỉ này Vercel có đổi
   theo thời gian, đừng lấy từ hướng dẫn cũ trên mạng.
3. Cloudflare → tab **DNS** → **Add record**, tạo đúng hai bản ghi đó.
4. **Quan trọng:** cột **Proxy status** của hai bản ghi này để **DNS only**
   (đám mây **xám**, không phải cam). Bật proxy sẽ thành hai lớp CDN chồng nhau
   (Cloudflare rồi tới Vercel), dễ lỗi chứng chỉ và vòng lặp chuyển hướng.
5. Chờ Vercel báo **Valid Configuration** (thường vài phút).

Mở thử `https://binhancar.vn` — website phải hiện lên với ổ khoá HTTPS.

---

## Bước 3 — Tạo kho ảnh R2

1. Cloudflare → menu trái **R2** → **Create bucket**.
2. Tên bucket: `binhancar` · Location: **Automatic** → **Create**.
3. Ghi lại **Account ID** (nằm ở cột phải trang R2).

### 3.1 Gắn tên miền cho kho ảnh

Bucket vừa tạo → tab **Settings** → mục **Public access** → **Custom Domains** →
**Connect Domain** → nhập:

```
img.binhancar.vn
```

Cloudflare tự tạo bản ghi DNS và cấp chứng chỉ HTTPS. Chờ trạng thái **Active**.

> Cloudflare cũng cho sẵn địa chỉ `pub-xxx.r2.dev` bật một nút là dùng được,
> nhưng chính họ ghi rõ **không dùng cho web chạy thật** vì bị giới hạn lượt gọi.
> Dùng `img.binhancar.vn` vừa không giới hạn, vừa cùng thương hiệu.

### 3.2 Cho phép trình duyệt tải ảnh lên (CORS)

Vẫn ở tab **Settings** của bucket → **CORS Policy** → **Add CORS policy** → dán:

```json
[
  {
    "AllowedOrigins": [
      "https://binhancar.vn",
      "https://www.binhancar.vn",
      "https://binhancar.vercel.app",
      "http://localhost:5173"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

**Bỏ qua bước này thì lúc tải ảnh trong admin sẽ báo lỗi bị chặn.**

### 3.3 Tạo khoá API

R2 → **Manage R2 API Tokens** → **Create API token**:

- **Permissions**: `Object Read & Write`
- **Specify bucket**: chọn `binhancar`
- **Create API Token**

Màn hình hiện **Access Key ID** và **Secret Access Key**. **Secret chỉ hiện đúng
một lần** — chép ngay, mất là phải tạo khoá mới.

---

## Bước 4 — Điền biến môi trường

### 4.1 Trên máy (file `.env`)

```
VITE_SITE_URL=https://binhancar.vn          ← sửa dòng đã có
VITE_R2_PUBLIC_URL=https://img.binhancar.vn
R2_ACCOUNT_ID=<Account ID bước 3>
R2_ACCESS_KEY_ID=<Access Key ID bước 3.3>
R2_SECRET_ACCESS_KEY=<Secret Access Key bước 3.3>
R2_BUCKET=binhancar
```

### 4.2 Trên Vercel

Project → **Settings** → **Environment Variables** → thêm **đúng 5 biến trên**
(`VITE_SITE_URL` sửa lại nếu đã có), chọn cả ba môi trường Production /
Preview / Development.

**KHÔNG** đưa `SUPABASE_SERVICE_ROLE_KEY` lên Vercel — khoá toàn quyền, chỉ để
trên máy khi chạy script chuyển ảnh.

Xong bấm **Redeploy** (Deployments → dấu ba chấm ở bản mới nhất → Redeploy) để
Vercel nạp biến mới.

---

## Bước 5 — Thử tải ảnh

Vào `https://binhancar.vn/admin` → Danh mục xe → sửa một xe → tải lên một ảnh.

- Ảnh hiện ra và địa chỉ ảnh bắt đầu bằng `https://img.binhancar.vn/...` → **đạt**.
- Báo *"Trình duyệt bị chặn khi tải lên R2"* → xem lại CORS ở bước 3.2.
- Báo *"Chỉ tài khoản quản trị..."* → đăng xuất rồi đăng nhập lại admin.
- Báo *"Chưa cấu hình R2"* → biến môi trường chưa lên Vercel, hoặc chưa redeploy.

---

## Bước 6 — Chuyển ảnh cũ sang R2

Thêm vào `.env` trên máy (lấy tại Supabase → Settings → API → `service_role`):

```
SUPABASE_SERVICE_ROLE_KEY=<khoá service_role>
```

```bash
node scripts/migrate-images-to-r2.mjs           # xem trước, không đụng gì
node scripts/migrate-images-to-r2.mjs --apply   # làm thật
```

Ảnh cũ trên Supabase **không bị xoá**; mọi giá trị cũ được lưu vào
`backup-images-<ngày>.json` để hoàn tác. Kiểm tra website hiện đủ ảnh rồi mới
vào Supabase xoá tay cho nhẹ dung lượng.

---

## Bước 7 — Việc sau khi đổi tên miền

1. **Deploy lại** để `sitemap.xml` và `robots.txt` sinh theo tên miền mới
   (đang ghi `binhancar.vercel.app`).
2. **Google Search Console** → <https://search.google.com/search-console> →
   Add property → **Domain** → `binhancar.vn` → xác minh bằng bản ghi **TXT**
   (thêm ở Cloudflare → DNS) → vào **Sitemaps** nộp `sitemap.xml`.
3. **Facebook** → <https://developers.facebook.com/tools/debug/> → dán link
   trang chủ và một trang xe → **Scrape Again** để Facebook lấy lại thẻ mới.
4. **Google Business Profile** (Google Maps) — với dịch vụ theo địa bàn thì đây
   là nguồn khách lớn nhất, nên làm sớm.

---

## Tóm tắt bản ghi DNS sau khi xong

| Loại | Tên | Trỏ về | Proxy |
|---|---|---|---|
| A | `binhancar.vn` | (giá trị Vercel hiện) | DNS only (xám) |
| CNAME | `www` | (giá trị Vercel hiện) | DNS only (xám) |
| CNAME | `img` | (Cloudflare tự tạo khi gắn R2) | Proxied (cam) |
| MX / TXT | (nếu có email) | giữ nguyên như cũ | — |
