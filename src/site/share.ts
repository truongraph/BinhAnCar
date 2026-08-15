const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SHARE_OG = import.meta.env.VITE_SHARE_OG as string | undefined

/**
 * Link chia sẻ 1 xe.
 * - Mặc định: link trực tiếp /cars/:id (luôn hoạt động ngay).
 * - Khi đã deploy Edge Function `share-car` và bật cờ VITE_SHARE_OG=1:
 *   dùng link qua Edge Function để Facebook/Zalo hiện "frame đẹp" (ảnh + tiêu đề
 *   + mô tả), rồi tự chuyển hướng người dùng về trang xe.
 */
export function carShareUrl(carId: string): string {
  const direct = `${window.location.origin}/cars/${carId}`
  const ogOn = SHARE_OG === '1' || SHARE_OG === 'true'
  if (SUPABASE_URL && ogOn) {
    return `${SUPABASE_URL}/functions/v1/share-car?id=${encodeURIComponent(carId)}&to=${encodeURIComponent(direct)}`
  }
  return direct
}

/** Link chia sẻ lên Facebook. */
export function facebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
}

/** Link chia sẻ lên Zalo (best-effort - trên mobile ưu tiên dùng navigator.share). */
export function zaloShareUrl(url: string): string {
  return `https://zalo.me/share?u=${encodeURIComponent(url)}`
}
