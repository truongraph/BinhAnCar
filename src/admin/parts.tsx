import * as React from 'react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

/** Nhãn + input gọn cho form. */
export function Field({
  label, hint, className, children,
}: { label?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <Label>{label}</Label>}
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Field dùng Input đơn giản. */
export function TextField({
  label, hint, className, ...props
}: { label?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <Input {...props} />
    </Field>
  )
}

/** Khối card section có tiêu đề. */
export function Section({
  title, desc, icon: Icon, children, className,
}: { title: string; desc?: string; icon?: React.ElementType; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-xl border bg-card p-5', className)}>
      <div className="mb-4 flex items-center gap-2.5">
        {Icon && <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>}
        <div>
          <h2 className="font-bold">{title}</h2>
          {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
        </div>
      </div>
      {children}
    </div>
  )
}

/** Hộp xác nhận xoá dùng chung. */
export function ConfirmDialog({
  open, onOpenChange, title, description, onConfirm, confirmText = 'Xoá',
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description?: string
  onConfirm: () => void
  confirmText?: string
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" allowBackdropClose>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Huỷ</Button>
          <Button variant="destructive" onClick={onConfirm}>{confirmText}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
