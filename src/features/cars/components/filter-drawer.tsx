import * as DialogPrimitive from '@radix-ui/react-dialog'
import { RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Ngăn kéo bộ lọc cho điện thoại: bấm nút là trượt vào từ mép trái,
 * bấm ra ngoài hoặc nút X thì trượt ra. Chân ngăn có nút xem kết quả.
 */
export function FilterDrawer({
  open,
  onOpenChange,
  total,
  onClear,
  onApply,
  hasAnyFilter,
  children,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  total?: number | null
  onClear: () => void
  /** Bấm "Lọc xe" mới áp dụng lựa chọn. */
  onApply?: () => void
  hasAnyFilter: boolean
  children: ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <DialogPrimitive.Content
          data-lenis-prevent
          className={cn(
            'bg-card fixed inset-y-0 left-0 z-50 flex w-[88vw] max-w-[22rem] flex-col shadow-2xl duration-300',
            'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left',
          )}
        >
          {/* Đầu ngăn kéo */}
          <div className="border-border flex shrink-0 items-center gap-2 border-b px-4 py-3">
            <SlidersHorizontal className="text-primary size-4" />
            <DialogPrimitive.Title className="text-base font-extrabold">Bộ lọc</DialogPrimitive.Title>
            <DialogPrimitive.Close
              className="text-muted-foreground hover:bg-secondary ml-auto grid size-9 place-items-center rounded-full transition"
              aria-label="Đóng bộ lọc"
            >
              <X className="size-5" />
            </DialogPrimitive.Close>
          </div>

          {/* Thân: cuộn riêng */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>

          {/* Chân: xoá lọc nằm ngay cạnh nút lọc xe */}
          <div className="border-border bg-card flex shrink-0 items-center gap-2 border-t p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <button
              type="button"
              onClick={onClear}
              disabled={!hasAnyFilter}
              className={cn(
                'border-border inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-bold transition',
                hasAnyFilter ? 'text-foreground hover:bg-secondary' : 'text-muted-foreground cursor-not-allowed opacity-50',
              )}
            >
              <RotateCcw className="size-4" /> Xoá lọc
            </button>
            <button
              type="button"
              onClick={() => { onApply?.(); onOpenChange(false) }}
              className="bg-primary hover:bg-primary-hover flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white transition-colors"
            >
              Lọc xe
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
