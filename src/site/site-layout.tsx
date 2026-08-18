import { ArrowUp, Clock, Facebook, Mail, MapPin, Phone, Share2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Suspense, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { SiteHeader } from './site-header'
import { MobileBottomNav } from './mobile-nav'
import { ChangePasswordDialog } from '@/site/account/change-password-dialog'
import { scrollTopInstant } from '@/lib/smooth-scroll'
import { ErrorBoundary } from '@/components/error-boundary'
import { LogoLoader } from '@/components/logo-loader'
import { AppInstallOnScan, PwaInstallButton } from '@/site/pwa-install'
import { useSettings } from '@/store/settings'
import { isRootMobilePage, useMobileBarStore } from '@/site/mobile-bar'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { cn } from '@/lib/utils'

/**
 * Chỗ đứng của các nút nổi trên ĐIỆN THOẠI.
 * Đo theo chiều cao THẬT của thanh menu đáy (biến --mnav do chính thanh đó ghi
 * ra), thay vì một con số cứng: trình duyệt di động lúc ẩn lúc hiện thanh địa
 * chỉ, cộng thêm vùng an toàn của máy, nên số cứng sẽ khi hụt khi thừa - nút bị
 * thanh menu che mất hoặc lửng lơ giữa màn hình.
 * Trang chi tiết xe có thêm thanh giá dính đáy nên nút phải nhích cao hơn nữa.
 */
function useFloatBottom(): CSSProperties {
  const { pathname } = useLocation()
  const onCarDetail = /^\/cars\//.test(pathname)
  const gap = onCarDetail ? '4.75rem' : '0.75rem'
  return { '--fb': `calc(var(--mnav, 4.25rem) + ${gap})` } as CSSProperties
}

/** Nút cuộn lên đầu trang - hiện khi cuộn xuống, nằm góc phải. */
function BackToTop() {
  const bottom = useFloatBottom()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Lên đầu trang"
      style={bottom}
      className={cn(
        'fixed bottom-[var(--fb)] right-4 z-40 grid size-12 place-items-center rounded-full border border-border bg-white text-primary shadow-lg transition-all duration-300 hover:bg-primary hover:text-white md:bottom-[5.75rem] md:right-5',
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
      )}
    >
      <ArrowUp className="size-5" />
    </button>
  )
}

/**
 * Cụm liên hệ nổi góc trái (chỉ máy tính).
 * Mỗi nút là một viên thuốc: bình thường chỉ thấy biểu tượng, rê chuột thì
 * nhãn trượt ra - gọn mắt mà vẫn nói rõ bấm vào sẽ làm gì.
 */
function FloatButtons() {
  const s = useSettings((x) => x.settings)

  // Nút tròn đều tăm tắp; nhãn chỉ hiện dạng chú thích nhỏ khi rê chuột nên
  // lúc bình thường cụm nút trông gọn, không bị "quả trứng" trắng lệch lạc.
  // KHÔNG dời chỗ nút khi rê chuột: nút nhích lên sẽ chạy khỏi con trỏ rồi
  // chạy lại → chú thích chớp tắt liên tục. Chỉ đổi bóng, nút đứng yên.
  const btn = 'group/f relative grid size-11 place-items-center rounded-full bg-white shadow-[0_8px_22px_-8px_rgba(2,17,50,0.4)] ring-1 ring-black/5 transition-shadow duration-200 hover:shadow-[0_12px_26px_-8px_rgba(2,17,50,0.55)]'
  const tip = 'bg-primary pointer-events-none absolute left-[calc(100%+0.55rem)] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/f:opacity-100'

  return (
    // Điện thoại đã có Facebook/Zalo trên thanh đầu trang nên cụm này chỉ hiện ở máy tính.
    <div className="fixed bottom-24 left-6 z-40 hidden flex-col gap-3 md:flex">
      {s.zalo && (
        <a href={zaloLink(s.zalo)} target="_blank" rel="noreferrer" aria-label="Chat Zalo" className={btn}>
          <span className="ring-border grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1">
            {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
          </span>
          <span className={tip}>Chat Zalo</span>
        </a>
      )}
      {s.facebook && (
        <a href={s.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className={btn}>
          <span className={cn('grid size-9 shrink-0 place-items-center overflow-hidden rounded-full text-white', !s.facebookIcon && 'bg-[#1877F2]')}>
            {s.facebookIcon ? <img src={s.facebookIcon} alt="" className="size-full object-cover" /> : <Facebook className="size-5 fill-current" />}
          </span>
          <span className={tip}>Facebook</span>
        </a>
      )}
      {s.hotline && (
        <a href={`tel:${s.hotline.replace(/\s/g, '')}`} aria-label="Gọi hotline" className={btn}>
          <span className="bg-primary grid size-9 shrink-0 place-items-center rounded-full text-white">
            <Phone className="size-4" />
          </span>
          <span className={tip}>{s.hotline}</span>
        </a>
      )}
    </div>
  )
}

/**
 * Nút GỌI nổi cho điện thoại - góc trái dưới, ngang tầm nút lên đầu trang.
 * Thanh đầu trang trên điện thoại đã bỏ số hotline cho đỡ chật, nên vẫn cần
 * một chỗ bấm gọi luôn nhìn thấy được.
 */
function MobileCallButton() {
  const s = useSettings((x) => x.settings)
  const bottom = useFloatBottom()
  const { pathname } = useLocation()
  // Trang chi tiết xe đã có nút "Gọi" trong thanh giá dính đáy → không hiện nữa
  // cho khỏi đè lên nội dung.
  if (!s.hotline || /^\/cars\//.test(pathname)) return null
  return (
    <a
      href={`tel:${s.hotline.replace(/\s/g, '')}`}
      aria-label="Gọi hotline"
      style={bottom}
      className="bg-primary fixed bottom-[var(--fb)] left-4 z-40 grid size-12 place-items-center rounded-full text-white shadow-[0_10px_26px_-10px_rgba(2,17,50,0.7)] md:hidden"
    >
      <Phone className="size-5" />
    </a>
  )
}

/**
 * Dải "Cần tư vấn thêm?" nằm ngay trên chân trang, hiện ở MỌI trang trừ
 * trang Liên hệ (ở đó đã có đủ thông tin nên nhắc lại là thừa).
 */
function ContactStrip() {
  const s = useSettings((x) => x.settings)
  const { pathname } = useLocation()
  if (pathname === '/lien-he') return null

  return (
    <section className="border-border border-t bg-white">
      {/* Điện thoại: xếp dọc cho chữ khỏi bị bóp thành từng ký tự.
          Từ md trở lên mới cho chữ và nút nằm ngang hàng. */}
      <div className="container flex flex-col gap-4 py-6 md:flex-row md:flex-wrap md:items-center md:gap-x-6">
        <div className="min-w-0 md:flex-1">
          <h2 className="text-[1.15rem] font-extrabold leading-tight">Cần tư vấn thêm?</h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Gọi hotline hoặc nhắn Zalo - {s.companyName} tư vấn và báo giá theo đúng nhu cầu của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {s.hotline && (
            <a
              href={`tel:${s.hotline.replace(/\s/g, '')}`}
              className="from-primary inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-br from-20% via-[#0A3A8F] to-[#1257C8] px-4 text-sm font-bold text-white shadow-sm transition hover:brightness-110"
            >
              <Phone className="size-4 shrink-0" /> {s.hotline}
            </a>
          )}
          {s.zalo && (
            <a
              href={zaloLink(s.zalo)}
              target="_blank"
              rel="noreferrer"
              className="border-border hover:border-primary/50 hover:bg-secondary inline-flex h-11 items-center gap-2 rounded-xl border bg-white px-4 text-sm font-bold transition"
            >
              <span className="grid size-5 shrink-0 place-items-center overflow-hidden rounded-full">
                {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
              </span>
              Chat Zalo
            </a>
          )}
        </div>
      </div>
    </section>
  )
}

/** Tên hiển thị của từng trang trên thanh tiêu đề ĐIỆN THOẠI. */
const MOBILE_TITLES: { match: RegExp; title: string }[] = [
  { match: /^\/search/, title: 'Kho xe' },
  { match: /^\/gioi-thieu/, title: 'Giới thiệu' },
  { match: /^\/dich-vu\/.+/, title: 'Chi tiết dịch vụ' },
  { match: /^\/dich-vu/, title: 'Dịch vụ' },
  { match: /^\/tin-tuc\/.+/, title: 'Chi tiết bài viết' },
  { match: /^\/tin-tuc/, title: 'Tin tức' },
  { match: /^\/lien-he/, title: 'Liên hệ' },
  { match: /^\/thu-vien-anh/, title: 'Thư viện ảnh' },
  { match: /^\/khach-hang/, title: 'Khách hàng' },
  { match: /^\/chinh-sach-bao-mat/, title: 'Chính sách bảo mật' },
  { match: /^\/account/, title: 'Tài khoản' },
]

/**
 * Thanh trên cùng dành riêng cho ĐIỆN THOẠI (menu chung đã ẩn ở khổ này).
 *  • Trang chủ: dải navy mờ dần, có logo + hai nút Facebook / Zalo.
 *  • Trang khác: nút X quay lại + tên trang.
 *  • Trang chi tiết xe: bỏ qua - trang đó tự vẽ thanh riêng đè lên ảnh.
 */
function MobileTopBar() {
  const s = useSettings((x) => x.settings)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const bar = useMobileBarStore((x) => x.bar)

  /* Bỏ qua hai trang tự lo phần đầu:
     • /cars/... : thanh riêng đè trên ảnh xe
     • /search   : thanh lọc đã dính sẵn trên cùng, thêm nữa là chồng hai tầng */
  if (/^\/cars\//.test(pathname) || pathname === '/search') return null

  // TRANG CHỦ: dải thương hiệu, không có nút quay lại.
  if (pathname === '/') {
    return (
      /* Banner giờ có lề và bo góc nên dải này KHÔNG đè lên ảnh nữa mà nằm hẳn
         phía trên. Nền navy đặc, nối liền với dải chuyển sắc nhạt dần của trang
         chủ ngay bên dưới - không viền, không đường kẻ. */
      /* pt vùng an toàn: chạy dạng ứng dụng đã cài thì trang tràn lên tận mép
         trên màn hình, không chừa chỗ là logo chui xuống dưới đồng hồ/pin. */
      <div className="relative z-40 bg-[#01152F] pt-[env(safe-area-inset-top)] lg:hidden">
        <div className="container flex items-center h-20 gap-2">
          <Link to="/" className="min-w-0 shrink">
            <img src="/whitelogongang.webp" alt={s.companyName} className="h-12 w-auto max-w-[13rem] object-contain" />
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-3 pt-1">
            {s.facebook && (
              <a
                href={s.facebook}
                target="_blank"
                rel="noreferrer"
                aria-label="Facebook"
                className="grid size-8 place-items-center overflow-hidden rounded-full bg-white/15 text-white backdrop-blur"
              >
                {s.facebookIcon
                  ? <img src={s.facebookIcon} alt="" className="size-full object-cover" />
                  : <Facebook className="size-4 fill-current" />}
              </a>
            )}
            {s.zalo && (
              <a
                href={zaloLink(s.zalo)}
                target="_blank"
                rel="noreferrer"
                aria-label="Chat Zalo"
                className="grid size-8 place-items-center overflow-hidden rounded-full bg-white"
              >
                {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
              </a>
            )}
          </div>
        </div>
      </div>
    )
  }

  /* Trang chi tiết tự đặt tên bài / tên dịch vụ (và bật nút chia sẻ nếu là bài
     viết); các trang còn lại lấy tên chung theo đường dẫn. */
  const title = bar?.title ?? MOBILE_TITLES.find((t) => t.match.test(pathname))?.title ?? s.companyName

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) return await navigator.share({ title, url })
      await navigator.clipboard.writeText(url)
      toast.success('Đã sao chép liên kết')
    } catch { /* người dùng huỷ */ }
  }

  /* Mấy trang nằm sẵn ở thanh menu dưới thì không cần nút X - người dùng chỉ
     việc bấm sang mục khác, đóng lại cũng chẳng biết về đâu. Mấy trang này cũng
     mặc áo navy đậm rồi nhạt dần xuống nội dung, y như trang chủ. */
  const rootPage = isRootMobilePage(pathname)

  return (
    <div
      className={cn(
        // Cao thêm đúng vùng an toàn phía trên khi chạy dạng ứng dụng đã cài.
        'z-40 h-[calc(52px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] lg:hidden',
        rootPage
          // Trang gốc: tên trang to, cuộn đi luôn cùng nội dung (không dính đỉnh).
          ? 'relative bg-[#01152F] text-white'
          // Trang chi tiết: chữ nhỏ hơn và dính đỉnh, để nút đóng lúc nào cũng trong tầm tay.
          : 'border-border sticky top-0 border-b bg-white/95 backdrop-blur',
      )}
    >
      <div className="flex h-full items-center gap-4 py-3 px-2">
        {rootPage ? (
          <span className="size-9 shrink-0" />
        ) : (
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Đóng"
            className="text-foreground bg-gray-100 grid size-9 shrink-0 place-items-center rounded-full"
          >
            <X className="size-5" />
          </button>
        )}
        {/* Tiêu đề căn giữa: tên bài để nguyên hoa-thường, tên trang thì IN HOA. */}
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-center font-extrabold',
            rootPage ? 'text-[20px]' : 'text-[18px]',
            !bar && 'uppercase',
          )}
        >
          {title}
        </span>
        {bar?.share ? (
          <button
            type="button"
            onClick={() => void share()}
            aria-label="Chia sẻ"
            className="text-foreground bg-gray-100 grid size-9 shrink-0 place-items-center rounded-full"
          >
            <Share2 className="size-[18px]" />
          </button>
        ) : (
          // Ô trống cùng bề ngang nút X để tiêu đề nằm chính giữa.
          <span className="size-9 shrink-0" />
        )}
      </div>
    </div>
  )
}

/* Thứ tự các mục ở thanh menu đáy - dùng để biết trang mới nằm bên trái hay
   bên phải trang cũ, từ đó cho trượt vào đúng chiều như app di động. */
const TAB_ORDER = ['/', '/gioi-thieu', '/search', '/dich-vu', '/tin-tuc']
const tabIndex = (p: string) => TAB_ORDER.findIndex((t) => (t === '/' ? p === '/' : p.startsWith(t)))

/**
 * NHỚ CHỖ ĐANG XEM.
 * • Đi tới trang mới (bấm menu, mở chi tiết xe…) → về đầu trang, NGAY trước lượt
 *   vẽ đầu tiên (useLayoutEffect), nếu không sẽ thấy loáng nội dung ở vị trí cũ
 *   rồi mới bị kéo lên.
 * • Quay lại (bấm X đóng chi tiết xe, nút back) → trả đúng chỗ đang đứng lúc
 *   rời đi, kể cả ở trang chủ, kho xe, dịch vụ hay tin tức.
 * Vị trí lưu theo TỪNG mục lịch sử (location.key) nên mở cùng một trang ở hai
 * lần khác nhau vẫn nhớ riêng.
 */
function useScrollMemory() {
  const { key } = useLocation()
  const navType = useNavigationType()

  /* Ghi lại vị trí cuộn của mục lịch sử hiện tại (gộp theo khung hình cho nhẹ).
     Lúc dọn dẹp phải ghi theo giá trị ĐÃ THẤY GẦN NHẤT, tuyệt đối không đọc
     window.scrollY nữa: khi rời trang, phần đưa-về-đầu-trang (chạy trong layout
     effect) đã kịp kéo về 0 trước lượt dọn dẹp này, ghi lại là mất sạch chỗ cũ. */
  const seenY = useRef(0)
  useEffect(() => {
    seenY.current = window.scrollY
    let raf = 0
    /* Vừa bấm vào một liên kết là CHỐT luôn vị trí lúc đó. Sau cú bấm, ảnh phía
       trên có thể tải xong làm trang dài ra, trình duyệt tự đẩy vị trí cuộn theo
       - ghi nhận mấy con số đó thì lúc quay lại sẽ dừng lệch cả trăm pixel. */
    let locked = false
    const write = () => sessionStorage.setItem(`sy:${key}`, String(Math.round(seenY.current)))
    const save = () => {
      if (locked) return
      seenY.current = window.scrollY
      if (raf) return
      raf = requestAnimationFrame(() => { raf = 0; write() })
    }
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement | null)?.closest?.('a[href],button')) return
      seenY.current = window.scrollY
      locked = true
      write()
      // Ở lại trang (bấm nút thường) thì mở khoá để tiếp tục ghi bình thường.
      window.setTimeout(() => { locked = false }, 700)
    }
    window.addEventListener('scroll', save, { passive: true })
    document.addEventListener('click', onClick, true)
    return () => {
      cancelAnimationFrame(raf)
      write()
      window.removeEventListener('scroll', save)
      document.removeEventListener('click', onClick, true)
    }
  }, [key])

  useLayoutEffect(() => {
    if (navType !== 'POP') { scrollTopInstant(); return }
    const want = Number(sessionStorage.getItem(`sy:${key}`) || 0)
    if (!want) { scrollTopInstant(); return }
    /* Lúc vừa quay lại, nội dung (ảnh, danh sách xe…) chưa tải xong nên trang
       còn ngắn, cuộn tới đâu bị chặn tới đó. Cứ thử lại cho tới khi tới đúng chỗ
       hoặc hết 3 giây (dữ liệu về chậm hơn thế thì thôi, đừng giật nữa).
       Người dùng tự cuộn tay là dừng ngay, không giành với họ. */
    let stop = false
    const giveUp = () => { stop = true }
    window.addEventListener('wheel', giveUp, { once: true, passive: true })
    window.addEventListener('touchstart', giveUp, { once: true, passive: true })
    /* Giữ vị trí suốt 4 giây đầu chứ không dừng ngay khi vừa tới nơi: trang chủ
       và mấy trang nhiều ảnh còn dựng thêm khối sau khi dữ liệu về, mỗi lần như
       vậy là nội dung xô lên xuống - phải kéo lại mới đứng đúng chỗ. */
    const until = performance.now() + 4000
    const restore = () => {
      if (stop) return
      if (Math.abs(window.scrollY - want) > 2) {
        window.scrollTo({ top: want, left: 0, behavior: 'instant' as ScrollBehavior })
      }
      if (performance.now() < until) requestAnimationFrame(restore)
    }
    restore()
    return () => {
      stop = true
      window.removeEventListener('wheel', giveUp)
      window.removeEventListener('touchstart', giveUp)
    }
  }, [key, navType])
}

/**
 * Tải trước mã của các trang hay bấm sang nhất, vào lúc trình duyệt rảnh.
 * Mỗi trang là một gói mã tải riêng; chưa có sẵn thì lúc bấm phải chờ tải, màn
 * hình chớp qua khung chờ (logo) - trông y như trang bị nạp lại và hiệu ứng
 * trượt coi như mất. Tải sẵn thì chuyển trang là chạy hoạt ảnh ngay.
 */
function usePrefetchRoutes() {
  useEffect(() => {
    const idle: (cb: () => void) => number =
      (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback
      ?? ((cb) => window.setTimeout(cb, 1200))
    idle(() => {
      void import('@/site/car-detail-page')
      void import('@/site/search-page')
      void import('@/site/posts-page')
      void import('@/site/about-page')
    })
  }, [])
}

/**
 * Chuyển trang kiểu app trên ĐIỆN THOẠI: trang mới trượt vào từ phải (khi bấm
 * sang mục bên phải) hoặc từ trái, kèm mờ dần.
 * Hết hoạt ảnh là gỡ sạch transform - vì phần tử cha có transform sẽ làm hỏng
 * `position: fixed/sticky` của các thanh dính bên trong trang.
 */
function MobilePageTransition({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const isMobile = useIsMobile(767)
  const prev = useRef(pathname)
  const [phase, setPhase] = useState<'start' | 'in' | 'done'>('done')
  const [dir, setDir] = useState(1)

  useEffect(() => {
    const from = prev.current
    prev.current = pathname
    // Trang chi tiết xe đã tự có hiệu ứng mở/đóng riêng → không chồng thêm.
    if (!isMobile || pathname === from || /^\/cars\//.test(pathname)) return
    const a = tabIndex(from)
    const b = tabIndex(pathname)
    setDir(a >= 0 && b >= 0 && b < a ? -1 : 1)
    setPhase('start')
    /* Phải đợi HAI khung hình: một khung để trình duyệt vẽ trạng thái ban đầu
       (lệch sang một bên, mờ), khung sau mới đổi về giữa thì mới có gì để
       chuyển động. Chỉ đợi một khung thì có lúc cả hai trạng thái rơi vào cùng
       một lượt vẽ, hoạt ảnh mất tiêu. */
    let r2 = 0
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setPhase('in')) })
    const t = window.setTimeout(() => setPhase('done'), 380)
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t) }
  }, [pathname, isMobile])

  /* LUÔN giữ nguyên một thẻ bọc (kể cả lúc không chạy hoạt ảnh): đổi qua lại
     giữa fragment và thẻ div sẽ khiến React dựng lại toàn bộ cây con, trang bị
     nạp lại và lần chuyển sau không chạy hoạt ảnh nữa.
     Lúc rảnh thì thẻ này KHÔNG có transform/will-change - hai thứ đó tạo khung
     quy chiếu mới, làm hỏng các thanh dính (fixed/sticky) bên trong trang. */
  return (
    <div
      className={cn(
        phase !== 'done' && 'overflow-x-clip will-change-transform',
        phase === 'in' && 'translate-x-0 opacity-100 transition-[transform,opacity] duration-300 ease-out',
        phase === 'start' && cn('opacity-0', dir > 0 ? 'translate-x-8' : '-translate-x-8'),
      )}
    >
      {children}
    </div>
  )
}

/**
 * Khung bản đồ chỉ nạp KHI CUỘN TỚI.
 *
 * Bản đồ nằm ở chân trang của MỌI trang. Thuộc tính loading="lazy" của thẻ iframe
 * đáng lẽ lo việc này, nhưng đo thật thì Chrome vẫn nạp ngay: 28 lượt gọi sang
 * maps.googleapis.com + maps.gstatic.com trước cả khi khách cuộn xuống - nặng
 * hơn toàn bộ ảnh xe của trang cộng lại. Ở đây tự canh bằng IntersectionObserver
 * nên chắc chắn không đụng tới Google Maps cho đến lúc khung sắp lọt vào màn hình.
 */
function LazyMap({ src, title }: { src: string; title: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    const el = boxRef.current
    if (!el || show) return
    // rootMargin 300px: nạp trước một quãng để lúc cuộn tới là bản đồ đã sẵn sàng.
    const io = new IntersectionObserver(
      (es) => { if (es[0]?.isIntersecting) { setShow(true); io.disconnect() } },
      { rootMargin: '300px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [show])

  return (
    <div ref={boxRef} className="border-border overflow-hidden rounded-lg border">
      {show ? (
        <iframe
          title={title}
          src={src}
          className="h-36 w-full"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <div className="bg-muted/30 text-muted-foreground grid h-36 place-items-center text-[13px]">
          <MapPin className="size-5 opacity-40" />
        </div>
      )}
    </div>
  )
}

export function SiteLayout() {
  const s = useSettings((x) => x.settings)
  useScrollMemory()
  usePrefetchRoutes()

  // Mỗi thứ một dòng riêng: số điện thoại, giờ làm việc, email, địa chỉ.
  const CONTACT = [
    { icon: Phone, label: 'Hotline', text: s.hotline, href: s.hotline ? `tel:${s.hotline.replace(/\s/g, '')}` : undefined },
    { icon: Clock, label: 'Giờ làm việc', text: s.workingHours },
    { icon: Mail, label: 'Email', text: s.email, href: s.email ? `mailto:${s.email}` : undefined },
    { icon: MapPin, label: 'Địa chỉ', text: s.address },
  ].filter((c) => c.text)

  // Bản đồ: ưu tiên đường nhúng cấu hình ở Admin → Trang liên hệ, không có thì tra theo địa chỉ.
  const mapSrc = s.contactPage.mapEmbedUrl
    || (s.address ? `https://www.google.com/maps?q=${encodeURIComponent(s.address)}&output=embed` : '')

  return (
    /* Chừa đúng chiều cao THẬT của thanh menu đáy (đã gồm vùng an toàn của máy)
       chứ không đoán bằng số cứng - nếu không, nội dung cuối trang khi thì bị
       thanh menu che, khi thì thừa ra một khoảng trống. */
    <div className="flex min-h-[100svh] flex-col pb-[var(--mnav,4.25rem)] md:pb-0">
      {/* Vừa quét mã QR xong (đường dẫn /?app=1) → hiện luôn bước cài đặt. */}
      <AppInstallOnScan />
      <SiteHeader />
      {/* Điện thoại dùng thanh riêng gọn hơn; menu chung chỉ còn ở máy tính. */}
      <MobileTopBar />
      <main className="flex-1">
        <ErrorBoundary>
          {/* Lần đầu vào một trang phải tải mã trang đó → hiện logo thay vòng xoay */}
          <Suspense fallback={<LogoLoader />}>
            <MobilePageTransition>
              <Outlet />
            </MobilePageTransition>
          </Suspense>
        </ErrorBoundary>
      </main>

      <ContactStrip />

      <footer className="border-border bg-card border-t">
        {/* Ba khối: thương hiệu · liên hệ · bản đồ */}
        <div className="container grid gap-7 py-8 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1.1fr] lg:gap-9">
          <div>
            <Link to="/" className="inline-flex items-center">
              <img src={s.logo || '/logongang.webp'} alt={s.companyName} className="h-14 w-auto max-w-[19rem] object-contain" />
            </Link>
            <p className="text-muted-foreground mt-2.5 max-w-full text-[15px] leading-relaxed">
              {s.footerNote}
            </p>
            <PwaInstallButton className="mt-3.5" />
          </div>

          <div>
            <h4 className="mb-2.5 text-[18px] font-extrabold">Liên hệ</h4>
            <ul className="space-y-2.5">
              {CONTACT.map((c) => {
                const inner = (
                  <>
                    <c.icon className="text-muted-foreground size-3.5 shrink-0" />
                    <span className="min-w-0">
                      <span className="text-muted-foreground block text-[13px] font-bold uppercase leading-none ">{c.label}</span>
                      <span className="text-foreground mt-1 block text-[13px] font-semibold leading-none">{c.text}</span>
                    </span>
                  </>
                )
                return (
                  <li key={c.label}>
                    {c.href ? (
                      <a href={c.href} className="hover:text-primary flex items-center gap-2 transition-colors">{inner}</a>
                    ) : (
                      <span className="flex items-center gap-2">{inner}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Bản đồ nơi giao xe */}
          <div>
            <h4 className="mb-2.5 text-[18px] font-extrabold">Bản đồ</h4>
            {mapSrc ? (
              <LazyMap src={mapSrc} title={`Bản đồ ${s.companyName}`} />
            ) : (
              <div className="border-border bg-muted/30 text-muted-foreground grid h-36 place-items-center rounded-lg border text-[13px]">
                Chưa cập nhật địa chỉ.
              </div>
            )}
          </div>
        </div>
        <div className="border-border border-t">
          <div className="text-muted-foreground container flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3.5 text-[13px]">
            <span>© {new Date().getFullYear()} {s.companyName}. Bảo lưu mọi quyền.</span>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{s.tagline}</span>
              <span className="text-border max-sm:hidden">|</span>
              <span>
                Powered by{' '}
                <a
                  href="https://votruong.xyz/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground font-semibold hover:underline"
                >
                  VTSolution
                </a>
              </span>
            </span>
          </div>
        </div>
      </footer>

      <FloatButtons />
      <MobileCallButton />
      <BackToTop />
      <MobileBottomNav />
      <ChangePasswordDialog />
    </div>
  )
}
