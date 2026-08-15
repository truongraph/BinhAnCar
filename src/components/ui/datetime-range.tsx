import { ArrowRight, ArrowRightCircle, CalendarDays, ChevronDown, Clock, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DateRange } from 'react-day-picker'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Combobox } from '@/components/ui/combobox'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'

/** 00:00 → 23:30, bước 30 phút. */
const TIME_OPTIONS = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2)
  const m = i % 2 === 0 ? '00' : '30'
  const v = `${String(h).padStart(2, '0')}:${m}`
  return { value: v, label: v }
})

// Quy định: trả xe trước 21:00 → giờ TRẢ chỉ cho chọn tới 21:00.
const RETURN_MAX = '21:00'
const RETURN_OPTIONS = TIME_OPTIONS.filter((o) => o.value <= RETURN_MAX)
const clampReturn = (t: string) => (t > RETURN_MAX ? RETURN_MAX : t)

const RENTAL_POLICY = [
  '01 ngày thuê = tối đa 24 giờ',
  'Giao xe sau 22:00 → trả trước 21:00 hôm sau',
  'Nhận xe buổi sáng, thuê trong ngày → trả trước 21:00 cùng ngày (trừ khi có thoả thuận khác)',
]

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const pad = (n: number) => String(n).padStart(2, '0')
function floorDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}
function combine(date: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(date)
  d.setHours(h ?? 0, m ?? 0, 0, 0)
  return d
}
function fmt(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${WD[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

export interface RangeValue {
  start: Date
  end: Date
}

/** true khi màn hình nhỏ (mobile) - để lịch chỉ hiện 1 tháng. */
function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const on = () => setMobile(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return mobile
}

/** Giờ hiện tại làm tròn xuống mốc 30 phút, dạng "HH:MM". */
export function nowSlot(): string {
  const d = new Date()
  return `${pad(d.getHours())}:${d.getMinutes() < 30 ? '00' : '30'}`
}

/** Khoảng thuê mặc định: giờ hiện tại hôm nay → cùng giờ ngày mai (thuê 1 ngày). */
export function defaultRentalRange(): RangeValue {
  const start = new Date()
  start.setMinutes(start.getMinutes() < 30 ? 0 : 30, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { start, end }
}

export function DateTimeRangePicker({
  value,
  onChange,
  className,
  compact,
  split,
  busy,
  dayPrice,
}: {
  value: RangeValue | null
  onChange: (v: RangeValue) => void
  className?: string
  compact?: boolean
  split?: boolean
  busy?: { start: Date; end: Date }[]
  dayPrice?: (date: Date) => string | undefined
}) {
  const { toast } = useToast()
  const isMobile = useIsMobile()
  const [open, setOpen] = useState(false)
  const [range, setRange] = useState<DateRange | undefined>(() => {
    if (value) return { from: value.start, to: value.end }
    const from = new Date()
    from.setHours(0, 0, 0, 0)
    const to = new Date(from)
    to.setDate(to.getDate() + 1)
    return { from, to }
  })
  const [pickup, setPickup] = useState(value ? fmt(value.start).slice(0, 5) : nowSlot())
  const [ret, setRet] = useState(clampReturn(value ? fmt(value.end).slice(0, 5) : nowSlot()))
  const [err, setErr] = useState<string | null>(null)

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const maxDate = new Date(today)
  maxDate.setMonth(maxDate.getMonth() + 6)

  const busyList = busy ?? []
  const disabledDays = [
    { before: today },
    { after: maxDate },
    ...busyList.map((b) => ({ from: floorDay(b.start), to: floorDay(b.end) })),
  ]

  const preview =
    range?.from && range?.to
      ? { start: combine(range.from, pickup), end: combine(range.to, ret) }
      : null
  const days = preview
    ? Math.max(1, Math.ceil((preview.end.getTime() - preview.start.getTime()) / 86_400_000))
    : 0
  // Khoảng đang chọn có ĐÈ lên lịch bận không (đã cọc / đang thuê / lịch bận).
  const clash = preview ? busyList.find((b) => preview.start < b.end && preview.end > b.start) : undefined

  const apply = () => {
    if (!range?.from || !range?.to) {
      setErr('Chọn ngày nhận và ngày trả')
      toast('Vui lòng chọn ngày nhận và ngày trả', 'error')
      return
    }
    const start = combine(range.from, pickup)
    const end = combine(range.to, ret)
    if (end <= start) {
      setErr('Thời gian trả phải sau thời gian nhận')
      toast('Thời gian trả phải sau thời gian nhận', 'error')
      return
    }
    const clash = busyList.find((b) => start < b.end && end > b.start)
    if (clash) {
      const msg = `Xe đã được thuê từ ${fmt(clash.start)} đến ${fmt(clash.end)}`
      setErr(msg)
      toast(msg, 'error')
      return
    }
    onChange({ start, end })
    setOpen(false)
  }

  return (
    <>
      {split ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            'grid grid-cols-2 divide-x divide-border overflow-hidden rounded-xl border border-border text-left transition-colors hover:border-primary/60',
            className,
          )}
        >
          <span className="flex items-center gap-2.5 px-4 py-2.5">
            <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg">
              <CalendarDays className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium text-muted-foreground">Nhận xe</span>
              <span className={cn('mt-0.5 block truncate text-sm font-bold', !value && 'text-muted-foreground')}>
                {value ? fmt(value.start) : 'Chọn ngày'}
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2.5 px-4 py-2.5">
            <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg">
              <CalendarDays className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-medium text-muted-foreground">Trả xe</span>
              <span className={cn('mt-0.5 block truncate text-sm font-bold', !value && 'text-muted-foreground')}>
                {value ? fmt(value.end) : 'Chọn ngày'}
              </span>
            </span>
          </span>
        </button>
      ) : compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            'border-border bg-background hover:border-primary/60 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
            className,
          )}
        >
          <CalendarDays className="text-primary size-4 shrink-0" />
          <span className={cn('truncate', !value && 'text-muted-foreground')}>
            {value ? `${fmt(value.start)} - ${fmt(value.end)}` : 'Chọn ngày & giờ thuê'}
          </span>
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0 opacity-60" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(
            'group border-border bg-background hover:border-primary/60 flex w-full items-center gap-3 rounded-2xl border px-4 py-2.5 text-left transition-colors',
            className,
          )}
        >
          <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-xl">
            <CalendarDays className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="text-muted-foreground block text-[11px] font-semibold uppercase">
              Thời gian thuê
            </span>
            <span className={cn('block truncate text-sm font-medium', !value && 'text-muted-foreground')}>
              {value ? `${fmt(value.start)} - ${fmt(value.end)}` : 'Chọn ngày & giờ thuê'}
            </span>
          </span>
          <ChevronDown className="text-muted-foreground size-4 shrink-0 transition-transform group-hover:translate-y-0.5" />
        </button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-auto max-w-[calc(100vw-2rem)] sm:max-w-fit">
          <DialogHeader>
            <DialogTitle>Thời gian thuê</DialogTitle>
            <DialogDescription>Chọn ngày và giờ nhận – trả xe</DialogDescription>
          </DialogHeader>

          <DialogBody className="p-0">
            <div className="px-2 pt-3 sm:px-6">
              <div className="border-border flex justify-center rounded-2xl border bg-white p-1.5 sm:p-2 dark:bg-card">
                <Calendar
                  className="p-1 sm:p-3"
                  mode="range"
                  captionLayout="label"
                  numberOfMonths={isMobile ? 1 : 2}
                  showOutsideDays={false}
                  startMonth={today}
                  endMonth={maxDate}
                  selected={range}
                  onSelect={(r) => {
                    setRange(r)
                    setErr(null)
                  }}
                  disabled={disabledDays}
                  dayPrice={dayPrice}
                  modifiers={{ busy: busyList.map((b) => ({ from: floorDay(b.start), to: floorDay(b.end) })) }}
                  modifiersClassNames={{
                    busy: 'bg-slate-300 text-slate-600 !opacity-100 [&>button]:cursor-not-allowed [&>button]:rounded-none',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2 px-4 py-3 sm:gap-3 sm:px-6">
              <div className="space-y-2">
                <span className="text-foreground flex items-center gap-1.5 text-sm font-semibold">
                  Nhận xe
                </span>
                <Combobox
                  radio
                  boxedChevron
                  searchable={false}
                  options={TIME_OPTIONS}
                  value={pickup}
                  onChange={setPickup}
                  className="h-12 rounded-xl border-border bg-white text-base dark:bg-background"
                />
              </div>
              <span className="bg-secondary text-muted-foreground relative top-2 mb-3 grid size-8 shrink-0 place-items-center rounded-full">
                <ArrowRightCircle className="size-4" />
              </span>
              <div className="space-y-2">
                <span className="text-foreground flex items-center gap-1.5 text-sm font-semibold">
                   Trả xe
                </span>
                <Combobox
                  radio
                  boxedChevron
                  searchable={false}
                  options={RETURN_OPTIONS}
                  value={ret}
                  onChange={setRet}
                  className="h-12 rounded-xl border-border bg-white text-base dark:bg-background"
                />
              </div>
            </div>

            {/* Cảnh báo trùng lịch bận */}
            {clash && (
              <div className="mx-4 mb-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700 sm:mx-6">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <span>
                  <b>Xe đã bận</b> từ {fmt(clash.start)} đến {fmt(clash.end)} (đã có khách đặt cọc / đang thuê).
                  Vui lòng chọn khoảng thời gian khác.
                </span>
              </div>
            )}

            {/* Quy định thời gian thuê */}
            <div className="mx-4 mb-5 rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-sm text-black sm:mx-6">
              <div className="mb-1 font-semibold">Quy định thời gian thuê</div>
              <ul className="space-y-0.5">
                {RENTAL_POLICY.map((p) => (
                  <li key={p} className="flex gap-1.5"><span>•</span><span>{p}</span></li>
                ))}
              </ul>
            </div>
          </DialogBody>

          <DialogFooter className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div>
              {clash ? (
                <span className="text-destructive inline-flex items-center gap-1.5 text-sm font-semibold">
                  <TriangleAlert className="size-4" /> Khoảng đã chọn bị trùng lịch bận
                </span>
              ) : preview ? (
                <>
                  <div className="text-[15px] font-bold">
                    {fmt(preview.start)} → {fmt(preview.end)}
                  </div>
                  <div className="text-muted-foreground mt-1 inline-flex items-center gap-1.5 text-sm">
                    Thời gian thuê
                    <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-bold">
                      {days} ngày
                    </span>
                  </div>
                </>
              ) : err ? (
                <span className="text-destructive text-sm font-medium">{err}</span>
              ) : (
                <span className="text-muted-foreground text-sm">Chọn ngày nhận và ngày trả</span>
              )}
            </div>
            <Button size="lg" variant="brand" onClick={apply} disabled={!range?.from || !range?.to || !!clash} className="w-full px-8 sm:w-auto">
              Áp dụng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
