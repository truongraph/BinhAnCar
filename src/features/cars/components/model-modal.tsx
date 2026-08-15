import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { CarModel } from '@/features/catalog/api/catalog.api'
import { cn } from '@/lib/utils'

/** Popup chọn mẫu/dòng xe (nhiều lựa chọn) của hãng đang chọn. */
export function ModelModal({
  open,
  onOpenChange,
  models,
  isLoading,
  value,
  onApply,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  models: CarModel[]
  isLoading?: boolean
  value: string[]
  onApply: (ids: string[]) => void
}) {
  const [selected, setSelected] = useState<string[]>(value)
  const [showEmpty, setShowEmpty] = useState(false)
  useEffect(() => {
    if (open) setSelected(value)
  }, [open, value])

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const emptyCount = models.filter((m) => (m.carCount ?? 0) === 0).length
  const shown = models.filter((m) => showEmpty || (m.carCount ?? 0) > 0 || selected.includes(m.id))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-xl"
        isDirty={selected.length !== value.length || selected.some((id) => !value.includes(id))}
      >
        <DialogHeader>
          <DialogTitle>Mẫu xe</DialogTitle>
        </DialogHeader>
        {!isLoading && emptyCount > 0 && (
          <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-6 py-2.5">
            <span className="text-muted-foreground text-xs">Mặc định ẩn mẫu chưa có xe</span>
            <label className="hover:bg-accent border-border inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition">
              <Checkbox checked={showEmpty} onCheckedChange={(v) => setShowEmpty(v === true)} />
              Hiện tất cả ({emptyCount})
            </label>
          </div>
        )}
        <DialogBody className="px-3 py-3">
          {isLoading ? (
            <p className="text-muted-foreground py-8 text-center text-sm">Đang tải mẫu xe…</p>
          ) : models.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              Hãng này chưa có mẫu xe.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {shown.map((m) => {
                const active = selected.includes(m.id)
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggle(m.id)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition',
                      active
                        ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                        : 'border-border hover:border-primary/40 hover:bg-secondary/40',
                    )}
                  >
                    <Checkbox checked={active} className="pointer-events-none" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{m.name}</span>
                      <span className="text-muted-foreground text-xs">{m.carCount} xe</span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button
            variant="brand"
            onClick={() => {
              onApply(selected)
              onOpenChange(false)
            }}
          >
            Áp dụng
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
