# Chuyển kho ảnh sang Cloudflare R2

Mục tiêu: ảnh xe / bài viết / logo nằm trên **Cloudflare R2** thay vì Supabase
Storage. R2 miễn phí 10 GB dung lượng và **không tính tiền băng thông đi ra** —
đây là khoản tốn nhất với một website nhiều ảnh.

Chưa cấu hình gì thì website vẫn chạy y như cũ trên Supabase Storage. Chỉ khi
điền đủ biến môi trường, ảnh **tải lên từ lúc đó** mới vào R2.

---

## 1. Tạo bucket

1. Vào <https://dash.cloudflare.com> → **R2** → **Create bucket**.
2. Đặt tên, ví dụ `binhancar`. Vị trí để **Automatic**.
3. Ghi lại **Account ID** (góc phải màn hình R2, hoặc trong Overview).

## 2. Gắn tên miền riêng để đọc ảnh

Cloudflare có cho mỗi bucket một địa chỉ `pub-xxx.r2.dev`, nhưng chính họ ghi rõ
**đừng dùng cho web chạy thật** (bị giới hạn lượt gọi). Dùng tên miền riêng:

1. Trỏ `binhancar.vn` về Cloudflare (đổi nameserver ở nơi mua tên miền).
2. Bucket → tab **Settings** → **Public access** → **Custom Domains** →
   **Connect Domain** → nhập `img.binhancar.vn`.
3. Cloudflare tự tạo bản ghi DNS và chứng chỉ HTTPS, chờ vài phút là xong.

Đường dẫn công khai lúc này là `https://img.binhancar.vn`.

## 3. Cho phép trình duyệt tải ảnh lên (CORS)

Trình duyệt PUT thẳng tệp lên R2 nên bucket phải cho phép. Bucket → **Settings**
→ **CORS Policy** → **Add CORS policy**, dán:

```json
[
  {
    "AllowedOrigins": [
      "https://binhancar.vn",
      "https://binhancar.vercel.app",
      "http://localhost:5173"
    ],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

Thiếu bước này thì lúc tải ảnh sẽ báo *"Trình duyệt bị chặn khi tải lên R2"*.

## 4. Tạo khoá API

**R2** → **Manage R2 API Tokens** → **Create API token**:

- Permissions: **Object Read & Write**
- Specify bucket: chọn đúng bucket vừa tạo

Bấm tạo, Cloudflare hiện **Access Key ID** và **Secret Access Key** — secret chỉ
hiện đúng một lần, chép ngay.

## 5. Điền biến môi trường

Trong `.env` (máy bạn) **và** trong Vercel → Project → Settings → Environment
Variables:

| Biến | Giá trị | Ghi chú |
|---|---|---|
| `VITE_R2_PUBLIC_URL` | `https://img.binhancar.vn` | Không có dấu `/` ở cuối |
| `R2_ACCOUNT_ID` | Account ID ở bước 1 | |
| `R2_ACCESS_KEY_ID` | Access Key ID ở bước 4 | |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key ở bước 4 | |
| `R2_BUCKET` | tên bucket, vd `binhancar` | |

> Bốn biến `R2_*` **không có tiền tố `VITE_`** — cố ý như vậy. Vite chỉ nhúng
> biến bắt đầu bằng `VITE_` vào mã chạy ở trình duyệt; thêm tiền tố đó vào khoá
> bí mật là công khai luôn khoá cho cả thiên hạ, ai cũng xoá được kho ảnh.

Deploy lại để Vercel nạp biến mới.

## 6. Chuyển ảnh cũ sang R2

Ảnh cũ lưu đường dẫn tuyệt đối trong cơ sở dữ liệu nên vẫn hiển thị bình thường
dù không chuyển. Muốn dọn hẳn sang R2 thì chạy script kèm sẵn.

Thêm vào `.env` **trên máy bạn** (đừng đưa lên Vercel, đừng commit):

```
SUPABASE_SERVICE_ROLE_KEY=<khoá service_role trong Supabase → Settings → API>
```

Rồi chạy:

```bash
# Bước 1: xem trước - không đụng gì hết
node scripts/migrate-images-to-r2.mjs

# Bước 2: làm thật
node scripts/migrate-images-to-r2.mjs --apply
```

Script sẽ:

1. Liệt kê ảnh trong `car-images/cars`, `car-images/site`, `media/posts`,
   `media/gallery`, `media/brands`.
2. Tải từng ảnh về rồi đẩy lên R2 **giữ nguyên đường dẫn** (`cars/ab12.webp` →
   `cars/ab12.webp`).
3. Đổi link trong các bảng `car_images`, `posts` (kể cả ảnh nằm trong nội dung
   bài và khối `blocks`), `brands`, `site_settings`, `inquiries`.
4. Ghi `backup-images-<ngày>.json` chứa toàn bộ giá trị cũ để hoàn tác.

**Ảnh cũ trên Supabase KHÔNG bị xoá.** Kiểm tra web hiển thị đủ ảnh rồi hẵng vào
Supabase xoá tay cho nhẹ dung lượng.

---

## Cách hoạt động

```
Trình duyệt (admin)          Máy chủ (/api/r2)              Cloudflare R2
      │  1. xin chữ ký  ──────────►│
      │                            │ kiểm tra: có phải admin?
      │                            │ (hỏi Supabase bằng phiên đăng nhập)
      │  ◄── đường dẫn có chữ ký ──│ ký AWS SigV4, hạn 5 phút
      │                                                          │
      │  2. PUT thẳng tệp ──────────────────────────────────────►│
      │                                                          │
      │  3. lưu đường dẫn công khai vào CSDL                     │
```

Khoá R2 **chỉ nằm ở máy chủ**. Trình duyệt nhận được đúng một đường dẫn ký sẵn
cho đúng một tệp, hết 5 phút là vô dụng.

Các tệp liên quan:

| Tệp | Việc |
|---|---|
| `api/r2.ts` | Ký đường dẫn, liệt kê, xoá — có kiểm tra quyền quản trị |
| `src/lib/r2.ts` | Phần gọi từ trình duyệt |
| `src/lib/backend.ts` | Ảnh xe, ảnh cấu hình site |
| `src/features/content/api.ts` | Ảnh bài viết + Thư viện ảnh |
| `scripts/migrate-images-to-r2.mjs` | Chuyển ảnh cũ |
