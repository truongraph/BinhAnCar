import { useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronUp, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react'
import { Combobox } from '@/components/ui/combobox'
import { RangeSlider } from '@/components/ui/range-slider'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

/** Một nhóm trường trong cột lọc. */
function Group({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      {label && <p className="text-foreground text-[15px] font-bold">{label}</p>}
      {children}
    </div>
  )
}

interface Opt { id: string; value: string; label: string }

/** Ô chọn nhiều — dùng cho danh sách tiện ích. */
function MultiSelect({
  options, value, onChange, placeholder,
}: {
  options: Opt[]
  value: string[]
  onChange: (v: string[]) => void
  placeholder: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const shown = q.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase()))
    : options

  const toggle = (v: string) =>
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v])

  return (
    <Popover modal open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ('') }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            'border-input flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-white px-3 text-sm shadow-sm transition-colors',
            'hover:border-muted-foreground/40 focus-visible:border-gold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/20',
            value.length === 0 && 'text-muted-foreground',
          )}
        >
          <span className="truncate">
            {value.length === 0 ? placeholder : `Đã chọn ${value.length} tiện ích`}
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="bg-white p-0" style={{ width: 'var(--radix-popover-trigger-width)' }}>
        <div className="border-border flex items-center gap-2 border-b px-2.5 py-2">
          <Search className="text-muted-foreground size-4 shrink-0" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Tìm tiện ích"
            className="h-7 w-full bg-transparent text-sm outline-none"
          />
        </div>
        <div className="max-h-64 overflow-auto p-1">
          {shown.length === 0 ? (
            <p className="text-muted-foreground px-3 py-6 text-center text-sm">Không có tiện ích khớp</p>
          ) : (
            shown.map((o) => {
              const on = value.includes(o.value)
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => toggle(o.value)}
                  className="hover:bg-secondary flex w-full items-center gap-2.5 rounded-sm px-2 py-2 text-left text-sm"
                >
                  <span
                    className={cn(
                      'grid size-4 shrink-0 place-items-center rounded border transition-colors',
                      on ? 'border-primary bg-primary text-primary-foreground' : 'border-input',
                    )}
                  >
                    {on && <Check className="size-3" />}
                  </span>
                  <span className="min-w-0 truncate">{o.label}</span>
                </button>
              )
            })
          )}
        </div>
        {value.length > 0 && (
          <div className="border-border border-t p-1.5">
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-muted-foreground hover:bg-secondary hover:text-foreground w-full rounded-sm py-1.5 text-sm"
            >
              Bỏ chọn tất cả
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export interface FilterSidebarProps {
  get: (k: string) => string
  set: (k: string, v: string) => void
  setMany: (patch: Record<string, string>) => void
  clearAll: () => void
  hasAnyFilter: boolean
  // Khai theo hình dạng tối thiểu — web và admin dùng hai module danh mục khác nhau.
  brands: { id: string; name: string; logo?: string | null }[]
  models: { id: string; name: string }[]
  vehicleTypes: { id: string; name: string }[]
  fuelOpts: Opt[]
  transOpts: Opt[]
  seatOpts: Opt[]
  featureOpts: Opt[]
  /** Bỏ khung thẻ + nút gập — dùng khi đặt trong bottom sheet trên mobile. */
  bare?: boolean
  /** Bấm "Lọc xe" mới áp dụng - trước đó chỉ là lựa chọn nháp. */
  onApply?: () => void
  /** Có thay đổi chưa áp dụng hay không (để bật/tắt nút Lọc). */
  dirty?: boolean
  /** Khoảng giá thật của kho xe, dùng làm gợi ý cho ô nhập. */
  priceRange?: { min: number; max: number }
}

/** Cột lọc danh sách: tìm kiếm, hãng, dòng, loại, số chỗ, nhiên liệu, tiện ích. */
export function FilterSidebar({
  get, set, setMany, clearAll, hasAnyFilter,
  brands, models, vehicleTypes, fuelOpts, transOpts, seatOpts, featureOpts, bare,
  onApply, dirty, priceRange,
}: FilterSidebarProps) {
  const [open, setOpen] = useState(true)

  const featureList = get('features') ? get('features').split(',').filter(Boolean) : []

  /* Thanh kéo khoảng giá: mốc lấy theo kho xe thật, làm tròn cho chẵn. */
  const priceFloor = 0
  const priceCeil = Math.max(1_000_000, Math.ceil((priceRange?.max ?? 3_000_000) / 500_000) * 500_000)
  const priceLo = Math.min(Number(get('minPrice')) || priceFloor, priceCeil)
  const priceHi = Math.min(Number(get('maxPrice')) || priceCeil, priceCeil)
  const shortMoney = (n: number) =>
    n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}tr` : `${Math.round(n / 1000)}K`

  const opt = (list: { value: string; label: string }[], allLabel: string) =>
    [{ value: '', label: allLabel }, ...list]

  const body = (
    <div className="space-y-4">
      {/* Ô tìm không cần nhãn — biểu tượng kính lúp và chữ gợi ý đã đủ rõ. */}
      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
        <Input
          value={get('q')}
          onChange={(e) => set('q', e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') onApply?.() }}
          placeholder="Tìm hãng xe, tên xe, dòng xe…"
          className="pl-9"
        />
        {get('q') && (
          <button
            type="button"
            onClick={() => set('q', '')}
            aria-label="Xoá từ khoá"
            className="text-muted-foreground hover:text-foreground absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      <Group label="Khoảng giá (đ/ngày)">
        <RangeSlider
          min={priceFloor}
          max={priceCeil}
          step={50_000}
          value={[priceLo, priceHi]}
          onChange={([lo, hi]) =>
            setMany({
              // Kéo về đúng hai đầu = bỏ lọc giá
              minPrice: lo > priceFloor ? String(lo) : '',
              maxPrice: hi < priceCeil ? String(hi) : '',
            })
          }
          format={shortMoney}
        />
      </Group>

      <Group label="Hãng xe">
        <Combobox
          options={opt(brands.map((b) => ({ value: b.id, label: b.name, image: b.logo })), 'Tất cả hãng xe')}
          value={get('brandId')}
          onChange={(v) => setMany({ brandId: v, modelIds: '' })}
          placeholder="Tất cả hãng xe"
        />
      </Group>

      <Group label="Dòng xe">
        <Combobox
          options={opt(models.map((m) => ({ value: m.id, label: m.name })), 'Tất cả dòng xe')}
          value={get('modelIds')}
          onChange={(v) => set('modelIds', v)}
          disabled={!get('brandId')}
          placeholder={get('brandId') ? 'Tất cả dòng xe' : 'Chọn hãng xe trước'}
        />
      </Group>

      <Group label="Số chỗ">
        <Combobox
          options={opt(seatOpts.map((o) => ({ value: o.value, label: o.label })), 'Tất cả số chỗ')}
          value={get('seats')}
          onChange={(v) => set('seats', v)}
          searchable={false}
          placeholder="Tất cả số chỗ"
        />
      </Group>

      <Group label="Nhiên liệu">
        <Combobox
          options={opt(fuelOpts.map((o) => ({ value: o.value, label: o.label })), 'Mọi nhiên liệu')}
          value={get('fuel')}
          onChange={(v) => set('fuel', v)}
          searchable={false}
          placeholder="Mọi nhiên liệu"
        />
      </Group>

      <Group label="Truyền động">
        <Combobox
          options={opt(transOpts.map((o) => ({ value: o.value, label: o.label })), 'Mọi truyền động')}
          value={get('transmission')}
          onChange={(v) => set('transmission', v)}
          searchable={false}
          placeholder="Mọi truyền động"
        />
      </Group>

      {/* Trong ngăn kéo mobile hai nút này nằm ở chân ngăn nên ẩn đi */}
      {!bare && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={clearAll}
            disabled={!hasAnyFilter}
            className={cn(
              'border-border flex h-11 items-center justify-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors',
              hasAnyFilter
                ? 'text-foreground hover:bg-secondary'
                : 'text-muted-foreground cursor-not-allowed opacity-50',
            )}
          >
            <RotateCcw className="size-4" /> Xoá lọc
          </button>
          <button
            type="button"
            onClick={() => onApply?.()}
            className={cn(
              'bg-primary hover:bg-primary-hover flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-bold text-white transition-colors',
              !dirty && 'opacity-60',
            )}
          >
            <SlidersHorizontal className="size-4" /> Lọc xe
          </button>
        </div>
      )}
    </div>
  )

  if (bare) return body

  return (
    /* top-[5.5rem]: thanh menu luôn dính ở đầu trang (cao 4.25rem) nên bộ lọc
       phải dừng NGAY DƯỚI nó, không thì phần trên của bộ lọc bị menu che mất. */
    <aside className="border-border bg-card shadow-card hidden rounded-2xl border lg:sticky lg:top-[5.5rem] lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="border-border flex w-full items-center gap-2 border-b px-4 py-3 text-left"
      >
        <span className="flex-1 text-[15px] font-bold">Bộ lọc danh sách xe</span>
        {/* <ChevronUp className={cn('text-muted-foreground size-4 transition-transform', !open && 'rotate-180')} /> */}
      </button>
      {open && <div className="p-4">{body}</div>}
    </aside>
  )
}
