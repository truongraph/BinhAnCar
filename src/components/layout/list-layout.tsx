import { useEffect, useState, type ReactNode } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import { Combobox } from '@/components/ui/combobox'
import { cn } from '@/lib/utils'

/** Khung trang danh sách chuẩn: sidebar lọc trái + vùng nội dung trắng phải. */
export function ListLayout({
  title,
  subtitle,
  sidebar,
  children,
}: {
  title: string
  subtitle?: string
  sidebar?: ReactNode
  children: ReactNode
}) {
  const [filterOpen, setFilterOpen] = useState(false)

  // Khoá cuộn nền khi mở drawer lọc trên mobile.
  useEffect(() => {
    if (!filterOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [filterOpen])

  return (
    <div className="mx-auto flex h-full w-full max-w-[1600px] gap-4 p-3 sm:p-4">
      {sidebar && (
        <aside className="hidden w-60 shrink-0 flex-col rounded-xl border border-border bg-card lg:flex">
          <div className="border-b border-border p-4">
            <h1 className="text-xl font-bold">{title}</h1>
            {subtitle && <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">{sidebar}</div>
        </aside>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card p-3 sm:p-4">
        {/* Header: luôn hiện tiêu đề; kèm nút "Bộ lọc" trên mobile khi có sidebar */}
        <div className={cn('mb-3 flex shrink-0 items-center justify-between gap-2 sm:mb-4', sidebar && 'lg:hidden')}>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold sm:text-xl">{title}</h1>
            {subtitle && <p className="text-muted-foreground truncate text-xs">{subtitle}</p>}
          </div>
          {sidebar && (
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className="border-input bg-card hover:bg-secondary inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium lg:hidden"
            >
              <SlidersHorizontal className="size-4" /> Bộ lọc
            </button>
          )}
        </div>
        {children}
      </div>

      {/* Drawer bộ lọc - mobile/tablet nhỏ */}
      {sidebar && (
        <div className={cn('fixed inset-0 z-50 lg:hidden', filterOpen ? 'pointer-events-auto' : 'pointer-events-none')}>
          <button
            type="button"
            aria-hidden
            onClick={() => setFilterOpen(false)}
            className={cn('absolute inset-0 bg-black/50 transition-opacity', filterOpen ? 'opacity-100' : 'opacity-0')}
          />
          <div
            className={cn(
              'bg-card absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col shadow-2xl transition-transform duration-300',
              filterOpen ? 'translate-x-0' : '-translate-x-full',
            )}
          >
            <div className="border-border flex h-14 shrink-0 items-center justify-between border-b px-4">
              <span className="font-bold">Bộ lọc</span>
              <button type="button" onClick={() => setFilterOpen(false)} aria-label="Đóng" className="text-muted-foreground hover:text-foreground grid size-8 place-items-center rounded-lg">
                <X className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">{sidebar}</div>
          </div>
        </div>
      )}
    </div>
  )
}

/** Bộ lọc dropdown trong sidebar. */
export function FilterSelect({
  label,
  options,
  value,
  onChange,
  placeholder,
}: {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-semibold text-foreground">{label}</div>
      <Combobox className="w-full" options={options} value={value} onChange={onChange} placeholder={placeholder} />
    </div>
  )
}

/** Nhóm lọc trong sidebar: nhãn + danh sách lựa chọn 1 giá trị (kiểu radio). */
export function FilterGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1">
      <div className="text-sm font-semibold text-foreground">{label}</div>
      <div className="space-y-0.5">
        {options.map((o) => {
          const active = value === o.value
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={cn(
                'flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors',
                active ? 'bg-primary/10 font-medium text-primary' : 'text-muted-foreground hover:bg-secondary',
              )}
            >
              <span
                className={cn(
                  'grid size-3.5 shrink-0 place-items-center rounded-full border',
                  active ? 'border-primary' : 'border-muted-foreground/40',
                )}
              >
                {active && <span className="size-1.5 rounded-full bg-primary" />}
              </span>
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
