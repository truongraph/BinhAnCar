import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

/**
 * Khối nội dung của các trang cấu hình: thẻ trắng có thanh tiêu đề gạch chân.
 * Dùng chung cho trang giới thiệu, trang liên hệ… để mọi form nhìn giống nhau.
 */
export function SectionCard({
  icon: Icon, title, desc, action, className, children,
}: {
  icon: LucideIcon
  title: string
  desc?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <div className="border-border bg-secondary/30 flex flex-wrap items-center gap-2.5 border-b px-5 py-3">
        <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-lg">
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">{title}</h2>
          {desc && <p className="text-muted-foreground text-[11px] leading-relaxed">{desc}</p>}
        </div>
        {action}
      </div>
      <CardContent className="space-y-4 p-5">{children}</CardContent>
    </Card>
  )
}
