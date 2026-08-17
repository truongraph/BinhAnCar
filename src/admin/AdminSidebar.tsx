import { useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ExternalLink, Layers, LogOut, PanelLeftClose, PanelLeftOpen, User, X } from 'lucide-react'
import { useAdminUi } from '@/store/admin-ui'
import { useAuth } from '@/store/auth'
import { useSettings } from '@/store/settings'
import { NAV_GROUPS, isExactMatchOnly, isUnder, type NavItem } from './nav-items'
import { cn } from '@/lib/utils'

const APP_NAME = 'BÌNH AN CAR'
const APP_VERSION = '1.0.0'

/**
 * Dấu hiệu thương hiệu khi sidebar THU GỌN - logo ngang không đọc được ở bề
 * rộng 76px nên dùng biểu tượng vuông bản trắng, đặt thẳng trên nền navy.
 */
function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src="/whiteicon.png"
      alt={APP_NAME}
      className={cn('size-10 shrink-0 object-contain', className)}
    />
  )
}

export function AdminSidebar() {
  const collapsed = useAdminUi((s) => s.sidebarCollapsed)
  const toggle = useAdminUi((s) => s.toggleSidebar)
  const setMobileNavOpen = useAdminUi((s) => s.setMobileNavOpen)
  const { email, logout } = useAuth()
  const s = useSettings((x) => x.settings)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const name = (email ?? 'admin').split('@')[0]
  const initials = name.slice(0, 2).toUpperCase()

  const [flyout, setFlyout] = useState<{ heading: string; items: NavItem[]; x: number; y: number } | null>(null)
  const flyoutTimer = useRef<number | null>(null)

  /** Huỷ hẹn giờ đóng — gọi mỗi khi chuột quay lại icon hoặc vào bảng bay. */
  const cancelClose = () => {
    if (flyoutTimer.current) { window.clearTimeout(flyoutTimer.current); flyoutTimer.current = null }
  }

  const openFlyout = (heading: string, el: HTMLElement) => {
    cancelClose()
    const group = NAV_GROUPS.find((g) => g.heading === heading)
    if (!group) return
    const r = el.getBoundingClientRect()
    // Kẹp vào trong màn hình: nhóm cuối sidebar bung thẳng xuống sẽ tràn khỏi đáy.
    const height = 44 + group.items.length * 36
    const y = Math.min(r.top, Math.max(8, window.innerHeight - height - 8))
    // Đặt sát mép sidebar; khoảng cách 8px do lớp bọc trong suốt tạo ra nên
    // rê chuột qua khe đó vẫn tính là đang trong vùng hover.
    setFlyout({ heading, items: group.items, x: r.right, y })
  }

  // Trễ nhỏ khi rời chuột để còn kịp rê từ icon sang bảng bay.
  const closeFlyout = () => {
    cancelClose()
    flyoutTimer.current = window.setTimeout(() => setFlyout(null), 220)
  }

  const renderItem = (item: NavItem) => {
    const base = cn(
      'group/item relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150',
      collapsed && 'justify-center gap-0 px-0',
    )
    const iconCls = 'h-[18px] w-[18px] shrink-0'

    if (item.newTab) {
      return (
        <a
          href={item.to}
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? item.label : undefined}
          className={cn(base, 'text-sidebar-foreground hover:bg-sidebar-hover hover:text-white')}
        >
          <item.icon className={iconCls} />
          {!collapsed && (
            <span className="flex flex-1 items-center gap-1.5 truncate">
              {item.label}<ExternalLink className="h-3 w-3 opacity-50" />
            </span>
          )}
        </a>
      )
    }

    return (
      <NavLink
        to={item.to}
        end={isExactMatchOnly(item.to)}
        onClick={() => setMobileNavOpen(false)}
        title={collapsed ? item.label : undefined}
        className={({ isActive }) => cn(
          base,
          isActive
            ? 'bg-sidebar-active text-sidebar-active-foreground font-semibold'
            : 'text-sidebar-foreground hover:bg-sidebar-hover hover:text-white',
        )}
      >
        {({ isActive }) => (
          <>
            <item.icon className={cn(iconCls, !isActive && 'text-sidebar-muted transition-colors group-hover/item:text-slate-200')} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </>
        )}
      </NavLink>
    )
  }

  return (
    <aside
      className={cn(
        'bg-sidebar text-sidebar-foreground flex h-full flex-col overflow-hidden transition-[width] duration-300 ease-in-out',
        collapsed ? 'w-[76px]' : 'w-64',
      )}
    >
      {/* Logo + nút đóng drawer trên mobile */}
      <div className={cn('border-sidebar-border flex h-16 items-center justify-between border-b px-4', collapsed && 'justify-center px-0')}>
        <NavLink to="/admin" className="flex min-w-0 justify-center items-center gap-2.5" onClick={() => setMobileNavOpen(false)}>
          {collapsed ? (
            <BrandMark />
          ) : (
            /* Logo ngang bản trắng - đã có sẵn chữ nên không kèm tên công ty. */
            <img
              src="/whitelogongang.webp"
              alt={s.companyName || APP_NAME}
              className="h-15 w-auto max-w-[200px] shrink-0 object-contain object-center"
            />
          )}
        </NavLink>
        <button
          onClick={() => setMobileNavOpen(false)}
          className="text-sidebar-muted hover:bg-sidebar-hover grid h-8 w-8 place-items-center rounded-lg transition-colors hover:text-white lg:hidden"
          aria-label="Đóng menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Thẻ tài khoản - chỉ trong drawer mobile */}
      {!collapsed && (
        <div className="border-sidebar-border bg-sidebar-hover/30 border-b p-3 lg:hidden">
          <div className="flex items-center gap-3">
            <span className="bg-gold/20 text-gold border-sidebar-border grid size-10 shrink-0 place-items-center rounded-full border text-xs font-bold">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{name}</p>
              <p className="text-sidebar-muted truncate text-[11px]">Quản trị viên</p>
            </div>
            <button
              onClick={() => { setMobileNavOpen(false); navigate('/admin/account') }}
              className="text-sidebar-muted hover:bg-sidebar-hover rounded-lg p-1.5 transition-colors hover:text-white"
              title="Hồ sơ tài khoản"
            >
              <User className="h-4 w-4" />
            </button>
            <button
              onClick={() => { setMobileNavOpen(false); void logout() }}
              className="rounded-lg p-1.5 text-rose-400 transition-colors hover:bg-rose-950/40 hover:text-rose-300"
              title="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Menu */}
      <nav
        data-lenis-prevent
        className="sidebar-scroll flex-1 space-y-1 overflow-y-auto overflow-x-visible px-3 py-4"
      >
        {NAV_GROUPS.map((group, gi) => {
          const items = group.items
          if (items.length === 0) return null

          // Nhóm không tiêu đề (Tổng quan) hiện thẳng.
          if (!group.heading) {
            return (
              <ul key={gi} className="space-y-1">
                {items.map((item) => <li key={item.to}>{renderItem(item)}</li>)}
              </ul>
            )
          }

          const hasActive = items.some((it) => isUnder(pathname, it.to))
          const GroupIcon = group.icon

          // ── Thu gọn: cả nhóm gộp thành MỘT icon, rê chuột mới bung ──
          if (collapsed) {
            return (
              <div
                key={gi}
                className="relative"
                onMouseEnter={(e) => openFlyout(group.heading!, e.currentTarget)}
                onMouseLeave={closeFlyout}
                onClick={(e) => openFlyout(group.heading!, e.currentTarget)}
              >
                <button
                  className={cn(
                    'flex w-full items-center justify-center rounded-lg py-2.5 transition-colors',
                    hasActive
                      ? 'bg-sidebar-active text-sidebar-active-foreground'
                      : 'text-sidebar-muted hover:bg-sidebar-hover hover:text-white',
                  )}
                  aria-label={group.heading}
                >
                  {GroupIcon ? <GroupIcon className="h-[18px] w-[18px]" /> : <Layers className="h-[18px] w-[18px]" />}
                </button>
              </div>
            )
          }

          // ── Mở rộng: tiêu đề chỉ là nhãn, mọi mục luôn hiện ──
          return (
            <div key={gi} className="pt-4">
              <p className="text-sidebar-muted px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider">
                {group.heading}
              </p>
              <ul className="space-y-1">
                {items.map((item) => <li key={item.to}>{renderItem(item)}</li>)}
              </ul>
            </div>
          )
        })}
      </nav>

      {/* Bảng bay khi thu gọn - đặt ở toạ độ tuyệt đối vì sidebar có overflow-hidden */}
      {collapsed && flyout && (
        <div
          /* Lớp bọc trong suốt pl-2 làm "cầu nối" qua khe giữa icon và bảng. */
          className="fixed z-50 pl-2"
          style={{ left: flyout.x, top: flyout.y }}
          onMouseEnter={cancelClose}
          onMouseLeave={closeFlyout}
        >
          <div className="border-sidebar-border bg-sidebar w-56 rounded-xl border p-2 shadow-2xl">
            <p className="text-sidebar-muted px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-wider">
              {flyout.heading}
            </p>
            <ul className="space-y-0.5">
              {flyout.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={isExactMatchOnly(item.to)}
                    onClick={() => { setMobileNavOpen(false); setFlyout(null) }}
                    className={({ isActive }) => cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                      isActive
                        ? 'bg-sidebar-active text-sidebar-active-foreground'
                        : 'text-sidebar-foreground hover:bg-sidebar-hover hover:text-white',
                    )}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Chân sidebar: nút thu gọn + phiên bản */}
      <div className="border-sidebar-border border-t p-3">
        <button
          onClick={toggle}
          className={cn(
            'text-sidebar-muted hover:bg-sidebar-hover hidden w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors hover:text-white lg:flex',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed && <span>Thu gọn menu</span>}
        </button>

        <div className={cn('text-sidebar-muted mt-2 flex items-center gap-1.5 px-3 text-[11px]', collapsed && 'justify-center px-0')}>
          {collapsed ? (
            <span className="text-sidebar-foreground/70 font-medium">v{APP_VERSION}</span>
          ) : (
            <>
              <span className="text-sidebar-foreground/80 font-semibold">{APP_NAME}</span>
              <span>·</span>
              <span>Phiên bản {APP_VERSION}</span>
            </>
          )}
        </div>
      </div>
    </aside>
  )
}
