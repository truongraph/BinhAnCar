import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { DateRange } from 'react-day-picker'
import {
  Armchair, ArrowRight, CalendarDays, Car, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Cog, Eye, Fuel, KeyRound, Loader2, Lock, LockOpen, MapPin, Pencil, Phone, Plus, Search, Trash2, TriangleAlert, Truck, User, UserPlus, Wallet, Wrench, X, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { AddressPicker, emptyAddress, type AddressValue } from '@/components/address-picker'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { CarInfoModal } from '@/admin/components/car-info-modal'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useCustomers } from '@/features/customers/hooks'
import { useBrands } from '@/features/catalog/hooks/use-catalog'
import { loadAllCars, mapListItem } from '@/features/cars/data'
import { FUEL_LABELS, TRANSMISSION_LABELS } from '@/features/cars/constants'
import type { CarListItem } from '@/features/cars/types'
import {
  BLOCK_META, CREATE_STATUSES, INQUIRY_STATUS, NEXT_STATUS, STATUS_FLOW, WEBSITE_LOCK, statusInfo,
} from '@/features/inquiries/status'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import {
  adminCreateBooking, adminUpdateBooking, cancelInquiry, createCarBlock, createCustomer, deleteCarBlock, deleteInquiry,
  fetchCarSchedule, fetchFleetHolds, updateCarBlock, updateInquiryStatus, type FleetHold, type ScheduleEvent,
} from '@/lib/backend'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const todayIso = ymd(new Date())
const lastDay = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate()
const carName = (c: CarListItem) => [c.brand, c.model, c.version, c.year].filter(Boolean).join(' ')
const carSub = (c: CarListItem) => c.licensePlate || ''

/** Ghép ngày (YYYY-MM-DD) + giờ (HH:mm) → ISO. */
const toIso = (date: string, time: string) => new Date(`${date}T${time || '00:00'}:00`).toISOString()
/** Danh sách giờ 00:00 → 23:30, bước 30 phút. */
const TIME_OPTS = Array.from({ length: 48 }, (_, i) => { const t = `${pad(Math.floor(i / 2))}:${i % 2 === 0 ? '00' : '30'}`; return { value: t, label: t } })
const dmy = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const dt = (iso: string) => { const d = new Date(iso); return `${hm(d)} · ${dmy(d)}` }
const fmtRange = (startAt: string, endAt: string) => `${dt(startAt)} → ${dt(endAt)}`
/** Số ngày thuê (làm tròn lên theo block 24h). */
const daysBetween = (startAt: string, endAt: string) => Math.max(1, Math.ceil((new Date(endAt).getTime() - new Date(startAt).getTime()) / 86_400_000))

function monthMatrix(year: number, month0: number): Date[] {
  const first = new Date(year, month0, 1)
  const startDow = (first.getDay() + 6) % 7 // Thứ 2 = 0
  const start = new Date(year, month0, 1 - startDow)
  return Array.from({ length: 42 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d })
}
function eventsInMonth(events: ScheduleEvent[], year: number, m0: number): ScheduleEvent[] {
  const ms = new Date(year, m0, 1).getTime(); const me = new Date(year, m0 + 1, 1).getTime()
  return events.filter((e) => new Date(e.startAt).getTime() < me && new Date(e.endAt).getTime() > ms)
}
const eventColor = (e: ScheduleEvent) => (e.type === 'block' ? BLOCK_META : statusInfo(e.status))

type FormState = {
  kind: 'rent' | 'block'; carId: string; editId: string | null
  userId: string; name: string; phone: string; email: string
  status: string; from: string; fromTime: string; to: string; toTime: string
  range: DateRange | undefined
  pickup: 'self' | 'delivery'; deliveryAddr: AddressValue
  reason: string; deposit: string
}
const dateOnly = (s: string) => new Date(`${s}T00:00:00`)

const AVAIL_FILTERS = [
  { v: '', label: 'Tất cả tình trạng' },
  { v: 'busy', label: 'Đang bận' },
  { v: 'free', label: 'Sẵn sàng' },
  { v: 'soon', label: 'Sắp tới' },
] as const
const CAR_DOT: Record<string, string> = { renting: 'bg-emerald-500', held: 'bg-blue-500', block: 'bg-orange-500', upcoming: 'bg-amber-500' }

/** Trạng thái hiện thời của 1 xe (badge trong danh sách). */
export type CarState = { key: 'renting' | 'held' | 'block' | 'upcoming'; label: string; cls: string; count?: number }
function carStateFrom(holds: FleetHold[], nowMs: number): CarState | null {
  const now = holds.filter((h) => new Date(h.startAt).getTime() <= nowMs && new Date(h.endAt).getTime() > nowMs)
  if (now.some((h) => h.type === 'booking' && h.status === 'renting'))
    return { key: 'renting', label: 'Đang thuê', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' }
  if (now.some((h) => h.type === 'booking'))
    return { key: 'held', label: 'Đang giữ', cls: 'bg-blue-100 text-blue-700 border-blue-200' }
  if (now.some((h) => h.type === 'block'))
    return { key: 'block', label: 'Bận', cls: 'bg-orange-100 text-orange-700 border-orange-200' }
  const soon = holds.filter((h) => new Date(h.startAt).getTime() > nowMs)
  if (soon.length) return { key: 'upcoming', label: `${soon.length} lịch`, cls: 'bg-amber-100 text-amber-700 border-amber-200', count: soon.length }
  return null
}

export function Schedule() {
  const [cars, setCars] = useState<CarListItem[]>([])
  const [q, setQ] = useState('')
  const [brandF, setBrandF] = useState('')
  const [typeF, setTypeF] = useState('')
  const [availF, setAvailF] = useState<'' | 'busy' | 'free' | 'soon'>('')
  const [selectedId, setSelectedId] = useState('')
  const [view, setView] = useState<'month' | 'year'>('month')
  const [cursor, setCursor] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [events, setEvents] = useState<ScheduleEvent[]>([])
  const [loadingEv, setLoadingEv] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [holds, setHolds] = useState<FleetHold[]>([])
  const nowMs = useMemo(() => Date.now(), [reloadKey])

  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [detail, setDetail] = useState<ScheduleEvent | null>(null)
  const [del, setDel] = useState<ScheduleEvent | null>(null)
  const [infoCarId, setInfoCarId] = useState<string | null>(null)
  const [addCust, setAddCust] = useState(false) // modal thêm khách mới
  const pickerMonths = useIsMobile(1120) ? 1 : 2
  const queryClient = useQueryClient()

  // Kéo chọn khoảng
  const drag = useRef<{ anchor: string; end: string; moved: boolean } | null>(null)
  const [dragTick, setDragTick] = useState(0) // ép render khi kéo

  const { data: customers = [] } = useCustomers()
  const { data: allBrands = [] } = useBrands()
  const brandLogo = useMemo(() => Object.fromEntries(allBrands.map((b) => [b.name, b.logo])) as Record<string, string | null>, [allBrands])
  const customerOptions = useMemo(
    () => customers.filter((c) => c.phone).map((c) => ({ value: c.id, label: `${c.full_name || 'Khách'} · ${c.phone}` })),
    [customers],
  )
  const carOptions = useMemo(
    () => cars.map((c) => ({ value: c.id, label: carSub(c) ? `${carName(c)} · ${carSub(c)}` : carName(c) })),
    [cars],
  )

  useEffect(() => { loadAllCars(false, false).then((rows) => setCars(rows.map(mapListItem))).catch(() => {}) }, [])
  useEffect(() => { fetchFleetHolds().then(setHolds).catch(() => setHolds([])) }, [reloadKey])

  // Trạng thái hiện thời từng xe (badge) + thống kê toàn đội.
  const holdsByCar = useMemo(() => {
    const m = new Map<string, FleetHold[]>()
    for (const h of holds) { const a = m.get(h.carId) ?? []; a.push(h); m.set(h.carId, a) }
    return m
  }, [holds])
  const carStates = useMemo(() => {
    const m = new Map<string, CarState>()
    holdsByCar.forEach((hs, id) => { const s = carStateFrom(hs, nowMs); if (s) m.set(id, s) })
    return m
  }, [holdsByCar, nowMs])
  // Khoảng BẬN CHẮC CHẮN (đã cọc / đang thuê / lịch bận) của xe đang chọn trong form
  // - hiển thị & khoá trên lịch popup. Khi SỬA thì bỏ qua (backend tự kiểm tra loại trừ chính nó).
  const formBusy = useMemo(() => {
    const cid = form?.carId
    if (!cid || form?.editId) return []
    return (holdsByCar.get(cid) ?? [])
      .filter((h) => h.type === 'block' || WEBSITE_LOCK.includes(h.status as any))
      .map((h) => ({ start: new Date(h.startAt), end: new Date(h.endAt) }))
  }, [form?.carId, form?.editId, holdsByCar])


  const brands = useMemo(() => Array.from(new Set(cars.map((c) => c.brand).filter(Boolean))).sort(), [cars])
  const types = useMemo(() => Array.from(new Set(cars.map((c) => c.vehicleType).filter(Boolean) as string[])).sort(), [cars])
  const matchAvail = (id: string) => {
    if (!availF) return true
    const st = carStates.get(id)
    if (availF === 'free') return !st
    if (availF === 'soon') return st?.key === 'upcoming'
    return st != null && st.key !== 'upcoming' // busy = đang thuê / giữ / bận
  }
  const shownCars = useMemo(() => {
    const s = q.trim().toLowerCase()
    return cars.filter((c) =>
      (!s || carName(c).toLowerCase().includes(s) || (c.licensePlate ?? '').toLowerCase().includes(s)) &&
      (!brandF || c.brand === brandF) &&
      (!typeF || c.vehicleType === typeF) &&
      matchAvail(c.id))
  }, [cars, q, brandF, typeF, availF, carStates])
  useEffect(() => {
    if (shownCars.length && !shownCars.some((c) => c.id === selectedId)) setSelectedId(shownCars[0].id)
  }, [shownCars, selectedId])

  // Cửa sổ dữ liệu: tháng → lưới 6 tuần; năm → cả năm.
  const range = useMemo(() => {
    if (view === 'year') {
      return { from: new Date(cursor.getFullYear(), 0, 1).toISOString(), to: new Date(cursor.getFullYear() + 1, 0, 1).toISOString() }
    }
    const m = monthMatrix(cursor.getFullYear(), cursor.getMonth())
    return { from: m[0].toISOString(), to: new Date(m[41].getFullYear(), m[41].getMonth(), m[41].getDate() + 1).toISOString() }
  }, [view, cursor])

  useEffect(() => {
    if (!selectedId) { setEvents([]); return }
    setLoadingEv(true)
    let alive = true
    fetchCarSchedule(selectedId, range.from, range.to)
      .then((ev) => { if (alive) setEvents(ev) })
      .catch(() => { if (alive) setEvents([]) })
      .finally(() => { if (alive) setLoadingEv(false) })
    return () => { alive = false }
  }, [selectedId, range.from, range.to, reloadKey])

  const reload = () => setReloadKey((k) => k + 1)
  const selectedCar = cars.find((c) => c.id === selectedId)

  // ---------- Kéo chọn ----------
  useEffect(() => {
    const onUp = () => {
      const d = drag.current
      drag.current = null
      setDragTick((t) => t + 1)
      if (!d) return
      if (view === 'year') {
        const [a, b] = [d.anchor, d.end].sort()
        if (!d.moved) { const [y, m] = a.split('-').map(Number); setView('month'); setCursor(new Date(y, m - 1, 1)); return }
        const [y2, m2] = b.split('-').map(Number)
        openForm('rent', `${a}-01`, `${b}-${pad(lastDay(y2, m2 - 1))}`)
      } else {
        const [a, b] = [d.anchor, d.end].sort()
        openForm('rent', a, b)
      }
    }
    window.addEventListener('mouseup', onUp)
    return () => window.removeEventListener('mouseup', onUp)
  }, [view, selectedId])

  const onCellDown = (key: string) => { if (!selectedId) return; drag.current = { anchor: key, end: key, moved: false }; setDragTick((t) => t + 1) }
  const onCellEnter = (key: string) => { if (drag.current) { drag.current.end = key; drag.current.moved = drag.current.moved || key !== drag.current.anchor; setDragTick((t) => t + 1) } }
  const inDrag = (key: string) => { const d = drag.current; if (!d) return false; const [a, b] = [d.anchor, d.end].sort(); return key >= a && key <= b }
  void dragTick // đọc để ép re-render khi kéo
  const dragging = !!drag.current

  const openForm = (kind: 'rent' | 'block', from?: string, to?: string) => {
    if (!selectedId) return
    const f = from && from >= todayIso ? from : todayIso
    const t = to && to >= f ? to : f
    setForm({ kind, carId: selectedId, editId: null, userId: '', name: '', phone: '', email: '', status: 'contacted', from: f, fromTime: '08:00', to: t, toTime: '18:00', range: { from: dateOnly(f), to: dateOnly(t) }, pickup: 'self', deliveryAddr: emptyAddress, reason: '', deposit: '' })
  }

  const openEdit = (e: ScheduleEvent) => {
    const s = new Date(e.startAt); const en = new Date(e.endAt)
    const fd = ymd(s); const td = ymd(en)
    setForm({
      kind: e.type === 'block' ? 'block' : 'rent',
      carId: selectedId, editId: e.id,
      userId: '', name: e.type === 'block' ? '' : e.name, phone: e.phone, email: e.email ?? '',
      status: e.status ?? 'contacted',
      from: fd, fromTime: hm(s), to: td, toTime: hm(en), range: { from: dateOnly(fd), to: dateOnly(td) },
      pickup: 'self', deliveryAddr: emptyAddress,
      reason: e.type === 'block' ? e.name : '', deposit: e.deposit ? String(e.deposit) : '',
    })
  }

  const pickCustomer = (userId: string) => {
    setForm((f) => {
      if (!f) return f
      const c = customers.find((x) => x.id === userId)
      return { ...f, userId, name: c?.full_name || '', phone: c?.phone || '', email: c?.email || '' }
    })
  }

  const setPreset = (unit: 'day' | 'month' | 'year') => {
    if (!form) return
    const d = new Date(`${form.from}T00:00:00`)
    if (unit === 'day') d.setDate(d.getDate() + 1)
    else if (unit === 'month') d.setMonth(d.getMonth() + 1)
    else d.setFullYear(d.getFullYear() + 1)
    const td = ymd(d)
    setForm({ ...form, to: td, toTime: form.fromTime, range: { from: dateOnly(form.from), to: dateOnly(td) } })
  }

  const submit = async () => {
    if (!form) return
    if (!form.carId) { toast.error('Chọn xe'); return }
    if (form.from < todayIso) { toast.error('Không chọn ngày trong quá khứ'); return }
    // Lịch bận: chỉ theo NGÀY (cả ngày, end = ngày cuối + 1). Lịch thuê: theo giờ.
    const startAt = form.kind === 'block' ? toIso(form.from, '00:00') : toIso(form.from, form.fromTime)
    let endAt: string
    if (form.kind === 'block') { const d = dateOnly(form.to); d.setDate(d.getDate() + 1); endAt = d.toISOString() }
    else endAt = toIso(form.to, form.toTime)
    if (new Date(endAt).getTime() <= new Date(startAt).getTime()) { toast.error('Thời gian trả phải sau thời gian nhận'); return }
    if (form.kind === 'rent' && (!form.name.trim() || !form.phone.trim())) { toast.error('Chọn hoặc thêm khách hàng'); return }
    const cust = customers.find((c) => c.id === form.userId)
    const custAddr = cust ? [cust.address_detail, cust.ward_name, cust.province_name].filter(Boolean).join(', ') : ''
    if (form.kind === 'rent' && form.pickup === 'delivery' && !custAddr) { toast.error('Khách chưa có địa chỉ để giao xe'); return }
    setSaving(true)
    const deposit = Number(form.deposit) || 0
    const note = form.reason.trim() || undefined
    let r: { ok: boolean; msg?: string; cancelled?: number }
    if (form.editId) {
      r = form.kind === 'rent'
        ? await adminUpdateBooking(form.editId, { carId: form.carId, name: form.name.trim(), phone: form.phone.trim(), startAt, endAt, status: form.status, deposit })
        : await updateCarBlock(form.editId, { carId: form.carId, startAt, endAt, reason: note })
    } else {
      r = form.kind === 'rent'
        ? await adminCreateBooking({
            carId: form.carId, name: form.name.trim(), phone: form.phone.trim(), startAt, endAt,
            status: form.status, deposit,
            userId: form.userId || undefined,
            email: form.email || undefined,
            pickup: form.pickup,
            address: form.pickup === 'delivery' ? custAddr : undefined,
          })
        : await createCarBlock({ carId: form.carId, startAt, endAt, reason: note })
    }
    setSaving(false)
    if (r.ok) {
      toast.success(form.editId ? 'Đã cập nhật lịch' : form.kind === 'rent' ? 'Đã tạo lịch thuê' : 'Đã tạo lịch bận')
      if (r.cancelled) toast.info(`Đã tự huỷ ${r.cancelled} lịch khác trùng ngày (khách này đã cọc).`)
      setForm(null); reload()
    } else toast.error(r.msg || 'Không lưu được lịch')
  }

  // Hoàn thành ngay trên form (khi đang sửa): lịch thuê → Hoàn tất; lịch bận → gỡ khoá.
  const completeForm = async () => {
    if (!form?.editId) return
    setSaving(true)
    try {
      if (form.kind === 'rent') await updateInquiryStatus(form.editId, 'done')
      else await deleteCarBlock(form.editId)
      toast.success('Đã hoàn thành')
      setForm(null); reload()
    } catch (e: any) { toast.error(e?.message ?? 'Lỗi') } finally { setSaving(false) }
  }

  return (
    <div className="mx-auto flex h-full w-full min-h-0 max-w-[1600px] gap-4 p-4">
      {/* ---------- Cột trái: bộ lọc + danh sách xe ---------- */}
      <aside className="border-border bg-card hidden w-[19.5rem] shrink-0 flex-col rounded-2xl border shadow-sm lg:flex">
        {/* Bộ lọc */}
        <div className="border-border space-y-2.5 border-b p-3">
          <div className="flex items-center justify-between">
            <h1 className="inline-flex items-center gap-1.5 text-base font-bold">
              <CalendarDays className="text-primary size-4" /> Kho xe
            </h1>
            <span className="bg-secondary text-muted-foreground rounded-full px-2 py-0.5 text-xs font-bold">{shownCars.length}/{cars.length}</span>
          </div>
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm xe / biển số…" className="h-9 pl-8" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <PickerModal title="Chọn hãng xe" placeholder="Tất cả hãng" value={brandF} onChange={setBrandF}
              options={[{ value: '', label: 'Tất cả hãng' }, ...brands.map((b) => ({ value: b, label: b, logo: brandLogo[b] }))]} />
            <PickerModal title="Chọn loại xe" placeholder="Tất cả loại" value={typeF} onChange={setTypeF}
              options={[{ value: '', label: 'Tất cả loại' }, ...types.map((t) => ({ value: t, label: t }))]} />
          </div>
          {/* Lọc theo tình trạng */}
          <Combobox className="h-9" options={AVAIL_FILTERS.map((a) => ({ value: a.v, label: a.label }))} value={availF} onChange={(v) => setAvailF(v as typeof availF)} />
          {(q || brandF || typeF || availF) && (
            <button type="button" onClick={() => { setQ(''); setBrandF(''); setTypeF(''); setAvailF('') }}
              className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-xs font-medium">
              <X className="size-3.5" /> Xoá bộ lọc
            </button>
          )}
        </div>

        {/* Danh sách xe */}
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {shownCars.map((c) => {
            const st = carStates.get(c.id)
            const selected = c.id === selectedId
            const specs = [c.seats ? `${c.seats} chỗ` : '', TRANSMISSION_LABELS[c.transmission] ?? c.transmission].filter(Boolean).join(' · ')
            return (
              <div
                key={c.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(c.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedId(c.id) } }}
                className={cn('group relative cursor-pointer overflow-hidden rounded-xl border p-2 transition',
                  selected ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20' : 'border-border/70 hover:border-primary/40 hover:bg-secondary/50')}
              >
                {selected && <span className="bg-primary absolute inset-y-2 left-0 w-1 rounded-r-full" />}
                <div className="flex gap-2.5 pl-1">
                  <span className="bg-muted relative size-14 shrink-0 overflow-hidden rounded-lg">
                    {c.coverImage
                      ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" />
                      : <span className="text-muted-foreground grid h-full place-items-center"><Car className="size-5" /></span>}
                    <span className={cn('ring-card absolute bottom-0.5 right-0.5 size-3 rounded-full ring-2', st ? CAR_DOT[st.key] : 'bg-emerald-500')} title={st?.label ?? 'Sẵn sàng'} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="truncate text-sm font-bold">{[c.brand, c.model, c.version].filter(Boolean).join(' ')}</span>
                      {st && <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-bold', st.cls)}>{st.label}</span>}
                    </div>
                    {c.licensePlate && <div className="text-foreground/70 mt-0.5 text-[11px] font-semibold">{c.licensePlate}</div>}
                    {specs && <div className="text-muted-foreground truncate text-[11px]">{specs}</div>}
                    <div className="mt-1 flex items-center justify-between gap-2">
                      {c.dailyPrice != null && c.dailyPrice > 0
                        ? <span className="text-brand-green text-sm font-extrabold">{formatMoney(c.dailyPrice)}<span className="text-muted-foreground text-[10px] font-normal">/ngày</span></span>
                        : <span className="text-muted-foreground text-xs">Chưa có giá</span>}
                      <button type="button" onClick={(e) => { e.stopPropagation(); setInfoCarId(c.id) }}
                        className="text-muted-foreground hover:text-primary hover:border-primary inline-flex shrink-0 items-center gap-1 rounded-full border border-transparent px-1.5 py-0.5 text-[11px] font-semibold">
                        <Eye className="size-3.5" /> Chi tiết
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
          {shownCars.length === 0 && (
            <div className="text-muted-foreground flex flex-col items-center gap-2 p-8 text-center">
              <Car className="size-8 opacity-40" />
              <p className="text-sm">Không có xe phù hợp bộ lọc.</p>
            </div>
          )}
        </div>
      </aside>

      {/* ---------- Cột phải: lịch ---------- */}
      <div className="border-border bg-card flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm">
        {/* Chọn xe (chỉ mobile/tablet - sidebar bị ẩn) */}
        <div className="border-border space-y-2 border-b p-3 lg:hidden">
          <Combobox
            options={carOptions}
            value={selectedId}
            onChange={setSelectedId}
            searchable
            placeholder="Chọn xe để xem lịch…"
            emptyText="Không tìm thấy xe"
          />
          {selectedCar && (
            <>
              <div className="relative">
                <SelectedCarCard car={selectedCar} state={carStates.get(selectedId)} />
                <button type="button" onClick={() => setInfoCarId(selectedId)}
                  className="text-primary hover:bg-primary/5 absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border border-primary/40 bg-white px-2 py-0.5 text-[11px] font-semibold">
                  <Eye className="size-3.5" /> Chi tiết
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button size="sm" variant="outline" onClick={() => openForm('block')} disabled={!selectedId} className="gap-1.5"><Wrench className="size-4" /> Tạo lịch bận</Button>
                <Button size="sm" onClick={() => openForm('rent')} disabled={!selectedId} className="gap-1.5"><Plus className="size-4" /> Tạo lịch thuê</Button>
              </div>
            </>
          )}
        </div>

        {/* Thanh XE đang xem (desktop) */}
        {selectedCar && (
          <div className="border-border hidden items-center gap-3 border-b p-2 lg:flex">
            <span className="bg-muted size-11 shrink-0 overflow-hidden rounded-lg">
              {selectedCar.coverImage
                ? <img src={selectedCar.coverImage} alt="" className="h-full w-full object-cover" />
                : <span className="text-muted-foreground grid h-full place-items-center"><Car className="size-5" /></span>}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-bold leading-tight">{carName(selectedCar)}</span>
                {carStates.get(selectedId) && <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-bold', carStates.get(selectedId)!.cls)}>{carStates.get(selectedId)!.label}</span>}
              </div>
              <div className="text-muted-foreground text-xs">
                {carSub(selectedCar) && <span className="font-medium">{carSub(selectedCar)} · </span>}
                {selectedCar.dailyPrice ? <span className="text-brand-green font-semibold">{formatMoney(selectedCar.dailyPrice)}/ngày</span> : 'Chưa có giá'}
              </div>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setInfoCarId(selectedId)} className="gap-1.5"><Eye className="size-4" /> Chi tiết xe</Button>
              <Button size="sm" variant="outline" onClick={() => openForm('block')} disabled={!selectedId} className="gap-1.5"><Wrench className="size-4" /> Tạo lịch bận</Button>
              <Button size="sm" onClick={() => openForm('rent')} disabled={!selectedId} className="gap-1.5"><Plus className="size-4" /> Tạo lịch thuê</Button>
            </div>
          </div>
        )}

        {/* Thanh công cụ */}
        <div className="border-border flex flex-wrap items-center gap-x-3 gap-y-2 border-b p-2">
          <div className="border-border flex items-center rounded-lg border">
            <button type="button" title="Trước" onClick={() => setCursor(view === 'year' ? new Date(cursor.getFullYear() - 1, 0, 1) : new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className="hover:bg-secondary grid size-8 place-items-center rounded-l-lg"><ChevronLeft className="size-4" /></button>
            <button type="button" onClick={() => { const d = new Date(); setCursor(new Date(d.getFullYear(), view === 'year' ? 0 : d.getMonth(), 1)) }} className="hover:bg-secondary border-border border-x px-3 text-sm font-semibold">Hôm nay</button>
            <button type="button" title="Sau" onClick={() => setCursor(view === 'year' ? new Date(cursor.getFullYear() + 1, 0, 1) : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className="hover:bg-secondary grid size-8 place-items-center rounded-r-lg"><ChevronRight className="size-4" /></button>
          </div>
          <span className="text-lg font-bold">{view === 'year' ? `Năm ${cursor.getFullYear()}` : `Tháng ${cursor.getMonth() + 1}, ${cursor.getFullYear()}`}</span>
          {loadingEv && <Loader2 className="text-muted-foreground size-4 animate-spin" />}

          <div className="ml-auto flex items-center gap-2">
            <div className="border-border bg-secondary/40 flex rounded-lg border p-0.5 text-sm">
              {(['month', 'year'] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={cn('rounded-md px-3 py-1 font-medium transition', view === v ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground')}>
                  {v === 'month' ? 'Tháng' : 'Năm'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chú thích - gọn, nhạt */}
        <div className="text-muted-foreground border-border flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-1.5 text-[11px]">
          {STATUS_FLOW.concat(['cancelled']).map((s) => (
            <span key={s} className="inline-flex items-center gap-1">
              <span className={cn('size-2 rounded-full', INQUIRY_STATUS[s].dot)} /> {INQUIRY_STATUS[s].label}
              {WEBSITE_LOCK.includes(s) && <Lock className="size-2.5 text-rose-500" />}
            </span>
          ))}
          <span className="inline-flex items-center gap-1"><span className={cn('size-2 rounded-full', BLOCK_META.dot)} /> {BLOCK_META.label} <Lock className="size-2.5 text-rose-500" /></span>
          <span className="ml-auto inline-flex items-center gap-1"><Lock className="size-2.5 text-rose-500" /> khoá lịch web</span>
        </div>

        {/* Lưới lịch */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {view === 'month' ? (
            <MonthGrid cursor={cursor} events={events} dragging={dragging} onDown={onCellDown} onEnter={onCellEnter} inDrag={inDrag} onEvent={setDetail} />
          ) : (
            <YearGrid cursor={cursor} events={events} onDown={onCellDown} onEnter={onCellEnter} inDrag={inDrag} />
          )}
        </div>
      </div>

      {/* Dialog tạo / sửa lịch - bố cục 2 cột: thông tin | lịch */}
      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-w-lg" isDirty={!!form && !form.editId && !!form.carId}>
          {form && (() => {
            const formCar = cars.find((c) => c.id === form.carId)
            const daily = formCar?.dailyPrice ?? 0
            const selCust = customers.find((c) => c.id === form.userId)
            const custAddr = selCust ? [selCust.address_detail, selCust.ward_name, selCust.province_name].filter(Boolean).join(', ') : ''
            const isBlock = form.kind === 'block'
            const startIso = isBlock ? toIso(form.from, '00:00') : toIso(form.from, form.fromTime)
            const endIso = isBlock ? (() => { const d = dateOnly(form.to); d.setDate(d.getDate() + 1); return d.toISOString() })() : toIso(form.to, form.toTime)
            const days = daysBetween(startIso, endIso)
            const total = daily * days
            const invalidTime = new Date(endIso).getTime() <= new Date(startIso).getTime()
            const clash = formBusy.find((b) => new Date(startIso) < b.end && new Date(endIso) > b.start)
            const rangeLabel = isBlock ? `${dmy(dateOnly(form.from))} → ${dmy(dateOnly(form.to))}` : fmtRange(startIso, endIso)
            const dayPriceFn = form.kind === 'rent' && daily > 0 ? () => `${Math.round(daily / 1000)}K` : undefined

            const isRent = form.kind === 'rent'
            const title = `${form.editId ? 'Sửa' : 'Tạo'} lịch ${isRent ? 'thuê' : 'bận'}`
            const subtitle = isRent ? 'Đặt xe cho khách và chọn thời gian thuê' : 'Khoá xe (bảo dưỡng / giữ riêng) trong khoảng thời gian'

            return (
              <>
                {/* Header */}
                <DialogHeader className="flex-row items-center gap-3 space-y-0 pr-14">
                  <span className={cn('grid size-11 shrink-0 place-items-center rounded-xl', isRent ? 'bg-primary/10 text-primary' : 'bg-orange-100 text-orange-600')}>
                    {isRent ? <KeyRound className="size-5" /> : <Wrench className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <DialogTitle className="text-lg font-bold leading-tight">{title}</DialogTitle>
                    <p className="text-muted-foreground truncate text-xs">{subtitle}</p>
                  </div>
                </DialogHeader>

                {/* Body - 1 cột gọn (lịch nằm trong popup riêng) */}
                <DialogBody className="space-y-5">
                  {/* Xe */}
                  <div>
                    <SectionLabel icon={Car}>Xe</SectionLabel>
                    <CarPicker cars={cars} value={form.carId} states={carStates} disabled={!!form.editId} onChange={(v) => setForm({ ...form, carId: v })} />
                    <SelectedCarCard car={formCar} state={carStates.get(form.carId)} />
                  </div>

                  {isRent && (
                    <>
                      {/* Khách hàng */}
                      <div>
                        <SectionLabel icon={User}>Khách hàng</SectionLabel>
                        {form.editId ? (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="Họ tên khách"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nguyễn Văn A" /></Field>
                            <Field label="Số điện thoại"><Input value={form.phone} inputMode="tel" onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09xxxxxxxx" /></Field>
                          </div>
                        ) : (
                          <>
                            <div className="flex gap-2">
                              <div className="min-w-0 flex-1">
                                <Combobox options={customerOptions} value={form.userId} onChange={pickCustomer} searchable
                                  placeholder={customerOptions.length ? 'Chọn khách hàng…' : 'Chưa có khách'} emptyText="Không tìm thấy khách" disabled={!customerOptions.length} />
                              </div>
                              <Button type="button" variant="outline" onClick={() => setAddCust(true)} className="shrink-0 gap-1.5"><UserPlus className="size-4" /> Thêm</Button>
                            </div>
                            {form.userId && form.name && (
                              <div className="border-border mt-2 flex items-center gap-2.5 rounded-lg border p-2.5">
                                <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold">{form.name.charAt(0).toUpperCase()}</span>
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-semibold">{form.name}</div>
                                  <div className="text-muted-foreground truncate text-xs">{form.phone}{form.email && ` · ${form.email}`}</div>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Giao nhận xe */}
                      <div>
                        <SectionLabel icon={MapPin}>Giao nhận xe</SectionLabel>
                        <div className="grid grid-cols-2 gap-2">
                          {([['self', 'Khách tự đến', MapPin], ['delivery', 'Giao tận nơi', Truck]] as const).map(([m, label, Icon]) => (
                            <button key={m} type="button" onClick={() => setForm({ ...form, pickup: m })}
                              className={cn('flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold transition',
                                form.pickup === m ? 'border-primary bg-primary/5 text-primary shadow-sm' : 'border-border text-muted-foreground hover:border-primary/40')}>
                              <Icon className="size-4" /> {label}
                            </button>
                          ))}
                        </div>
                        {form.pickup === 'delivery' && (
                          <div className="border-border mt-3 rounded-lg border p-3 text-sm">
                            {custAddr
                              ? <span className="flex items-start gap-1.5"><MapPin className="text-primary mt-0.5 size-3.5 shrink-0" /> <span>Giao đến địa chỉ khách: <b>{custAddr}</b></span></span>
                              : <span className="flex items-start gap-1.5 text-amber-600"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" /> Khách chưa có địa chỉ. Hãy chọn khách có địa chỉ (hoặc thêm địa chỉ khi tạo khách mới).</span>}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Thời gian */}
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-muted-foreground flex items-center gap-1.5 text-[11px] font-bold uppercase"><Clock className="size-3.5" /> Thời gian {isRent ? 'thuê' : 'bận'}</span>
                      <div className="flex gap-1">
                        {([['day', '1 ngày'], ['month', '1 tháng'], ['year', '1 năm']] as const).map(([u, l]) => (
                          <button key={u} type="button" onClick={() => setPreset(u)} className="border-border hover:border-primary hover:text-primary rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors">{l}</button>
                        ))}
                      </div>
                    </div>
                    <ScheduleDatePicker
                      from={form.from} fromTime={form.fromTime} to={form.to} toTime={form.toTime}
                      withTime={isRent} minDate={todayIso} months={pickerMonths} busy={formBusy} dayPrice={dayPriceFn}
                      onChange={(v) => setForm({ ...form, ...v })}
                    />
                    {clash ? (
                      <div className="mt-2 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-700">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                        <span><b>Xe đã bận</b> từ {fmtRange(clash.start.toISOString(), clash.end.toISOString())}. Vui lòng chọn khoảng khác.</span>
                      </div>
                    ) : invalidTime ? (
                      <div className="mt-2 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
                        <TriangleAlert className="size-4 shrink-0" /> Thời gian trả phải sau thời gian nhận.
                      </div>
                    ) : null}
                  </div>

                  {isRent && (
                    <div>
                      <SectionLabel icon={Wallet}>Chi tiết đơn</SectionLabel>
                      <Field label="Trạng thái">
                        <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(form.editId ? STATUS_FLOW : CREATE_STATUSES).map((s) => <SelectItem key={s} value={s}>{INQUIRY_STATUS[s].label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </Field>
                      {daily > 0 && (
                        <div className="border-primary/20 bg-primary/[0.04] mt-3 flex items-center justify-between rounded-xl border p-3.5">
                          <span className="text-muted-foreground text-sm">{formatMoney(daily)} × {days} ngày</span>
                          <span className="text-primary text-xl font-extrabold">{formatMoney(total)}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {!isRent && (
                    <div>
                      <SectionLabel icon={Wrench}>Lý do tạm khoá</SectionLabel>
                      <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} rows={3} className="resize-none bg-white dark:bg-background" placeholder="Bảo dưỡng, giữ xe riêng…" />
                    </div>
                  )}
                </DialogBody>

                {/* Footer */}
                <DialogFooter className="flex-row flex-wrap items-center justify-between gap-3 sm:justify-between">
                  <div className="border-border inline-flex min-w-0 items-center gap-2.5 rounded-xl border bg-background px-3 py-2">
                    <Clock className="text-primary size-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold leading-tight">{rangeLabel}</div>
                      <div className="text-muted-foreground text-[11px]">{isRent ? 'Thời gian thuê' : 'Thời gian bận'} · <span className="text-foreground font-semibold">{days} ngày</span></div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button variant="outline" onClick={() => setForm(null)} disabled={saving}>Huỷ</Button>
                    {form.editId && (
                      <Button variant="outline" onClick={completeForm} disabled={saving} className="border-emerald-300 gap-1.5 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700">
                        <CheckCircle2 className="size-4" /> Hoàn thành
                      </Button>
                    )}
                    <Button variant="brand" onClick={submit} disabled={saving || !!clash || invalidTime} className="min-w-[9rem] gap-1.5">
                      {saving ? <Loader2 className="size-4 animate-spin" /> : isRent ? <KeyRound className="size-4" /> : <Wrench className="size-4" />}
                      {form.editId ? 'Lưu thay đổi' : `Tạo lịch ${isRent ? 'thuê' : 'bận'}`}
                    </Button>
                  </div>
                </DialogFooter>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Chi tiết sự kiện */}
      <EventDetailDialog
        event={detail}
        car={selectedCar}
        onClose={() => setDetail(null)}
        onChanged={() => { setDetail(null); reload() }}
        onReload={reload}
        onEdit={(e) => { setDetail(null); openEdit(e) }}
        onAskDelete={(e) => { setDetail(null); setDel(e) }}
      />

      {/* Xem chi tiết xe */}
      <CarInfoModal carId={infoCarId} onOpenChange={(o) => !o && setInfoCarId(null)} />

      {/* Thêm khách mới → tạo tài khoản, reload danh sách & tự chọn */}
      <AddCustomerModal
        open={addCust}
        onClose={() => setAddCust(false)}
        onCreated={(c) => {
          setForm((f) => (f ? { ...f, userId: c.id, name: c.name, phone: c.phone, email: c.email } : f))
          queryClient.invalidateQueries({ queryKey: ['customers'] })
          setAddCust(false)
          toast.success('Đã thêm khách & chọn vào lịch')
        }}
      />

      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title="Xoá lịch này?"
        description={del ? `${del.type === 'block' ? 'Lịch bận' : `Lịch của ${del.name}`} - ${fmtRange(del.startAt, del.endAt)}. Xoá sẽ mở lại xe cho khoảng này.` : ''}
        confirmText="Xoá"
        destructive
        onConfirm={async () => {
          if (!del) return
          try { del.type === 'block' ? await deleteCarBlock(del.id) : await deleteInquiry(del.id); toast.success('Đã xoá lịch'); setDel(null); reload() }
          catch (e: any) { toast.error(e?.message ?? 'Không xoá được') }
        }}
      />
    </div>
  )
}

/* ---------------- Lịch chọn khoảng - TỰ VIẾT, kéo/bấm để chọn ----------------
 * Không dùng react-day-picker. Bấm 1 ngày = 1 ngày; giữ & kéo qua nhiều ngày =
 * chọn khoảng. Cha giữ from/to (chuỗi ymd); lúc kéo hiển thị xem trước nội bộ. */
function RangeCalendar({ from, to, onChange, minDate, busy, dayPrice, months }: {
  from: string; to: string
  onChange: (from: string, to: string) => void
  minDate: string
  busy: { start: Date; end: Date }[]
  dayPrice?: (d: Date) => string | undefined
  months: number
}) {
  const [cursor, setCursor] = useState(() => { const d = new Date(`${from}T00:00:00`); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const [anchor, setAnchor] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const dragging = useRef(false)
  const anchorRef = useRef<string | null>(null)
  const hoverRef = useRef<string | null>(null)
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange

  useEffect(() => {
    const onUp = () => {
      if (!dragging.current) return
      dragging.current = false
      const a0 = anchorRef.current
      if (a0) { const [a, b] = [a0, hoverRef.current ?? a0].sort(); onChangeRef.current(a, b) }
      anchorRef.current = null; hoverRef.current = null
      setAnchor(null); setHover(null)
    }
    window.addEventListener('mouseup', onUp)
    return () => window.removeEventListener('mouseup', onUp)
  }, [])

  const isBusyDay = (day: Date) => {
    const ds = new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime()
    const de = ds + 86_400_000
    return busy.some((b) => b.start.getTime() < de && b.end.getTime() > ds)
  }
  const [lo, hi] = anchor ? [anchor, hover ?? anchor].sort() : [from, to]

  const renderMonth = (offset: number) => {
    const mDate = new Date(cursor.getFullYear(), cursor.getMonth() + offset, 1)
    const cells = monthMatrix(mDate.getFullYear(), mDate.getMonth())
    return (
      <div key={offset} className="min-w-[15.5rem] flex-1">
        <div className="mb-2 text-center text-sm font-bold">Tháng {mDate.getMonth() + 1} {mDate.getFullYear()}</div>
        <div className="text-muted-foreground grid grid-cols-7 text-center text-[11px] font-bold uppercase">
          {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => <div key={d} className={cn('py-1', i === 6 && 'text-rose-500')}>{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            if (day.getMonth() !== mDate.getMonth()) return <div key={i} className="h-10" />
            const key = ymd(day)
            const past = key < minDate
            const busyDay = isBusyDay(day)
            const disabled = past || busyDay
            const inRange = key >= lo && key <= hi
            const isStart = key === lo
            const isEnd = key === hi
            const isToday = key === todayIso
            const price = dayPrice?.(day)
            return (
              <button key={i} type="button"
                onMouseDown={() => { if (disabled) return; dragging.current = true; anchorRef.current = key; hoverRef.current = key; setAnchor(key); setHover(key) }}
                onMouseEnter={() => { if (dragging.current && !busyDay && !past) { hoverRef.current = key; setHover(key) } }}
                className={cn('relative flex h-10 select-none flex-col items-center justify-center rounded-none text-[13px] transition-colors',
                  past ? 'text-muted-foreground/40 cursor-not-allowed'
                    : busyDay ? 'cursor-not-allowed bg-slate-100 text-slate-400 line-through'
                      : !inRange ? 'cursor-pointer hover:bg-primary/10'
                        : 'cursor-pointer',
                  inRange && !disabled && (isStart || isEnd
                    ? 'bg-primary text-primary-foreground font-bold'
                    : 'bg-primary/15 text-foreground font-medium'),
                  isToday && !inRange && 'text-primary font-extrabold')}
              >
                <span>{day.getDate()}</span>
                {price && !busyDay && !past && <span className="text-[9px] leading-none opacity-60">{price}</span>}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="w-full select-none">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} className="border-border hover:bg-secondary grid size-8 place-items-center rounded-lg border"><ChevronLeft className="size-4" /></button>
        <span className="text-muted-foreground text-[11px] font-medium">Bấm hoặc kéo để chọn khoảng ngày</span>
        <button type="button" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} className="border-border hover:bg-secondary grid size-8 place-items-center rounded-lg border"><ChevronRight className="size-4" /></button>
      </div>
      <div className="flex gap-5">
        {Array.from({ length: months }, (_, i) => renderMonth(i))}
      </div>
    </div>
  )
}

/** Ô "Nhận xe / Trả xe" gọn - bấm mở POPUP chọn lịch (kéo/bấm) + giờ. */
export function ScheduleDatePicker({ from, fromTime, to, toTime, withTime, minDate, busy, dayPrice, months, onChange }: {
  from: string; fromTime: string; to: string; toTime: string
  withTime: boolean; minDate: string
  busy: { start: Date; end: Date }[]
  dayPrice?: (d: Date) => string | undefined
  months: number
  onChange: (v: { from: string; fromTime: string; to: string; toTime: string }) => void
}) {
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(from)
  const [ft, setFt] = useState(fromTime)
  const [t, setT] = useState(to)
  const [tt, setTt] = useState(toTime)
  useEffect(() => { if (open) { setF(from); setFt(fromTime); setT(to); setTt(toTime) } }, [open, from, fromTime, to, toTime])

  const label = (d: string, tm: string) => {
    const dd = new Date(`${d}T00:00:00`)
    const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][dd.getDay()]
    const base = `${wd}, ${pad(dd.getDate())}/${pad(dd.getMonth() + 1)}`
    return withTime ? `${tm} · ${base}` : base
  }
  const endForDays = withTime ? toIso(t, tt) : (() => { const x = dateOnly(t); x.setDate(x.getDate() + 1); return x.toISOString() })()
  const days = daysBetween(withTime ? toIso(f, ft) : toIso(f, '00:00'), endForDays)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="border-border hover:border-primary/60 grid w-full grid-cols-2 divide-x divide-border overflow-hidden rounded-xl border text-left transition-colors">
        {([['Nhận xe', from, fromTime], ['Trả xe', to, toTime]] as const).map(([lab, d, tm], i) => (
          <span key={i} className="flex items-center gap-2.5 px-3.5 py-2.5">
            <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg"><CalendarDays className="size-4" /></span>
            <span className="min-w-0">
              <span className="text-muted-foreground block text-[11px] font-medium">{lab}</span>
              <span className="block truncate text-sm font-bold">{label(d, tm)}</span>
            </span>
          </span>
        ))}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-fit">
          <DialogHeader>
            <DialogTitle>Chọn thời gian {withTime ? 'thuê' : 'bận'}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <RangeCalendar from={f} to={t} minDate={minDate} months={months} busy={busy} dayPrice={dayPrice} onChange={(a, b) => { setF(a); setT(b) }} />
            {withTime && (
              <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div><div className="text-muted-foreground mb-1 text-xs font-semibold">Giờ nhận</div><Combobox radio boxedChevron searchable={false} options={TIME_OPTS} value={ft} onChange={setFt} className="h-11 rounded-xl" /></div>
                <span className="bg-primary/10 text-primary mb-2.5 grid size-8 shrink-0 place-items-center rounded-full"><ArrowRight className="size-4" /></span>
                <div><div className="text-muted-foreground mb-1 text-xs font-semibold">Giờ trả</div><Combobox radio boxedChevron searchable={false} options={TIME_OPTS} value={tt} onChange={setTt} className="h-11 rounded-xl" /></div>
              </div>
            )}
          </DialogBody>
          <DialogFooter className="flex-row items-center justify-between gap-3 sm:justify-between">
            <div className="text-sm text-muted-foreground">Thời gian: <b className="text-foreground">{days} ngày</b></div>
            <Button variant="brand" onClick={() => { onChange({ from: f, fromTime: ft, to: t, toTime: tt }); setOpen(false) }} className="min-w-[8rem]">Áp dụng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/* ---------------- Lưới THÁNG (ngày) - thanh sự kiện liền mạch nhiều ngày ---------------- */
const LANES_VISIBLE = 3
const LANE_H = 22 // px mỗi làn
const LANE_TOP = 30 // px chừa cho số ngày

type Seg = { e: ScheduleEvent; startCol: number; endCol: number; realStart: boolean; realEnd: boolean; lane: number }
const dayDiff = (aMs: number, bMs: number) => Math.round((bMs - aMs) / 86_400_000)

/** Xếp các sự kiện trong 1 tuần thành segment + làn (lane) không chồng nhau. */
function weekSegments(events: ScheduleEvent[], week: Date[]): Seg[] {
  const w0 = new Date(week[0].getFullYear(), week[0].getMonth(), week[0].getDate()).getTime()
  const wEnd = w0 + 7 * 86_400_000
  const segs: Omit<Seg, 'lane'>[] = []
  for (const e of events) {
    const s = new Date(e.startAt).getTime()
    const eEnd = new Date(e.endAt).getTime()
    if (s >= wEnd || eEnd <= w0) continue
    const startMid = new Date(s); startMid.setHours(0, 0, 0, 0)
    const lastMid = new Date(eEnd - 1); lastMid.setHours(0, 0, 0, 0) // ngày phủ cuối cùng
    const startCol = Math.max(0, Math.min(6, dayDiff(w0, startMid.getTime())))
    const endCol = Math.max(0, Math.min(6, dayDiff(w0, lastMid.getTime())))
    segs.push({ e, startCol, endCol, realStart: s >= w0, realEnd: eEnd <= wEnd })
  }
  segs.sort((a, b) => a.startCol - b.startCol || (b.endCol - b.startCol) - (a.endCol - a.startCol))
  const laneEnds: number[] = []
  return segs.map((sg) => {
    let lane = 0
    while (lane < laneEnds.length && laneEnds[lane] >= sg.startCol) lane++
    laneEnds[lane] = sg.endCol
    return { ...sg, lane }
  })
}

function MonthGrid({ cursor, events, dragging, onDown, onEnter, inDrag, onEvent }: {
  cursor: Date; events: ScheduleEvent[]; dragging: boolean
  onDown: (k: string) => void; onEnter: (k: string) => void; inDrag: (k: string) => boolean
  onEvent: (e: ScheduleEvent) => void
}) {
  const cells = monthMatrix(cursor.getFullYear(), cursor.getMonth())
  const weeks = Array.from({ length: 6 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
  return (
    <div className="border-border overflow-hidden">
      {/* Đầu cột thứ */}
      <div className="text-muted-foreground bg-muted/50 grid grid-cols-7 border-b text-center text-[11px] font-bold uppercase">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d, i) => (
          <div key={d} className={cn('py-2', i === 6 && 'text-rose-500')}>{d}</div>
        ))}
      </div>

      {weeks.map((week, wi) => {
        const segs = weekSegments(events, week)
        const laneCount = Math.min(LANES_VISIBLE, segs.reduce((m, s) => Math.max(m, s.lane + 1), 0))
        const minH = Math.max(90, LANE_TOP + laneCount * LANE_H + 8)
        return (
          <div key={wi} className="relative border-b last:border-b-0" style={{ minHeight: minH }}>
            {/* Ô ngày (nền + số + kéo chọn) */}
            <div className="grid grid-cols-7">
              {week.map((day, col) => {
                const key = ymd(day)
                const inMonth = day.getMonth() === cursor.getMonth()
                const isToday = key === todayIso
                const past = key < todayIso
                const isWeekend = col === 6
                const overflow = segs.filter((s) => s.lane >= LANES_VISIBLE && s.startCol <= col && s.endCol >= col).length
                return (
                  <div
                    key={col}
                    onMouseDown={() => !past && onDown(key)}
                    onMouseEnter={() => onEnter(key)}
                    style={{ minHeight: minH }}
                    className={cn('group/cell border-border/50 relative select-none border-r p-1.5 transition last:border-r-0',
                      !inMonth && 'bg-muted/20',
                      isWeekend && inMonth && 'bg-rose-50/30',
                      past ? 'opacity-50' : 'cursor-pointer hover:bg-primary/[0.04]',
                      inDrag(key) && !past && 'bg-primary/10')}
                  >
                    <span className={cn('inline-grid size-6 place-items-center rounded-full text-[13px] font-semibold',
                      isToday ? 'bg-primary text-primary-foreground shadow-sm' : isWeekend && inMonth ? 'text-rose-500' : inMonth ? 'text-foreground' : 'text-muted-foreground/50')}>
                      {day.getDate()}
                    </span>
                    {!past && inMonth && (
                      <span className="text-primary/40 pointer-events-none absolute right-1.5 top-1.5 opacity-0 transition group-hover/cell:opacity-100"><Plus className="size-3.5" /></span>
                    )}
                    {overflow > 0 && <span className="text-muted-foreground absolute bottom-1 right-1.5 text-[10px] font-semibold">+{overflow}</span>}
                  </div>
                )
              })}
            </div>

            {/* Thanh sự kiện liền mạch (đè lên ô) */}
            <div className="pointer-events-none absolute inset-0">
              {segs.filter((s) => s.lane < LANES_VISIBLE).map((s) => {
                const c = eventColor(s.e)
                const span = s.endCol - s.startCol + 1
                return (
                  <button
                    key={s.e.id}
                    type="button"
                    onMouseDown={(ev) => ev.stopPropagation()}
                    onClick={() => onEvent(s.e)}
                    title={s.e.type === 'block' ? 'Lịch bận' : s.e.name}
                    style={{
                      left: `calc(${(s.startCol / 7) * 100}% + 3px)`,
                      width: `calc(${(span / 7) * 100}% - 6px)`,
                      top: LANE_TOP + s.lane * LANE_H,
                      height: LANE_H - 4,
                    }}
                    className={cn('absolute flex items-center gap-1 truncate border px-1.5 text-[11px] font-semibold shadow-sm transition',
                      dragging ? 'pointer-events-none' : 'pointer-events-auto hover:brightness-[0.97] hover:shadow',
                      c.bar,
                      s.realStart ? 'rounded-l-md' : 'rounded-l-none border-l-0',
                      s.realEnd ? 'rounded-r-md' : 'rounded-r-none border-r-0')}
                  >
                    {s.realStart && <span className={cn('size-1.5 shrink-0 rounded-full', c.dot)} />}
                    <span className="truncate">{!s.realStart && '‹ '}{s.e.type === 'block' ? 'Bận' : s.e.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Lưới NĂM (tháng) ---------------- */
function YearGrid({ cursor, events, onDown, onEnter, inDrag }: {
  cursor: Date; events: ScheduleEvent[]
  onDown: (k: string) => void; onEnter: (k: string) => void; inDrag: (k: string) => boolean
}) {
  const y = cursor.getFullYear()
  const now = new Date()
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 12 }, (_, m) => {
        const key = `${y}-${pad(m + 1)}`
        const evs = eventsInMonth(events, y, m)
        const isPastMonth = new Date(y, m + 1, 0) < new Date(todayIso)
        const isCurrent = y === now.getFullYear() && m === now.getMonth()
        return (
          <div key={m}
            onMouseDown={() => !isPastMonth && onDown(key)}
            onMouseEnter={() => onEnter(key)}
            className={cn('group/mon relative min-h-[104px] select-none rounded-xl border p-3 transition',
              isPastMonth ? 'border-border/60 bg-muted/20 opacity-70'
                : isCurrent ? 'border-primary/40 ring-primary/20 bg-primary/[0.03] cursor-pointer ring-1'
                  : 'border-border hover:border-primary/40 hover:bg-secondary/30 cursor-pointer',
              inDrag(key) && !isPastMonth && '!ring-2 !ring-primary bg-primary/5')}
          >
            <div className="flex items-center justify-between">
              <span className={cn('font-bold', isCurrent && 'text-primary')}>Tháng {m + 1}</span>
              {evs.length > 0 && <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-bold">{evs.length}</span>}
            </div>
            {evs.length === 0 ? (
              <div className="text-muted-foreground/60 mt-3 text-xs">Chưa có lịch</div>
            ) : (
              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                {evs.slice(0, 10).map((e) => <span key={e.id} className={cn('size-2.5 rounded-full', eventColor(e).dot)} title={e.type === 'block' ? 'Lịch bận' : e.name} />)}
                {evs.length > 10 && <span className="text-muted-foreground text-[10px] font-semibold">+{evs.length - 10}</span>}
              </div>
            )}
            {!isPastMonth && <span className="text-primary/40 pointer-events-none absolute bottom-2 right-2 opacity-0 transition group-hover/mon:opacity-100"><Plus className="size-4" /></span>}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Chi tiết sự kiện ---------------- */
function EventDetailDialog({ event, car, onClose, onChanged, onReload, onEdit, onAskDelete }: {
  event: ScheduleEvent | null; car?: CarListItem
  onClose: () => void; onChanged: () => void; onReload: () => void; onEdit: (e: ScheduleEvent) => void; onAskDelete: (e: ScheduleEvent) => void
}) {
  const [busy, setBusy] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  useEffect(() => { if (event) { setCancelling(false); setReason('') } }, [event])
  if (!event) return null
  const isBooking = event.type === 'booking'
  const meta = eventColor(event)
  const next = isBooking ? NEXT_STATUS[event.status ?? ''] : null
  const carDaily = car?.dailyPrice ?? 0
  const locksWeb = isBooking ? WEBSITE_LOCK.includes((event.status ?? '') as any) : true
  const phone = event.phone.replace(/\s/g, '')
  const days = daysBetween(event.startAt, event.endAt)
  const total = carDaily * days

  const advance = async () => {
    if (!next) return
    setBusy(true)
    try {
      const r = await updateInquiryStatus(event.id, next.to)
      toast.success(`Đã chuyển: ${INQUIRY_STATUS[next.to].label}`)
      if (r?.cancelled) toast.info(`Đã tự huỷ ${r.cancelled} lịch khác trùng ngày.`)
      onChanged()
    } catch (e: any) { toast.error(e?.message ?? 'Lỗi') } finally { setBusy(false) }
  }
  const doCancel = async () => {
    if (!reason.trim()) { toast.error('Nhập lý do huỷ'); return }
    setBusy(true)
    try { await cancelInquiry(event.id, reason.trim()); toast.success('Đã huỷ lịch'); onChanged() }
    catch (e: any) { toast.error(e?.message ?? 'Lỗi') } finally { setBusy(false) }
  }
  // Hoàn thành lịch bận = gỡ khoá xe (xoá block).
  const completeBlock = async () => {
    setBusy(true)
    try { await deleteCarBlock(event.id); toast.success('Đã hoàn thành lịch bận'); onChanged() }
    catch (e: any) { toast.error(e?.message ?? 'Lỗi') } finally { setBusy(false) }
  }

  return (
    <Dialog open={!!event} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md" allowBackdropClose>
        {/* Header cố định */}
        <DialogHeader className="pr-12">
          <DialogTitle className="flex items-center gap-2">
            {isBooking ? <><KeyRound className="text-primary size-5" /> Chi tiết lịch thuê</> : <><Wrench className="text-primary size-5" /> Chi tiết lịch bận</>}
          </DialogTitle>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant={meta.variant}>{meta.label}</Badge>
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
              locksWeb ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600')}>
              {locksWeb ? <><Lock className="size-3" /> Khoá web</> : <><LockOpen className="size-3" /> Chưa khoá web</>}
            </span>
            {event.createdAt && <span className="text-muted-foreground ml-auto text-xs">Tạo {dmy(new Date(event.createdAt))}</span>}
          </div>
        </DialogHeader>

        {/* Nội dung cuộn */}
        <DialogBody className="space-y-3">
          {car ? <SelectedCarCard car={car} showState={false} /> : <div className="text-muted-foreground text-sm">Xe (chưa rõ)</div>}

          {isBooking ? (
            <div className="border-border flex items-center gap-3 rounded-xl border p-3">
              <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold">
                {event.name.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">{event.name}</div>
                <a href={`tel:${phone}`} className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-sm"><Phone className="size-3.5" /> {event.phone || '-'}</a>
                {event.email && <div className="text-muted-foreground truncate text-xs">{event.email}</div>}
              </div>
              {phone && (
                <div className="flex shrink-0 gap-1.5">
                  <a href={`tel:${phone}`} className="border-border hover:border-primary hover:text-primary grid size-9 place-items-center rounded-lg border" title="Gọi"><Phone className="size-4" /></a>
                  <a href={zaloLink(phone)} target="_blank" rel="noreferrer" className="border-border hover:border-primary grid size-9 place-items-center rounded-lg border" title="Nhắn Zalo"><ZaloLogo className="size-4 rounded" /></a>
                </div>
              )}
            </div>
          ) : (
            event.name && <div className="border-border rounded-xl border p-3 text-sm"><span className="text-muted-foreground">Lý do: </span><span className="font-medium">{event.name}</span></div>
          )}

          {/* Thời gian */}
          <div className="border-border flex items-center gap-2 rounded-xl border p-3 text-sm">
            <Clock className="text-muted-foreground size-4 shrink-0" />
            <span className="font-medium">{fmtRange(event.startAt, event.endAt)}</span>
            <span className="bg-primary/10 text-primary ml-auto rounded-full px-2 py-0.5 text-xs font-bold">{days} ngày</span>
          </div>

          {event.note && <div className="border-border rounded-xl border p-3 text-sm"><span className="text-muted-foreground">Ghi chú: </span>{event.note}</div>}

          {/* Giá (không hiển thị cọc / còn lại) */}
          {isBooking && carDaily > 0 && (
            <div className="border-border bg-secondary/40 flex items-center justify-between rounded-xl border p-3 text-sm">
              <span className="text-muted-foreground">{formatMoney(carDaily)} × {days} ngày</span>
              <span className="text-primary text-lg font-extrabold">{formatMoney(total)}</span>
            </div>
          )}

          {/* Lý do huỷ - CHỈ khi đã huỷ */}
          {event.status === 'cancelled' && event.cancelReason && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600"><b>Lý do huỷ:</b> {event.cancelReason}</div>
          )}
        </DialogBody>

        {/* Footer cố định */}
        <DialogFooter className="block">
          {cancelling ? (
            <div className="space-y-2">
              <div className="text-muted-foreground text-xs font-medium">Lý do huỷ lịch</div>
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} className="min-h-0 resize-none bg-white dark:bg-background" placeholder="Vd: khách đổi lịch, xe hỏng…" autoFocus />
              <div className="flex gap-2">
                <Button variant="destructive" className="flex-1" onClick={doCancel} disabled={busy}>{busy ? <Loader2 className="size-4 animate-spin" /> : null} Xác nhận huỷ</Button>
                <Button variant="outline" onClick={() => setCancelling(false)} disabled={busy}>Quay lại</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {next && <Button className="w-full gap-1.5" onClick={advance} disabled={busy}><CheckCircle2 className="size-4" /> {next.label}</Button>}
              {!isBooking && (
                <Button className="w-full gap-1.5 bg-emerald-600 hover:bg-emerald-700" onClick={completeBlock} disabled={busy}><CheckCircle2 className="size-4" /> Hoàn thành lịch bận</Button>
              )}
              <div className={cn('grid gap-2', isBooking ? 'grid-cols-3' : 'grid-cols-2')}>
                <Button variant="outline" className="gap-1.5" onClick={() => onEdit(event)} disabled={busy}><Pencil className="size-4" /> Sửa</Button>
                {isBooking && (
                  <Button variant="outline" className="text-destructive hover:text-destructive border-destructive/40 hover:bg-destructive/5 gap-1.5" onClick={() => setCancelling(true)} disabled={busy}>
                    <X className="size-4" /> Huỷ
                  </Button>
                )}
                <Button variant="outline" className="gap-1.5" onClick={() => onAskDelete(event)} disabled={busy}><Trash2 className="size-4" /> Xoá</Button>
              </div>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Thẻ xem trước xe đang chọn trong form - ảnh + thông số + giá + trạng thái. */
function SelectedCarCard({ car, state, showState = true }: { car?: CarListItem; state?: CarState; showState?: boolean }) {
  if (!car) return null
  const specs = [
    { icon: Armchair, text: `${car.seats} chỗ` },
    { icon: Cog, text: TRANSMISSION_LABELS[car.transmission] ?? car.transmission },
    { icon: Fuel, text: FUEL_LABELS[car.fuel] ?? car.fuel },
  ].filter((s) => s.text)
  return (
    <div className="border-border bg-secondary/30 mt-2 flex gap-3 rounded-xl border p-2.5">
      <div className="bg-muted relative size-20 shrink-0 overflow-hidden rounded-lg">
        {car.coverImage
          ? <img src={car.coverImage} alt="" className="h-full w-full object-cover" />
          : <div className="text-muted-foreground grid h-full place-items-center"><Car className="size-6" /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {car.licensePlate && <span className="text-muted-foreground text-[11px] font-semibold">{car.licensePlate}</span>}
            <h4 className="truncate text-sm font-bold uppercase leading-tight">{carName(car)}</h4>
          </div>
          {showState && (state
            ? <span className={cn('shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold', state.cls)}>{state.label}</span>
            : <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-600">Sẵn sàng</span>)}
        </div>
        <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          {specs.map((s, i) => <span key={i} className="inline-flex items-center gap-1"><s.icon className="size-3.5" /> {s.text}</span>)}
          {car.vehicleType && <span className="bg-secondary rounded px-1.5 py-0.5 font-medium">{car.vehicleType}</span>}
        </div>
        {car.dailyPrice != null && car.dailyPrice > 0 && (
          <div className="text-primary mt-1.5 text-sm font-extrabold">{formatMoney(car.dailyPrice)}<span className="text-muted-foreground text-xs font-normal">/ngày</span></div>
        )}
      </div>
    </div>
  )
}


/** Modal THÊM KHÁCH mới - tạo tài khoản khách rồi trả về cho form chọn. */
function AddCustomerModal({ open, onClose, onCreated }: {
  open: boolean; onClose: () => void
  onCreated: (c: { id: string; name: string; phone: string; email: string }) => void
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [addr, setAddr] = useState<AddressValue>(emptyAddress)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (open) { setName(''); setPhone(''); setEmail(''); setPassword(Math.random().toString(36).slice(2, 10)); setAddr(emptyAddress) }
  }, [open])

  const submit = async () => {
    if (!name.trim()) { toast.error('Nhập họ tên khách'); return }
    if (!/^0\d{9,10}$/.test(phone.trim())) { toast.error('Số điện thoại không hợp lệ'); return }
    if (!email.trim()) { toast.error('Nhập email'); return }
    if (password.length < 6) { toast.error('Mật khẩu tối thiểu 6 ký tự'); return }
    setSaving(true)
    const r = await createCustomer({
      email: email.trim(), password, fullName: name.trim(), phone: phone.trim(),
      provinceCode: addr.provinceCode, provinceName: addr.provinceName, wardCode: addr.wardCode, wardName: addr.wardName, addressDetail: addr.detail,
    })
    setSaving(false)
    if (r.ok && r.id) onCreated({ id: r.id, name: name.trim(), phone: phone.trim(), email: email.trim() })
    else toast.error(r.msg || 'Không thêm được khách')
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md" isDirty={!!(name || phone || email || password)}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="text-primary size-5" /> Thêm khách hàng
          </DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <Field label="Họ tên khách"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nguyễn Văn A" autoFocus /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Số điện thoại"><Input value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} placeholder="09xxxxxxxx" /></Field>
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@vidu.com" /></Field>
          </div>
          <Field label="Mật khẩu đăng nhập">
            <Input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Tối thiểu 6 ký tự" />
            <p className="text-muted-foreground mt-1 text-[11px]">Mật khẩu tạm cho khách đăng nhập - khách có thể đổi sau.</p>
          </Field>
          <Field label="Địa chỉ (tuỳ chọn)"><AddressPicker value={addr} onChange={setAddr} /></Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Huỷ</Button>
          <Button variant="brand" className="gap-1.5" onClick={submit} disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Lưu khách</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Nhãn tiêu đề nhóm trong form (chữ hoa nhạt + icon). */
function SectionLabel({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="text-muted-foreground mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase">
      <Icon className="size-3.5" /> {children}
    </div>
  )
}

/** Nút bấm mở POPUP tìm + chọn (dùng cho lọc Hãng / Loại). */
/** Chọn xe dạng POPUP có ẢNH - dùng trong form đặt lịch. */
export function CarPicker({ cars, value, states, disabled, onChange }: {
  cars: CarListItem[]; value: string; states: Map<string, CarState>; disabled?: boolean
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const selected = cars.find((c) => c.id === value)
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? cars.filter((c) => carName(c).toLowerCase().includes(s) || (c.licensePlate ?? '').toLowerCase().includes(s)) : cars
  }, [q, cars])
  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)}
        className={cn('border-input flex w-full items-center gap-2.5 rounded-lg border bg-white p-1.5 text-left transition-colors dark:bg-background', disabled ? 'opacity-70' : 'hover:border-primary/50')}>
        {selected ? (
          <>
            <span className="bg-muted size-9 shrink-0 overflow-hidden rounded-md">
              {selected.coverImage ? <img src={selected.coverImage} alt="" className="h-full w-full object-cover" /> : <span className="text-muted-foreground grid h-full place-items-center"><Car className="size-4" /></span>}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{carName(selected)}</span>
              {carSub(selected) && <span className="text-muted-foreground block truncate text-[11px]">{carSub(selected)}</span>}
            </span>
          </>
        ) : <span className="text-muted-foreground px-1.5 text-sm">Chọn xe…</span>}
        {!disabled && <ChevronDown className="text-muted-foreground mr-1 size-4 shrink-0 opacity-60" />}
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ('') }}>
        <DialogContent className="sm:max-w-lg" allowBackdropClose>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Car className="text-primary size-5" /> Chọn xe</DialogTitle>
          </DialogHeader>
          <div className="border-border shrink-0 border-b p-3">
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm xe / biển số…" className="h-9 pl-8" autoFocus />
            </div>
          </div>
          <DialogBody className="space-y-1.5 p-3">
            {filtered.map((c) => {
              const st = states.get(c.id)
              return (
                <button key={c.id} type="button" onClick={() => { onChange(c.id); setOpen(false); setQ('') }}
                  className={cn('flex w-full items-center gap-3 rounded-xl border p-2 text-left transition',
                    c.id === value ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : 'border-border/70 hover:border-primary/40 hover:bg-secondary/40')}>
                  <span className="bg-muted relative size-12 shrink-0 overflow-hidden rounded-lg">
                    {c.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <span className="text-muted-foreground grid h-full place-items-center"><Car className="size-5" /></span>}
                    <span className={cn('ring-card absolute bottom-0.5 right-0.5 size-3 rounded-full ring-2', st ? CAR_DOT[st.key] : 'bg-emerald-500')} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{carName(c)}</span>
                    <span className="text-muted-foreground truncate text-xs">
                      {c.licensePlate && <span className="font-semibold">{c.licensePlate} · </span>}
                      {c.dailyPrice ? <span className="text-brand-green font-semibold">{formatMoney(c.dailyPrice)}/ngày</span> : 'Chưa có giá'}
                    </span>
                  </span>
                  {st && <span className={cn('shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-bold', st.cls)}>{st.label}</span>}
                  {c.id === value && <Check className="text-primary size-4 shrink-0" />}
                </button>
              )
            })}
            {filtered.length === 0 && <p className="text-muted-foreground py-8 text-center text-sm">Không tìm thấy xe</p>}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

function PickerModal({ title, placeholder, value, options, onChange }: {
  title: string; placeholder: string; value: string
  options: { value: string; label: string; logo?: string | null }[]
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const selected = options.find((o) => o.value === value)
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? options.filter((o) => o.label.toLowerCase().includes(s)) : options
  }, [q, options])
  const active = !!value
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className={cn('border-input flex h-9 w-full items-center gap-1.5 rounded-lg border bg-white px-2.5 text-sm transition-colors hover:border-primary/50 dark:bg-background',
          active ? 'text-foreground font-medium' : 'text-muted-foreground')}>
        {selected?.logo && <img src={selected.logo} alt="" className="size-5 shrink-0 object-contain" />}
        <span className="flex-1 truncate text-left">{selected?.label ?? placeholder}</span>
        <ChevronDown className="size-4 shrink-0 opacity-60" />
      </button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ('') }}>
        <DialogContent className="sm:max-w-sm" allowBackdropClose>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="border-border shrink-0 border-b p-3">
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm…" className="h-9 pl-8" autoFocus />
            </div>
          </div>
          <DialogBody className="space-y-0.5 p-2">
            {filtered.map((o) => (
              <button key={o.value} type="button"
                onClick={() => { onChange(o.value); setOpen(false); setQ('') }}
                className={cn('flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-secondary',
                  o.value === value ? 'bg-primary/5 text-primary font-semibold' : 'text-foreground')}>
                {o.logo && <img src={o.logo} alt="" className="size-6 shrink-0 object-contain" />}
                <span className="flex-1 truncate">{o.label}</span>
                {o.value === value && <Check className="text-primary size-4 shrink-0" />}
              </button>
            ))}
            {filtered.length === 0 && <p className="text-muted-foreground py-6 text-center text-sm">Không tìm thấy</p>}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><div className="text-muted-foreground text-xs font-medium">{label}</div>{children}</div>
}
