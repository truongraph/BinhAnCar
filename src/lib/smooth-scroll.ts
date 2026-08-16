import Lenis from 'lenis'

// Cuộn mượt "trượt từ từ" (Lenis) - dùng chung toàn website.
// Các vùng cuộn riêng (popup, bottom-sheet, dropdown, chatbot) gắn [data-lenis-prevent]
// để cuộn NATIVE bên trong, không bị Lenis chiếm.

let lenis: Lenis | null = null
let rafId = 0
let mq: MediaQueryList | null = null
let onMqChange: (() => void) | null = null

/**
 * Máy CẢM ỨNG thì KHÔNG dùng Lenis.
 * Lý do: Lenis bắt luôn sự kiện chạm để "trượt từ từ" theo chiều dọc, nên khi
 * người dùng vuốt NGANG các dải (xe, tin tức, dịch vụ…) thì cú vuốt bị hiểu
 * thành cuộn dọc - dải ngang đứng im. Cuộn native trên điện thoại vốn đã mượt,
 * bỏ Lenis ở đây không mất gì mà lại đúng thao tác.
 */
const TOUCH_QUERY = '(pointer: coarse), (max-width: 1023px)'

function start(): Lenis | null {
  if (lenis) return lenis
  lenis = new Lenis({
    duration: 1.1,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true, // mượt khi lăn chuột (desktop)
    syncTouch: false, // KHÔNG chiếm thao tác chạm - để vuốt ngang chạy được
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

function stop() {
  if (rafId) cancelAnimationFrame(rafId)
  lenis?.destroy()
  lenis = null
  rafId = 0
}

export function initSmoothScroll(): Lenis | null {
  if (typeof window === 'undefined') return null
  // Tôn trọng người dùng tắt hiệu ứng chuyển động.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null

  // Đổi kích thước / xoay máy thì bật-tắt lại cho đúng loại thiết bị.
  if (!mq) {
    mq = window.matchMedia(TOUCH_QUERY)
    onMqChange = () => { if (mq?.matches) stop(); else start() }
    mq.addEventListener('change', onMqChange)
  }

  if (mq.matches) return null
  return start()
}

/** Instance Lenis đang chạy (null nếu người dùng tắt hiệu ứng chuyển động) - dùng để đồng bộ ScrollTrigger. */
export function getLenis(): Lenis | null {
  return lenis
}

export function destroySmoothScroll() {
  stop()
  if (mq && onMqChange) mq.removeEventListener('change', onMqChange)
  mq = null
  onMqChange = null
}

/**
 * Cuộn về đầu trang TỨC THÌ (dùng khi chuyển trang, không animate).
 * Phải ghi rõ behavior: 'instant'. `window.scrollTo(0, 0)` vẫn nghe theo
 * `html { scroll-behavior: smooth }` trong CSS, nên lúc đổi trang nó sẽ TRƯỢT
 * dần từ vị trí cũ về đầu - người dùng thấy nội dung cuối trang cũ rồi mới bị
 * kéo lên, y như trang bị giật.
 */
export function scrollTopInstant() {
  if (lenis) { lenis.scrollTo(0, { immediate: true }); return }
  if (typeof window === 'undefined') return
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior })
  } catch {
    window.scrollTo(0, 0)
  }
}
