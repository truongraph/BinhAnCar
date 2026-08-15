import { Check, LayoutGrid } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { VehicleType } from '@/features/catalog/api/catalog.api'
import { cn } from '@/lib/utils'

export function VehicleTypeModal({
  open,
  onOpenChange,
  types,
  value,
  onApply,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  types: VehicleType[]
  value: string
  onApply: (id: string) => void
}) {
  const [selected, setSelected] = useState(value)
  const [showEmpty, setShowEmpty] = useState(false)
  useEffect(() => {
    if (open) setSelected(value)
  }, [open, value])

  const emptyCount = types.filter((t) => (t.carCount ?? 0) === 0).length
  const shown = types.filter((t) => showEmpty || (t.carCount ?? 0) > 0 || t.id === selected)

  const Item = ({ id, label, count }: { id: string; label: string; count?: number }) => {
    const active = selected === id
    return (
      <button
        type="button"
        onClick={() => setSelected(id)}
        className={cn(
          'flex justify-between w-full items-center gap-3 rounded-xl border p-2.5 text-left transition',
          active
            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
            : 'border-border hover:border-primary/40 hover:bg-secondary/40',
        )}
      >
       
          <span className="block truncate text-sm font-semibold">{label}</span>
          {count !== undefined && <span className="text-muted-foreground text-xs">{count} xe</span>}
        {/* {active && <Check className="text-primary size-4 shrink-0" />} */}
      </button>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" isDirty={selected !== value}>
        <DialogHeader>
          <DialogTitle>Loại xe</DialogTitle>
        </DialogHeader>
        {emptyCount > 0 && (
          <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-6 py-2.5">
            <span className="text-muted-foreground text-xs">Mặc định ẩn loại chưa có xe</span>
            <label className="hover:bg-accent border-border inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition">
              <Checkbox checked={showEmpty} onCheckedChange={(v) => setShowEmpty(v === true)} />
              Hiện tất cả ({emptyCount})
            </label>
          </div>
        )}
        <DialogBody className="space-y-1.5 px-3 py-3">
          <Item id="" label="Tất cả loại xe" />
          {shown.map((t) => (
            <Item key={t.id} id={t.id} label={t.name} count={t.carCount} />
          ))}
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
