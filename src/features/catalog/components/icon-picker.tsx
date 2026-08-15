import { useState } from 'react'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { CATALOG_ICON_KEYS, catalogIcon } from '../icons'

/** Ô chọn icon từ bộ icon danh mục (lucide). Giá trị là key chuỗi. */
export function IconPicker({
  value,
  onChange,
}: {
  value?: string | null
  onChange: (key: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const Active = catalogIcon(value)
  const keys = q
    ? CATALOG_ICON_KEYS.filter((k) => k.toLowerCase().includes(q.toLowerCase()))
    : CATALOG_ICON_KEYS

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-start gap-2 font-normal">
          <Active className="text-primary size-4" />
          <span className="text-muted-foreground">{value ? value : 'Chọn icon'}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2" align="start">
        <div className="relative mb-2">
          <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm icon…" className="h-8 pl-8 text-sm" />
        </div>
        <div className="grid max-h-56 grid-cols-7 gap-1 overflow-auto">
          {keys.map((k) => {
            const Icon = catalogIcon(k)
            const active = k === value
            return (
              <button
                key={k}
                type="button"
                title={k}
                onClick={() => { onChange(k); setOpen(false) }}
                className={cn(
                  'grid aspect-square place-items-center rounded-md border transition-colors',
                  active ? 'border-primary bg-primary/10 text-primary' : 'border-transparent hover:bg-secondary',
                )}
              >
                <Icon className="size-4" />
              </button>
            )
          })}
          {keys.length === 0 && <p className="text-muted-foreground col-span-7 py-4 text-center text-xs">Không có icon.</p>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
