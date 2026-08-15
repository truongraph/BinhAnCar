import * as DialogPrimitive from '@radix-ui/react-dialog'
import { forwardRef, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** Bottom sheet kiểu mobile app: trượt lên từ đáy, có tay cầm - kéo xuống để đóng. */
const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close

const SheetContent = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { title?: string }
>(({ className, children, title, ...props }, ref) => {
  const innerRef = useRef<HTMLDivElement | null>(null)
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const startY = useRef(0)
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)

  const setRefs = (node: HTMLDivElement | null) => {
    innerRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = node
  }

  const onDown = (e: React.PointerEvent) => {
    startY.current = e.clientY
    setDragging(true)
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!dragging) return
    setDy(Math.max(0, e.clientY - startY.current))
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (dy > 110) {
      // Kéo đủ xa → trượt xuống hết rồi đóng.
      const h = innerRef.current?.offsetHeight ?? 640
      setDy(h + 80)
      window.setTimeout(() => closeRef.current?.click(), 230)
      window.setTimeout(() => setDy(0), 480)
    } else {
      setDy(0) // chưa đủ → bật lại
    }
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        ref={setRefs}
        data-lenis-prevent
        style={{
          transform: dy ? `translateY(${dy}px)` : undefined,
          transition: dragging ? 'none' : 'transform 0.34s cubic-bezier(0.22,1,0.36,1)',
        }}
        className={cn(
          'border-border bg-card fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-3xl border-t px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-1.5 shadow-2xl duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
          className,
        )}
        {...props}
      >
        {/* Tay cầm kéo xuống */}
        <div
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="mx-auto flex w-full cursor-grab touch-none justify-center py-2.5 active:cursor-grabbing"
        >
          <div className="bg-border h-1.5 w-11 rounded-full" />
        </div>
        {title && <DialogPrimitive.Title className="mb-2 shrink-0 text-center text-base font-bold">{title}</DialogPrimitive.Title>}
        {children}
        <DialogPrimitive.Close ref={closeRef} aria-hidden tabIndex={-1} className="hidden" />
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
})
SheetContent.displayName = 'SheetContent'

export { Sheet, SheetTrigger, SheetClose, SheetContent }
