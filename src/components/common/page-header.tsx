import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Home } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface BreadcrumbItem {
  label: string
  href?: string
}

export interface PageHeaderProps {
  items: BreadcrumbItem[]
  subtitle?: string
  actions?: ReactNode
  className?: string
}

/**
 * Đầu trang danh sách - breadcrumb dính mép trên + hàng nút thao tác bên phải.
 * Lấy theo PageHeader của quanlysanbong; đổi mốc gốc sang /admin.
 */
export function PageHeader({ items, subtitle, actions, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        'border-border bg-card/95 supports-[backdrop-filter]:bg-card/80 sticky top-0 z-20 -mx-3 -mt-2 mb-3 flex shrink-0 flex-col gap-1.5 border-b px-3 py-2.5 backdrop-blur',
        'sm:-mx-4 sm:-mt-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4',
        className,
      )}
    >
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="text-muted-foreground flex flex-wrap items-center gap-1.5 text-xs">
          <Link to="/admin" className="hover:text-foreground flex items-center gap-1 transition-colors">
            <Home className="h-3.5 w-3.5 shrink-0" />
            <span className="font-medium">Tổng quan</span>
          </Link>
          {items.map((item, idx) => (
            <div key={idx} className="flex min-w-0 items-center gap-1.5">
              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
              {item.href ? (
                <Link to={item.href} className="hover:text-foreground truncate font-medium transition-colors">
                  {item.label}
                </Link>
              ) : (
                <span className="text-foreground truncate font-bold">{item.label}</span>
              )}
            </div>
          ))}
        </nav>
        {subtitle && <p className="text-muted-foreground mt-0.5 truncate text-xs">{subtitle}</p>}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

/** Dãy số trang rút gọn: 1 … 4 5 6 … 20 */
export function pageNumbers(cur: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const out: (number | '…')[] = [1]
  const lo = Math.max(2, cur - 1)
  const hi = Math.min(total - 1, cur + 1)
  if (lo > 2) out.push('…')
  for (let i = lo; i <= hi; i++) out.push(i)
  if (hi < total - 1) out.push('…')
  out.push(total)
  return out
}
