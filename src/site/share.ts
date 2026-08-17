import { carPath, type CarNameParts } from '@/features/cars/url'
/**
 * Link chia sẻ 1 xe - LUÔN là link thật của website.
 *
 * Bản cũ đi vòng qua Edge Function `share-car` của Supabase (link dạng
 * icqsydfm….supabase.co/functions/v1/share-car?id=…&to=…) để bot Facebook/Zalo
 * đọc được thẻ mô tả rồi mới đá người dùng về trang xe. Cách đó có ba cái dở:
 * người nhận thấy tên miền lạ hoắc "supabase.co" chứ không phải binhancar.vn,
 * link dài loằng ngoằng, và mất thêm một nhịp chuyển hướng.
 *
 * Nay `middleware.ts` đã gắn thẻ og:title / og:image / og:description thẳng vào
 * chính đường dẫn /cars/:id nên chia sẻ link thật là đủ - đẹp hơn và nhanh hơn.
 * (Edge Function share-car giờ thành thừa, xoá lúc nào cũng được.)
 */
export function carShareUrl(car: CarNameParts | string): string {
  const path = typeof car === 'string' ? `/cars/${car}` : carPath(car)
  return `${window.location.origin}${path}`
}

/** Link chia sẻ lên Facebook. */
export function facebookShareUrl(url: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
}

/** Link chia sẻ lên Zalo (best-effort - trên mobile ưu tiên dùng navigator.share). */
export function zaloShareUrl(url: string): string {
  return `https://zalo.me/share?u=${encodeURIComponent(url)}`
}
