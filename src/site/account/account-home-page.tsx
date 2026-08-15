import { CalendarCheck, ChevronRight, Heart, KeyRound, LifeBuoy, LogOut, Mail, MapPin, ShieldCheck, Trash2, User } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAccountUi } from '@/store/account-ui'
import { useCustomer } from '@/store/customer'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { cn } from '@/lib/utils'

/** Một dòng menu (icon + nhãn + mũi tên). */
function Row({ to, onClick, icon: Icon, label, danger }: {
  to?: string; onClick?: () => void; icon: typeof User; label: string; danger?: boolean
}) {
  const inner = (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', danger ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
        <Icon className="size-[18px]" />
      </span>
      <span className={cn('flex-1 text-[15px] font-medium', danger && 'text-destructive')}>{label}</span>
      <ChevronRight className="text-muted-foreground size-4 shrink-0" />
    </div>
  )
  const cls = 'hover:bg-secondary/40 block w-full text-left transition-colors'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}

function Group({ children }: { children: React.ReactNode }) {
  return <div className="border-border bg-card divide-border divide-y overflow-hidden rounded-2xl border shadow-sm">{children}</div>
}

/** Trang chủ tài khoản (mobile) - menu dạng thẻ. Desktop dùng sidebar nên chuyển thẳng sang Hồ sơ. */
export function AccountHomePage() {
  const mobile = useIsMobile(1023)
  const { profile, email, logout } = useCustomer()
  const openChangePass = useAccountUi((s) => s.openChangePass)
  const navigate = useNavigate()
  const [logoutOpen, setLogoutOpen] = useState(false)

  if (!mobile) return <Navigate to="/account/profile" replace />

  const name = profile?.fullName || 'Tài khoản của tôi'
  const mail = profile?.email || email
  const onLogout = async () => { setLogoutOpen(false); await logout(); navigate('/') }

  return (
    <div className="space-y-4">
      {/* Thẻ người dùng */}
      <Link to="/account/profile" className="border-border bg-card hover:border-primary/40 flex items-center gap-3.5 rounded-2xl border p-4 shadow-sm transition-colors">
        <span className="bg-primary/10 text-primary grid size-14 shrink-0 place-items-center overflow-hidden rounded-full text-xl font-bold">
          {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-lg font-bold">{name}</div>
          {mail && <div className="text-muted-foreground inline-flex max-w-full items-center gap-1 truncate text-sm"><Mail className="size-3.5 shrink-0" /> {mail}</div>}
        </div>
        <ChevronRight className="text-muted-foreground size-5 shrink-0" />
      </Link>

      <Group>
        <Row to="/account/bookings" icon={CalendarCheck} label="Lịch hẹn của tôi" />
        <Row to="/account/favorites" icon={Heart} label="Xe yêu thích" />
        <Row to="/account/profile" icon={User} label="Thông tin cá nhân" />
      </Group>

      <Group>
        <Row onClick={openChangePass} icon={KeyRound} label="Đổi mật khẩu" />
        <Row to="/lien-he" icon={LifeBuoy} label="Hỗ trợ / Liên hệ" />
        <Row to="/chinh-sach-bao-mat" icon={ShieldCheck} label="Chính sách bảo mật" />
        <Row to="/account/delete" icon={Trash2} label="Xoá tài khoản" />
      </Group>

      <Group>
        <Row onClick={() => setLogoutOpen(true)} icon={LogOut} label="Đăng xuất" danger />
      </Group>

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
