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
