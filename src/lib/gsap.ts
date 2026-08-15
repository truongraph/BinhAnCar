// ============================================================
//  GSAP - cấu hình dùng chung cho toàn site
//
//  CỐ Ý KHÔNG DÙNG ScrollTrigger: site chạy cuộn mượt Lenis, ScrollTrigger phải
//  đồng bộ thủ công với Lenis và rất dễ tính sai vị trí (đã gặp: khối bị kẹt
//  opacity 0, không bao giờ hiện ra). Các animation cuộn dùng IntersectionObserver
//  trong `src/components/motion.tsx` - chính xác, không phụ thuộc toạ độ cuộn.
// ============================================================
import { gsap } from 'gsap'

gsap.defaults({ ease: 'power2.out', duration: 0.7 })

/** true khi người dùng bật "giảm chuyển động" ở hệ điều hành → bỏ hết animation. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export { gsap }
