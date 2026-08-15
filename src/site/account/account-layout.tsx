import { CalendarCheck, Heart, KeyRound, Loader2, LogOut, Trash2, User } from 'lucide-react'
import { Suspense, useState } from 'react'
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAccountUi } from '@/store/account-ui'
import { useCustomer } from '@/store/customer'
import { cn } from '@/lib/utils'

const LINKS = [
  { to: '/account/profile', label: 'Tài khoản của tôi', icon: User },
  { to: '/account/bookings', label: 'Lịch hẹn của tôi', icon: CalendarCheck },
  { to: '/account/favorites', label: 'Xe yêu thích', icon: Heart },
]

const navItem = (active: boolean) =>
  cn(
    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
    active ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground/80 hover:bg-secondary hover:text-foreground',
  )

export function AccountLayout() {
  const { ready, userId, logout } = useCustomer()
  const openChangePass = useAccountUi((s) => s.openChangePass)
  const navigate = useNavigate()
  const [logoutOpen, setLogoutOpen] = useState(false)

  if (ready && !userId) return <Navigate to="/" replace />

  const onLogout = async () => {
    setLogoutOpen(false)
    await logout()
    navigate('/')
  }

  return (
    <div className="container py-6 sm:py-8">
      <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        {/* Nav desktop - danh sách dọc trong thẻ */}
        <aside className="hidden lg:block lg:sticky lg:top-0 lg:self-start">
          <Card className="space-y-1 p-2 shadow-sm">
            {LINKS.map((item) => (
              <NavLink key={item.to} to={item.to} end className={({ isActive }) => navItem(isActive)}>
                <item.icon className="size-[18px]" />
                {item.label}
              </NavLink>
            ))}

            {/* Đổi mật khẩu - mở popup */}
            <button type="button" onClick={openChangePass} className={navItem(false)}>
              <KeyRound className="size-[18px]" /> Đổi mật khẩu
            </button>

            {/* Xoá tài khoản - tab riêng */}
            <NavLink to="/account/delete" end className={({ isActive }) => navItem(isActive)}>
              <Trash2 className="size-[18px]" /> Xoá tài khoản
            </NavLink>

            <div className="border-border my-1.5 border-t" />
            <button
              onClick={() => setLogoutOpen(true)}
              className="text-destructive hover:bg-destructive/10 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors"
            >
              <LogOut className="size-[18px]" /> Đăng xuất
            </button>
          </Card>
        </aside>

        {/* Nội dung */}
        <div className="min-w-0">
          <Suspense fallback={<div className="grid min-h-[40vh] place-items-center"><Loader2 className="text-muted-foreground size-6 animate-spin" /></div>}>
            <Outlet />
          </Suspense>
        </div>
      </div>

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
