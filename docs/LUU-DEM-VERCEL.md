# Luật lưu đệm tệp tĩnh (vercel.json)

> Ghi ở đây vì `vercel.json` là JSON thuần, Vercel kiểm tra chặt và **không cho
> đặt khoá chú thích** (thêm `"//"` vào là báo lỗi `should NOT have additional
> property`).

## Vì sao phải khai

Mặc định Vercel trả về `Cache-Control: public, max-age=0, must-revalidate` cho
**mọi** tệp trong `/public` và `/dist` — kể cả mã JS/CSS đã có mã băm trong tên.
Nghĩa là khách quay lại phải hỏi lại máy chủ từng tệp một, mỗi lần một vòng mạng
(trên 4G khoảng 150ms), dù nội dung chẳng đổi gì.

Đo trên bản đang chạy trước khi sửa:

```
/assets/index-BE55rdwP.js   Cache-Control: public, max-age=0, must-revalidate
/fonts/manrope-…woff2       Cache-Control: public, max-age=0, must-revalidate
/logodung.webp              Cache-Control: public, max-age=0, must-revalidate
```

## Chuyển hướng www

`www.binhancar.vn` trả về 200 y như tên miền chính - hai địa chỉ cùng phục vụ
một nội dung, Google phải tự đoán bản nào là chuẩn. Nay `www` chuyển hướng vĩnh
viễn (308) về `binhancar.vn`.

## Các luật đang đặt

| Đường dẫn | Lưu đệm | Vì sao |
|---|---|---|
| `/assets/*` | 1 năm, `immutable` | Vite gắn mã băm vào tên tệp — sửa nội dung là đổi tên, bản cũ không bao giờ sai |
| `/fonts/*` | 1 năm, `immutable` | Phông cũng có mã băm trong tên (xem `scripts/fetch-fonts.mjs`) |
| Ảnh `.webp .png .jpg .jpeg .svg .ico` | 1 ngày + 7 ngày dùng tạm bản cũ | Tên tệp CỐ ĐỊNH (logo, favicon, og-default). Để một năm thì thay ảnh xong khách vẫn thấy bản cũ rất lâu |
| `/sw.js` | **không lưu đệm** | Service worker quyết định việc web tự cập nhật khi deploy. Lưu đệm nó là khách kẹt lại bản cũ |
| `/manifest.webmanifest` | **không lưu đệm** | Cùng lý do: đổi tên/biểu tượng ứng dụng phải có hiệu lực ngay |

Trang HTML **không** khai ở đây — `middleware.ts` tự đặt lấy
(`s-maxage=300, stale-while-revalidate=600`).

## Kiểm tra sau khi deploy

Luật này chỉ có hiệu lực trên Vercel, chạy ở máy không thử được.

```bash
curl -sI https://binhancar.vn/fonts/manrope-latin-b4295101.woff2 | grep -i cache
# mong đợi: cache-control: public, max-age=31536000, immutable

curl -sI https://binhancar.vn/sw.js | grep -i cache
# mong đợi: cache-control: public, max-age=0, must-revalidate
```

## Khi đổi logo / favicon

Ảnh có tên cố định nên trình duyệt giữ tối đa 1 ngày. Muốn thấy ngay thì thêm số
phiên bản vào đường dẫn trong `index.html` (`?v=2` → `?v=3`) — **chỉ tăng khi đổi
ảnh thật**, tăng bừa mỗi lần deploy thì Google phải tải lại liên tục.
