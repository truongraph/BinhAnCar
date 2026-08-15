// ============================================================
//  MOTION - bộ animation dùng chung (GSAP, kích hoạt bằng IntersectionObserver)
//
//  Chủ trương: NHẸ và TINH TẾ - chỉ mờ dần + trượt lên nhẹ khi cuộn tới, và đếm số.
//  KHÔNG dùng parallax / chạy chữ từng từ / thẻ lệch vị trí (làm bố cục trông lệch).
//
//  VÌ SAO KHÔNG DÙNG ScrollTrigger: site dùng cuộn mượt Lenis, ScrollTrigger tính
//  vị trí theo toạ độ cuộn nên từng bị lệch → khối giữ nguyên opacity 0 và KHÔNG
//  BAO GIỜ hiện ra (mất hẳn dải thẻ trên trang chủ). IntersectionObserver báo theo
//  vùng nhìn thật, cộng thêm hẹn giờ dự phòng: dù có lỗi gì cũng luôn hiện nội dung.
// ============================================================
import { useLayoutEffect, useRef, useState, type ElementType, type ReactNode } from 'react'
import { gsap, prefersReducedMotion } from '@/lib/gsap'

/** Độ trượt nhẹ khi hiện - chỉ 10px, đủ thấy chuyển động mà không "nhảy". */
const SHIFT = 10
/** Thu nhỏ nhẹ lúc bắt đầu - hiệu ứng "nở ra" thay cho trượt dài như trước. */
const SCALE = 0.985
/** Bắt đầu khi khối lọt vào vùng nhìn (hụt 6% đáy để chạy đúng lúc mắt tới). */
const ROOT_MARGIN = '0px 0px -6% 0px'
/** Chốt an toàn: sau mốc này mà chưa chạy thì hiện luôn nội dung. */
const FAILSAFE_MS = 1200

/**
 * Gắn animation "hiện dần" cho các phần tử trong `el`, chạy đúng một lần khi khối
 * lọt vào vùng nhìn. Luôn trả nội dung về trạng thái hiện bình thường khi unmount.
 *
 * QUAN TRỌNG: khối ĐANG NẰM TRONG màn hình ngay lúc mở trang thì KHÔNG ẩn đi.
 * Trước đây mọi khối đều bị đặt opacity 0 rồi chờ IntersectionObserver báo lại,
 * nên phần đầu trang chớp mất một nhịp - nhìn như trang load chậm, thiếu ảnh.
 */
function useEnterAnimation(
  getTargets: (el: HTMLElement) => Element[],
  animate: (targets: Element[]) => void,
  deps: unknown[],
) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    const targets = getTargets(el)
    if (!targets.length) return

    // Đã thấy được ngay từ đầu → để nguyên, không animation, không chớp.
    const box = el.getBoundingClientRect()
    if (box.top < window.innerHeight && box.bottom > 0) return

    gsap.set(targets, { opacity: 0, y: SHIFT, scale: SCALE })

    let played = false
    const play = () => {
      if (played) return
      played = true
      io.disconnect()
      window.clearTimeout(timer)
      animate(targets)
    }

    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) play() },
      { rootMargin: ROOT_MARGIN, threshold: 0.01 },
    )
    io.observe(el)
    const timer = window.setTimeout(play, FAILSAFE_MS)

    return () => {
      io.disconnect()
      window.clearTimeout(timer)
      gsap.killTweensOf(targets)
      gsap.set(targets, { clearProps: 'opacity,transform' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return ref
}

/** Hiện dần một khối khi cuộn tới (mờ + trượt lên nhẹ). */
export function Reveal({
  children,
  as: Tag = 'div',
  delay = 0,
  className,
}: {
  children: ReactNode
  as?: ElementType
  delay?: number
  className?: string
}) {
  const ref = useEnterAnimation(
    (el) => [el],
    (targets) => { gsap.to(targets, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: 'power2.out', delay }) },
    [delay],
  )

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}

/** Hiện dần LẦN LƯỢT các phần tử con - dùng cho lưới thẻ, danh sách. */
export function RevealGroup({
  children,
  as: Tag = 'div',
  stagger = 0.05,
  delay = 0,
  className,
}: {
  children: ReactNode
  as?: ElementType
  stagger?: number
  delay?: number
  className?: string
}) {
  const ref = useEnterAnimation(
    (el) => Array.from(el.children),
    (targets) => { gsap.to(targets, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power2.out', delay, stagger }) },
    [stagger, delay],
  )

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}

/** Đếm số tăng dần khi khối vào vùng nhìn. */
export function CountUp({
  to,
  suffix = '',
  duration = 1.4,
  className,
}: {
  to: number
  suffix?: string
  duration?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [text, setText] = useState(() => (prefersReducedMotion() ? String(to) : '0'))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    let played = false
    const play = () => {
      if (played) return
      played = true
      io.disconnect()
      window.clearTimeout(timer)
      gsap.to({ v: 0 }, {
        v: to,
        duration,
        ease: 'power2.out',
        onUpdate() { setText(String(Math.round((this.targets()[0] as { v: number }).v))) },
        onComplete() { setText(String(to)) },
      })
    }

    const io = new IntersectionObserver(
      (entries) => { if (entries.some((e) => e.isIntersecting)) play() },
      { threshold: 0.01 },
    )
    io.observe(el)
    const timer = window.setTimeout(play, FAILSAFE_MS)

    return () => { io.disconnect(); window.clearTimeout(timer) }
  }, [to, duration])

  return (
    <span ref={ref} className={className}>
      {text}
      {suffix}
    </span>
  )
}
