import { CalendarCheck, ChevronDown, Facebook, Heart, KeyRound, LogOut, MapPin, Phone, Trash2, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Sheet, SheetContent } from '@/components/ui/bottom-sheet'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { useAccountUi } from '@/store/account-ui'
import { useSettings } from '@/store/settings'
import { useCustomer } from '@/store/customer'
import { useAuthModal } from '@/features/auth/auth-modal'
import { isBackend } from '@/lib/supabase'
import { AUTH_ENABLED } from '@/lib/feature-flags'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { menuHref } from '@/lib/menu'
import { cn } from '@/lib/utils'


export function SiteHeader() {
  const s = useSettings((x) => x.settings)
  /* ĐIỆN THOẠI: menu chung ẩn hoàn toàn - đã có thanh riêng gọn hơn dựng ở
     site-layout (trang chủ: dải logo; trang khác: nút X + tên trang). */
  const userId = useCustomer((x) => x.userId)
  const { openLogin, openRegister } = useAuthModal()

  // Chỉ trang chủ mới có dải nền navy sau thanh menu để mà trong suốt.
  const isHome = useLocation().pathname === '/'
  // Cuộn xuống quá 24px thì thanh menu mới "đặc" lại.
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  /** Thanh menu đang nằm trên nền navy → logo và chữ phải chuyển sang màu trắng. */
  const onDark = isHome && !scrolled

  // Menu lấy từ Admin → Menu điều hướng. Bỏ "Trang chủ" vì đã có logo dẫn về /.
  const navItems = s.menu
    .filter((m) => !m.parent && m.ref !== '/')
    .map((m) => ({ to: menuHref(m), label: m.label, newTab: m.newTab }))

  // Mục đang mở: nền bo tròn nhạt (thay cho gạch chân) - dùng chung kiểu với
  // thanh tab trong trang chi tiết xe cho cả site nhất quán.
  const navCls = ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-full px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5',
      // Trên nền navy (trang chủ chưa cuộn) thì chữ trắng cho đọc được.
      onDark
        ? isActive
          ? 'bg-white/15 text-white'
          : 'text-white/80 hover:bg-white/10 hover:text-white'
        : isActive
          ? 'bg-primary/10 text-primary'
          : 'text-foreground hover:bg-secondary hover:text-foreground',
    )

  return (
    /* Thanh menu LUÔN hiện khi cuộn (không tự ẩn) - người dùng cần bấm menu bất
       cứ lúc nào. RIÊNG trang chủ lúc chưa cuộn thì trong suốt để lộ dải navy
       phía sau; cuộn xuống là chuyển sang nền trắng (mượt 300ms). Các trang
       khác không có dải nền đó nên để trắng ngay từ đầu. */
    <header
      className={cn(
        'sticky top-0 z-40 hidden transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 lg:block',
        onDark
          ? 'border-b border-transparent bg-transparent'
          : 'border-border border-b bg-white/80 backdrop-blur-xl backdrop-saturate-150',
      )}
    >
      <div className="container flex h-[4.25rem] items-center gap-2">
        {/* Thương hiệu */}
        <Link to="/" className="mr-1 flex shrink-0 items-center">
          {/* Điện thoại cũng dùng logo ngang, chỉ thu nhỏ lại cho vừa thanh menu. */}
          <img src="/logongang.webp" alt={s.companyName} className="h-10 w-auto max-w-[10.5rem] object-contain sm:hidden" />
          <img
            src={onDark ? '/whitelogongang.webp' : (s.logo || '/logongang.webp')}
            alt={s.companyName}
            className="hidden h-12 w-auto max-w-[13rem] object-contain sm:block"
          />
        </Link>

        {/* Điều hướng */}
        <nav className="ml-3 hidden items-center gap-0.5 md:flex">
          {navItems.map((n) => (
            n.newTab || /^https?:/.test(n.to) ? (
              <a key={n.to} href={n.to} target="_blank" rel="noreferrer" className={navCls({ isActive: false })}>
                {n.label}
              </a>
            ) : (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} className={navCls}>
                {n.label}
              </NavLink>
            )
          ))}
        </nav>

        {/* Phải */}
        <div className="ml-auto flex items-center gap-2">
    
          {/* Điện thoại KHÔNG hiện số hotline ở đây cho đỡ chật -
              đã có nút gọi nổi ở góc trái dưới màn hình. */}
                {/* Điện thoại: hai nút mạng xã hội chỉ có logo */}
          {s.facebook && (
            <a
              href={s.facebook}
              target="_blank"
              rel="noreferrer"
              title="Facebook"
              aria-label="Facebook"
              className="ring-border grid size-9 shrink-0 place-items-center overflow-hidden rounded-full ring-1 sm:hidden"
            >
              {s.facebookIcon
                ? <img src={s.facebookIcon} alt="" className="size-full object-cover" />
                : <Facebook className="size-4 fill-[#1877F2] text-[#1877F2]" />}
            </a>
          )}
          {s.zalo && (
            <a
              href={zaloLink(s.zalo)}
              target="_blank"
              rel="noreferrer"
              title="Chat Zalo"
              aria-label="Chat Zalo"
              className="ring-border grid size-9 shrink-0 place-items-center overflow-hidden rounded-full ring-1 sm:hidden"
            >
              {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
            </a>
          )}
          {s.hotline && (
            <a
              href={`tel:${s.hotline.replace(/\s/g, '')}`}
              title="Gọi hotline"
              className="border-border hover:border-primary/50 hidden items-center gap-2 rounded-full border bg-white/80 py-1.5 pl-1.5 pr-4 transition hover:bg-white lg:inline-flex"
            >
              <span className="bg-primary grid size-8 place-items-center rounded-full text-white"><Phone className="size-4" /></span>
              <span className="text-primary whitespace-nowrap text-sm font-extrabold tracking-tight">{s.hotline}</span>
            </a>
          )}

          {/* Icon Zalo tròn riêng chỉ khi KHÔNG có ô Zalo dạng pill bên dưới (tránh trùng lặp). */}
          {AUTH_ENABLED && s.zalo && (
            <a href={zaloLink(s.zalo)} target="_blank" rel="noreferrer" title="Chat Zalo" className="ring-border hidden size-9 overflow-hidden rounded-xl ring-1 transition hover:scale-105 sm:block">
              {s.zaloIcon ? <img src={s.zaloIcon} alt="Zalo" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
            </a>
          )}

          {AUTH_ENABLED && isBackend ? (
            <>
              <div className="bg-border mx-0.5 hidden h-6 w-px sm:block" />
              {userId ? (
                <AccountMenu />
              ) : (
                <>
                  <button type="button" onClick={() => openLogin()} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
                    Đăng nhập
                  </button>
                  <button type="button" onClick={() => openRegister()} className={cn(buttonVariants({ size: 'sm' }), 'hidden sm:inline-flex')}>
                    Đăng ký
                  </button>
                </>
              )}
            </>
          ) : (
            s.zalo && (
              <a
                href={zaloLink(s.zalo)}
                target="_blank"
                rel="noreferrer"
                title="Chat Zalo"
                className="border-border hover:border-primary/50 hidden items-center gap-2 rounded-full border bg-white/80 py-1.5 pl-1.5 pr-4 transition hover:bg-white lg:inline-flex"
              >
                <span className="ring-border grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-white ring-1">
                  {s.zaloIcon ? <img src={s.zaloIcon} alt="" className="size-full object-cover" /> : <ZaloLogo className="size-full" />}
                </span>
                <span className="whitespace-nowrap text-sm font-bold">Chat Zalo</span>
              </a>
            )
          )}
        </div>
      </div>
    </header>
  )
}

const MENU_LINKS = [
  { to: '/account/profile', label: 'Tài khoản của tôi', icon: User },
  { to: '/account/bookings', label: 'Lịch hẹn của tôi', icon: CalendarCheck },
  { to: '/account/favorites', label: 'Xe yêu thích', icon: Heart },
]

function AccountMenu() {
  const { profile, logout } = useCustomer()
  const openChangePass = useAccountUi((s) => s.openChangePass)
  const navigate = useNavigate()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const name = profile?.fullName?.trim() || 'Tài khoản'
  const initial = name.charAt(0).toUpperCase()

  const onLogout = async () => {
    setLogoutOpen(false)
    await logout()
    navigate('/')
  }

  const avatar = (cls: string) =>
    profile?.avatarUrl ? (
      <img src={profile.avatarUrl} alt="" className={cn('rounded-full object-cover', cls)} />
    ) : (
      <span className={cn('bg-primary text-primary-foreground grid place-items-center rounded-full font-semibold', cls)}>
        {initial}
      </span>
    )

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="border-border hover:bg-secondary flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2 text-sm font-medium"
      >
        {avatar('size-7 text-sm')}
        <span className="max-w-[5.5rem] truncate sm:max-w-[9rem]">{name}</span>
        <ChevronDown className="text-muted-foreground size-4" />
      </button>

      {/* Mobile: bottom sheet kiểu app */}
      {isMobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent title="Tài khoản">
            <div className="flex items-center gap-3 px-1 pb-3">
              {avatar('size-12 text-lg')}
              <div className="min-w-0">
                <div className="truncate text-base font-bold">{name}</div>
                {profile?.phone && <div className="text-muted-foreground truncate text-sm">{profile.phone}</div>}
              </div>
            </div>
            <div className="border-border border-t pt-2">
              <nav className="space-y-0.5">
                {MENU_LINKS.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className="hover:bg-secondary flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium"
                  >
                    <span className="bg-secondary text-primary grid size-9 shrink-0 place-items-center rounded-full">
                      <l.icon className="size-[18px]" />
                    </span>
                    {l.label}
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={() => { setOpen(false); openChangePass() }}
                  className="hover:bg-secondary flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium"
                >
                  <span className="bg-secondary text-primary grid size-9 shrink-0 place-items-center rounded-full">
                    <KeyRound className="size-[18px]" />
                  </span>
                  Đổi mật khẩu
                </button>
                <Link
                  to="/account/delete"
                  onClick={() => setOpen(false)}
                  className="hover:bg-secondary flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium"
                >
                  <span className="bg-secondary text-primary grid size-9 shrink-0 place-items-center rounded-full">
                    <Trash2 className="size-[18px]" />
                  </span>
                  Xoá tài khoản
                </Link>
              </nav>
            </div>
            <div className="border-border mt-2 border-t pt-2">
              <button
                onClick={() => { setOpen(false); setLogoutOpen(true) }}
                className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium"
              >
                <span className="bg-destructive/10 grid size-9 shrink-0 place-items-center rounded-full">
                  <LogOut className="size-[18px]" />
                </span>
                Đăng xuất
              </button>
            </div>
          </SheetContent>
        </Sheet>
      ) : (
        // Desktop: dropdown
        open && (
          <>
            <button className="fixed inset-0 z-40 cursor-default" aria-hidden onClick={() => setOpen(false)} />
            <div className="border-border bg-card absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border shadow-lg">
              <div className="border-border border-b px-4 py-3">
                <div className="truncate text-sm font-semibold">{name}</div>
                {profile?.phone && <div className="text-muted-foreground text-xs">{profile.phone}</div>}
              </div>
              <nav className="p-1">
                {MENU_LINKS.map((l) => (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className="hover:bg-secondary flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                  >
                    <l.icon className="text-muted-foreground size-4" />
                    {l.label}
                  </Link>
                ))}
              </nav>
              <div className="border-border border-t p-1">
                <button
                  onClick={() => { setOpen(false); setLogoutOpen(true) }}
                  className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm"
                >
                  <LogOut className="size-4" /> Đăng xuất
                </button>
              </div>
            </div>
          </>
        )
      )}

      <ConfirmDialog
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        title="Đăng xuất?"
        description="Bạn có chắc muốn đăng xuất khỏi tài khoản này?"
        confirmText="Đăng xuất"
        destructive
        onConfirm={() => void onLogout()}
      />
    </div>
  )
}
