import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown, CornerDownLeft, ExternalLink, KeyRound, LayoutDashboard, LogOut, Menu,
  Search, Settings, ShieldCheck,
} from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { ChangePasswordDialog } from '@/admin/components/change-password-dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAdminUi } from '@/store/admin-ui'
import { useAuth } from '@/store/auth'
import { NAV_GROUPS } from './nav-items'
import { cn } from '@/lib/utils'

export function AdminHeader() {
  const setMobileNavOpen = useAdminUi((s) => s.setMobileNavOpen)
  const { email, logout } = useAuth()
  const navigate = useNavigate()
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [passOpen, setPassOpen] = useState(false)

  const name = (email ?? 'admin').split('@')[0]
  const initials = name.slice(0, 2).toUpperCase()

  // Phím tắt Ctrl/⌘ + K mở tìm kiếm nhanh.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="border-border bg-card sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b px-3 shadow-sm sm:h-16 sm:px-4">
      {/* ── Trái: mở drawer (mobile) + ô tìm kiếm ── */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          onClick={() => setMobileNavOpen(true)}
          className="bg-primary/10 text-primary hover:bg-primary/20 grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors active:scale-95 lg:hidden"
          aria-label="Mở menu"
          title="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:block">
          <button
            onClick={() => setPaletteOpen(true)}
            className="border-border bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground flex h-9 w-32 items-center justify-between rounded-xl border px-2.5 text-xs transition-colors lg:w-52"
          >
            <span className="flex items-center gap-1.5 truncate">
              <Search className="text-gold h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Tìm kiếm…</span>
            </span>
            <kbd className="border-border bg-card text-muted-foreground hidden rounded border px-1.5 py-0.5 text-[10px] font-bold lg:inline-block">
              Ctrl K
            </kbd>
          </button>
        </div>
      </div>

      {/* ── Phải: xem website + tài khoản ── */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {/* Nút viền vàng đồng - hành động phụ nhưng vẫn nổi trên nền trắng. */}
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          title="Mở website ở tab mới"
          className="border-gold/40 bg-gold/5 text-navy hover:border-gold hover:bg-gold/15 hidden h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors md:inline-flex"
        >
          <ExternalLink className="size-4 shrink-0" /> Xem website
        </a>
        {/* Bản rút gọn cho màn hình hẹp */}
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          aria-label="Xem website"
          title="Mở website ở tab mới"
          className="border-gold/40 bg-gold/5 text-navy hover:border-gold hover:bg-gold/15 grid size-9 place-items-center rounded-lg border transition-colors md:hidden"
        >
          <ExternalLink className="size-4" />
        </a>

        <div className="bg-border mx-0.5 hidden h-7 w-px lg:block" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="hover:bg-secondary flex h-10 shrink-0 items-center gap-2 rounded-lg p-1 transition-colors focus:outline-none sm:px-2">
              <span className="bg-primary/10 text-primary ring-gold/40 grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold ring-2">
                {initials}
              </span>
              <span className="hidden text-left leading-tight lg:block">
                <span className="block max-w-[130px] truncate text-xs font-bold">{name}</span>
                <span className="text-muted-foreground block max-w-[130px] truncate text-[11px]">Quản trị viên</span>
              </span>
              <ChevronDown className="text-muted-foreground h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-xl">
            <div className="px-2.5 py-2">
              <p className="text-sm font-bold leading-none">{name}</p>
              <p className="text-muted-foreground mt-1 text-xs leading-none">{email}</p>
              <span className="bg-gold/10 text-gold border-gold/20 mt-2 inline-flex w-fit items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold">
                <ShieldCheck className="h-3 w-3" /> Quản trị viên
              </span>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setPassOpen(true)}>
              <KeyRound className="h-4 w-4" /> Đổi mật khẩu
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
              <Settings className="h-4 w-4" /> Cấu hình website
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => void logout()} className="font-semibold text-rose-600 focus:bg-rose-50 focus:text-rose-600">
              <LogOut className="h-4 w-4" /> Đăng xuất
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <ChangePasswordDialog open={passOpen} onOpenChange={setPassOpen} />
    </header>
  )
}

/* -------------------- Bảng lệnh (Ctrl/⌘ + K) -------------------- */
const COMMANDS = [
  ...NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ label: i.label, to: i.to }))),
  { label: 'Thông tin tài khoản', to: '/admin/account' },
]

function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? COMMANDS.filter((c) => c.label.toLowerCase().includes(s)) : COMMANDS
  }, [q])

  useEffect(() => { setIdx(0) }, [q])
  useEffect(() => { if (open) { setQ(''); setTimeout(() => inputRef.current?.focus(), 40) } }, [open])

  const go = (to: string) => { onOpenChange(false); nav(to) }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(i + 1, list.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); const c = list[idx]; if (c) go(c.to) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" allowBackdropClose>
        <DialogTitle className="sr-only">Tìm trang hoặc mục</DialogTitle>
        <div className="border-border flex items-center gap-2.5 border-b px-4">
          <Search className="text-muted-foreground size-4 shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Tìm trang hoặc mục…"
            className="placeholder:text-muted-foreground h-12 flex-1 bg-transparent text-sm outline-none"
          />
        </div>
        <div className="max-h-80 overflow-y-auto p-1.5">
          {list.length === 0 ? (
            <div className="text-muted-foreground px-3 py-6 text-center text-sm">Không tìm thấy mục nào.</div>
          ) : (
            list.map((c, i) => (
              <button
                key={c.to}
                type="button"
                onMouseEnter={() => setIdx(i)}
                onClick={() => go(c.to)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                  i === idx ? 'bg-primary/10 text-primary font-medium' : 'hover:bg-secondary',
                )}
              >
                <LayoutDashboard className="size-4 shrink-0 opacity-70" />
                <span className="flex-1">{c.label}</span>
                {i === idx && <CornerDownLeft className="size-3.5 opacity-60" />}
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
