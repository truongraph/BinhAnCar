import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useCatalogOptions } from '@/features/catalog/hooks/use-brands'
import { catalogIcon } from '@/features/catalog/icons'

/** Pill "Tính năng" + modal chọn nhiều tính năng (ghi vào tham số features CSV). */
export function FeaturesModal({
  selected,
  onChange,
}: {
  selected: string[]
  onChange: (list: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const { data: featureOpts = [] } = useCatalogOptions('FEATURE')
  const names = featureOpts.map((f) => f.value)
  const count = selected.filter((f) => names.includes(f)).length

  const toggle = (f: string) =>
    onChange(selected.includes(f) ? selected.filter((x) => x !== f) : [...selected, f])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
          count > 0
            ? 'border-primary bg-primary/10 font-semibold text-primary ring-1 ring-primary/30'
            : 'border-border hover:border-primary/50',
        )}
      >
        <Sparkles className="size-4" />
        Tính năng
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" allowBackdropClose>
          <DialogHeader>
            <DialogTitle>Tính năng</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {featureOpts.map((f) => {
                const active = selected.includes(f.value)
                const Icon = catalogIcon(f.icon)
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => toggle(f.value)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm transition',
                      active ? 'border-primary bg-primary/5 font-medium text-primary' : 'border-border hover:border-primary/50',
                    )}
                  >
                    <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                    <span className="leading-tight">{f.label}</span>
                  </button>
                )
              })}
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => onChange(selected.filter((f) => !names.includes(f)))}
            >
              Bỏ chọn
            </Button>
            <Button variant="brand" onClick={() => setOpen(false)}>
              Xong
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
