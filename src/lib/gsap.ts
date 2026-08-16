// ============================================================
//  GSAP - cấu hình dùng chung cho toàn site
//
//  CỐ Ý KHÔNG DÙNG ScrollTrigger: site chạy cuộn mượt Lenis, ScrollTrigger phải
//  đồng bộ thủ công với Lenis và rất dễ tính sai vị trí (đã gặp: khối bị kẹt
//  opacity 0, không bao giờ hiện ra). Các animation cuộn dùng IntersectionObserver
//  trong `src/components/motion.tsx` - chính xác, không phụ thuộc toạ độ cuộn.
// ============================================================
import type { gsap as GsapType } from 'gsap'

/**
 * GSAP nạp KHI CẦN, không gói sẵn vào tệp mã chính.
 *
 * Đo trên 4G: gsap + lenis chiếm 33KB (nén) trong gói chính 148KB, mà cả ba chỗ
 * dùng đều chỉ để trang trí (hiện dần khi cuộn, dải logo chạy, banner mờ vào).
 * Bắt người dùng chờ tải xong mới thấy trang là không đáng. Giờ trang hiện ra
 * trước, hiệu ứng ghép vào sau - ai không cuộn tới thì không tải gì cả.
 */
let loading: Promise<typeof GsapType> | null = null

export function loadGsap(): Promise<typeof GsapType> {
  loading ??= import('gsap').then(({ gsap }) => {
    gsap.defaults({ ease: 'power2.out', duration: 0.7 })
    return gsap
  })
  return loading
}

/** true khi người dùng bật "giảm chuyển động" ở hệ điều hành → bỏ hết animation. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

