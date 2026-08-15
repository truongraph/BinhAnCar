import { useEffect } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Car, Home, LayoutDashboard, Loader2, User } from 'lucide-react'
import { ErrorBoundary } from '@/components/error-boundary'
import { useNoIndex } from '@/hooks/use-page-meta'
import { useAdminUi } from '@/store/admin-ui'
import { useAuth } from '@/store/auth'
import { AdminHeader } from './AdminHeader'
import { AdminSidebar } from './AdminSidebar'
import { cn } from '@/lib/utils'

/* -------------------- Guard -------------------- */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loggedIn, isAdmin, ready, initAuth } = useAuth()
  useEffect(() => { initAuth() }, [initAuth])
  if (!ready) {
    return (
      <div className="text-muted-foreground grid min-h-screen place-items-center">
        <span className="inline-flex items-center gap-2"><Loader2 className="size-5 animate-spin" /> Đang kiểm tra đăng nhập…</span>
      </div>
    )
  }
  if (!loggedIn || !isAdmin) return <Navigate to="/admin/login" replace />
  return <>{children}</>
}

/* -------------------- Manifest admin (cài admin thành app riêng) -------------------- */
function useAdminManifest() {
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (!link) return
    const prev = link.getAttribute('href')
    link.setAttribute('href', '/manifest-admin.webmanifest')
    return () => { if (prev) link.setAttribute('href', prev) }
  }, [])
}

/* -------------------- Giao diện -------------------- */
/**
 * Quản trị chỉ dùng giao diện sáng. Gỡ luôn lựa chọn cũ trong localStorage để
 * máy nào từng bật nền tối không còn bị khoá ở đó.
 */
function useLightTheme() {
  useEffect(() => {
    document.documentElement.classList.remove('dark')
    localStorage.removeItem('bac.admin.theme')
  }, [])
}

/* -------------------- Khung quản trị -------------------- */
export function AdminLayout() {
  useNoIndex()
  useAdminManifest()
  useLightTheme()
  const { pathname } = useLocation()
  const mobileNavOpen = useAdminUi((s) => s.mobileNavOpen)
  const setMobileNavOpen = useAdminUi((s) => s.setMobileNavOpen)

  // Đóng drawer mỗi khi đổi trang.
  useEffect(() => { setMobileNavOpen(false) }, [pathname, setMobileNavOpen])

  return (
    <div className="bg-sidebar flex min-h-screen lg:h-screen lg:overflow-hidden">
      {/* Sidebar desktop */}
      <div className="hidden shrink-0 lg:block">
        <AdminSidebar />
      </div>

      {/* Sidebar mobile (drawer) */}
      <div className={cn('fixed inset-0 z-50 lg:hidden', mobileNavOpen ? 'pointer-events-auto' : 'pointer-events-none')}>
        <div
          className={cn('absolute inset-0 bg-black/50 transition-opacity', mobileNavOpen ? 'opacity-100' : 'opacity-0')}
          onClick={() => setMobileNavOpen(false)}
        />
        <div
          className={cn(
            'absolute inset-y-0 left-0 w-64 shadow-xl transition-transform',
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <AdminSidebar />
        </div>
      </div>

      {/*
        Vùng nội dung là THẺ BO GÓC nổi trên nền sidebar (m-2 ml-0 + shadow trái).
        Mobile cuộn cả trang, desktop cuộn trong khung riêng.
      */}
      <div
        data-lenis-prevent
        className="bg-background admin-scroll m-0 flex min-h-screen min-w-0 flex-1 flex-col lg:my-2 lg:ml-0 lg:min-h-0 lg:overflow-y-auto lg:rounded-l-2xl lg:shadow-[-8px_0_24px_-12px_rgba(1,21,47,0.35)]"
      >
        <AdminHeader />
        <main className="flex min-h-0 w-full flex-1 flex-col px-3 pb-16 pt-2 sm:px-4 sm:pt-2.5 lg:pb-4">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <AdminMobileNav />
    </div>
  )
}

/* -------------------- Thanh điều hướng đáy (mobile) -------------------- */
const BOTTOM_TABS = [
  { label: 'Tổng quan', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Kho xe', to: '/admin/cars', icon: Car, end: false },
  { label: 'Tài khoản', to: '/admin/account', icon: User, end: false },
]

function AdminMobileNav() {
  const setMobileNavOpen = useAdminUi((s) => s.setMobileNavOpen)
  return (
    <nav className="border-border bg-card fixed inset-x-0 bottom-0 z-40 flex h-14 items-stretch border-t lg:hidden">
      <button
        type="button"
        onClick={() => setMobileNavOpen(true)}
        className="text-muted-foreground hover:text-foreground flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium"
      >
        <Home className="size-5" />
        Menu
      </button>
      {BOTTOM_TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.end}
          className={({ isActive }) => cn(
            'flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
            isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <t.icon className="size-5" />
          {t.label}
        </NavLink>
      ))}
    </nav>
  )
}
