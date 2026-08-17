import {
  Armchair, Calendar, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Cog,
  Download, Facebook, Fuel, IdCard, Info, Gauge, Images, LayoutGrid, Link2, Phone,
  Share2, ShieldCheck, Star, Tag, X, ZoomIn, ZoomOut, type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useToast } from '@/components/ui/toast'
import { CarCard } from '@/features/cars/components/car-card'
import { FavoriteButton } from '@/features/favorites/favorite-button'
import { useCar, useSearchCars } from '@/features/cars/hooks/use-cars'
import type { CarDetail, CarListItem } from '@/features/cars/types'
import { CAR_FEATURES_WITH_ICONS, FUEL_LABELS, TRANSMISSION_LABELS } from '@/features/cars/constants'
import { formatMoney, discountedPrice } from '@/lib/format'
import { DETAIL_TABS, scrollToDetailSection } from './detail-tabs'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { ZaloLogo } from '@/site/zalo-icon'
import { zaloLink } from '@/site/zalo'
import { carShareUrl, facebookShareUrl, zaloShareUrl } from '@/site/share'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSettings } from '@/store/settings'
import { CarReviewsSection } from '@/features/feedback/car-reviews-section'
import { cn } from '@/lib/utils'

/** Skeleton trang chi tiết xe - mô phỏng bố cục thật khi đang tải. */
function CarDetailSkeleton() {
  const Box = ({ className }: { className?: string }) => <div className={cn('bg-muted animate-pulse rounded-lg', className)} />
  return (
    <div className="animate-in fade-in duration-300">
      {/* Gallery */}
      <div className="hidden gap-3 sm:grid sm:aspect-[7/3] sm:grid-cols-[2fr_1fr]">
        <Box className="rounded-2xl" />
        <div className="grid grid-rows-3 gap-3">
          <Box className="rounded-xl" />
          <Box className="rounded-xl" />
          <Box className="rounded-xl" />
        </div>
      </div>
      <Box className="aspect-[16/10] rounded-2xl sm:hidden" />

      {/* Nội dung */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <Box className="h-8 w-2/3" />
          <div className="flex gap-2">
            <Box className="h-9 w-24 rounded-full" />
            <Box className="h-9 w-24 rounded-full" />
            <Box className="h-9 w-20 rounded-full" />
          </div>
          <Box className="h-px w-full" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <Box className="size-10 rounded-full" />
                <Box className="h-3 w-16" />
                <Box className="h-4 w-12" />
              </div>
            ))}
          </div>
          <Box className="h-24 w-full rounded-xl" />
          <Box className="h-40 w-full rounded-xl" />
        </div>

        {/* Sidebar (giá + đặt xe) */}
        <div className="space-y-3">
          <Box className="h-60 w-full rounded-2xl" />
          <Box className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}

const FEATURE_ICON: Record<string, LucideIcon> = Object.fromEntries(
  CAR_FEATURES_WITH_ICONS.map((f) => [f.name, f.icon]),
)

/** Những gì có sẵn khi thuê - hiện trong hộp giá, nội dung cố định cho mọi xe. */
const PRICE_INCLUDES = [
  'Xe đã vệ sinh, kiểm tra trước khi bàn giao',
  'Hỗ trợ giao xe tận nơi theo yêu cầu',
  'Hợp đồng rõ ràng, phụ phí công khai',
  'Hỗ trợ 24/7 trong suốt chuyến đi',
]

/**
 * Chọn xe gợi ý CÙNG PHÂN KHÚC với xe đang xem.
 *
 * Cách làm: lọc cứng theo khoảng giá trước (khách xem xe 800k thì không nên
 * thấy xe 12 triệu), rồi mới chấm điểm độ giống: cùng loại xe > cùng số chỗ >
 * cùng hãng > giá gần nhau. Nếu khoảng giá hẹp quá ít xe thì nới dần ra, cuối
 * cùng mới lấy đại - luôn có xe để gợi ý nhưng ưu tiên đúng tầm tiền.
 */
function pickSimilarCars(all: CarListItem[], car: CarDetail, want = 8): CarListItem[] {
  const price = car.dailyPrice ?? 0
  const pool = all.filter((c) => c.id !== car.id)

  const inBand = (c: CarListItem, ratio: number) => {
    if (!price) return true
    const p = c.dailyPrice ?? 0
    // Nới thêm 300k cho xe giá thấp, nếu không dải ±% sẽ quá chật.
    const gap = Math.max(price * ratio, 300_000)
    return Math.abs(p - price) <= gap
  }

  const score = (c: CarListItem) =>
    (c.vehicleType && c.vehicleType === car.vehicleType ? 0 : 3)
    + (c.seats === car.seats ? 0 : 2)
    + (c.brand === car.brand ? -0.5 : 0)
    + (price ? Math.abs((c.dailyPrice ?? 0) - price) / Math.max(price, 1) : 0)

  // Thử lần lượt các mức nới rộng khoảng giá: ±35% → ±60% → ±100% → không giới hạn.
  for (const ratio of [0.35, 0.6, 1, Infinity]) {
    const list = pool.filter((c) => inBand(c, ratio))
    if (list.length >= want || ratio === Infinity) {
      return list.sort((a, b) => score(a) - score(b)).slice(0, want)
    }
  }
  return []
}

/**
 * Thanh tab điều hướng trong trang chi tiết xe (chỉ desktop).
 *
 * Thanh menu trên cùng nay LUÔN hiện khi cuộn, nên thanh tab này ghim cố định
 * ngay dưới nó. Bản trước còn dò "menu đang ẩn hay hiện" để đổi vị trí - menu
 * không ẩn nữa nhưng phép dò vẫn báo ẩn khi cuộn xuống, khiến thanh tab trượt
 * lên chui vào sau menu (nhìn như bị mất), cuộn lên mới thấy lại.
 */
function DetailTabs() {
  const [active, setActive] = useState<string>(DETAIL_TABS[0].id)
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const els = DETAIL_TABS.map((t) => document.getElementById(t.id)).filter(Boolean) as HTMLElement[]
    if (!els.length) return
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (seen[0]?.target.id) setActive(seen[0].target.id)
      },
      // Vùng "đang xem" = dải ngay dưới thanh tab, cao ~40% màn hình.
      // Mốc trên phải nhỏ hơn scroll-mt-32 (128px) của các mục, nếu không mục
      // vừa được cuộn tới sẽ nằm ngay trên vùng quan sát và tab không sáng.
      { rootMargin: '-124px 0px -55% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  return (
    <div className="sticky top-[4.75rem] z-20 mt-8 hidden lg:block">
      {/* Thẻ trắng đồng bộ với các mục bên dưới - mục đang xem là viên thuốc nền nhạt. */}
      <div className="border-border/70 bg-card shadow-card rounded-2xl border px-2.5 py-2">
        <div ref={navRef} className="no-scrollbar flex gap-1 overflow-x-auto">
          {DETAIL_TABS.map((t) => (
            <button
              key={t.id}
              data-tab={t.id}
              type="button"
              onClick={() => scrollToDetailSection(t.id)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold transition-colors',
                active === t.id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

/** Nhãn tiêu đề mục - chữ đen đậm, dùng chung cho mọi mục trong trang chi tiết. */
function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="text-foreground text-[17px] font-extrabold">{children}</h2>
}

function Section({ title, children, id, className }: { title: string; children: ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={cn('mt-5 scroll-mt-32 max-lg:mt-0', className)}>
      {/* Tiêu đề nằm trên nền trắng, nội dung ngay bên dưới - không kẻ ngang tràn mép */}
      <div className="border-border bg-card shadow-card max-lg:rounded-none max-lg:border-x-0 max-lg:border-b-0 max-lg:px-0 max-lg:shadow-none rounded-2xl border p-4 sm:p-5">
        <SectionLabel>{title}</SectionLabel>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  )
}

/** Mục điều khoản - MOBILE: accordion thu gọn; DESKTOP: section mở bình thường. */
function Accordion({
  title,
  children,
  id,
  defaultOpen = false,
}: {
  title: string
  children: ReactNode
  id?: string
  defaultOpen?: boolean
}) {
  // Mọi khổ màn hình đều hiện đủ nội dung, không thu gọn - khách đọc được ngay.
  // Mỗi mục điều khoản nằm trong một khung riêng cho dễ phân biệt.
  return (
    <section id={id} className="mt-3 scroll-mt-32">
      <div className="border-border bg-card shadow-card rounded-2xl border p-4 sm:p-5">
        <SectionLabel>{title}</SectionLabel>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  )
}

/** Một mục điều khoản (accordion thu gọn). */
function TermBlock({ term, defaultOpen }: { term: { title: string; lines: string[] }; defaultOpen?: boolean }) {
  const lines = term.lines.filter(Boolean)
  if (!term.title && lines.length === 0) return null
  return (
    <Accordion title={term.title} defaultOpen={defaultOpen}>
      <ul className="space-y-3 text-sm">
        {lines.map((l, j) => (
          <li key={j} className="flex items-start gap-3">
            <span className="text-primary mt-0.5 grid size-5 shrink-0 place-items-center">
              <Check className="size-3" strokeWidth={3} />
            </span>
            <span className="text-foreground font-medium leading-relaxed">{l}</span>
          </li>
        ))}
      </ul>
    </Accordion>
  )
}

/** Bảng chính sách (dùng cho Chính sách huỷ chuyến & Sự cố / va quẹt). */
function PolicyTable({
  head1,
  head2,
  rows,
}: {
  head1: string
  head2: string
  rows: { when: string; sub: string; fee: string; ok: boolean }[]
}) {
  return (
    <div className="border-border/70 overflow-hidden rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-secondary/50">
          <tr>
            <th className="px-4 py-3 text-left font-semibold">{head1}</th>
            <th className="px-4 py-3 text-center font-semibold">{head2}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p, i) => (
            <tr key={i} className={cn(i > 0 && 'border-border/60 border-t')}>
              <td className="px-4 py-4 align-middle">
                <div className="font-medium">{p.when}</div>
                {p.sub && <div className="text-muted-foreground text-xs">{p.sub}</div>}
              </td>
              <td className="px-4 py-4 text-center align-middle">
                <span className={cn('mx-auto grid size-6 place-items-center rounded-full text-white', p.ok ? 'bg-[#03be4b]' : 'bg-destructive')}>
                  {p.ok ? <Check className="size-4" /> : <X className="size-4" />}
                </span>
                <div className="text-muted-foreground mx-auto mt-1.5 max-w-xs text-xs">{p.fee}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const COLLAPSED_H = 176

function Expandable({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [full, setFull] = useState(0)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) setFull(ref.current.scrollHeight)
  }, [children])
  const overflow = full > COLLAPSED_H + 24
  return (
    <div>
      <div
        ref={ref}
        style={{ maxHeight: overflow ? (open ? full : COLLAPSED_H) : undefined }}
        className="relative overflow-hidden transition-[max-height] duration-500 ease-in-out"
      >
        {children}
        {!open && overflow && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white to-transparent" />
        )}
      </div>
      {overflow && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="text-brand-green mt-2 text-sm font-semibold hover:underline"
        >
          {open ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </div>
  )
}

/** Nội dung chi tiết xe - dùng chung cho trang /cars/:id và modal xem nhanh. */
export function CarDetailView({
  carId,
  onNavigate,
  hideTabs,
  onClose,
}: {
  carId: string
  onNavigate?: () => void
  hideTabs?: boolean
  /** Có hàm này thì hiện nút đóng (X) đè trên ảnh - chỉ dùng ở trang chi tiết. */
  onClose?: () => void
}) {
  const { toast } = useToast()
  const s = useSettings((x) => x.settings)
  const { data: car, isLoading, isError } = useCar(carId)
  // Lấy rộng cả kho rồi tự chấm điểm - lấy sẵn 20 xe theo điểm sao thì tập
  // ứng viên quá hẹp, dễ gợi ý lệch hẳn phân khúc.
  const { data: similar } = useSearchCars({ limit: 300, sort: 'newest' })
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1)

  const [activeSlide, setActiveSlide] = useState(0)
  const [heroIdx, setHeroIdx] = useState(0) // ảnh lớn đang xem ở dải desktop
  /* Kéo ảnh xuống để đóng (kiểu app xem ảnh): dragY là quãng đã kéo. */
  const [dragY, setDragY] = useState(0)
  /* dy nằm trong ref chứ không chỉ ở state: vuốt nhanh thì mấy sự kiện chạm rơi
     vào cùng một lượt cập nhật của React, lúc thả tay đọc state vẫn thấy 0 và
     ảnh không đóng. Ref thì luôn là số mới nhất. */
  const dragRef = useRef<{ x: number; y: number; dy: number; axis: '' | 'x' | 'y' } | null>(null)
  const goto = (i: number) => {
    setLightbox(i)
    setZoom(1)
    setDragY(0)
  }
  const closeLightbox = () => {
    setLightbox(null)
    setZoom(1)
    setDragY(0)
  }
  const [shareOpen, setShareOpen] = useState(false)

  // Đã cuộn qua 400px chưa - dùng chung mốc với nút "lên đầu trang" để thanh
  // giá dính đáy trồi lên / thụt xuống cùng nhịp với nút đó.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 400)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Mốc dính của cột phải (máy tính) - tính lại khi cột hoặc cửa sổ đổi kích thước.
  const asideRef = useRef<HTMLElement>(null)
  const [asideTop, setAsideTop] = useState(16)
  useEffect(() => {
    const el = asideRef.current
    if (!el) return
    const calc = () => setAsideTop(Math.min(16, window.innerHeight - el.offsetHeight - 16))
    calc()
    // Ảnh/nội dung tải xong làm cột cao thêm → đo lại cho chắc.
    const t = window.setTimeout(calc, 800)
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    window.addEventListener('resize', calc)
    return () => { window.clearTimeout(t); ro.disconnect(); window.removeEventListener('resize', calc) }
    // Chạy lại khi xe đã tải xong (lần đầu component chưa vẽ cột phải).
  }, [car?.id])

  // Dải ảnh nhỏ dưới khung xem ảnh: luôn kéo ảnh đang xem vào tầm nhìn.
  const stripRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (lightbox == null) return
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-thumb="${lightbox}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [lightbox])

  /*
    Vuốt ngang trên ảnh để đổi ảnh (điện thoại); máy tính dùng mũi tên / ảnh nhỏ.
    Hook phải nằm TRƯỚC các lệnh return sớm bên dưới, nên số ảnh đọc qua ref.
  */
  const galleryRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef(0)
  heroRef.current = heroIdx
  const countRef = useRef(0)
  countRef.current = car?.images?.length ?? 0
  useEffect(() => {
    const box = galleryRef.current
    if (!box || countRef.current < 2) return
    let sx = 0, sy = 0, dx = 0, axis: '' | 'x' | 'y' = '', on = false
    const start = (e: TouchEvent) => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; axis = ''; on = true } }
    const move = (e: TouchEvent) => {
      if (!on) return
      dx = e.touches[0].clientX - sx
      const dy = e.touches[0].clientY - sy
      if (!axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'
      }
      if (axis === 'x' && e.cancelable) e.preventDefault()
    }
    const end = () => {
      if (!on) return
      on = false
      const n = countRef.current
      if (axis !== 'x' || Math.abs(dx) < (box.clientWidth || 1) * 0.18) return
      const i = heroRef.current
      setHeroIdx(dx < 0 ? Math.min(i + 1, n - 1) : Math.max(i - 1, 0))
    }
    box.addEventListener('touchstart', start, { passive: true })
    box.addEventListener('touchmove', move, { passive: false })
    box.addEventListener('touchend', end, { passive: true })
    box.addEventListener('touchcancel', end, { passive: true })
    return () => {
      box.removeEventListener('touchstart', start)
      box.removeEventListener('touchmove', move)
      box.removeEventListener('touchend', end)
      box.removeEventListener('touchcancel', end)
    }
  }, [car?.id, car?.images?.length])

  if (isLoading) return <CarDetailSkeleton />
  if (isError || !car)
    return (
      <div className="text-muted-foreground py-20 text-center">
        Không tìm thấy xe hoặc chưa kết nối máy chủ.
      </div>
    )

  const rawImages =
    car.images.length > 0
      ? car.images
      : car.coverImage
        ? [{ url: car.coverImage, isCover: true }]
        : []
  const cover = rawImages.find((i) => i.isCover)
  const images = cover ? [cover, ...rawImages.filter((i) => i !== cover)] : rawImages
  const mainImage = images[0]?.url ?? car.coverImage
  const stripThumbs = images.slice(0, 4) // 4 ảnh nhỏ dưới ảnh lớn; ảnh cuối gánh phần dư (+N)
  // Kẹp lại phòng khi bộ ảnh ngắn hơn vị trí đang chọn
  const hero = images.length ? Math.min(heroIdx, images.length - 1) : 0
  const stepHero = (d: number) => images.length > 1 && setHeroIdx((hero + d + images.length) % images.length)

  const carName = [car.brand, car.model, car.version, car.year].filter(Boolean).join(' ')
  const shareText = `Thuê ${carName}${car.dailyPrice ? ` chỉ từ ${formatMoney(car.dailyPrice)}đ/ngày` : ''} tại ${s.companyName}`

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(carShareUrl(car.id))
      toast('Đã sao chép liên kết', 'success')
    } catch {
      toast('Không sao chép được liên kết', 'error')
    }
    setShareOpen(false)
  }

  const openShare = (target: string) => {
    window.open(target, '_blank', 'noopener,noreferrer,width=640,height=640')
    setShareOpen(false)
  }

  const nativeShare = async () => {
    setShareOpen(false)
    try {
      await navigator.share({ title: carName, text: shareText, url: carShareUrl(car.id) })
    } catch { /* người dùng huỷ */ }
  }

  const canNativeShare = typeof navigator !== 'undefined' && !!navigator.share
  const shareOptions: { key: string; label: string; icon: ReactNode; onClick: () => void }[] = [
    {
      key: 'fb',
      label: 'Facebook',
      icon: s.facebookIcon
        ? <span className="border-border grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border bg-white"><img src={s.facebookIcon} alt="" className="size-full object-cover" /></span>
        : <span className="grid size-8 place-items-center rounded-full bg-[#1877F2] text-white"><Facebook className="size-4 fill-current" /></span>,
      onClick: () => openShare(facebookShareUrl(carShareUrl(car.id))),
    },
    {
      key: 'zalo',
      label: 'Zalo',
      icon: <span className="border-border grid size-8 shrink-0 place-items-center overflow-hidden rounded-full border bg-white">
        {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
      </span>,
      onClick: () => openShare(zaloShareUrl(carShareUrl(car.id))),
    },
    ...(canNativeShare
      ? [{
          key: 'native',
          label: 'Ứng dụng khác',
          icon: <span className="bg-secondary text-foreground grid size-8 place-items-center rounded-full"><Share2 className="size-4" /></span>,
          onClick: () => void nativeShare(),
        }]
      : []),
    {
      key: 'copy',
      label: 'Sao chép liên kết',
      icon: <span className="bg-secondary text-foreground grid size-8 place-items-center rounded-full"><Link2 className="size-4" /></span>,
      onClick: () => void copyLink(),
    },
  ]

  // Sáu mục cố định (vừa hai hàng ba ô) + các mục có dữ liệu thì thêm vào sau.
  const specs = [
    { icon: Tag, label: 'Hãng xe', value: car.brand || '-' },
    { icon: Calendar, label: 'Năm SX', value: String(car.year) },
    { icon: Armchair, label: 'Số ghế', value: `${car.seats} chỗ` },
    { icon: Cog, label: 'Truyền động', value: TRANSMISSION_LABELS[car.transmission] ?? car.transmission },
    { icon: Fuel, label: 'Nhiên liệu', value: FUEL_LABELS[car.fuel] ?? car.fuel },
    {
      icon: Gauge,
      label: 'Tiêu hao',
      value: car.fuelConsumption
        ? `${car.fuelConsumption}L/100km`
        : car.fuel === 'ELECTRIC'
          ? 'Xe điện'
          : '-',
    },
    // Dòng xe: chỉ hiện trên máy tính (điện thoại đã có tên xe đầy đủ ở tiêu đề)
    ...(car.model ? [{ icon: Tag, label: 'Dòng xe', value: car.model, desktopOnly: true }] : []),
    ...(car.vehicleType ? [{ icon: Tag, label: 'Loại xe', value: car.vehicleType }] : []),
    ...(car.color ? [{ icon: Tag, label: 'Màu xe', value: car.color }] : []),
  ]

  const similarCars = pickSimilarCars(similar?.data ?? [], car)

  const origDaily = car.dailyPrice ?? 0
  // Ghi chú giá (nhập ở Admin) - có thì hiện thay cho giá ngày.
  const priceNote = (car.priceNote ?? '').trim()
  // Giá/ngày sau khi áp giảm giá - dùng cho toàn bộ tính toán & hiển thị.
  const daily = discountedPrice(origDaily, car.discount, car.discountType) ?? origDaily
  const hasDiscount = daily < origDaily
  const discPct = hasDiscount && origDaily > 0 ? Math.round((1 - daily / origDaily) * 100) : 0

  return (
    <>
      {/*
        Bố cục 2 cột: ảnh + nội dung bên trái, cụm thẻ thông tin/giá bên phải và
        dính theo khi cuộn. Mobile xếp dọc, cụm thẻ lên trước cho dễ liên hệ.
      */}
      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-0">
        {/* CỘT TRÁI (phần 1): bộ ảnh */}
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
      {/*
        Gallery - Desktop: ảnh lớn trượt ngang (mũi tên / bấm ảnh nhỏ), dải ảnh nhỏ
        ngay dưới đánh dấu ảnh đang xem. Bấm vào ảnh lớn mở xem toàn màn hình.
      */}
      <div
        ref={galleryRef}
        className={cn(
          'border-border bg-card shadow-card group block overflow-hidden rounded-2xl border',
          // Điện thoại: tràn hết bề ngang màn hình, bỏ bo góc và viền hai bên
          'max-lg:mx-[calc(50%-50vw)] max-lg:w-screen max-lg:rounded-none max-lg:border-x-0 max-lg:border-t-0 max-lg:shadow-none',
        )}
      >
        {/* Điện thoại: ảnh cao hơn (4/3) cho xe nổi bật; máy tính giữ 16/10 */}
        <div className="bg-muted relative aspect-[4/3] w-full overflow-hidden sm:aspect-[16/10]">
          {images.length > 0 ? (
            <>
              {/* Băng ảnh trượt - cùng hiệu ứng với thẻ xe ngoài danh sách */}
              <div
                className="flex h-full w-full transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${hero * 100}%)` }}
              >
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => goto(hero)}
                    className="h-full w-full shrink-0 cursor-zoom-in overflow-hidden"
                    aria-label={`Xem ảnh ${i + 1}`}
                  >
                    <img
                      src={img.url}
                      /* Ảnh nào cũng có mô tả: Google Hình ảnh xếp hạng theo dòng
                         này, để trống là mất luôn một cửa vào website. */
                      alt={`Thuê xe ${carName} tự lái tại TP.HCM${i === 0 ? '' : ` - ảnh ${i + 1}`}`}
                      loading={i === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>

              {/* Mũi tên hiện khi rê chuột vào thẻ ảnh */}
              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => stepHero(-1)}
                    aria-label="Ảnh trước"
                    className="text-foreground absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 opacity-0 shadow-lg backdrop-blur transition hover:bg-white group-hover:opacity-100 lg:grid"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepHero(1)}
                    aria-label="Ảnh kế tiếp"
                    className="text-foreground absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 opacity-0 shadow-lg backdrop-blur transition hover:bg-white group-hover:opacity-100 lg:grid"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="text-muted-foreground grid h-full place-items-center">Chưa có ảnh</div>
          )}

          {hasDiscount && (
            <span className={cn(
              'absolute rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white shadow-lg',
              // Điện thoại: nhích xuống cho khỏi đụng hàng nút đóng / chia sẻ.
              onClose ? 'left-4 top-16 lg:top-4' : 'left-4 top-4',
            )}>
              Giảm {discPct}%
            </span>
          )}

          {/* ĐIỆN THOẠI: khi cuộn xuống thì thanh tiêu đề trượt xuống - có nút
              đóng, tên xe và nút yêu thích, để luôn biết đang xem xe nào. */}
          {onClose && createPortal(
            <div
              className={cn(
                /* pt cộng thêm vùng an toàn: lúc chạy dạng ứng dụng đã cài, nội
                   dung tràn lên dưới đồng hồ/pin của máy nên phải chừa chỗ. */
                'border-border fixed inset-x-0 top-0 z-40 flex items-center gap-4 border-b bg-white/95 px-2 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur transition-transform duration-300 lg:hidden',
                scrolled ? 'translate-y-0' : '-translate-y-full',
              )}
            >
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="text-foreground bg-gray-100 grid size-9 shrink-0 place-items-center rounded-full"
              >
                <X className="size-5" />
              </button>
              {/* Tên xe dài thì cắt bằng ... để hai bên luôn cân nhau */}
              <span className="min-w-0 flex-1 pt-1 truncate text-[15px] font-extrabold uppercase">{carName}</span>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                aria-label="Chia sẻ"
                className="text-foreground bg-gray-100 grid size-9 shrink-0 place-items-center rounded-full"
              >
                <Share2 className="size-[18px]" />
              </button>
              <FavoriteButton carId={car.id} light className="static size-9 shrink-0 rounded-full" />
            </div>,
            document.body,
          )}

          {/* ĐIỆN THOẠI: nút đóng bên trái, chia sẻ + yêu thích bên phải - đè
              lên ảnh như một trang xem ảnh trong ứng dụng. */}
          {onClose && (
            <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-3 pt-[calc(0.75rem+env(safe-area-inset-top))] lg:hidden">
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition active:scale-95"
              >
                <X className="size-5" />
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Chia sẻ"
                  className="grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition active:scale-95"
                >
                  <Share2 className="size-[18px]" />
                </button>
                <FavoriteButton carId={car.id} className="grid size-10 place-items-center rounded-full bg-black/45 text-white backdrop-blur" />
              </div>
            </div>
          )}
          {images.length > 0 && (
            <button
              type="button"
              onClick={() => goto(hero)}
              className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-bold text-white backdrop-blur transition hover:bg-black/75"
            >
              <LayoutGrid className="size-4" /> Xem tất cả {images.length} ảnh
            </button>
          )}
        </div>

        {stripThumbs.length > 1 && (
          <div className="flex gap-2 p-2 sm:gap-2.5 sm:p-2.5">
            {stripThumbs.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => (i === stripThumbs.length - 1 && images.length > stripThumbs.length ? goto(i) : setHeroIdx(i))}
                className={cn(
                  'group/thumb bg-muted relative aspect-[4/3] min-w-0 flex-1 overflow-hidden rounded-lg border-2 transition',
                  hero === i ? 'border-primary' : 'border-transparent hover:border-primary/40',
                )}
              >
                <img
                  src={img.url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className={cn(
                    'h-full w-full object-cover transition duration-500',
                    hero === i ? '' : 'brightness-95 group-hover/thumb:brightness-100',
                  )}
                />
                {/* Ảnh cuối gánh phần còn lại của bộ ảnh */}
                {i === stripThumbs.length - 1 && images.length > stripThumbs.length && (
                  <span className="absolute inset-0 grid place-content-center place-items-center gap-0.5 bg-black/60 text-xs font-bold text-white backdrop-blur-[2px]">
                    <LayoutGrid className="size-4" />
                    +{images.length - stripThumbs.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      </div>

        <aside
          ref={asideRef}
          className="space-y-4 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:self-start"
          style={{ top: asideTop }}
        >
          {/* Thẻ nhận diện xe: nơi giao xe, tên xe, thông số nhanh, nút chia sẻ */}
          <div className="border-border bg-card shadow-card max-lg:rounded-none max-lg:border-0 max-lg:p-0 max-lg:shadow-none rounded-2xl border p-5">
            <div className="flex items-start gap-3">
              <h1 className="min-w-0 flex-1 text-[1.45rem] font-extrabold leading-[1.2] sm:text-[1.6rem]">{carName}</h1>
              {/* MÁY TÍNH: nút chia sẻ + yêu thích nằm cạnh tên xe. Điện thoại đã
                  có sẵn hai nút này đè trên ảnh nên ở đây ẩn đi cho khỏi trùng. */}
              <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  aria-label="Chia sẻ xe này"
                  title="Chia sẻ"
                  className="border-border text-foreground/70 hover:border-primary/50 hover:text-primary grid size-9 place-items-center rounded-full border bg-white transition"
                >
                  <Share2 className="size-[18px]" />
                </button>
                <FavoriteButton carId={car.id} className="border-border static grid size-9 place-items-center rounded-full border bg-white" />
              </div>
            </div>

            {/* Nơi giao xe. Điểm sao đã chuyển sang nằm cùng hàng "GIÁ THUÊ". */}
            {car.location && (
              <div className="text-muted-foreground mt-1 truncate text-sm">{car.location}</div>
            )}
          </div>

          <div className="border-border bg-card shadow-card max-lg:mb-4 overflow-hidden rounded-2xl border">
            {/* Đầu hộp nền trắng - chỉ giá dùng màu xanh, còn lại trung tính */}
            <div className="border-border border-b px-5 py-5">
              {/* Nhãn "GIÁ THUÊ" bên trái · điểm đánh giá (và % giảm) bên phải */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground inline-flex items-center gap-2 text-[13px] font-bold uppercase">
                  Giá thuê
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {hasDiscount && (
                    <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">-{discPct}%</span>
                  )}
                  <span className="text-foreground inline-flex items-center gap-1 text-sm font-bold">
                    <Star className="size-4 fill-amber-400 text-amber-400" />
                    {(car.ratingCount > 0 ? car.ratingAvg : 5).toFixed(1)}
                    {car.ratingCount > 0 && (
                      <span className="text-muted-foreground font-medium">({car.ratingCount})</span>
                    )}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                {/* Xe tính giá theo cách khác (VD: chỉ nhận có tài) → hiện ghi chú giá */}
                {priceNote ? (
                  <span className="text-primary text-[1.375rem] font-extrabold leading-snug lg:text-[1.625rem]">{priceNote}</span>
                ) : daily > 0 ? (
                  <>
                    <span className="text-primary text-[1.75rem] font-extrabold leading-none lg:text-[2.25rem]">{formatMoney(daily)}</span>
                    <span className="text-muted-foreground text-sm font-medium">đ / ngày</span>
                  </>
                ) : (
                  <span className="text-primary text-2xl font-extrabold leading-none">Liên hệ báo giá</span>
                )}
                {!priceNote && hasDiscount && (
                  <span className="text-muted-foreground text-sm line-through">{formatMoney(origDaily)}đ</span>
                )}
              </div>
            </div>

            {/* Những gì đã bao gồm - nền vàng nhạt, chữ đậm */}
            <ul className="border-border space-y-2.5 border-b px-5 py-4 text-sm">
              {PRICE_INCLUDES.map((it) => (
                <li key={it} className="flex items-start gap-2.5">
                  <span className="text-primary mt-0.5 grid size-5 shrink-0 place-items-center">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  <span className="text-foreground font-medium">{it}</span>
                </li>
              ))}
            </ul>

            <div className="space-y-2.5 p-3">
              {/* Hai nút ngang hàng: gọi hotline nền đặc · Zalo nền trắng viền.
                  Điện thoại/tablet đã có thanh dính đáy nên ẩn đi cho gọn. */}
              <div className="grid grid-cols-2 gap-2.5">
                {s.hotline && (
                  <a
                    href={`tel:${s.hotline.replace(/\s/g, '')}`}
                    className="from-primary shadow-primary/25 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-20% via-[#0A3A8F] to-[#1257C8] px-3 py-3.5 text-sm font-bold text-white  transition-all hover:brightness-110 hover:shadow-xl"
                  >
                    <Phone className="size-4 shrink-0" /> Gọi hotline
                  </a>
                )}
                {s.zalo && (
                  <a
                    href={zaloLink(s.zalo)}
                    target="_blank"
                    rel="noreferrer"
                    className="border-border text-foreground hover:border-primary/50 hover:bg-secondary flex items-center justify-center gap-2 rounded-xl border bg-white px-3 py-3.5 text-sm font-bold transition-colors"
                  >
                    <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-full">
                      {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
                    </span>
                    Chat Zalo
                  </a>
                )}
              </div>
              <p className="text-muted-foreground pt-1 text-center text-xs leading-relaxed">
                Nhắn Zalo hoặc gọi hotline - chúng tôi tư vấn và báo giá theo số ngày thuê
                {s.workingHours ? ` (${s.workingHours})` : ''}.
              </p>
            </div>
          </div>

          {/* Phụ phí có thể phát sinh */}
          {s.surcharges.length > 0 && (
            <div className="border-border/70 bg-card rounded-2xl border p-4 sm:p-5">
              <h3 className="text-[17px] font-extrabold">Phụ phí có thể phát sinh</h3>
              <ul className="mt-3 space-y-3.5">
                {s.surcharges.map((f, i) => (
                  <li key={i}>
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                        <Info className="text-muted-foreground size-4 shrink-0" /> {f.title}
                      </span>
                      {(() => {
                        const note = f.note?.trim()
                        if (note)
                          return <span className="text-foreground shrink-0 whitespace-nowrap text-sm font-semibold">{note}</span>
                        const amt = typeof f.amount === 'number' ? f.amount : Number(String(f.amount ?? '').replace(/[^\d]/g, '')) || null
                        if (amt == null) return null
                        return (
                          <span className="text-foreground shrink-0 whitespace-nowrap text-sm font-semibold">
                            {formatMoney(amt)}đ{f.unit ? ` ${f.unit}` : ''}
                          </span>
                        )
                      })()}
                    </div>
                    {f.desc && <p className="text-muted-foreground mt-1 pl-6 text-xs leading-relaxed">{f.desc}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

      {/* CỘT TRÁI (phần 2): nội dung chi tiết */}
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
      {/* Thông số - mỗi mục là icon + nhãn nhỏ + giá trị đậm, không kẻ ô cho thoáng */}
      <section id="sec-dac-diem" className="mt-6 scroll-mt-32 max-lg:mt-0">
        <div className="border-border bg-card shadow-card max-lg:rounded-none max-lg:border-x-0 max-lg:border-b-0 max-lg:px-0 max-lg:shadow-none rounded-2xl border p-4 sm:p-5">
          <SectionLabel>Thông số</SectionLabel>
          {/* Bảng ô kẻ đều - gap-px + nền viền = đường kẻ đều nhau giữa các ô */}
          <div className="border-border/60 bg-border/60 mt-3.5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border sm:grid-cols-3">
            {specs.map((sp) => (
              <div key={sp.label} className={cn('bg-card px-4 py-3.5', 'desktopOnly' in sp && sp.desktopOnly && 'max-lg:hidden')}>
                <p className="text-muted-foreground text-xs">{sp.label}</p>
                <p className="text-foreground mt-0.5 truncate text-[15px] font-bold">{sp.value}</p>
              </div>
            ))}
            {/* Ô trống bù cho hàng cuối để đường kẻ không hụt */}
            {Array.from({ length: (3 - (specs.length % 3)) % 3 }).map((_, i) => (
              <div key={`fill-${i}`} className="bg-card max-sm:hidden" />
            ))}
          </div>
        </div>
      </section>

          {!hideTabs && <DetailTabs />}

          {car.description && (
            <Section title="Mô tả" id="sec-mo-ta">
              <Expandable>
                <p className="text-foreground/90 whitespace-pre-line leading-relaxed">{car.description}</p>
              </Expandable>
            </Section>
          )}

          {car.features.length > 0 && (
            <Section title="Các tiện nghi khác" id="sec-tien-nghi">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {car.features.map((f) => {
                  const Icon = FEATURE_ICON[f] ?? CheckCircle2
                  return (
                    <div key={f} className="border-border/70 bg-card hover:border-primary/40 flex items-center gap-2 rounded-lg border px-2.5 py-2 transition">
                      <span className="bg-secondary text-foreground/70 grid size-7 shrink-0 place-items-center rounded-md">
                        <Icon className="size-4" />
                      </span>
                      <span className="text-foreground truncate text-[13px] font-semibold">{f}</span>
                    </div>
                  )
                })}
              </div>
            </Section>
          )}

          <Accordion title="Giấy tờ thuê xe" id="sec-giay-to" defaultOpen>
            <ul className="space-y-3 text-sm">
                {s.rentalDocs.filter(Boolean).map((d) => (
                  <li key={d} className="flex items-center gap-2.5">
                    <span className="bg-secondary text-foreground/70 grid size-7 shrink-0 place-items-center rounded-lg">
                      <IdCard className="size-4" />
                    </span>
                    <span className="text-foreground font-medium">{d}</span>
                </li>
              ))}
            </ul>
          </Accordion>

          {/* Cọc giữ xe */}
          {s.rentalTerms[0] && <TermBlock term={s.rentalTerms[0]} defaultOpen />}

          {/* Tài sản thế chấp */}
          <Accordion title="Tài sản thế chấp" id="sec-the-chap">
            <div className="text-sm">
              {s.collateralLines.filter(Boolean).length > 0 ? (
                <ul className="space-y-2.5">
                  {s.collateralLines.filter(Boolean).map((l, i) => (
                    <li key={i} className="flex gap-2.5"><span className="bg-foreground/35 mt-2 size-1.5 shrink-0 rounded-full" /><span className="text-foreground font-medium leading-relaxed">{l}</span></li>
                  ))}
                </ul>
              ) : (
                s.collateralNote
              )}
            </div>
          </Accordion>

          {/* Thanh toán + các mục còn lại */}
          {s.rentalTerms[1] && <TermBlock term={s.rentalTerms[1]} />}
          {s.rentalTerms.slice(2).map((t, i) => <TermBlock key={i} term={t} />)}

          {/* Sự cố / va quẹt */}
          {s.incidentPolicy.length > 0 && (
            <Accordion title="Sự cố / va quẹt" id="sec-su-co">
              <PolicyTable head1="Tình huống" head2="Cách xử lý" rows={s.incidentPolicy} />
            </Accordion>
          )}
          <CarReviewsSection carId={car.id} carName={carName} />
        </div>

        {/* RIGHT - thông tin xe + hộp giá (mobile: nằm TRÊN phần nội dung) */}
      </div>

      {similarCars.length > 0 && (
        <div id="sec-goi-y" className="mt-10 scroll-mt-32 max-lg:mb-2">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold sm:text-xl">Gợi ý xe cho bạn</h2>
            </div>
          </div>
          {/* Điện thoại: nhiều xe thì kéo ngang từng xe; một xe thì để nguyên khổ. */}
          <div
            className={cn(
              'grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4',
              similarCars.length > 1 &&
                'no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:px-4',
            )}
          >
            {similarCars.map((c) => (
              // Trong popup (có onNavigate) → mở lại popup (remount); trang đầy đủ → điều hướng.
              <div key={c.id} className={cn(similarCars.length > 1 && 'max-sm:w-[86%] max-sm:shrink-0 max-sm:snap-center')}>
                {/* Thẻ gợi ý chỉ hiện MỘT ảnh - không lật ảnh cho đỡ rối */}
                <CarCard car={c} modal={!!onNavigate} singlePhoto />
              </div>
            ))}
          </div>
        </div>
      )}


      {/*
        ĐIỆN THOẠI: thanh hành động dính đáy - giá + gọi + Zalo luôn trong tầm tay,
        không phải cuộn ngược lên hộp giá. Nằm ngay trên thanh điều hướng dưới.
      */}
      {createPortal(
      <div
        className={cn(
          'border-border fixed inset-x-0 z-30 border-t bg-white/95 px-3 py-2.5 backdrop-blur transition-all duration-300 lg:hidden',
          // Cùng nhịp với nút "lên đầu trang": cuộn quá 400px mới trồi lên.
          // Phải trượt quá cả chiều cao thanh menu dưới nên dùng 220%.
          scrolled ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-[220%] opacity-0',
        )}
        style={{ bottom: 'var(--mnav, 4.6rem)' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-muted-foreground text-[13px] font-bold uppercase leading-none">
              {priceNote ? 'Giá thuê' : 'Giá thuê / ngày'}
            </p>
            {/* Chữ vừa phải để giá không bị cắt cụt; ghi chú giá dài thì cho cắt ... */}
            <p className={cn('text-primary mt-1 font-extrabold leading-none', priceNote ? 'truncate text-[15px]' : 'whitespace-nowrap text-[18px]')}>
              {priceNote || (daily > 0 ? `${formatMoney(daily)} đ` : 'Liên hệ')}
            </p>
          </div>
          {s.zalo && (
            <a
              href={zaloLink(s.zalo)}
              target="_blank"
              rel="noreferrer"
              className="border-border text-foreground inline-flex h-11 min-w-0 shrink items-center gap-1.5 truncate rounded-xl border bg-white px-3 text-sm font-bold"
            >
              <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-full">
                {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
              </span>
              Liên hệ
            </a>
          )}
          {s.hotline && (
            <a
              href={`tel:${s.hotline.replace(/\s/g, '')}`}
              className="from-primary shadow-primary/25 inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-gradient-to-br from-20% via-[#0A3A8F] to-[#1257C8] px-4 text-sm font-bold text-white"
            >
              <Phone className="size-4 shrink-0" /> Gọi ngay
            </a>
          )}
        </div>
      </div>,
      document.body,
      )}

      {/* Popup chia sẻ - bottom sheet trên mobile, hộp thoại giữa trên desktop */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="max-w-sm" allowBackdropClose>
          <DialogHeader>
            <DialogTitle>Chia sẻ xe này</DialogTitle>
            <p className="text-muted-foreground truncate text-sm">{carName}</p>
          </DialogHeader>
          <DialogBody>
          <div className="grid grid-cols-2 gap-2.5">
            {shareOptions.map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={o.onClick}
                className="border-border hover:border-primary/50 hover:bg-secondary flex flex-col items-center gap-2 rounded-xl border p-3 text-sm font-medium transition"
              >
                {o.icon}
                {o.label}
              </button>
            ))}
          </div>
          </DialogBody>
        </DialogContent>
      </Dialog>

      {/* Lightbox xem toàn bộ ảnh - đưa ra thẳng body để phủ kín mọi thanh cố định */}
      {lightbox !== null && images.length > 0 && createPortal(
        <div
          className="animate-in fade-in pointer-events-auto fixed inset-0 z-[100] flex flex-col bg-black duration-200"
          onClick={closeLightbox}
          style={{
            // Đang kéo thì cả lớp phủ đi theo tay và mờ dần.
            transform: dragY ? `translateY(${dragY}px)` : undefined,
            opacity: dragY ? Math.max(0.25, 1 - Math.abs(dragY) / 500) : undefined,
            transition: dragRef.current ? 'none' : 'transform .25s ease-out, opacity .25s ease-out',
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm font-medium">
              {lightbox + 1} / {images.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
                disabled={zoom <= 1}
                className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                aria-label="Thu nhỏ"
              >
                <ZoomOut className="size-5" />
              </button>
              <span className="w-12 text-center text-sm">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
                disabled={zoom >= 3}
                className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                aria-label="Phóng to"
              >
                <ZoomIn className="size-5" />
              </button>
              <a
                href={images[lightbox]?.url}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
                aria-label="Tải ảnh"
              >
                <Download className="size-5" />
              </a>
              <button
                type="button"
                onClick={closeLightbox}
                className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
                aria-label="Đóng"
              >
                <X className="size-6" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 overflow-hidden">
            {/* Băng ảnh trượt ngang - đổi ảnh là dịch băng, không dựng lại thẻ nên không giật */}
            {/* KHÔNG chặn sự kiện ở băng ảnh: bấm vào khoảng đen quanh ảnh là
                đóng luôn, chỉ riêng tấm ảnh mới chặn. */}
            <div
              className="flex h-full w-full transition-transform duration-500 ease-out"
              style={{ transform: `translateX(-${lightbox * 100}%)` }}
              onTouchStart={(e) => {
                if (zoom > 1) return
                const t = e.touches[0]!
                dragRef.current = { x: t.clientX, y: t.clientY, dy: 0, axis: '' }
              }}
              onTouchMove={(e) => {
                const d = dragRef.current
                if (!d) return
                const t = e.touches[0]!
                const dx = t.clientX - d.x
                const dy = t.clientY - d.y
                // Quyết định hướng một lần: nghiêng dọc mới coi là kéo để đóng.
                if (!d.axis) {
                  if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
                  d.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
                }
                if (d.axis === 'y') { d.dy = dy; setDragY(dy) }
              }}
              onTouchEnd={() => {
                const d = dragRef.current
                dragRef.current = null
                // Kéo đủ xa (>110px) thì đóng, chưa đủ thì trả ảnh về chỗ cũ.
                if (d?.axis === 'y' && Math.abs(d.dy) > 110) closeLightbox()
                else setDragY(0)
              }}
            >
              {images.map((img, i) => (
                <div key={i} className="flex h-full w-full shrink-0 items-center justify-center px-4">
                  <img
                    src={img.url}
                    alt=""
                    loading={i === lightbox ? 'eager' : 'lazy'}
                    decoding="async"
                    onClick={(e) => e.stopPropagation()}
                    style={{ transform: `scale(${i === lightbox ? zoom : 1})` }}
                    className="max-h-full max-w-full object-contain transition-transform duration-200"
                  />
                </div>
              ))}
            </div>
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    goto((lightbox - 1 + images.length) % images.length)
                  }}
                  className="absolute left-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    goto((lightbox + 1) % images.length)
                  }}
                  className="absolute right-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                  aria-label="Ảnh sau"
                >
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div
              className="overflow-x-auto px-4 py-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* w-max + mx-auto: ít ảnh thì căn giữa, nhiều ảnh thì cuộn ngang mà không cắt mất ảnh đầu */}
              <div ref={stripRef} className="mx-auto flex w-max gap-2">
              {images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goto(i)}
                  data-thumb={i}
                  className={cn(
                    'relative aspect-[16/11] h-16 shrink-0 overflow-hidden rounded-lg',
                    i === lightbox ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100',
                  )}
                >
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
              </div>
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  )
}
