// Nén & thu nhỏ ảnh phía client TRƯỚC khi upload lên Supabase Storage.
// Giúp giảm dung lượng (tải web nhanh hơn, đỡ tốn dung lượng lưu trữ) mà vẫn nét.

type Opts = { maxDim?: number; quality?: number; skipUnder?: number }

/** Định dạng có kênh trong suốt - KHÔNG được nén sang JPEG kẻo nền hoá đen. */
const ALPHA_TYPES = new Set(['image/png', 'image/webp', 'image/avif'])

/** Trình duyệt có mã hoá được WebP không (giữ nền trong suốt mà nhẹ hơn PNG nhiều). */
let webpOk: boolean | null = null
function canEncodeWebp(): boolean {
  if (webpOk !== null) return webpOk
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 1
    webpOk = c.toDataURL('image/webp').startsWith('data:image/webp')
  } catch {
    webpOk = false
  }
  return webpOk
}

/* =====================================================================
   ẢNH CHO KHUNG XEM TRƯỚC KHI CHIA SẺ (Facebook / Zalo / Messenger)
   ---------------------------------------------------------------------
   Ảnh trên web đều là WebP cho nhẹ, nhưng Zalo chỉ nhận JPG/JPEG/PNG - dán link
   xe vào Zalo là khung xem trước trắng trơn, không có ảnh. Facebook cũng thường
   xuyên bỏ qua WebP.

   Vì vậy mỗi ảnh xe/bài viết còn có thêm một BẢN SONG SINH dạng JPEG, kích thước
   1200×630 - đúng tỉ lệ khung xem trước của Facebook/Zalo, khỏi bị cắt lung tung.
   Bản này CHỈ dùng cho thẻ chia sẻ, website vẫn hiển thị bản WebP nhẹ.
   ===================================================================== */
export const SHARE_CARD = { w: 1200, h: 630 }

/** Dựng bản JPEG 1200×630 từ một tấm ảnh. Lỗi thì trả null (bỏ qua, không chặn upload). */
export async function makeShareCard(file: File): Promise<Blob | null> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return null
  try {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = SHARE_CARD.w
    canvas.height = SHARE_CARD.h
    const ctx = canvas.getContext('2d')
    if (!ctx) { bitmap.close?.(); return null }

    // Nền navy thương hiệu: ảnh nào không phủ kín khung thì hai bên là màu hãng
    // chứ không phải mảng đen.
    ctx.fillStyle = '#011F52'
    ctx.fillRect(0, 0, SHARE_CARD.w, SHARE_CARD.h)

    /* Phủ KÍN khung (cover): ảnh xe thường 4:3 hoặc 16:9, để nguyên tỉ lệ thì
       thừa hai dải màu hai bên nhìn rất trống. Cắt bớt trên dưới một chút nhưng
       khung xem trước đầy đặn, bắt mắt hơn hẳn. */
    const scale = Math.max(SHARE_CARD.w / bitmap.width, SHARE_CARD.h / bitmap.height)
    const w = bitmap.width * scale
    const h = bitmap.height * scale
    ctx.drawImage(bitmap, (SHARE_CARD.w - w) / 2, (SHARE_CARD.h - h) / 2, w, h)
    bitmap.close?.()

    return await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.86))
  } catch {
    return null
  }
}

/**
 * Trả về File đã nén. Nếu không nén được / ảnh đã nhỏ / là SVG-GIF → trả nguyên file gốc.
 * - maxDim: cạnh dài tối đa (px). Ảnh lớn hơn sẽ được thu nhỏ giữ tỉ lệ.
 * - quality: chất lượng nén 0..1.
 * - skipUnder: file nhỏ hơn mức này (byte) và không cần thu nhỏ thì giữ nguyên.
 *
 * Ảnh PNG/WebP (logo, ảnh tách nền) được giữ kênh TRONG SUỐT: ưu tiên WebP,
 * trình duyệt không hỗ trợ thì xuất PNG. Chỉ ảnh chụp (JPEG…) mới nén sang JPEG.
 */
export async function compressImage(file: File, opts: Opts = {}): Promise<File> {
  /* Ảnh xe chụp bằng điện thoại đời mới rất nặng. Mốc cũ (1600px, chất lượng
     0.82, giữ nguyên nếu dưới 300KB) cho ra trung bình ~390KB/ảnh - một trang
     kho xe 20 thẻ là gần 8MB, mở bằng 4G thì chờ dài cổ.
     1400px vẫn thừa nét cho cả xem ảnh toàn màn hình trên máy tính. */
  const { maxDim = 1400, quality = 0.8, skipUnder = 120_000 } = opts
  // Không xử lý SVG/GIF (mất vector/animation) hoặc file không phải ảnh.
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') return file

  const hasAlpha = ALPHA_TYPES.has(file.type)

  try {
    const bitmap = await createImageBitmap(file)
    const { width: w0, height: h0 } = bitmap
    const scale = Math.min(1, maxDim / Math.max(w0, h0))

    // Đã đủ nhỏ (không cần thu nhỏ) và dung lượng thấp → giữ nguyên.
    if (scale >= 1 && file.size < skipUnder) {
      bitmap.close?.()
      return file
    }

    const width = Math.max(1, Math.round(w0 * scale))
    const height = Math.max(1, Math.round(h0 * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) { bitmap.close?.(); return file }

    // Ảnh KHÔNG có kênh trong suốt vẫn xuất JPEG → tô nền trắng cho chắc,
    // tránh viền đen ở ảnh nguồn có alpha nhưng khai báo sai kiểu.
    if (!hasAlpha) {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()

    /* Ưu tiên WebP cho MỌI ảnh, không riêng ảnh có nền trong suốt: cùng độ nét,
       WebP nhẹ hơn JPEG chừng 30%. Trình duyệt nào không mã hoá được WebP mới
       lùi về PNG (ảnh trong suốt) hoặc JPEG (ảnh chụp). */
    const webp = canEncodeWebp()
    const [mime, ext] = webp
      ? ['image/webp', 'webp']
      : hasAlpha
        ? ['image/png', 'png']
        : ['image/jpeg', 'jpg']

    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, mime, quality))
    // Nén không hiệu quả (to hơn bản gốc) → giữ file gốc.
    if (!blob || blob.size >= file.size) return file

    const name = file.name.replace(/\.[^.]+$/, '') + '.' + ext
    return new File([blob], name, { type: mime, lastModified: file.lastModified })
  } catch {
    return file
  }
}
