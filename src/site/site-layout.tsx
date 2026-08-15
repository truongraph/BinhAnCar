import { ArrowUp, Clock, Facebook, Mail, MapPin, Phone } from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { SiteHeader } from './site-header'
import { MobileBottomNav } from './mobile-nav'
import { ChangePasswordDialog } from '@/site/account/change-password-dialog'
import { scrollTopInstant } from '@/lib/smooth-scroll'
import { ErrorBoundary } from '@/components/error-boundary'
import { LogoLoader } from '@/components/logo-loader'
import { PwaInstallButton } from '@/site/pwa-install'
import { useSettings } from '@/store/settings'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { cn } from '@/lib/utils'

/**
 * Chiều cao chỗ đứng của các nút nổi trên ĐIỆN THOẠI.
 * Trang chi tiết xe có thêm thanh giá dính đáy nên nút phải nhích cao lên,
 * các trang khác chỉ cần tránh thanh menu dưới là đủ.
 */
function useFloatBottom() {
  const { pathname } = useLocation()
  const onCarDetail = /^\/cars\//.test(pathname)
  return onCarDetail ? 'bottom-[9.5rem]' : 'bottom-[5.5rem]'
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
      className={cn(
        bottom,
        'fixed right-4 z-40 grid size-12 place-items-center rounded-full border border-border bg-white text-primary shadow-lg transition-all duration-300 hover:bg-primary hover:text-white md:bottom-[5.75rem] md:right-5',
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
      className={cn(bottom, 'bg-primary fixed left-4 z-40 grid size-12 place-items-center rounded-full text-white shadow-[0_10px_26px_-10px_rgba(2,17,50,0.7)] md:hidden')}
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

export function SiteLayout() {
  const s = useSettings((x) => x.settings)
  const { pathname } = useLocation()
  useEffect(() => { scrollTopInstant() }, [pathname])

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
    <div className="flex min-h-screen flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
      <SiteHeader />
      <main className="flex-1">
        <ErrorBoundary>
          {/* Lần đầu vào một trang phải tải mã trang đó → hiện logo thay vòng xoay */}
          <Suspense fallback={<LogoLoader />}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <ContactStrip />

      <footer className="border-border bg-card border-t">
        {/* Ba khối: thương hiệu · liên hệ · bản đồ */}
        <div className="container grid gap-7 py-8 md:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1.1fr] lg:gap-9">
          <div>
            <Link to="/" className="inline-flex items-center">
              <img src={s.logo || '/logongang.png'} alt={s.companyName} className="h-14 w-auto max-w-[19rem] object-contain" />
            </Link>
            <p className="text-muted-foreground mt-2.5 max-w-xs text-[13px] leading-relaxed">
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
                      <span className="text-muted-foreground block text-[10px] font-bold uppercase leading-none tracking-wide">{c.label}</span>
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
              <>
                <div className="border-border overflow-hidden rounded-lg border">
                  <iframe
                    title={`Bản đồ ${s.companyName}`}
                    src={mapSrc}
                    className="h-36 w-full"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              </>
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
