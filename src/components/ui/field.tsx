import { type ReactNode } from 'react'
import { Label } from './label'
import { cn } from '@/lib/utils'

/** Ô trường form chuẩn: nhãn + control + (lỗi | gợi ý). Dùng chung Web + Admin. */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  action,
  className,
  children,
}: {
  label?: ReactNode
  htmlFor?: string
  error?: string
  hint?: string
  required?: boolean
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div data-invalid={error ? '' : undefined} className={cn('space-y-1.5', className)}>
      {(label || action) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <Label htmlFor={htmlFor}>
              {label}
              {required && <span className="text-destructive"> *</span>}
            </Label>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}
      {children}
      {error ? (
        <p className="text-destructive text-xs">{error}</p>
      ) : hint ? (
        <p className="text-muted-foreground text-xs">{hint}</p>
      ) : null}
    </div>
  )
}
