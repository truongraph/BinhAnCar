import { Check, LayoutGrid } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { Brand } from '@/features/catalog/api/catalog.api'
import { cn } from '@/lib/utils'

export function BrandModal({
  open,
  onOpenChange,
  brands,
  value,
  onApply,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  brands: Brand[]
  value: string
  onApply: (id: string) => void
}) {
  const [selected, setSelected] = useState(value)
  const [showEmpty, setShowEmpty] = useState(false)
  useEffect(() => {
    if (open) setSelected(value)
  }, [open, value])

  const emptyCount = brands.filter((b) => (b.carCount ?? 0) === 0).length
  const shown = brands.filter((b) => showEmpty || (b.carCount ?? 0) > 0 || b.id === selected)

  const Item = ({ id, label, logo, count, all }: { id: string; label: string; logo?: string | null; count?: number; all?: boolean }) => {
    const active = selected === id
    return (
      <button
        type="button"
        onClick={() => setSelected(id)}
        className={cn(
          'flex w-full items-center gap-2 rounded-xl border p-1.5 text-left transition',
          active
            ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
            : 'border-border hover:border-primary/40 hover:bg-secondary/40',
        )}
      >
        <span className="border-border grid size-10 shrink-0 place-items-center overflow-hidden bg-white">
          {all ? (
            <LayoutGrid className="text-muted-foreground size-4" />
          ) : logo ? (
            <img src={logo} alt={label} className="size-8 object-contain" />
          ) : (
            <span className="text-muted-foreground text-xs font-bold">{label.charAt(0)}</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{label}</span>
          {count !== undefined && <span className="text-muted-foreground text-xs">{count} xe</span>}
        </span>
        {active && <Check className="text-primary size-4 shrink-0" />}
      </button>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" isDirty={selected !== value}>
        <DialogHeader>
          <DialogTitle>Hãng xe</DialogTitle>
        </DialogHeader>
        {emptyCount > 0 && (
          <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-6 py-2.5">
            <span className="text-muted-foreground text-xs">Mặc định ẩn hãng chưa có xe</span>
            <label className="hover:bg-accent border-border inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition">
              <Checkbox checked={showEmpty} onCheckedChange={(v) => setShowEmpty(v === true)} />
              Hiện tất cả ({emptyCount})
            </label>
          </div>
        )}
        <DialogBody className="px-3 py-3">
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <Item id="" label="Tất cả hãng xe" all />
            {shown.map((b) => (
              <Item key={b.id} id={b.id} label={b.name} logo={b.logo} count={b.carCount} />
            ))}
          </div>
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
