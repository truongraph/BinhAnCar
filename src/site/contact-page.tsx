import { Clock, Facebook, Mail, MapPin, Navigation, Phone, type LucideIcon } from 'lucide-react'
import { useSettings } from '@/store/settings'
import { usePageMeta } from '@/hooks/use-page-meta'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { Breadcrumb, PageBg } from '@/site/parts'
import { CarStoreBox, LatestPostsBox, StickyAside } from '@/site/posts-page'
import { cn } from '@/lib/utils'

/* Trang LIÊN HỆ - cùng bố cục với tin tức/dịch vụ: nội dung bên trái,
   thanh bên gợi ý bên phải.
   Bên trái xếp dọc: thẻ mời liên hệ (navy) → các cách liên hệ → bản đồ → chi nhánh. */

/** Khung trắng chung - điện thoại bỏ viền cho liền mạch. */
const CARD = 'border-border bg-card shadow-card max-lg:rounded-none max-lg:border-0 max-lg:p-0 max-lg:shadow-none rounded-2xl border p-5 sm:p-6'

export function ContactPage() {
  const s = useSettings((x) => x.settings)
  const cfg = s.contactPage
  usePageMeta({
    title: cfg.seoTitle || `Liên hệ - ${s.companyName}`,
    description: cfg.seoDescription
      || `Liên hệ ${s.companyName}: hotline, Zalo, email, địa chỉ. Hỗ trợ thuê xe nhanh chóng, tận tình.`,
  })

  const hotlineHref = s.hotline ? `tel:${s.hotline.replace(/\s/g, '')}` : undefined
  const zaloHref = s.zalo ? zaloLink(s.zalo) : undefined

  type Method = {
    icon: LucideIcon
    label: string
    value?: string
    href?: string
    external?: boolean
  }
  // Hotline & Zalo đã là hai nút lớn trong thẻ mời nên KHÔNG liệt kê lại.
  const methods: Method[] = [
    { icon: Mail, label: 'Email', value: s.email, href: s.email ? `mailto:${s.email}` : undefined },
    { icon: Facebook, label: 'Facebook', value: s.facebook ? s.companyName : undefined, href: s.facebook, external: true },
    { icon: MapPin, label: 'Địa chỉ', value: s.address },
    { icon: Clock, label: 'Giờ làm việc', value: s.workingHours },
  ]

  const mapSrc = cfg.mapEmbedUrl
    || (s.address ? `https://www.google.com/maps?q=${encodeURIComponent(s.address)}&output=embed` : '')

  return (
    <PageBg>
      <Breadcrumb items={[{ label: 'Liên hệ' }]} />

      <div className="container py-4 md:py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <div className="min-w-0 space-y-6">
            {/* Thẻ mời liên hệ - nền navy cho nổi, hai nút hành động to rõ */}
            <section className="from-primary relative overflow-hidden rounded-2xl bg-gradient-to-br from-20% via-[#0A2A63] to-[#0F3E8F] p-6 text-white sm:p-8 max-lg:rounded-none">
              <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-white/10 blur-3xl" />
              <div className="relative">
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C49D47]">Liên hệ</span>
                <h1 className="mt-2 text-[1.625rem] font-extrabold leading-tight sm:text-[2rem]">
                  {cfg.title || 'Liên hệ với chúng tôi'}
                </h1>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/75 sm:text-[15px]">
                  {cfg.subtitle || `Gọi hotline hoặc chat Zalo - ${s.companyName} sẽ tư vấn và báo giá nhanh nhất cho bạn.`}
                </p>

                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {s.hotline && (
                    <a href={hotlineHref} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 transition hover:bg-white/90">
                      <span className="bg-primary grid size-11 shrink-0 place-items-center rounded-xl text-white">
                        <Phone className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-muted-foreground block text-[11px] font-bold uppercase tracking-wide">Gọi ngay</span>
                        <span className="text-primary mt-0.5 block truncate text-[17px] font-extrabold">{s.hotline}</span>
                      </span>
                    </a>
                  )}
                  {s.zalo && (
                    <a
                      href={zaloHref}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-3 rounded-2xl border border-white/25 bg-white/10 p-3.5 backdrop-blur transition hover:bg-white/20"
                    >
                      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                        {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[11px] font-bold uppercase tracking-wide text-white/70">Nhắn Zalo</span>
                        <span className="mt-0.5 block truncate text-[17px] font-extrabold">Chat tư vấn 24/7</span>
                      </span>
                    </a>
                  )}
                </div>
              </div>
            </section>

            {/* Các cách liên hệ còn lại - thẻ nhỏ, 2 cột ở máy tính */}
            <section className={CARD}>
              <h2 className="text-[1.125rem] font-extrabold">Thông tin liên hệ</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {methods.filter((m) => m.value).map((m) => {
                  const inner = (
                    <>
                      <span className="bg-secondary text-primary grid size-10 shrink-0 place-items-center rounded-xl">
                        <m.icon className="size-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="text-muted-foreground block text-[11px] font-bold uppercase tracking-wide">{m.label}</span>
                        <span className="mt-0.5 block break-words text-sm font-bold leading-snug">{m.value}</span>
                      </span>
                    </>
                  )
                  const cls = 'border-border flex items-center gap-3 rounded-xl border p-3.5'
                  return m.href ? (
                    <a
                      key={m.label}
                      href={m.href}
                      target={m.external ? '_blank' : undefined}
                      rel="noreferrer"
                      className={cn(cls, 'hover:border-primary/50 hover:bg-secondary/40 transition')}
                    >
                      {inner}
                    </a>
                  ) : (
                    <div key={m.label} className={cls}>{inner}</div>
                  )
                })}
              </div>

              {cfg.note && (
                <p className="border-border/70 bg-secondary/40 text-muted-foreground mt-4 rounded-xl border p-4 text-sm leading-relaxed">
                  {cfg.note}
                </p>
              )}
            </section>

            {/* Bản đồ riêng một khung */}
            <section className={CARD}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[1.125rem] font-extrabold">Bản đồ &amp; đường đi</h2>
                {s.address && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="border-border hover:border-primary/50 hover:text-primary inline-flex items-center gap-1.5 rounded-full border bg-white px-3.5 py-1.5 text-sm font-bold transition"
                  >
                    <Navigation className="size-4" /> Chỉ đường
                  </a>
                )}
              </div>

              {mapSrc ? (
                <div className="border-border mt-4 overflow-hidden rounded-xl border">
                  <iframe
                    title={`Bản đồ ${s.companyName}`}
                    src={mapSrc}
                    className="h-[260px] w-full sm:h-[360px]"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="border-border bg-muted/30 text-muted-foreground mt-4 grid h-[260px] place-items-center rounded-xl border text-sm">
                  Chưa cập nhật địa chỉ.
                </div>
              )}
            </section>

            {cfg.branches.length > 0 && (
              <section className={CARD}>
                <h2 className="text-[1.125rem] font-extrabold">Chi nhánh &amp; điểm giao xe</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {cfg.branches.map((b, i) => (
                    <div key={i} className="border-border rounded-xl border p-4">
                      <h3 className="font-bold">{b.name || `Chi nhánh ${i + 1}`}</h3>
                      {b.address && (
                        <p className="text-muted-foreground mt-1.5 flex items-start gap-1.5 text-sm">
                          <MapPin className="text-primary mt-0.5 size-4 shrink-0" /> {b.address}
                        </p>
                      )}
                      {b.phone && (
                        <a href={`tel:${b.phone.replace(/\s/g, '')}`} className="text-primary mt-2 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline">
                          <Phone className="size-4" /> {b.phone}
                        </a>
                      )}
                      {b.mapUrl && (
                        <a href={b.mapUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary mt-2 block text-sm hover:underline">
                          Chỉ đường →
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <StickyAside>
            <LatestPostsBox type="service" limit={3} title="Dịch vụ" />
            <CarStoreBox limit={5} />
            <LatestPostsBox type="news" limit={3} title="Bài viết mới nhất" />
          </StickyAside>
        </div>
      </div>
    </PageBg>
  )
}
