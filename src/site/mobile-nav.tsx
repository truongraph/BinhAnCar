import { Building2, CalendarCheck, Car, Home, Newspaper, Sparkles, User, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthModal } from '@/features/auth/auth-modal'
import { isBackend } from '@/lib/supabase'
import { AUTH_ENABLED } from '@/lib/feature-flags'
import { useCustomer } from '@/store/customer'
import { cn } from '@/lib/utils'

type Tab = {
  id: string
  label: string
  icon: LucideIcon
  to?: string
  auth?: boolean
  match: (p: string) => boolean
  accent?: boolean
}

/* Thứ tự: Trang chủ · Giới thiệu · Kho xe · Dịch vụ · Tin tức */
const TABS_AUTH: Tab[] = [
  { id: 'home',     label: 'Trang chủ',  icon: Home,         to: '/',           match: (p) => p === '/' },
  { id: 'about',    label: 'Giới thiệu', icon: Building2,    to: '/gioi-thieu', match: (p) => p === '/gioi-thieu' },
  { id: 'search',   label: 'Kho xe',     icon: Car,          to: '/search',     match: (p) => p.startsWith('/search') || p.startsWith('/cars') },
  { id: 'service',  label: 'Dịch vụ',    icon: Sparkles,     to: '/dich-vu',    match: (p) => p.startsWith('/dich-vu') },
  { id: 'news',     label: 'Tin tức',    icon: Newspaper,    to: '/tin-tuc',    match: (p) => p.startsWith('/tin-tuc') },
  { id: 'bookings', label: 'Lịch hẹn',   icon: CalendarCheck, to: '/account/bookings', auth: true, match: (p) => p.startsWith('/account/bookings') },
  { id: 'account',  label: 'Tài khoản',  icon: User,         to: '/account',    auth: true, match: (p) => p.startsWith('/account') && !p.startsWith('/account/bookings') },
]

const TABS_NO_AUTH: Tab[] = [
  { id: 'home',    label: 'Trang chủ',    icon: Home,      to: '/',           match: (p) => p === '/' },
  { id: 'about',   label: 'Giới thiệu',   icon: Building2, to: '/gioi-thieu', match: (p) => p === '/gioi-thieu' },
  { id: 'search',  label: 'Kho xe',       icon: Car,       to: '/search',     match: (p) => p.startsWith('/search') || p.startsWith('/cars') },
  { id: 'service', label: 'Dịch vụ',      icon: Sparkles,  to: '/dich-vu',    match: (p) => p.startsWith('/dich-vu') },
  { id: 'news',    label: 'Tin tức',      icon: Newspaper, to: '/tin-tuc',    match: (p) => p.startsWith('/tin-tuc') },
]

/** Thanh điều hướng đáy - nền trắng bo 2 góc trên, tab đang mở nổi thành nút tròn nhô lên. */
export function MobileBottomNav() {
  const userId    = useCustomer((x) => x.userId)
  const { openLogin } = useAuthModal()
  const navigate  = useNavigate()
  const { pathname } = useLocation()

  const baseTabs = AUTH_ENABLED ? TABS_AUTH : TABS_NO_AUTH
  const tabs = AUTH_ENABLED ? baseTabs : baseTabs.filter((t) => !t.auth)

  /* Báo chiều cao thật của thanh ra biến CSS --mnav để các thanh khác
     (ví dụ thanh giá ở trang chi tiết xe) dính sát ngay bên trên. */
  const barRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const set = () => document.documentElement.style.setProperty('--mnav', `${el.offsetHeight}px`)
    set()
    const ro = new ResizeObserver(set)
    ro.observe(el)
    return () => { ro.disconnect(); document.documentElement.style.removeProperty('--mnav') }
  }, [])

  const go = (t: Tab) => {
    if (!t.to) return
    if (t.auth && isBackend && !userId) { openLogin(t.to); return }
    /* Bấm lại chính mục đang mở → cuộn về đầu trang (kiểu app). Đổi sang mục
       khác thì bố cục chung đã tự đưa về đầu trang rồi. */
    if (pathname === t.to) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    navigate(t.to)
  }

  return (
    <nav ref={barRef} className="fixed inset-x-0 bottom-0 z-50 md:hidden">
      <div className="relative">
        {/* Thanh phẳng: nền trắng, một đường kẻ mảnh phía trên, không bo góc, không bóng */}
        <div className="border-border border-t bg-white pt-2.5">
          {/* max() chứ KHÔNG cộng dồn: máy có thanh vuốt dưới (vùng an toàn ~34px)
              mà còn cộng thêm 0.65rem nữa thì thanh menu cao lêu nghêu khi chạy
              dạng ứng dụng đã cài. Lấy giá trị lớn hơn là vừa đủ cả hai trường hợp. */}
          <div className="flex items-end pb-[max(env(safe-area-inset-bottom),0.65rem)]">
            {tabs.map((t) => {
              const active = t.match(pathname)

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => go(t)}
                  aria-label={t.label}
                  aria-current={active ? 'page' : undefined}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1 px-0.5 transition-transform active:scale-95"
                >
                  <span
                    className={cn(
                      'grid h-8 w-12 place-items-center rounded-full transition-colors',
                      active ? 'bg-primary/10 text-primary' : 'text-muted-foreground',
                    )}
                  >
                    <t.icon className="size-[21px]" strokeWidth={active ? 2.3 : 1.9} />
                  </span>
                  <span
                    className={cn(
                      'w-full truncate text-center text-[12px] font-bold leading-none',
                      active ? 'text-primary' : 'text-muted-foreground',
                    )}
                  >
                    {t.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

      </div>
    </nav>
  )
}
