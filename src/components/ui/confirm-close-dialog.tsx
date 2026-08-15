import * as React from 'react'
import * as AlertDialogPrimitive from '@radix-ui/react-alert-dialog'
import { AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

/* ── Primitives ─────────────────────────────────────────────────────────── */
const AlertDialogRoot = AlertDialogPrimitive.Root
const AlertDialogPortal = AlertDialogPrimitive.Portal

const AlertDialogOverlay = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm',
      'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0',
      className,
    )}
    {...props}
  />
))
AlertDialogOverlay.displayName = 'AlertDialogOverlay'

const AlertDialogContent = React.forwardRef<
  React.ElementRef<typeof AlertDialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AlertDialogPrimitive.Content>
>(({ className, ...props }, ref) => (
  <AlertDialogPortal>
    <AlertDialogOverlay />
    <AlertDialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-1/2 top-1/2 z-[201] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2',
        'border-border bg-card rounded-2xl border shadow-2xl',
        'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95',
        className,
      )}
      {...props}
    />
  </AlertDialogPortal>
))
AlertDialogContent.displayName = 'AlertDialogContent'

/* ── ConfirmCloseDialog ──────────────────────────────────────────────────── */
export interface ConfirmCloseDialogProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
}

/** Hỏi lại khi người dùng định đóng modal lúc form đang sửa dở. */
export function ConfirmCloseDialog({
  open,
  onConfirm,
  onCancel,
  title = 'Hủy thay đổi?',
  description = 'Dữ liệu đã nhập chưa được lưu. Bạn có chắc chắn muốn hủy?',
  confirmLabel = 'Hủy thay đổi',
  cancelLabel = 'Tiếp tục chỉnh sửa',
}: ConfirmCloseDialogProps) {
  return (
    <AlertDialogRoot open={open}>
      <AlertDialogContent>
        <div className="flex flex-col items-center gap-3 px-6 pb-5 pt-6 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-amber-50 text-amber-500 dark:bg-amber-500/15">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <div>
            <AlertDialogPrimitive.Title className="text-foreground text-base font-bold">
              {title}
            </AlertDialogPrimitive.Title>
            <AlertDialogPrimitive.Description className="text-muted-foreground mt-1 text-sm">
              {description}
            </AlertDialogPrimitive.Description>
          </div>
        </div>

        <div className="border-border flex gap-2 rounded-b-2xl border-t bg-slate-50 px-6 py-4 dark:bg-white/5">
          <button
            type="button"
            onClick={onCancel}
            className="border-border bg-card text-foreground hover:bg-accent flex-1 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-700"
          >
            {confirmLabel}
          </button>
        </div>
      </AlertDialogContent>
    </AlertDialogRoot>
  )
}
