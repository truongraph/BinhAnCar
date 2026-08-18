import { ArrowRight, BadgeCheck, Car, ChevronLeft, ChevronRight, Headphones, Key, Wallet } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CarCard } from '@/features/cars/components/car-card'
import { loadAllCars, filterCars, mapListItem, type SearchQuery } from '@/features/cars/data'
import type { CarListItem } from '@/features/cars/types'
import { bootServices, fetchPublishedPosts, type Post } from '@/features/content/api'
import { useSettings } from '@/store/settings'
import { usePageMeta, useJsonLd } from '@/hooks/use-page-meta'
import { useSiteVehicleTypes } from '@/features/catalog/hooks/use-catalog'
import { BrandMarquee } from '@/site/brand-marquee'
import { ArrowButton, FeatureImage, SectionShell } from '@/site/parts'
import { Reveal, RevealGroup } from '@/components/motion'
import { FadeImg } from '@/components/fade-img'
import { prefersReducedMotion } from '@/lib/gsap'
import { cn } from '@/lib/utils'

export function HomePage() {
  const s = useSettings((x) => x.settings)
  /* PHẢI trùng khít với PAGES['/'] trong middleware.ts.
     Máy chủ gắn sẵn tiêu đề nhắm từ khoá vào HTML, nhưng Google có CHẠY JavaScript
     rồi đọc lại - đoạn này ghi đè bằng một câu yếu hơn thì công nhắm từ khoá đổ
     sông đổ biển. Sửa một bên thì phải sửa bên kia. */
  usePageMeta({
    title: 'Cho Thuê Xe Tự Lái TP.HCM Giá Rẻ | Bình An Car',
    description: 'Cho thuê xe tự lái tại TP.HCM: xe đời mới 4-7 chỗ, xe sang, MPV. Thủ tục nhanh gọn, giá minh bạch, giao xe tận nơi, hỗ trợ 24/7. Gọi ngay để nhận báo giá.',
  })
  useJsonLd({
    '@context': 'https://schema.org',
    '@type': 'AutoRental',
    name: s.companyName,
    description: s.tagline,
    ...(s.hotline ? { telephone: s.hotline } : {}),
    ...(s.email ? { email: s.email } : {}),
    ...(s.address ? { address: { '@type': 'PostalAddress', addressLocality: s.address, addressCountry: 'VN' } } : {}),
    ...(s.workingHours ? { openingHours: s.workingHours } : {}),
    ...(s.facebook ? { sameAs: [s.facebook] } : {}),
    areaServed: 'Thành phố Hồ Chí Minh',
    url: window.location.origin,
    image: `${window.location.origin}/banner.png`,
    logo: `${window.location.origin}/logongang.png`,
    priceRange: '₫₫',
  })

  return (
    <div className="bg-white">
      {/* TIÊU ĐỀ CHÍNH (H1) - trang chủ trước đây KHÔNG có thẻ H1 nào, Google không
          biết trang này nói về cái gì nên rất khó lên top theo từ khoá. Phần đầu
          trang là ảnh banner (chữ nằm trong ảnh, máy không đọc được) nên đặt H1
          dạng chỉ-đọc-cho-máy: nội dung đúng y chữ in trên banner, không phải
          nhồi từ khoá giấu mặt. */}
      <h1 className="sr-only">
        Cho thuê xe tự lái tại TP.HCM - {s.companyName}
      </h1>
      {/* banner → 3 dịch vụ → giới thiệu → cam kết → hãng xe → các dòng xe → tin tức */}
      {/* Nền navy đậm ở trên nhạt dần xuống trắng - nối thẳng với dải logo phía
          trên (điện thoại), khung banner nổi lên giữa vùng chuyển sắc này. */}
      {/* Cùng một dải navy đậm → nhạt dần cho cả điện thoại lẫn máy tính. Máy
          tính kéo lên nằm hẳn sau thanh menu (menu lúc này trong suốt, chữ trắng). */}
      {/* Máy tính khung cao gấp đôi điện thoại nên phải giữ mảng navy đặc lâu
          hơn (tới 42%) thì nhìn mới đậm tương đương, rồi mới nhạt dần. */}
      {/* Dải phải tan hết TRƯỚC mép dưới (85%) rồi để trắng trơn nốt phần còn
          lại - kết thúc đúng ở mép thì còn sót chút sắc độ, nhìn thành một
          đường kẻ ngăn với khối bên dưới. */}
      <div className="bg-[linear-gradient(180deg,#01152F_0%,rgba(1,21,47,0.55)_34%,rgba(1,21,47,0.12)_62%,rgba(1,21,47,0)_85%)] lg:-mt-[calc(4.25rem+1px)] lg:bg-[linear-gradient(180deg,#01152F_0%,#01152F_42%,rgba(1,21,47,0.6)_64%,rgba(1,21,47,0.16)_82%,rgba(1,21,47,0)_94%)] lg:pt-[calc(4.25rem+1px)]">
        <Hero />
      </div>
      <ValueSection />
      <ServiceStrip />
    
      {/* Gộp xe 4 và 5 chỗ; bốc ngẫu nhiên, xe đắt tiền hiếm khi xuất hiện.
          Chặn trần dưới mốc xe sang (1.700.000) để không lấn sang khối "Dòng xe sang". */}
      <CarBlock
        eyebrow="Xe cá nhân"
        title="Dòng xe 4-5 chỗ"
        to="/search?seats=4,5&maxPrice=1699999"
        linkText="Xem tất cả"
        query={{ seats: '4,5', maxPrice: '1699999' }}
        pick="cheapFirst"
        tone="muted"
        limit={8}
      />
        <AboutSection />
      <SevenSeatBlock />
      
      <Brands />
      <MpvSlidingDoor />
      {/* Xe sang = giá thuê từ 1.700.000đ/ngày trở lên; xe 4 chỗ lên trước,
          trong mỗi nhóm thì xe đắt nhất đứng đầu. Xe chưa có giá xếp xuống cuối. */}
      <CarBlock
        eyebrow="Hạng sang"
        title="Dòng xe sang"
        to="/search?minPrice=1700000"
        linkText="Xem tất cả"
        query={{ minPrice: '1700000' }}
        pick="expensive"
        preferSeats={4}
        noPrice="last"
        /* Hai hàng: kho đang có 8 xe từ 1,7tr trở lên, để 4 ô thì mấy xe báo giá
           "Liên hệ" bị đẩy khỏi khối luôn chứ không phải xuống cuối. */
        limit={8}
      />
      <NewsSection />
    </div>
  )
}

/* ------------------------------- BANNER ------------------------------- */
/**
 * Carousel banner (chỉ ảnh, không chữ), rộng bằng menu (dùng `container` như site-header).
 * Ảnh lấy từ Admin → Cấu hình website → Trang chủ - Banner. Tự chạy 6s, bấm được qua/lại.
 */
const HERO_INTERVAL = 6000

function Hero() {
  const s = useSettings((x) => x.settings)
  const settingsLoaded = useSettings((x) => x.loaded)
  /* CHỈ dùng ảnh đã tải lên ở Admin → Cấu hình website → Trang chủ - Banner.
     Cố ý KHÔNG rơi về /banner.png mặc định: lúc mới mở trang, cấu hình chưa về
     kịp nên ảnh mặc định sẽ chớp lên một nhịp rồi mới đổi sang ảnh thật. */
  const slides = (s.heroSlides?.length ? s.heroSlides : s.heroImage ? [s.heroImage] : []).filter(Boolean)
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const total = slides.length
  const wrapRef = useRef<HTMLDivElement>(null)

  // Ảnh bị xoá bớt ở Admin → kéo chỉ số về trong phạm vi hợp lệ.
  useEffect(() => { setI((prev) => (prev >= total ? 0 : prev)) }, [total])

  useEffect(() => {
    if (total <= 1 || paused) return
    const t = setInterval(() => setI((prev) => (prev + 1) % total), HERO_INTERVAL)
    return () => clearInterval(t)
  }, [total, paused])

  /* Banner mờ dần vào bằng CSS thuần (xem lớp .fade-up trong index.css).
     Trước đây dùng GSAP, nghĩa là phải tải xong thư viện hoạt ảnh 33KB rồi mới
     vẽ được banner - thứ nằm ngay đầu trang và là ảnh lớn nhất. */
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el || prefersReducedMotion()) return
    el.classList.add('fade-up')
    return () => el.classList.remove('fade-up')
  }, [])

  const go = (next: number) => setI((next + total) % total)

  /* VUỐT ĐỔI ẢNH TRÊN ĐIỆN THOẠI.
     Bản trước chỉ có nút qua/lại (đã ẩn ở khổ nhỏ) nên trên điện thoại banner
     chỉ tự chạy, vuốt không ăn. Ở đây bắt sự kiện chạm ở tầng DOM:
     - Nghiêng NGANG  → chặn cuộn trang, thả tay thì đổi ảnh.
     - Nghiêng DỌC    → để nguyên cho trang cuộn như thường. */
  useEffect(() => {
    const el = wrapRef.current
    if (!el || total <= 1) return

    let sx = 0, sy = 0, dx = 0
    let axis: '' | 'x' | 'y' = ''

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0]
      sx = t.clientX; sy = t.clientY; dx = 0; axis = ''
      setPaused(true)
    }
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0]
      dx = t.clientX - sx
      const dy = t.clientY - sy
      if (!axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }
      if (axis === 'x') e.preventDefault()
    }
    const onEnd = () => {
      // Vuốt đủ mạnh (>48px) mới coi là muốn đổi ảnh.
      if (axis === 'x' && Math.abs(dx) > 48) setI((prev) => (prev + (dx < 0 ? 1 : -1) + total) % total)
      setPaused(false)
    }

    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    el.addEventListener('touchend', onEnd, { passive: true })
    el.addEventListener('touchcancel', onEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEnd)
      el.removeEventListener('touchcancel', onEnd)
    }
  }, [total])

  // Banner luôn có lề hai bên, bo góc và viền mảnh - kể cả trên điện thoại.
  const wrap = 'container pb-3 pt-3'
  const frame = 'border-border bg-secondary relative overflow-hidden rounded-2xl border shadow-[0_10px_30px_-22px_rgba(2,13,29,0.5)]'

  // Cấu hình chưa về: giữ đúng chỗ bằng khung chờ, đỡ giật bố cục.
  if (!settingsLoaded) {
    return (
      <div className={wrap}>
        <div className={cn(frame, 'aspect-[21/9] animate-pulse')} />
      </div>
    )
  }
  // Admin chưa tải ảnh banner nào → không hiện gì cả.
  if (!total) return null

  return (
    <div className={wrap}>
      <div
        ref={wrapRef}
        // Nền xám nhạt (không phải navy đặc) để lúc chờ tải trông như khung ảnh
        // đang nạp, chứ không phải một mảng tối bự chình ình.
        className={cn('group', frame)}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="relative aspect-[21/9]">
          {slides.map((src, idx) => (
            <div
              key={`${src}-${idx}`}
              className={cn(
                'absolute inset-0 transition-opacity duration-700',
                idx === i ? 'opacity-100' : 'opacity-0',
              )}
            >
              {/* Ảnh đầu tiên là thứ khách thấy ngay → tải sớm, ưu tiên cao.
                  Mô tả ảnh: đây là ảnh TO NHẤT trang chủ, để trống thì Google
                  Hình ảnh không hiểu nó chụp gì. */}
              <FadeImg
                src={src}
                alt={`Cho thuê xe tự lái tại TP.HCM - ${s.companyName}${total > 1 ? ` (ảnh ${idx + 1})` : ''}`}
                className="size-full object-cover"
                priority={idx === 0}
              />
            </div>
          ))}
        </div>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(i - 1)}
              aria-label="Banner trước"
              // Điện thoại: ẩn hẳn hai nút này - vuốt là chuyển được rồi, để nút
              // thì che mất ảnh.
              className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-black/55 sm:grid md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(i + 1)}
              aria-label="Banner sau"
              className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white backdrop-blur transition hover:bg-black/55 sm:grid md:opacity-0 md:group-hover:opacity-100"
            >
              <ChevronRight className="size-5" />
            </button>
            <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-1.5">
              {slides.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setI(idx)}
                  aria-label={`Banner ${idx + 1}`}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300',
                    idx === i ? 'w-7 bg-white' : 'w-1.5 bg-white/55 hover:bg-white',
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}


/* --------------------------- 3 DỊCH VỤ ---------------------------- */
/**
 * Dải 3 ảnh dịch vụ ngay dưới banner - bấm vào ảnh là sang thẳng trang
 * dịch vụ đó. Lấy 3 dịch vụ đầu trong Admin → Dịch vụ (theo thứ tự sắp xếp).
 */
function ServiceStrip() {
  // Máy chủ nhúng sẵn 3 dịch vụ vào HTML → vẽ được ngay từ khung hình đầu.
  const [list, setList] = useState<Post[]>(() => bootServices() ?? [])
  useEffect(() => {
    let alive = true
    fetchPublishedPosts('service').then((all) => { if (alive) setList(all.slice(0, 3)) }).catch(() => {})
    return () => { alive = false }
  }, [])

  if (!list.length) return null

  return (
    <div className="container py-6 md:pb-8 md:pt-8">
      {/* Điện thoại: có tiêu đề khối cho rõ đây là dịch vụ gì */}
      <h2 className="mb-3 text-[1.05rem] font-extrabold uppercase sm:hidden">Dịch vụ tại Bình An Car</h2>
      {/* Điện thoại: xem một ảnh rồi trượt sang ảnh kế (ảnh nhỏ hơn để thấy được
          ảnh kế bên). Máy tính: 3 ảnh một hàng. */}
      <RevealGroup className={cn(RAIL, 'grid gap-4 max-sm:gap-3 sm:grid-cols-3')}>
        {list.map((p) => (
          <Link
            key={p.id}
            to={`/dich-vu/${p.slug}`}
            title={p.title}
            className={cn(
              RAIL_ITEM,
              'group border-border bg-muted block overflow-hidden rounded-2xl border transition hover:shadow-[0_18px_40px_-28px_rgba(0,17,73,0.45)]',
              'max-sm:w-[70%]', // ảnh nhỏ lại, hé thấy ảnh kế bên
            )}
          >
            <div className="relative h-full">
              {p.coverUrl ? (
                // Nằm ngay dưới banner nên tải ngay, không chờ cuộn tới.
                <FadeImg src={p.coverUrl} alt={p.title} priority className="size-full object-cover transition duration-500 group-hover:scale-[1.04]" />
              ) : (
                <div className="from-secondary to-card text-primary/25 grid size-full place-items-center bg-gradient-to-br">
                  <Car className="size-9" />
                </div>
              )}
              {/* Cố ý KHÔNG có chữ đè lên: ảnh dịch vụ đã có tiêu đề in sẵn trong ảnh */}
            </div>
          </Link>
        ))}
      </RevealGroup>
    </div>
  )
}

/* ------------------------- CAM KẾT DỊCH VỤ ------------------------- */
const VALUE_ICONS = [Car, Wallet, Headphones, Key]

/** Một tông duy nhất: navy thương hiệu pha rất nhạt cho nền, đậm hơn cho icon. */
const VALUE_CARD = 'bg-[#01152F]/[0.045]'
const VALUE_ICON = 'bg-[#01152F]/10 text-[#01152F]'

/**
 * Điện thoại: một hàng kéo ngang, mỗi lần thấy gần trọn một thẻ rồi trượt sang
 * thẻ kế. Máy tính: vẫn là lưới bình thường.
 * `-mx-4 … px-4` để dải trượt chạm sát hai mép màn hình nhưng thẻ vẫn thẳng lề.
 */
const RAIL = 'no-scrollbar max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:overflow-x-auto max-sm:px-4'
const RAIL_ITEM = 'max-sm:w-[86%] max-sm:shrink-0 max-sm:snap-center'

/**
 * Dải cam kết ngay dưới banner - KHÔNG tiêu đề khối, vào thẳng 4 cam kết.
 * Bốn ô chia đều trong một khung, ngăn nhau bằng đường kẻ mảnh: gọn, cân,
 * đọc lướt là hiểu ngay công ty cam kết gì.
 */
function ValueSection() {
  const s = useSettings((x) => x.settings)
  if (!s.homeValues.length) return null

  const items = s.homeValues

  return (
    <section className="bg-white">
      <div className="container pt-4 md:pt-4">
        {/* Mỗi cam kết một khung riêng. Điện thoại: kéo ngang từng thẻ, hết
            danh sách là dừng (không chạy vòng vô tận nữa). */}
        <div className={cn(RAIL, 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4')}>
          {items.map((v, i) => {
            const Icon = VALUE_ICONS[i % VALUE_ICONS.length]
            return (
              <div
                key={i}
                className={cn(
                  // Nền navy pha rất nhạt, không viền - mềm mắt hơn thẻ trắng viền xám.
                  'group flex items-center gap-3.5 rounded-2xl p-5 max-sm:gap-3 max-sm:p-3',
                  VALUE_CARD,
                  RAIL_ITEM,
                )}
              >
                <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl transition-transform duration-300 group-hover:scale-105 max-sm:size-10', VALUE_ICON)}>
                  <Icon className="size-6 max-sm:size-5" />
                </span>
                <span className="min-w-0">
                  <span className="text-foreground block text-base font-extrabold leading-snug max-sm:text-base">{v.title}</span>
                  <span className="text-foreground block text-[13px] leading-relaxed max-sm:text-xs">{v.desc}</span>
                </span>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* --------------------------- GIỚI THIỆU --------------------------- */
const ABOUT_POINTS = [
  'Xe đời mới, bảo dưỡng định kỳ',
  'Thủ tục gọn, ký hợp đồng rõ ràng',
  'Giao xe tận nhà, sân bay, khách sạn',
  'Hỗ trợ suốt hành trình 24/7',
]

function AboutSection() {
  const s = useSettings((x) => x.settings)
  const about = s.homeAbout
  if (!about.title.trim() && !about.body.trim()) return null
  const paragraphs = about.body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)

  return (
    // Nền navy sâu #01152F: khối giới thiệu nổi hẳn giữa các khối nền sáng.
    <section className="relative overflow-hidden bg-[#01152F] text-white">
      {/* Hai vệt sáng mờ trang trí - chỉ nằm trong khung, không đội bố cục */}
      <span aria-hidden className="pointer-events-none absolute -left-24 top-0 size-80 rounded-full bg-[#C49D47]/10 blur-[100px]" />
      <span aria-hidden className="pointer-events-none absolute -right-24 bottom-0 size-96 rounded-full bg-white/[0.06] blur-[110px]" />

      <div className="container relative py-12 md:py-16">
        <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
          <Reveal>
            <div className="relative">
              {/* Viền nhấn vàng lệch phía sau ảnh - tạo chiều sâu trên nền tối */}
              <span aria-hidden className="pointer-events-none absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border border-[#fff]/70" />
              <div className="relative aspect-[15/10] overflow-hidden rounded-2xl border border-white/15 bg-white/5">
                {about.image ? (
                  <FadeImg src={about.image} alt={about.title} className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center text-white/25"><Car className="size-12" /></div>
                )}
              </div>
            </div>
          </Reveal>

          <div>
            <Reveal>
              <span className="text-[11px] font-bold uppercase text-[#C49D47]">
                {about.eyebrow || 'Giới thiệu'}
              </span>
              <h2 className="mt-1 text-[1.625rem] font-extrabold leading-[1.2] md:text-[2.125rem]">{about.title}</h2>
              <span className="mt-4 block h-1 w-14 rounded-full bg-[#C49D47]" />
            </Reveal>

            <RevealGroup className="mt-4 space-y-3 text-[15px] leading-relaxed text-white/70">
              {paragraphs.map((p, i) => <p key={i}>{p}</p>)}
            </RevealGroup>

            {/* Bốn cam kết: thẻ kính mờ trên nền tối */}
            <RevealGroup className="mt-5 grid gap-3 sm:grid-cols-2">
              {ABOUT_POINTS.map((t) => (
                <div key={t} className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.06] p-3.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#C49D47]/20 text-[#C49D47]">
                    <BadgeCheck className="size-4" />
                  </span>
                  <span className="text-[13px] font-semibold leading-snug text-white/90">{t}</span>
                </div>
              ))}
            </RevealGroup>
          </div>
        </div>
      </div>
    </section>
  )
}

/* --------------------- KHO XE THEO DÒNG XE --------------------- */
/**
 * Cách chọn xe hiển thị trong một khối:
 * - `newest`   : xe mới nhất (mặc định)
 * - `random`   : bốc ngẫu nhiên đều tay
 * - `cheapFirst`: bốc ngẫu nhiên nhưng xe càng đắt tỉ lệ xuất hiện càng thấp
 * - `expensive`: xe giá cao nhất lên đầu
 */
type Pick = 'newest' | 'random' | 'cheapFirst' | 'expensive'

/* =====================================================================
   BỐC XE NGẪU NHIÊN NHƯNG CỐ ĐỊNH TRONG NGÀY
   ---------------------------------------------------------------------
   Trước đây mỗi lần mở trang là xáo lại từ đầu: khách bấm vào một xe, bấm quay
   lại thì khối xe đã đổi hết, không tìm lại được chiếc vừa xem. Nay lấy NGÀY
   làm hạt giống nên suốt cả ngày ai vào cũng thấy đúng một thứ tự, qua ngày mới
   đổi - kho xe vẫn luân phiên mà không rối mắt người đang xem.

   Ngày tính theo giờ Việt Nam, không theo giờ máy khách: để khách ở đâu cũng
   thấy chung một "danh sách hôm nay", và mốc đổi rơi vào 0h ở Việt Nam.
   ===================================================================== */
function dayKey(): string {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

/** Bộ sinh số giả ngẫu nhiên có hạt giống (mulberry32) - cùng hạt thì cùng dãy số. */
function seededRandom(seedText: string): () => number {
  // Băm FNV-1a: đổi chuỗi thành một số 32 bit.
  let h = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let a = h >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Xáo trộn có trọng số: xe giá cao thì trọng số nhỏ nên ít khi được bốc. */
function weightedShuffle<T>(items: T[], weight: (x: T) => number, rand: () => number): T[] {
  // Mẹo "exponential sort": khoá = -ln(U)/w, khoá nhỏ đứng trước.
  return items
    .map((x) => ({ x, k: -Math.log(rand() || 1e-9) / Math.max(weight(x), 1e-9) }))
    .sort((a, b) => a.k - b.k)
    .map((e) => e.x)
}

/**
 * Xe thật khớp một bộ lọc bất kỳ (số chỗ, loại xe, khoảng giá…).
 * `preferSeats`: đẩy xe đúng số chỗ đó lên trước, phần còn lại giữ nguyên thứ tự.
 */
function useCategoryCars(
  query: SearchQuery,
  limit = 4,
  pick: Pick = 'newest',
  preferSeats?: number,
  excludeTypeId?: string,
  /** 'exclude' = bỏ hẳn xe chưa đặt giá; 'last' = vẫn hiện nhưng xếp xuống cuối. */
  noPrice: 'exclude' | 'last' = 'exclude',
): CarListItem[] {
  const [cars, setCars] = useState<CarListItem[]>([])
  // Khoá theo nội dung bộ lọc để không nạp lại mỗi lần render.
  const key = JSON.stringify(query)
  useEffect(() => {
    let alive = true
    loadAllCars()
      .then((all) => {
        if (!alive) return
        // Bỏ hẳn một loại xe (dùng cho khối 7 chỗ: không lấy MPV gầm thấp).
        const base = excludeTypeId ? all.filter((c) => c.vehicle_type_id !== excludeTypeId) : all
        // Xe chưa đặt giá ("Liên hệ") tách riêng: bộ lọc coi giá là 0 nên nếu để
        // lẫn sẽ rơi nhầm vào các khối giá thấp.
        const hasPrice = (c: (typeof base)[number]) => (c.daily_price ?? 0) > 0
        const raw = base.filter(hasPrice)

        let list = filterCars(raw, {
          ...(JSON.parse(key) as SearchQuery),
          sort: pick === 'expensive' ? 'price_desc' : 'newest',
        }).map(mapListItem)

        /* Hạt giống gồm NGÀY + bộ lọc của khối: cùng ngày thì thứ tự y nguyên,
           nhưng mỗi khối vẫn bốc ra một danh sách khác nhau. */
        const rand = seededRandom(`${dayKey()}|${key}`)
        if (pick === 'random') list = weightedShuffle(list, () => 1, rand)
        // Giá càng cao trọng số càng nhỏ → xe đắt hiếm khi lọt vào khối.
        else if (pick === 'cheapFirst') list = weightedShuffle(list, (c) => 1 / Math.max(c.dailyPrice ?? 1, 1), rand)

        // Ưu tiên số chỗ: tách hai nhóm rồi nối lại, thứ tự trong nhóm không đổi.
        if (preferSeats != null) {
          list = [...list.filter((c) => c.seats === preferSeats), ...list.filter((c) => c.seats !== preferSeats)]
        }

        /* Xe chưa đặt giá ("Liên hệ") vẫn được hiện nhưng xuống CUỐI khối: khách
           lướt qua thấy giá trước, xe phải hỏi giá để sau cùng.

           Phải CHỪA SẴN chỗ cho chúng chứ không chỉ nối vào đuôi rồi cắt: khối
           xe sang có 8 ô mà kho đang có đúng 8 xe đã báo giá, nối vào đuôi thì
           cắt xong chẳng còn chiếc "Liên hệ" nào - thành ra biến mất chứ không
           phải xếp cuối. */
        if (noPrice === 'last') {
          const tail = base.filter((c) => !hasPrice(c)).map(mapListItem)
          if (tail.length) list = [...list.slice(0, Math.max(1, limit - tail.length)), ...tail]
        }

        setCars(list.slice(0, limit))
      })
      .catch(() => alive && setCars([]))
    return () => { alive = false }
  }, [key, limit, pick, preferSeats, excludeTypeId, noPrice])
  return cars
}


/** Ba tông nền dùng chung cho các khối trang chủ. */
type Tone = 'white' | 'muted' | 'dark'

/** Đầu khối gọn dùng chung: nhãn + tiêu đề + gạch vàng, kèm link bên phải. */
function BlockHead({
  eyebrow, title, to, linkText, tone = 'white',
}: { eyebrow: string; title: string; to: string; linkText: string; tone?: Tone }) {
  const dark = tone === 'dark'
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <Reveal>
        <span className={cn('text-[14px] font-bold max-sm:text-[14px]', dark ? 'text-[#C49D47]' : 'text-primary')}>{eyebrow}</span>
        {/* Điện thoại: tiêu đề nhỏ lại cho khỏi rớt 3 dòng, gạch nhấn cũng ngắn hơn */}
        <h2 className="mt-1 text-[1.625rem] font-extrabold uppercase leading-[1.2] max-sm:text-[1.12rem] md:text-[2.125rem]">{title}</h2>
        <span className={cn('mt-2 block h-1 w-14 rounded-full max-sm:h-[3px] max-sm:w-10', dark ? 'bg-[#C49D47]' : 'bg-gold')} />
      </Reveal>
      <Reveal delay={0.08}>
        <Link
          to={to}
          /* Chữ trên nút phải ngắn cho vừa chỗ, nhưng "Xem tất cả" thì không nói
             được là dẫn đi đâu - cả người đọc màn hình lẫn Google đều chịu. Ghi
             tên đầy đủ vào nhãn để máy đọc đúng: "Xem tất cả dòng xe 4-5 chỗ". */
          aria-label={`${linkText} ${title.toLowerCase()}`}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition max-sm:px-3 max-sm:py-1.5 max-sm:text-xs',
            dark
              ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              : 'border-border hover:border-primary/50 hover:text-primary bg-white',
          )}
        >
          {linkText} <ArrowRight className="size-4" />
        </Link>
      </Reveal>
    </div>
  )
}

/* ------------------------- CÁC DÒNG XE ------------------------- */
/** Một khối xe: đầu khối + 4 xe (một hàng ở máy tính). */
function CarBlock({
  eyebrow, title, to, linkText, query, tone = 'white', pick = 'newest', limit = 4,
  preferSeats, excludeTypeId, noPrice = 'exclude',
}: {
  eyebrow: string
  title: string
  to: string
  linkText: string
  query: SearchQuery
  tone?: Tone
  pick?: Pick
  /** Số xe hiển thị - 4 là một hàng, 8 là hai hàng ở máy tính. */
  limit?: number
  /** Đẩy xe có đúng số chỗ này lên trước. */
  preferSeats?: number
  /** Bỏ hẳn một loại xe khỏi khối (tránh trùng với khối khác). */
  excludeTypeId?: string
  /** Xe chưa đặt giá ("Liên hệ"): bỏ hẳn, hay vẫn hiện nhưng xếp xuống cuối. */
  noPrice?: 'exclude' | 'last'
}) {
  const cars = useCategoryCars(query, limit, pick, preferSeats, excludeTypeId, noPrice)
  if (!cars.length) return null
  return (
    <section
      className={cn(
        'relative overflow-hidden',
        tone === 'white' && 'bg-white',
        tone === 'muted' && 'bg-gray-200/40',
        tone === 'dark' && 'bg-[#01152F] text-white',
      )}
    >
      {tone === 'dark' && (
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-[#C49D47]/10 blur-[110px]" />
      )}
      <div className="container relative py-10 md:py-12">
        <BlockHead eyebrow={eyebrow} title={title} to={to} linkText={linkText} tone={tone} />
        <RevealGroup className={cn(RAIL, 'mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4')}>
          {cars.map((c) => (
            // singlePhoto: thẻ chỉ một ảnh nên vuốt ngang là trượt cả dải,
            // không bị kẹt lại để lật ảnh trong từng thẻ.
            <div key={c.id} className={RAIL_ITEM}>
              <CarCard car={c} singlePhoto />
            </div>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}

/**
 * Mã LOẠI XE "7 chỗ (MPV Gầm thấp)" trong Admin → Loại xe.
 * Tra theo TÊN (đã bỏ dấu) chứ không ghi cứng mã, đổi tên loại xe vẫn chạy đúng.
 * Dùng chung: khối MPV lấy đúng loại này, còn khối 7 chỗ thì loại nó ra.
 */
function useMpvTypeId(): string {
  const { data: types = [] } = useSiteVehicleTypes()
  const plain = (v?: string | null) => (v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const byName = (list: typeof types) =>
    list.find((t) => plain(t.name).includes('mpv') && plain(t.name).includes('gam thap'))
  // Ưu tiên loại đang có xe; nếu số đếm chưa kịp về thì vẫn tra theo tên.
  return (byName(types.filter((t) => (t.carCount ?? 0) > 0)) ?? byName(types))?.id ?? ''
}

/** Khối MPV gầm thấp - đứng riêng nên khối 7 chỗ phía trên không lặp lại xe này. */
function MpvSlidingDoor() {
  const typeId = useMpvTypeId()
  if (!typeId) return null
  return (
    <CarBlock
      eyebrow="Rộng rãi tiện lợi"
      title="Dòng MPV sang trọng"
      to={`/search?vehicleTypeId=${typeId}`}
      linkText="Xem tất cả"
      query={{ vehicleTypeId: typeId }}
      pick="random"
      tone="dark"
    />
  )
}

/** Khối 7 chỗ - CỐ Ý bỏ xe MPV gầm thấp vì đã có khối riêng bên dưới. */
function SevenSeatBlock() {
  const mpvId = useMpvTypeId()
  return (
    <CarBlock
      eyebrow="Xe gia đình"
      title="Dòng xe 7 chỗ"
      to="/search?seats=7"
      tone="muted"
      linkText="Xem tất cả"
      query={{ seats: '7' }}
      pick="random"
      limit={8}
      excludeTypeId={mpvId}
    />
  )
}

/* ------------------------------ TIN TỨC ------------------------------ */
/** 4 bài mới nhất - thay cho khối "Vì sao chọn chúng tôi" và "Liên hệ". */
function NewsSection() {
  const [list, setList] = useState<Post[]>([])
  useEffect(() => {
    let alive = true
    fetchPublishedPosts('news').then((all) => { if (alive) setList(all.slice(0, 4)) }).catch(() => {})
    return () => { alive = false }
  }, [])

  if (!list.length) return null

  const fmt = (iso?: string | null) => {
    if (!iso) return ''
    const d = new Date(iso)
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
  }

  return (
    <section className="bg-muted/40">
      <div className="container py-10 md:py-12">
        <BlockHead eyebrow="Tin tức" title="Kinh nghiệm & ưu đãi mới nhất" to="/tin-tuc" linkText="Xem tất cả" />

        <RevealGroup className={cn(RAIL, 'mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4')}>
          {list.map((p) => (
            <article key={p.id} className={cn(RAIL_ITEM, 'border-border bg-card group overflow-hidden rounded-2xl border transition hover:shadow-md')}>
              <Link to={`/tin-tuc/${p.slug}`} className="flex h-full flex-col">
                <div className="bg-muted aspect-[16/10] overflow-hidden">
                  {p.coverUrl
                    ? <FadeImg src={p.coverUrl} alt={p.title} className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                    : <div className="text-muted-foreground/30 grid size-full place-items-center"><Car className="size-8" /></div>}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  {p.publishedAt && <span className="text-muted-foreground text-xs">{fmt(p.publishedAt)}</span>}
                  <h3 className="group-hover:text-primary mt-1.5 line-clamp-1 text-[15px] font-extrabold leading-snug transition-colors">{p.title}</h3>
                  {p.excerpt && <p className="text-muted-foreground mt-2 line-clamp-2 text-[13px] leading-relaxed">{p.excerpt}</p>}
                </div>
              </Link>
            </article>
          ))}
        </RevealGroup>
      </div>
    </section>
  )
}

/* ------------------------------ HÃNG XE ------------------------------ */
/** Dải logo tự chạy (hover thì chậm lại) - nằm GỌN TRONG container, không tràn hết bề ngang. */
function Brands() {
  return (
    <section className="bg-white">
      <div className="container py-10 md:py-12 max-sm:pb-0">
        {/* Đầu khối: chữ bên trái - link "xem tất cả" bên phải, cùng một hàng */}
        <BlockHead eyebrow="Thương hiệu" title="hãng xe đang có tại bình an car" to="/search" linkText="Xem toàn bộ" />

        {/* Băng logo: nền xám nhạt, không viền cứng - logo nổi hơn, nhìn nhẹ mắt.
            Điện thoại: tràn sát hai mép, bỏ bo góc để lọt được nhiều logo hơn. */}
        {/* mx-[calc((100%-100vw)/2)]: tràn ĐÚNG bằng bề ngang màn hình dù đệm
            của container là bao nhiêu - dùng số âm cố định sẽ dư ra vài px và
            sinh thanh cuộn ngang cho cả trang. */}
        <div className="bg-secondary/50 mt-7 overflow-hidden rounded-3xl py-6 max-sm:mx-[calc((100%-100vw)/2)] max-sm:mt-5 max-sm:w-screen max-sm:rounded-none max-sm:py-4">
          <BrandMarquee />
        </div>
      </div>
    </section>
  )
}
