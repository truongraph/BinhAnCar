import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Sheet, SheetContent } from '@/components/ui/bottom-sheet'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { RangeSlider } from '@/components/ui/range-slider'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { cn } from '@/lib/utils'

export const money = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.0', '')}tr` : `${Math.round(n / 1000)}K`

function pillCls(active: boolean) {
  return cn(
    'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
    active
      ? 'border-primary bg-primary/10 font-semibold text-primary ring-1 ring-primary/30'
      : 'border-border hover:border-primary/50',
  )
}

function FilterPill({
  label,
  icon,
  active,
  width = 'w-72',
  children,
}: {
  label: string
  icon?: ReactNode
  active: boolean
  width?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={pillCls(active)}>
          {icon}
          {label}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className={cn(width, 'p-4')}>
        {children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  )
}

/** Pill mở danh sách lựa chọn 1 giá trị (Nhiên liệu, Số chỗ, Sắp xếp…). */
export function OptionsFilter({
  label,
  icon,
  options,
  value,
  onChange,
}: {
  label: string
  icon?: ReactNode
  options: { value: string; label: string }[]
  value: string
  onChange: (v: string) => void
}) {
  const active = !!value
  const [open, setOpen] = useState(false)
  const isMobile = useIsMobile()

  const rows = (rowCls: string) =>
    options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => {
          onChange(o.value)
          setOpen(false)
        }}
        className={cn(
          'flex w-full items-center justify-between text-left transition',
          rowCls,
          value === o.value && 'bg-primary/10 text-primary font-semibold',
        )}
      >
        {o.label}
        {value === o.value && <Check className="text-primary size-5" />}
      </button>
    ))

  // Mobile: bottom sheet kiểu app
  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <button type="button" onClick={() => setOpen(true)} className={pillCls(active)}>
          {icon}
          {label}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
        <SheetContent title={label}>
          <div className="space-y-1 pb-1">
            {rows('rounded-xl px-4 py-3.5 text-[15px] hover:bg-secondary')}
          </div>
        </SheetContent>
      </Sheet>
    )
  }

  // Desktop: popover
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={pillCls(active)}>
          {icon}
          {label}
          <ChevronDown className="size-3.5 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1.5">
        {rows('rounded-lg px-3 py-2 text-sm hover:bg-secondary')}
      </PopoverContent>
    </Popover>
  )
}

/** Pill mở thanh kéo khoảng (Khoảng giá, Năm SX). */
export function RangeFilter({
  label,
  icon,
  active,
  min,
  max,
  step,
  value,
  format,
  onCommit,
}: {
  label: string
  icon?: ReactNode
  active: boolean
  min: number
  max: number
  step: number
  value: [number, number]
  format?: (n: number) => string
  onCommit: (v: [number, number]) => void
}) {
  const [v, setV] = useState<[number, number]>(value)
  useEffect(() => setV(value), [value[0], value[1]]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FilterPill label={label} icon={icon} active={active}>
      {() => (
        <div className="space-y-3">
          <div className="text-sm font-semibold">{label}</div>
          <RangeSlider min={min} max={max} step={step} value={v} onChange={setV} onCommit={onCommit} format={format} />
        </div>
      )}
    </FilterPill>
  )
}

/** Pill mở thanh kéo 1 đầu (Mức tiêu thụ ≤ N). */
export function MaxFilter({
  label,
  icon,
  active,
  min,
  max,
  step,
  value,
  format,
  onCommit,
}: {
  label: string
  icon?: ReactNode
  active: boolean
  min: number
  max: number
  step: number
  value: number
  format?: (n: number) => string
  onCommit: (v: number) => void
}) {
  const [hi, setHi] = useState(value)
  useEffect(() => setHi(value), [value])
  return (
    <FilterPill label={label} icon={icon} active={active}>
      {() => (
        <div className="space-y-3">
          <div className="text-sm font-semibold">{label}</div>
          <RangeSlider
            min={min}
            max={max}
            step={step}
            value={[min, hi]}
            onChange={([, h]) => setHi(h)}
            onCommit={([, h]) => onCommit(h)}
            format={format}
          />
        </div>
      )}
    </FilterPill>
  )
}
