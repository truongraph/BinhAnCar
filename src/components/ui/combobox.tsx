import { Check, ChevronDown, ChevronsUpDown, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

export interface ComboboxOption {
  value: string
  label: string
  /** URL ảnh nhỏ hiện trước nhãn (vd logo hãng xe). */
  image?: string | null
}

interface ComboboxProps {
  options: ComboboxOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  emptyText?: string
  disabled?: boolean
  className?: string
  searchable?: boolean
  radio?: boolean
  boxedChevron?: boolean
}

/** Combobox tìm kiếm (Popover + lọc). Chạy tốt trong modal (Popover modal). */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Chọn…',
  emptyText = 'Không có kết quả',
  disabled,
  className,
  searchable,
  radio,
  boxedChevron,
}: ComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = options.find((o) => o.value === value)
  const showSearch = searchable ?? options.length > 6

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, query])

  return (
    <Popover
      modal
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (!o) setQuery('')
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            'w-full justify-between bg-white font-normal dark:bg-background',
            !selected && 'text-muted-foreground',
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected?.image && <OptionImage src={selected.image} alt={selected.label} />}
            <span className="truncate">{selected ? selected.label : placeholder}</span>
          </span>
          {boxedChevron ? (
            <span className="border-border ml-2 grid size-6 shrink-0 place-items-center rounded-md border">
              <ChevronDown className="size-4 opacity-70" />
            </span>
          ) : (
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="bg-white p-0 dark:bg-card" style={{ width: 'var(--radix-popover-trigger-width)' }}>
        {showSearch && (
          /* Không dùng chữ gợi ý - biểu tượng kính lúp đã đủ hiểu là ô tìm kiếm. */
          <div className="border-border flex items-center gap-2 border-b px-2.5 py-2">
            <Search className="text-muted-foreground size-4 shrink-0" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Tìm trong danh sách"
              className="h-7 w-full bg-transparent text-sm outline-none"
            />
          </div>
        )}
        <div className="max-h-60 overflow-auto p-1">
          {filtered.length === 0 ? (
            <div className="py-6 text-center text-sm text-muted-foreground">{emptyText}</div>
          ) : (
            filtered.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                  setQuery('')
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-sm px-2 text-left hover:bg-secondary',
                  radio ? 'py-2.5 text-[0.95rem]' : 'py-2 text-sm',
                )}
              >
                {radio ? (
                  <span
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded-full border',
                      value === o.value ? 'border-primary' : 'border-muted-foreground/40',
                    )}
                  >
                    {value === o.value && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                ) : (
                  <Check className={cn('size-4 shrink-0', value === o.value ? 'opacity-100' : 'opacity-0')} />
                )}
                {o.image && <OptionImage src={o.image} alt={o.label} />}
                <span className="truncate">{o.label}</span>
              </button>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Logo/ảnh nhỏ của một lựa chọn - nền trắng để logo nền trong suốt vẫn rõ. */
function OptionImage({ src, alt }: { src: string; alt: string }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="size-5 shrink-0 rounded bg-white object-contain"
      onError={(e) => { e.currentTarget.style.display = 'none' }}
    />
  )
}
