// ============================================================
//  KHỐI GIAO DIỆN DÙNG CHUNG CHO WEBSITE (trang chủ, giới thiệu, khách hàng…)
//  Ngôn ngữ thiết kế: TỐI GIẢN - nền trắng/xám nhạt, nhịp khoảng cách cố định,
//  thẻ bo góc viền mảnh, chữ canh theo một lưới duy nhất (không lệch, không trang trí thừa).
//
//  QUY TẮC KHOẢNG CÁCH (giữ đúng để trang không "so le"):
//   • Padding dọc mỗi section: SectionShell → py-16 md:py-24 (không tự thêm mt/pt ngoài).
//   • Đầu khối → nội dung: mt-10 md:mt-14.
//   • Khoảng cách 2 cột: gap-10 lg:gap-16.
//   • Lưới thẻ: gap-5.
// ============================================================
import { ArrowRight, Check, ChevronRight, MapPin, Phone, type LucideIcon } from 'lucide-react'
import { Fragment, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CountUp, Reveal } from '@/components/motion'
import { isRootMobilePage, NAVY_FADE } from '@/site/mobile-bar'
import { useSettings } from '@/store/settings'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { cn } from '@/lib/utils'

/** Khoảng cách chuẩn từ đầu khối xuống nội dung. */
export const BODY_GAP = 'mt-10 md:mt-14'

/** Nhãn nhỏ phía trên tiêu đề - chữ hoa, gạch ngang ngắn. */
export function Eyebrow({ children, tone = 'light' }: { children: ReactNode; tone?: 'light' | 'dark' }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-[17px] font-bold uppercase', tone === 'dark' ? 'text-white/70' : 'text-primary')}>
      {children}
    </span>
  )
}

/** Bọc 1 section - nền + padding dọc thống nhất cho toàn site. */
export function SectionShell({
  tone = 'white',
  children,
  className,
  id,
}: {
  tone?: 'white' | 'muted' | 'dark'
  children: ReactNode
  className?: string
  id?: string
}) {
  return (
    <section
      id={id}
      className={cn(
        tone === 'white' && 'bg-white',
        tone === 'muted' && 'bg-muted/40',
        tone === 'dark' && 'bg-navy text-white',
        className,
      )}
    >
      <div className="container py-10">{children}</div>
    </section>
  )
}

/**
 * Đầu khối chuẩn: nhãn + tiêu đề + mô tả. Tiêu đề là một thẻ h2 bình thường
 * (không tách từ) nên chiều cao dòng và khoảng cách luôn đều.
 */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  tone = 'light',
  className,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  align?: 'center' | 'start'
  tone?: 'light' | 'dark'
  className?: string
}) {
  return (
    <Reveal className={cn(align === 'center' ? 'mx-auto max-w-full text-left' : 'max-w-xl', className)}>
      {eyebrow && <Eyebrow tone={tone}>{eyebrow}</Eyebrow>}
      <h2
        className={cn(
          'text-[1.625rem] font-extrabold leading-[1.25] md:text-[2.125rem]',
          eyebrow && 'mt-3',
          tone === 'dark' ? 'text-white' : 'text-foreground',
        )}
      >
        {title}
      </h2>
      {subtitle && (
        <p className={cn('mt-3 text-[15px] leading-relaxed md:text-base', tone === 'dark' ? 'text-white/65' : 'text-muted-foreground')}>
          {subtitle}
        </p>
      )}
    </Reveal>
  )
}

/** Nút có mũi tên trượt khi hover. */
export function ArrowButton({
  to,
  href,
  children,
  variant = 'solid',
  className,
}: {
  to?: string
  href?: string
  children: ReactNode
  variant?: 'solid' | 'outline' | 'ghost-dark'
  className?: string
}) {
  const cls = cn(
    'group inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition',
    variant === 'solid' && 'bg-primary hover:bg-primary-hover text-white',
    variant === 'outline' && 'border-border hover:border-primary/60 hover:text-primary border bg-white',
    variant === 'ghost-dark' && 'border border-white/20 bg-white/5 text-white hover:bg-white/10',
    className,
  )
  const inner = (
    <>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </>
  )
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>
  return <Link to={to ?? '/'} className={cls}>{inner}</Link>
}

/**
 * Ảnh khối - bo góc, viền mảnh, luôn chiếm đủ chiều rộng cột (không lệch tâm).
 * `chip` là thẻ nhỏ nằm BÊN TRONG ảnh (góc dưới) - cố ý không dùng toạ độ âm
 * tràn ra ngoài như bản cũ để không bao giờ đè lên khối khác.
 */
export function FeatureImage({
  src,
  alt,
  icon: Icon,
  ratio = 'aspect-[4/3]',
  chip,
  className,
}: {
  src?: string
  alt: string
  icon: LucideIcon
  ratio?: string
  chip?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('relative', className)}>
      {/* Viền nhấn mảnh phía sau ảnh - tạo chiều sâu mà không dịch chuyển bố cục */}
      <div aria-hidden className="border-primary/45 pointer-events-none absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border" />
      <div className={cn('border-border bg-muted relative overflow-hidden rounded-2xl border', ratio)}>
        {src ? (
          <img src={src} alt={alt} loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="text-muted-foreground/30 grid size-full place-items-center">
            <Icon className="size-12" />
          </div>
        )}
        {chip && <div className="absolute inset-x-4 bottom-4">{chip}</div>}
      </div>
    </div>
  )
}

/** Thẻ số liệu nhỏ, đặt bên trong ảnh (dùng cho prop `chip` của FeatureImage). */
export function ImageChip({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="bg-card/95 border-border inline-flex items-end gap-2 rounded-xl border px-4 py-2.5 shadow-sm backdrop-blur">
      <span className="text-gold text-xl font-extrabold leading-none">{value}</span>
      <span className="text-muted-foreground text-xs font-medium">{label}</span>
    </div>
  )
}

/** Thẻ nội dung có icon - cam kết dịch vụ, lý do chọn, quyền lợi… */
export function IconCard({
  icon: Icon,
  title,
  desc,
  index,
  tone = 'light',
}: {
  icon: LucideIcon
  title: string
  desc: string
  index?: number
  tone?: 'light' | 'dark'
}) {
  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-2xl border p-6 transition duration-300',
        tone === 'dark'
          ? 'border-white/10 bg-white/[0.04] hover:border-white/25'
          : 'border-border bg-card hover:border-primary/40 hover:shadow-[0_16px_36px_-24px_rgba(2,13,29,0.45)]',
      )}
    >
      {/* Vệt sáng mờ góc trên - chỉ trang trí, nằm trong khung nên không đội layout */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -right-10 -top-10 size-28 rounded-full blur-2xl transition-opacity duration-500',
          tone === 'dark' ? 'bg-white/10' : 'bg-primary/10 opacity-0 group-hover:opacity-100',
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <span
          className={cn(
            'grid size-12 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-105',
            tone === 'dark' ? 'bg-white/10 text-white' : 'from-gold to-gold/70 bg-gradient-to-br text-gold-foreground',
          )}
        >
          <Icon className="size-6" />
        </span>
        {index != null && (
          <span className={cn('text-2xl font-black', tone === 'dark' ? 'text-white/25' : 'text-muted-foreground/35')}>
            {String(index + 1).padStart(2, '0')}
          </span>
        )}
      </div>
      <h3 className={cn('relative mt-4 text-[15px] font-bold', tone === 'dark' && 'text-white')}>{title}</h3>
      <p className={cn('relative mt-1.5 text-sm leading-relaxed', tone === 'dark' ? 'text-white/60' : 'text-muted-foreground')}>{desc}</p>
    </div>
  )
}

/** Danh sách gạch đầu dòng có dấu tick - dùng trong các khối 2 cột. */
export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cn('grid gap-2.5 sm:grid-cols-2', className)}>
      {items.map((it) => (
        <li key={it} className="flex items-start gap-2.5 text-sm">
          <span className="bg-primary/10 text-primary mt-0.5 grid size-5 shrink-0 place-items-center rounded-full">
            <Check className="size-3" strokeWidth={3} />
          </span>
          <span className="text-foreground/85">{it}</span>
        </li>
      ))}
    </ul>
  )
}

export interface StatItem {
  to: number
  suffix?: string
  label: string
}

/** Dải số liệu - 4 ô chia bằng đường kẻ mảnh, số đếm tăng dần. */
export function StatRow({ items, tone = 'light', className }: { items: StatItem[]; tone?: 'light' | 'dark'; className?: string }) {
  return (
    <Reveal
      className={cn(
        'grid grid-cols-2 overflow-hidden rounded-2xl border md:grid-cols-4',
        tone === 'dark' ? 'divide-white/10 border-white/10 divide-x divide-y md:divide-y-0' : 'divide-border border-border bg-card divide-x divide-y md:divide-y-0',
        className,
      )}
    >
      {items.map((st) => (
        <div key={st.label} className="px-4 py-6 text-center">
          <div className="text-primary text-[1.75rem] font-extrabold leading-none md:text-[2rem]">
            <CountUp to={st.to} suffix={st.suffix} />
          </div>
          <div className={cn('mt-2 text-xs font-medium sm:text-[13px]', tone === 'dark' ? 'text-white/60' : 'text-muted-foreground')}>
            {st.label}
          </div>
        </div>
      ))}
    </Reveal>
  )
}

/* ============================================================
   KHUNG CHUẨN CHO CÁC TRANG NỘI DUNG (giới thiệu, dịch vụ, tin tức, liên hệ)
   Nền trang xám #F8FAFC · dải đường dẫn mảnh dính dưới menu · nội dung nằm
   trong thẻ trắng rộng đúng bằng thanh menu. Dùng chung để mọi trang khớp nhau.
   ============================================================ */

/** Dải đường dẫn mảnh ngay dưới menu: Trang chủ › … › Trang hiện tại. */
export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    // Điện thoại đã có thanh trên cùng ghi rõ đang ở trang nào nên ẩn breadcrumb.
    <div className="border-border/60 hidden border-b bg-[#F1F5F9] lg:block">
      {/* flex-nowrap + truncate: tên bài dài thì cắt bằng dấu ... chứ không rớt dòng */}
      <nav aria-label="Đường dẫn" className="container flex flex-nowrap items-center gap-1.5 py-3 text-sm">
        <Link to="/" className="text-muted-foreground hover:text-primary shrink-0 transition-colors">Trang chủ</Link>
        {items.map((it, i) => {
          const last = i === items.length - 1
          return (
            <Fragment key={i}>
              <ChevronRight className="text-muted-foreground/60 size-3.5 shrink-0" />
              {it.to && !last ? (
                <Link to={it.to} className="text-muted-foreground hover:text-primary shrink-0 transition-colors">{it.label}</Link>
              ) : (
                <span className="text-foreground min-w-0 truncate font-semibold">{it.label}</span>
              )}
            </Fragment>
          )
        })}
      </nav>
    </div>
  )
}

/** Nền trang dùng chung cho các trang nội dung: nền xám nhạt để thẻ nội dung
 *  nền trắng nổi lên - giống nhau ở cả điện thoại lẫn máy tính.
 *  Riêng Giới thiệu / Dịch vụ / Tin tức trên ĐIỆN THOẠI có thêm dải navy đậm
 *  nhạt dần từ thanh trên cùng xuống, nối liền với thanh đó như ở trang chủ. */
export function PageBg({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const tinted = isRootMobilePage(pathname)
  return (
    <div className="relative min-h-[100svh] bg-[#F8FAFC]">
      {tinted && (
        <div aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-40 lg:hidden', NAVY_FADE)} />
      )}
      <div className="relative">{children}</div>
    </div>
  )
}

/** Thẻ trắng chứa nội dung trang - rộng bằng thanh menu. */
export function PageCard({
  children,
  className,
  plain,
}: {
  children: ReactNode
  className?: string
  /** plain = không khung, không nền, không đệm (trang danh sách bài viết). */
  plain?: boolean
}) {
  return (
    <div className="container py-4 md:py-8">
      <Reveal
        className={cn(
          plain
            ? ''
            : 'border-border bg-card shadow-card rounded-2xl border p-4 sm:p-8 md:p-10',
          className,
        )}
      >
        {children}
      </Reveal>
    </div>
  )
}

/** Tiêu đề trang bên trong thẻ trắng + kẻ ngang ngăn với nội dung. */
export function PageTitle({ title, h1 }: { title: string; lead?: string; h1?: string }) {
  /* Phần tiêu đề hiển thị đã được bỏ đi cho gọn (thanh tiêu đề phía trên đã có
     tên trang rồi), nhưng KHÔNG được bỏ luôn thẻ H1: mất H1 là Google không biết
     trang nói về cái gì. Giữ lại dạng chỉ-đọc-cho-máy - giao diện không đổi.

     `h1` cho phép viết dài và rõ từ khoá ("Cho thuê xe có tài tại TP.HCM…")
     trong khi tên hiển thị ở nơi khác vẫn ngắn gọn ("Dịch vụ"). */
  return (
    <h1 className="sr-only">{h1 || title}</h1>
  )
}

/** Khối "Cần tư vấn thêm?" dùng chung cuối các trang nội dung. */
export function ContactCard() {
  const s = useSettings((x) => x.settings)

  const rows = [
    s.hotline && {
      key: 'hotline',
      href: `tel:${s.hotline.replace(/\s/g, '')}`,
      icon: <span className="bg-primary/10 text-primary grid size-11 shrink-0 place-items-center rounded-xl"><Phone className="size-5" /></span>,
      label: 'Hotline',
      value: s.hotline,
    },
    s.zalo && {
      key: 'zalo',
      href: zaloLink(s.zalo),
      external: true,
      icon: (
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl">
          {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
        </span>
      ),
      label: 'Zalo',
      value: 'Nhắn tin, phản hồi nhanh',
    },
    s.address && {
      key: 'address',
      icon: <span className="bg-gold/30 text-gold-foreground grid size-11 shrink-0 place-items-center rounded-xl"><MapPin className="size-5" /></span>,
      label: 'Khu vực · Giờ làm việc',
      value: `${s.address} · ${s.workingHours}`,
    },
  ].filter(Boolean) as {
    key: string; href?: string; external?: boolean; icon: ReactNode; label: string; value: string
  }[]

  return (
    <div className="container py-8 md:py-10">
      <Reveal className="border-border bg-card shadow-card grid gap-8 rounded-2xl border p-4 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12">
        <div>
          <span className="text-primary text-[11px] font-bold uppercase tracking-wide">Liên hệ</span>
          <h2 className="mt-2 text-[1.5rem] font-extrabold leading-[1.25] md:text-[1.875rem]">Cần tư vấn thêm?</h2>
          <p className="text-muted-foreground mt-3 text-[15px] leading-relaxed">
            Gọi hotline hoặc nhắn Zalo - chúng tôi trả lời trong giờ làm việc và tư vấn theo đúng nhu cầu của bạn.
          </p>
          <div className="mt-6">
            <ArrowButton to="/lien-he">Gửi yêu cầu tư vấn</ArrowButton>
          </div>
        </div>

        {/* Danh sách liên hệ trong một khung có viền - các dòng thẳng hàng tuyệt đối */}
        <div className="border-border divide-border divide-y overflow-hidden rounded-xl border">
          {rows.map((c) => {
            const inner = (
              <>
                {c.icon}
                <span className="min-w-0">
                  <span className="text-muted-foreground block text-[11px] font-bold uppercase tracking-wide">{c.label}</span>
                  <span className="mt-0.5 block text-[15px] font-extrabold leading-snug">{c.value}</span>
                </span>
              </>
            )
            const cls = 'flex items-center gap-4 px-4 py-3.5 sm:px-5'
            return c.href ? (
              <a
                key={c.key}
                href={c.href}
                {...(c.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                className={cn(cls, 'hover:bg-secondary/50 transition-colors')}
              >
                {inner}
              </a>
            ) : (
              <div key={c.key} className={cls}>{inner}</div>
            )
          })}
        </div>
      </Reveal>
    </div>
  )
}

/** Đầu trang cho các trang con - navy gọn, chỉ chữ (không ảnh nền rối mắt). */
export function PageHero({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string
  title: string
  subtitle?: string
}) {
  return (
    <section className="relative overflow-hidden bg-navy text-white">
      <div className="bg-primary/20 pointer-events-none absolute -left-20 top-1/2 size-72 -translate-y-1/2 rounded-full blur-[120px]" />
      <div className="container relative py-14 md:py-20">
        <Reveal className="max-w-3xl">
          <Eyebrow tone="dark">{eyebrow}</Eyebrow>
          <h1 className="mt-3 text-3xl font-extrabold leading-[1.15] md:text-[2.75rem]">{title}</h1>
          {subtitle && <p className="mt-4 max-w-2xl leading-relaxed text-white/65">{subtitle}</p>}
        </Reveal>
      </div>
    </section>
  )
}
