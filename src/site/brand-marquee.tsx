import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useSiteBrands } from '@/features/catalog/hooks/use-catalog'
import { Reveal } from '@/components/motion'
import { loadGsap, prefersReducedMotion } from '@/lib/gsap'
import { cn } from '@/lib/utils'

/** Số ô tối thiểu cho một "nửa" băng chạy - ít hãng quá thì lặp thêm để luôn kín bề ngang. */
const MIN_CELLS = 12
/** Thời gian chạy hết 1 vòng cho mỗi ô (giây) - càng lớn càng chậm. */
const SEC_PER_CELL = 3.2
/** Hệ số tốc độ khi trỏ chuột vào (0.25 = chậm còn 1/4). */
const HOVER_SPEED = 0.25

/**
 * Dải logo hãng xe TỰ ĐỘNG CHẠY ngang, vô tận.
 *
 * Cách chạy liền mạch: dựng 2 nửa GIỐNG NHAU rồi kéo cả băng đi đúng 50% bề rộng -
 * khi nửa đầu ra khỏi khung thì nửa sau đã nằm đúng vị trí ban đầu, nên vòng lặp
 * không có điểm "nhảy".
 * Trỏ chuột vào: dùng `timeScale` của GSAP để CHẬM DẦN mượt (không dừng hẳn, không giật
 * như cách đổi `animation-duration` của CSS).
 */
export function BrandMarquee({ className, compact }: { className?: string; compact?: boolean }) {
  const { data: brands = [] } = useSiteBrands()
  const active = brands.filter((b) => (b.carCount ?? 0) > 0)
  const trackRef = useRef<HTMLDivElement>(null)
  const tweenRef = useRef<{ timeScale: (v?: number) => unknown } | null>(null)
  const gsapRef = useRef<Awaited<ReturnType<typeof loadGsap>> | null>(null)

  // Lặp danh sách cho đủ ô, rồi nhân đôi thành 2 nửa giống nhau.
  const base = active.length
    ? Array.from({ length: Math.max(MIN_CELLS, active.length) }, (_, i) => active[i % active.length])
    : []

  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track || !base.length || prefersReducedMotion()) return
    /* Dải logo chỉ là trang trí nên nạp GSAP muộn - đứng yên vài trăm mili
       giây rồi mới chạy, đổi lại trang hiện ra sớm hơn hẳn. */
    let ctx: { revert: () => void } | null = null
    let alive = true
    loadGsap().then((gsap) => {
      if (!alive) return
      gsapRef.current = gsap
      ctx = gsap.context(() => {
        tweenRef.current = gsap.to(track, {
          xPercent: -50,
          duration: base.length * SEC_PER_CELL,
          ease: 'none',
          repeat: -1,
        })
      })
    }).catch(() => {})
    return () => { alive = false; ctx?.revert(); tweenRef.current = null }
  }, [base.length])

  const setSpeed = (v: number) => {
    const tw = tweenRef.current
    const gsap = gsapRef.current
    if (tw && gsap) gsap.to(tw, { timeScale: v, duration: 0.45, ease: 'power2.out', overwrite: true })
  }

  if (active.length === 0) return null

  const cell = (b: (typeof active)[number], key: string, ghost = false) => (
    <Link
      key={key}
      to={`/search?brandId=${b.id}`}
      title={b.name}
      aria-hidden={ghost || undefined}
      tabIndex={ghost ? -1 : undefined}
      className={cn(
        // Không viền, không bóng - chỉ ô trắng bo tròn cho logo nổi lên.
        'bg-card group grid shrink-0 place-items-center rounded-2xl transition duration-300',
        // Ô nhỏ lại so với trước để một màn hình thấy được nhiều logo hơn.
        compact ? 'h-14 w-28 px-3 md:h-16 md:w-32' : 'h-[4.5rem] w-28 px-3 sm:h-20 sm:w-32 sm:px-4 md:h-[5.5rem] md:w-36',
      )}
    >
      {b.logo ? (
        <img
          src={b.logo}
          alt={ghost ? '' : b.name}
          loading="lazy"
          // Giữ nguyên màu thật của logo; rê chuột chỉ phóng nhẹ.
          className={cn(
            'w-auto max-w-full object-contain transition-transform duration-300 group-hover:scale-105',
            compact ? 'max-h-8 md:max-h-9' : 'max-h-10 sm:max-h-11 md:max-h-12',
          )}
        />
      ) : (
        <span className={cn('group-hover:text-primary font-bold transition', compact ? 'text-sm' : 'text-lg')}>{b.name}</span>
      )}
    </Link>
  )

  // Mờ dần 2 mép bằng mask (không phải lớp gradient màu) → dùng được trên MỌI màu nền.
  const fadeEdges = {
    maskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
    WebkitMaskImage: 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)',
  } as const

  return (
    <Reveal className={cn('relative', className)}>
      <div
        className="overflow-hidden"
        style={fadeEdges}
        onMouseEnter={() => setSpeed(HOVER_SPEED)}
        onMouseLeave={() => setSpeed(1)}
      >
        <div ref={trackRef} className="flex w-max gap-2 sm:gap-3">
          {base.map((b, i) => cell(b, `a-${i}`))}
          {base.map((b, i) => cell(b, `b-${i}`, true))}
        </div>
      </div>
    </Reveal>
  )
}
