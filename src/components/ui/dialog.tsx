import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ConfirmCloseDialog } from '@/components/ui/confirm-close-dialog'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogClose = DialogPrimitive.Close

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/50 backdrop-blur-sm',
      'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0',
      className,
    )}
    {...props}
  />
))
DialogOverlay.displayName = 'DialogOverlay'

export interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** Form đang sửa dở → chặn đóng và hỏi lại trước khi bỏ thay đổi. */
  isDirty?: boolean
  onCloseRequest?: () => void
  /** Mặc định KHÔNG cho bấm nền để đóng (modal rung nhắc thay vì đóng mất dữ liệu). */
  allowBackdropClose?: boolean
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({
  className, children, isDirty, onCloseRequest, allowBackdropClose = false,
  onPointerDownOutside, onEscapeKeyDown, ...props
}, ref) => {
  const [isShaking, setIsShaking] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const closeRef = React.useRef<HTMLButtonElement>(null)

  const handlePointerDownOutside = (e: Parameters<NonNullable<typeof onPointerDownOutside>>[0]) => {
    onPointerDownOutside?.(e)
    if (allowBackdropClose) return
    e.preventDefault()
    if (isDirty) {
      setConfirmOpen(true)
    } else {
      setIsShaking(true)
      setTimeout(() => setIsShaking(false), 350)
    }
  }

  const handleEscapeKeyDown = (e: Parameters<NonNullable<typeof onEscapeKeyDown>>[0]) => {
    onEscapeKeyDown?.(e)
    if (isDirty) {
      e.preventDefault()
      setConfirmOpen(true)
    }
  }

  const handleCloseClick = (e: React.MouseEvent) => {
    if (isDirty) {
      e.preventDefault()
      e.stopPropagation()
      setConfirmOpen(true)
      return
    }
    onCloseRequest?.()
  }

  // Bấm nút ẩn của Radix để chính nó cập nhật state và gọi onOpenChange(false).
  const handleConfirm = () => {
    setConfirmOpen(false)
    setTimeout(() => closeRef.current?.click(), 10)
  }

  return (
    <>
      <DialogPrimitive.Portal>
        <DialogOverlay />
        <DialogPrimitive.Content
          ref={ref}
          data-lenis-prevent
          onPointerDownOutside={handlePointerDownOutside}
          onEscapeKeyDown={handleEscapeKeyDown}
          className={cn(
            'border-border bg-card admin-scroll fixed left-1/2 top-1/2 z-50 flex max-h-[92vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border shadow-xl duration-200',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 data-[state=open]:zoom-in-95 data-[state=closed]:zoom-out-95',
            isShaking && 'animate-modal-shake ring-2 ring-amber-400/80',
            className,
          )}
          {...props}
        >
          {children}
          <DialogPrimitive.Close
            onClick={handleCloseClick}
            className="border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="h-4 w-4" />
            <span className="sr-only">Đóng</span>
          </DialogPrimitive.Close>
          {/* Nút đóng ẩn - dùng sau khi người dùng xác nhận bỏ thay đổi */}
          <DialogPrimitive.Close ref={closeRef} className="sr-only" aria-hidden tabIndex={-1} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>

      {/* Đặt ngoài Portal chính để luôn nằm trên modal */}
      <ConfirmCloseDialog
        open={confirmOpen}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
})
DialogContent.displayName = 'DialogContent'

/** Header modal - luôn hiển thị ở đầu, có viền dưới. */
function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('border-border flex flex-col space-y-1 border-b px-6 py-4', className)} {...props} />
}

/** Vùng nội dung cuộn giữa header và footer. */
function DialogBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex-1 overflow-y-auto px-6 py-5', className)} {...props} />
}

/** Footer modal - luôn hiển thị ở cuối, có viền trên. */
function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'border-border flex flex-col-reverse gap-2 border-t bg-slate-50 px-6 py-4 dark:bg-white/5 sm:flex-row sm:justify-end',
        className,
      )}
      {...props}
    />
  )
}

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title ref={ref} className={cn('text-lg font-semibold', className)} {...props} />
))
DialogTitle.displayName = 'DialogTitle'

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn('text-muted-foreground text-sm', className)} {...props} />
))
DialogDescription.displayName = 'DialogDescription'

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}
