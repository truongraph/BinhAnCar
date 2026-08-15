import { cn } from '@/lib/utils'

interface RangeSliderProps {
  min: number
  max: number
  step?: number
  value: [number, number]
  onChange: (v: [number, number]) => void
  onCommit?: (v: [number, number]) => void
  format?: (n: number) => string
  className?: string
}

/** Thanh kéo 2 đầu (dual range) - dựng từ 2 input range chồng nhau. */
export function RangeSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  onCommit,
  format,
  className,
}: RangeSliderProps) {
  const [lo, hi] = value
  const pct = (v: number) => ((v - min) / (max - min)) * 100
  const fmt = (n: number) => (format ? format(n) : String(n))
  const commit = () => onCommit?.(value)

  return (
    <div className={cn('space-y-2', className)}>
      <div className="relative h-5">
        <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-secondary" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={lo}
          onChange={(e) => onChange([Math.min(Number(e.target.value), hi), hi])}
          onMouseUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          className="range-thumb absolute inset-0 z-20 w-full appearance-none bg-transparent"
          aria-label="Giá trị nhỏ nhất"
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={hi}
          onChange={(e) => onChange([lo, Math.max(Number(e.target.value), lo)])}
          onMouseUp={commit}
          onTouchEnd={commit}
          onKeyUp={commit}
          className="range-thumb absolute inset-0 z-10 w-full appearance-none bg-transparent"
          aria-label="Giá trị lớn nhất"
        />
      </div>
      <div className="flex justify-between text-xs font-medium text-muted-foreground">
        <span>{fmt(lo)}</span>
        <span>{fmt(hi)}</span>
      </div>
    </div>
  )
}
