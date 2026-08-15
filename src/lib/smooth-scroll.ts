import Lenis from 'lenis'

// Cuộn mượt "trượt từ từ" (Lenis) - dùng chung toàn website.
// Các vùng cuộn riêng (popup, bottom-sheet, dropdown, chatbot) gắn [data-lenis-prevent]
// để cuộn NATIVE bên trong, không bị Lenis chiếm.

let lenis: Lenis | null = null
let rafId = 0

export function initSmoothScroll(): Lenis | null {
  if (lenis) return lenis
  // Tôn trọng người dùng tắt hiệu ứng chuyển động.
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null

  lenis = new Lenis({
    duration: 1.1,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true, // mượt khi lăn chuột (desktop)
    syncTouch: true, // mượt "trượt từ từ" khi vuốt (mobile)
    touchMultiplier: 1.4,
    wheelMultiplier: 1,
    // Bỏ qua (cuộn native) trong mọi popup/dialog/dropdown/vùng đánh dấu.
    prevent: (node) =>
      node instanceof Element &&
      !!node.closest('[data-lenis-prevent],[role="dialog"],[data-radix-popper-content-wrapper],[data-sonner-toaster]'),
  })

  const raf = (time: number) => {
    lenis?.raf(time)
    rafId = requestAnimationFrame(raf)
  }
  rafId = requestAnimationFrame(raf)
  return lenis
}

/** Instance Lenis đang chạy (null nếu người dùng tắt hiệu ứng chuyển động) - dùng để đồng bộ ScrollTrigger. */
export function getLenis(): Lenis | null {
  return lenis
}

export function destroySmoothScroll() {
  if (rafId) cancelAnimationFrame(rafId)
  lenis?.destroy()
  lenis = null
  rafId = 0
}

/** Cuộn về đầu trang TỨC THÌ (dùng khi chuyển trang, không animate). */
export function scrollTopInstant() {
  if (lenis) lenis.scrollTo(0, { immediate: true })
  else if (typeof window !== 'undefined') window.scrollTo(0, 0)
}
