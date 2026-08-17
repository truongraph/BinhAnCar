import { useEffect, useMemo, useState } from 'react'
import { ArrowDownUp, CalendarClock, Car as CarIcon, CheckCircle2, Download, Loader2, Lock, Pencil, Plus, Search, Trash2, Wrench, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { CarPicker, ScheduleDatePicker } from '@/admin/pages/Schedule'
import { loadAllCars, mapListItem } from '@/features/cars/data'
import type { CarListItem } from '@/features/cars/types'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { createCarBlock, deleteCarBlock, fetchCarBlocks, updateCarBlock, type CarBlockRow } from '@/lib/backend'
import { cn } from '@/lib/utils'

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const todayIso = ymd(new Date())
const dmy = (iso: string) => { const d = new Date(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` }
const lastDayIso = (endAt: string) => new Date(new Date(endAt).getTime() - 1).toISOString() // ngày cuối thực (end-exclusive)
const carName = (c?: CarListItem) => (c ? [c.brand, c.model, c.version].filter(Boolean).join(' ') : 'Xe (đã xoá)')
const daysOf = (a: string, b: string) => Math.max(1, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86_400_000))

type BlockStatus = 'now' | 'upcoming' | 'past'
const statusOf = (b: CarBlockRow, now: number): BlockStatus => {
  const e = new Date(b.endAt).getTime()
  if (e <= now) return 'past'
  return new Date(b.startAt).getTime() > now ? 'upcoming' : 'now'
}
const STATUS_META: Record<BlockStatus, { label: string; dot: string; chip: string }> = {
  now: { label: 'Đang khoá', dot: 'bg-orange-500', chip: 'bg-orange-50 text-orange-700' },
  upcoming: { label: 'Sắp tới', dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700' },
  past: { label: 'Đã qua', dot: 'bg-slate-400', chip: 'bg-secondary text-muted-foreground' },
}

type Filter = 'all' | BlockStatus
type SortKey = 'recent' | 'soon' | 'long'
const SORT_LABEL: Record<SortKey, string> = { recent: 'Mới tạo', soon: 'Sắp diễn ra', long: 'Dài ngày nhất' }

export function Blocks() {
  const [blocks, setBlocks] = useState<CarBlockRow[] | null>(null)
  const [carList, setCarList] = useState<CarListItem[]>([])
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [brand, setBrand] = useState('')
  const [sort, setSort] = useState<SortKey>('recent')
  const [del, setDel] = useState<CarBlockRow | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState<{ edit: CarBlockRow | null } | null>(null)

  const carMap = useMemo(() => new Map(carList.map((c) => [c.id, c])), [carList])
  const load = () => { fetchCarBlocks().then(setBlocks).catch(() => setBlocks([])) }
  useEffect(() => {
    load()
    loadAllCars(false, false).then((rows) => setCarList(rows.map(mapListItem))).catch(() => {})
  }, [])

  const now = Date.now()
  const stats = useMemo(() => {
    const list = blocks ?? []
    const c = { now: 0, upcoming: 0, past: 0 }
    for (const b of list) c[statusOf(b, Date.now())]++
    return { ...c, total: list.length }
  }, [blocks])

  const brands = useMemo(() => Array.from(new Set(carList.map((c) => c.brand).filter(Boolean))).sort(), [carList])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = (blocks ?? []).filter((b) => {
      if (filter !== 'all' && statusOf(b, now) !== filter) return false
      const car = carMap.get(b.carId)
      if (brand && car?.brand !== brand) return false
      if (!s) return true
      return carName(car).toLowerCase().includes(s) || (car?.licensePlate ?? '').toLowerCase().includes(s) || (b.reason ?? '').toLowerCase().includes(s)
    })
    const rank: Record<BlockStatus, number> = { now: 0, upcoming: 1, past: 2 }
    return [...list].sort((a, b) => {
      if (sort === 'long') return daysOf(b.startAt, b.endAt) - daysOf(a.startAt, a.endAt)
      if (sort === 'soon') return rank[statusOf(a, now)] - rank[statusOf(b, now)] || new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [blocks, q, filter, brand, sort, carMap, now])

  const hasFilter = q.trim() !== '' || filter !== 'all' || brand !== '' || sort !== 'recent'
  const resetFilters = () => { setQ(''); setFilter('all'); setBrand(''); setSort('recent') }

  const doDelete = async () => {
    if (!del) return
    setBusy(true)
    try { await deleteCarBlock(del.id); toast.success('Đã gỡ lịch bận'); setDel(null); load() }
    catch (e: any) { toast.error(e?.message ?? 'Không xoá được') } finally { setBusy(false) }
  }

  const exportExcel = async () => {
    const XLSX = await import('xlsx')
    const sheet = shown.map((b) => {
      const c = carMap.get(b.carId)
      return {
        Xe: carName(c), 'Biển số': c?.licensePlate ?? '', 'Từ ngày': dmy(b.startAt), 'Đến ngày': dmy(lastDayIso(b.endAt)),
        'Số ngày': daysOf(b.startAt, b.endAt), 'Lý do': b.reason ?? '', 'Trạng thái': STATUS_META[statusOf(b, now)].label, 'Ngày tạo': dmy(b.createdAt),
      }
    })
    const ws = XLSX.utils.json_to_sheet(sheet)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Lịch bận')
    XLSX.writeFile(wb, 'lich-ban.xlsx')
  }

  const TILES: { v: Filter; label: string; count: number; icon: React.ReactNode; tone: string }[] = [
    { v: 'now', label: 'Đang khoá', count: stats.now, icon: <Lock className="size-5" />, tone: 'orange' },
    { v: 'upcoming', label: 'Sắp tới', count: stats.upcoming, icon: <CalendarClock className="size-5" />, tone: 'amber' },
    { v: 'past', label: 'Đã qua', count: stats.past, icon: <CheckCircle2 className="size-5" />, tone: 'slate' },
    { v: 'all', label: 'Tổng lịch bận', count: stats.total, icon: <Wrench className="size-5" />, tone: 'primary' },
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 md:px-6 md:py-6">
      {/* Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-9 place-items-center rounded-xl bg-orange-100 text-orange-600"><Wrench className="size-5" /></span>
            <h1 className="text-2xl font-bold">Lịch bận</h1>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">Các khoảng xe bị tạm khoá (bảo dưỡng / giữ riêng).</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => void exportExcel()} disabled={!shown.length} className="gap-1.5"><Download className="size-4" /> Xuất Excel</Button>
          <Button onClick={() => setForm({ edit: null })} className="gap-1.5"><Plus className="size-4" /> Tạo lịch bận</Button>
        </div>
      </div>

      {/* Thẻ trạng thái - bấm để lọc */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES.map((t) => (
          <StatCard key={t.v} icon={t.icon} tone={t.tone} value={t.count} label={t.label}
            active={filter === t.v} onClick={() => setFilter(filter === t.v ? 'all' : t.v)} />
        ))}
      </div>

      {/* Thanh bộ lọc đầy đủ */}
      <div className="border-border bg-card mb-4 flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo xe, biển số, lý do…" className="h-10 pl-9" />
        </div>
        <div className="flex gap-2">
          <Select value={brand || 'all'} onValueChange={(v) => setBrand(v === 'all' ? '' : v)}>
            <SelectTrigger className="h-10 w-full min-w-[8.5rem] sm:w-auto"><div className="flex items-center gap-1.5"><CarIcon className="text-muted-foreground size-4" /><SelectValue /></div></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả hãng</SelectItem>
              {brands.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="h-10 w-full min-w-[9rem] sm:w-auto"><div className="flex items-center gap-1.5"><ArrowDownUp className="text-muted-foreground size-4" /><SelectValue /></div></SelectTrigger>
            <SelectContent>
              {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => <SelectItem key={k} value={k}>{SORT_LABEL[k]}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasFilter && (
            <Button variant="ghost" size="icon" onClick={resetFilters} className="text-muted-foreground size-10 shrink-0" title="Xoá bộ lọc"><X className="size-4" /></Button>
          )}
        </div>
      </div>

      {/* Kết quả */}
      {blocks === null ? (
        <div className="border-border overflow-hidden rounded-xl border">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-none border-b last:border-0" />)}</div>
      ) : shown.length === 0 ? (
        <div className="border-border text-muted-foreground flex flex-col items-center gap-2 rounded-xl border py-16 text-center">
          <Wrench className="size-8 opacity-40" />
          <p className="text-sm">{hasFilter ? 'Không có lịch bận khớp bộ lọc.' : 'Chưa có lịch bận nào.'}</p>
          {hasFilter
            ? <Button variant="outline" size="sm" onClick={resetFilters} className="mt-1 gap-1.5"><X className="size-4" /> Xoá bộ lọc</Button>
            : <Button size="sm" onClick={() => setForm({ edit: null })} className="mt-1 gap-1.5"><Plus className="size-4" /> Tạo lịch bận</Button>}
        </div>
      ) : (
        <>
          <div className="text-muted-foreground mb-2 px-1 text-xs">{shown.length} lịch bận</div>

          {/* Bảng - màn hình lớn */}
          <div className="border-border bg-card hidden overflow-hidden rounded-xl border md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead>Xe</TableHead>
                  <TableHead>Thời gian khoá</TableHead>
                  <TableHead className="text-center">Số ngày</TableHead>
                  <TableHead>Lý do</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((b) => {
                  const c = carMap.get(b.carId)
                  const stt = statusOf(b, now)
                  const m = STATUS_META[stt]
                  return (
                    <TableRow key={b.id} className="group">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="bg-muted size-11 shrink-0 overflow-hidden rounded-lg">
                            {c?.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <span className="text-muted-foreground grid h-full place-items-center"><CarIcon className="size-5" /></span>}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-semibold">{carName(c)}</div>
                            {c?.licensePlate && <div className="text-muted-foreground text-xs">{c.licensePlate}</div>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">{dmy(b.startAt)} → {dmy(lastDayIso(b.endAt))}</TableCell>
                      <TableCell className="text-center text-sm">{daysOf(b.startAt, b.endAt)}</TableCell>
                      <TableCell className="text-muted-foreground max-w-[16rem] truncate text-sm">{b.reason || '-'}</TableCell>
                      <TableCell>
                        <span className={cn('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium', m.chip)}><span className={cn('size-1.5 rounded-full', m.dot)} /> {m.label}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setForm({ edit: b })} className="size-8" title="Sửa"><Pencil className="size-4" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => setDel(b)} className="text-muted-foreground hover:text-destructive size-8" title={stt === 'past' ? 'Xoá' : 'Hoàn thành'}>
                            {stt === 'past' ? <Trash2 className="size-4" /> : <CheckCircle2 className="size-4" />}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {/* Thẻ - màn hình nhỏ */}
          <div className="space-y-3 md:hidden">
            {shown.map((b) => {
              const c = carMap.get(b.carId)
              const stt = statusOf(b, now)
              const m = STATUS_META[stt]
              return (
                <div key={b.id} className="border-border bg-card flex gap-3 rounded-xl border p-3">
                  <span className="bg-muted size-14 shrink-0 overflow-hidden rounded-lg">
                    {c?.coverImage ? <img src={c.coverImage} alt="" className="h-full w-full object-cover" /> : <span className="text-muted-foreground grid h-full place-items-center"><CarIcon className="size-6" /></span>}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold">{carName(c)}</span>
                      <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium', m.chip)}><span className={cn('size-1.5 rounded-full', m.dot)} /> {m.label}</span>
                    </div>
                    {c?.licensePlate && <div className="text-muted-foreground text-xs">{c.licensePlate}</div>}
                    <div className="text-foreground/90 mt-1 flex items-center gap-1.5 text-sm">
                      <CalendarClock className="text-muted-foreground size-3.5 shrink-0" />
                      {dmy(b.startAt)} → {dmy(lastDayIso(b.endAt))} <span className="text-muted-foreground text-xs">· {daysOf(b.startAt, b.endAt)} ngày</span>
                    </div>
                    {b.reason && <div className="text-muted-foreground mt-0.5 truncate text-xs">{b.reason}</div>}
                    <div className="mt-2 flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setForm({ edit: b })} className="flex-1 gap-1.5"><Pencil className="size-4" /> Sửa</Button>
                      <Button variant="outline" size="sm" onClick={() => setDel(b)} className="text-muted-foreground hover:text-destructive flex-1 gap-1.5">
                        {stt === 'past' ? <><Trash2 className="size-4" /> Xoá</> : <><CheckCircle2 className="size-4" /> Xong</>}
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title="Gỡ lịch bận này?"
        description={del ? `${carName(carMap.get(del.carId))} - ${dmy(del.startAt)} → ${dmy(lastDayIso(del.endAt))}. Xe sẽ được mở lại cho khoảng này.` : ''}
        confirmText={busy ? 'Đang xử lý…' : 'Gỡ lịch bận'}
        destructive
        onConfirm={doDelete}
      />

      <BlockFormModal open={!!form} editBlock={form?.edit ?? null} cars={carList} onClose={() => setForm(null)} onSaved={() => { setForm(null); load() }} />
    </div>
  )
}

const STAT_TONE: Record<string, string> = {
  orange: 'bg-orange-100 text-orange-600',
  amber: 'bg-amber-100 text-amber-600',
  slate: 'bg-slate-100 text-slate-500',
  primary: 'bg-primary/10 text-primary',
}
function StatCard({ icon, tone, value, label, active, onClick }: { icon: React.ReactNode; tone: string; value: number; label: string; active?: boolean; onClick?: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={cn('bg-card flex items-center gap-3 rounded-xl border p-4 text-left transition',
        active ? 'border-primary ring-primary/20 ring-2' : 'border-border hover:border-primary/40')}>
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', STAT_TONE[tone])}>{icon}</span>
      <div className="min-w-0">
        <div className="text-xl font-bold leading-none">{value}</div>
        <div className="text-muted-foreground mt-1 truncate text-xs">{label}</div>
      </div>
    </button>
  )
}

/** Form tạo / sửa lịch bận (chỉ ngày). */
function BlockFormModal({ open, editBlock, cars, onClose, onSaved }: {
  open: boolean; editBlock: CarBlockRow | null; cars: CarListItem[]
  onClose: () => void; onSaved: () => void
}) {
  const [carId, setCarId] = useState('')
  const [from, setFrom] = useState(todayIso)
  const [to, setTo] = useState(todayIso)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const months = useIsMobile(720) ? 1 : 2

  useEffect(() => {
    if (!open) return
    if (editBlock) {
      setCarId(editBlock.carId)
      setFrom(ymd(new Date(editBlock.startAt)))
      setTo(ymd(new Date(lastDayIso(editBlock.endAt))))
      setReason(editBlock.reason ?? '')
    } else { setCarId(''); setFrom(todayIso); setTo(todayIso); setReason('') }
  }, [open, editBlock])

  // Có nhập gì chưa → dùng để hỏi lại trước khi đóng modal.
  const dirty = editBlock
    ? carId !== editBlock.carId
      || from !== ymd(new Date(editBlock.startAt))
      || to !== ymd(new Date(lastDayIso(editBlock.endAt)))
      || reason !== (editBlock.reason ?? '')
    : Boolean(carId) || from !== todayIso || to !== todayIso || reason.trim() !== ''

  const submit = async () => {
    if (!carId) { toast.error('Chọn xe'); return }
    if (from < todayIso) { toast.error('Không chọn ngày trong quá khứ'); return }
    setSaving(true)
    const startAt = new Date(`${from}T00:00:00`).toISOString()
    const endD = new Date(`${to}T00:00:00`); endD.setDate(endD.getDate() + 1)
    const endAt = endD.toISOString()
    const note = reason.trim() || undefined
    const r = editBlock
      ? await updateCarBlock(editBlock.id, { carId, startAt, endAt, reason: note })
      : await createCarBlock({ carId, startAt, endAt, reason: note })
    setSaving(false)
    if (r.ok) { toast.success(editBlock ? 'Đã cập nhật lịch bận' : 'Đã tạo lịch bận'); onSaved() }
    else toast.error(r.msg || 'Không lưu được lịch bận')
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg" isDirty={dirty}>
        <DialogHeader className="flex-row items-center gap-3 space-y-0 pr-12">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-600"><Wrench className="size-5" /></span>
          <div className="min-w-0">
            <DialogTitle>{editBlock ? 'Sửa lịch bận' : 'Tạo lịch bận'}</DialogTitle>
            <p className="text-muted-foreground text-xs">Khoá xe (bảo dưỡng / giữ riêng) trong khoảng ngày</p>
          </div>
        </DialogHeader>

        <DialogBody className="space-y-5">
          <div>
            <div className="text-muted-foreground mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase"><CarIcon className="size-3.5" /> Xe</div>
            <CarPicker cars={cars} value={carId} states={new Map()} disabled={!!editBlock} onChange={setCarId} />
          </div>
          <div>
            <div className="text-muted-foreground mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase"><Wrench className="size-3.5" /> Thời gian bận</div>
            <ScheduleDatePicker from={from} fromTime="00:00" to={to} toTime="00:00" withTime={false} minDate={todayIso} months={months} busy={[]} onChange={(v) => { setFrom(v.from); setTo(v.to) }} />
          </div>
          <div>
            <div className="text-muted-foreground mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase"><Pencil className="size-3.5" /> Lý do tạm khoá</div>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="resize-none bg-white dark:bg-background" placeholder="Bảo dưỡng, giữ xe riêng…" />
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Huỷ</Button>
          <Button variant="brand" onClick={submit} disabled={saving} className="min-w-[9rem] gap-1.5">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Wrench className="size-4" />}
            {editBlock ? 'Lưu thay đổi' : 'Tạo lịch bận'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
