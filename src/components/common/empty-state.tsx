import type { LucideIcon } from 'lucide-react'
import { SearchX } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  /** Chiếm trọn chiều rộng & cao khung chứa (dùng cho vùng danh sách trống). */
  full?: boolean
  className?: string
}

/** Trạng thái trống / không tìm thấy kết quả - huy hiệu tròn hai lớp. */
export function EmptyState({ icon: Icon = SearchX, title, description, action, full, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 text-center',
        full ? 'h-full w-full flex-1 py-12' : 'py-14',
        className,
      )}
    >
      <span className="bg-primary/5 grid h-[88px] w-[88px] place-items-center rounded-full">
        <span className="bg-primary/10 text-primary grid h-[62px] w-[62px] place-items-center rounded-full">
          <Icon className="h-7 w-7" strokeWidth={1.75} />
        </span>
      </span>

      <h3 className="mt-5 text-balance text-[17px] font-bold">{title}</h3>
      {description && <p className="text-muted-foreground mt-1.5 max-w-lg text-balance text-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
