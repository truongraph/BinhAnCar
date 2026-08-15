import { Calendar, Car as CarIcon, CheckCircle2, ChevronDown, Download, Eye, Mail, MapPin, Phone, RotateCcw, Search, Trash2, Truck, XCircle } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useInquiries, useUpdateInquiryStatus, useDeleteInquiry, useCancelInquiry } from '@/features/inquiries/hooks'
import { useCar } from '@/features/cars/hooks/use-cars'
import { CarInfoModal } from '@/admin/components/car-info-modal'
import { zaloLink } from '@/site/zalo'
import { ZaloLogo } from '@/site/zalo-icon'
import { INQUIRY_STATUS, NEXT_STATUS, STATUS_FLOW, statusInfo } from '@/features/inquiries/status'
import type { Inquiry } from '@/types'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

const STATUS_FILTER = [
  { value: '', label: 'Tất cả' },
  ...STATUS_FLOW.map((s) => ({ value: s, label: INQUIRY_STATUS[s].label })),
  { value: 'cancelled', label: INQUIRY_STATUS.cancelled.label },
]

const pad = (n: number) => String(n).padStart(2, '0')
const fmtDate = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
const carLabel = (i: Inquiry) => (i.car ? i.car.name || `${i.car.brand ?? ''} ${i.car.model ?? ''}`.trim() : '')
const pickupLabel = (p?: string | null) => (p === 'delivery' ? 'Giao xe tận nơi (nội thành +200.000đ)' : p === 'self' ? 'Tự đến lấy xe' : '-')

export function Inquiries() {
  const { data: list = [], isLoading, isError } = useInquiries()
  const setStatus = useUpdateInquiryStatus()
  const del = useDeleteInquiry()
  const cancelM = useCancelInquiry()
  const [statusF, setStatusF] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [q, setQ] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [removing, setRemoving] = useState<Inquiry | null>(null)
  const [cancelling, setCancelling] = useState<Inquiry | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [viewCarId, setViewCarId] = useState<string | null>(null)

  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null
  const toMs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null

  const rows = list.filter((i) => {
    if (statusF && i.status !== statusF) return false
    const created = new Date(i.created_at).getTime()
    if (fromMs != null && created < fromMs) return false
    if (toMs != null && created > toMs) return false
    const s = q.trim().toLowerCase()
    if (s && !(`${i.name} ${i.phone} ${carLabel(i)}`.toLowerCase().includes(s))) return false
    return true
  })
  const statusCount = (st: string) => list.filter((i) => i.status === st).length

  const barActive = Boolean(fromDate || toDate)
  const clearBar = () => { setFromDate(''); setToDate('') }

  const exportExcel = async () => {
    const XLSX = await import('xlsx')
    const sheet = rows.map((i) => {
      const days = i.start_at && i.end_at ? Math.max(1, Math.ceil((new Date(i.end_at).getTime() - new Date(i.start_at).getTime()) / 86_400_000)) : ''
      return {
        'Họ tên': i.name, 'Điện thoại': i.phone, Email: i.email ?? '', 'Xe quan tâm': carLabel(i),
        'Nhận xe từ': fmtDateTime(i.start_at), 'Đến': fmtDateTime(i.end_at), 'Số ngày': days,
        'Hình thức': pickupLabel(i.pickup), 'Tiền cọc (VND)': i.deposit_amount ?? 0,
        'Lời nhắn': i.message ?? '', 'Trạng thái': statusInfo(i.status).label,
        'Lý do huỷ': i.cancel_reason ?? '', 'Ngày gửi': fmtDateTime(i.created_at),
      }
    })
    const ws = XLSX.utils.json_to_sheet(sheet)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Liên hệ')
    XLSX.writeFile(wb, 'lien-he-khach-hang.xlsx')
  }

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 py-5 md:px-6 md:py-6">
        {/* Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="text-primary size-6" />
              <h1 className="text-2xl font-bold">Lịch đặt xe</h1>
              {list.length > 0 && <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 text-sm font-semibold">{list.length}</span>}
            </div>
            <p className="text-muted-foreground mt-1 text-sm">Yêu cầu thuê xe khách để lại. Nhấn một thẻ để xem & xử lý.</p>
          </div>
          <Button variant="outline" onClick={() => void exportExcel()} disabled={!rows.length} className="gap-1.5"><Download className="size-4" /> Xuất Excel</Button>
        </div>

        {/* Thống kê nhanh theo trạng thái */}
        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {STATUS_FLOW.map((st) => {
            const active = statusF === st
            return (
              <button key={st} type="button" onClick={() => setStatusF(active ? '' : st)}
                className={cn('border-border bg-card flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition',
                  active ? 'border-primary ring-1 ring-primary/20' : 'hover:border-primary/40')}>
                <span className={cn('size-2.5 shrink-0 rounded-full', INQUIRY_STATUS[st].dot)} />
                <span className="min-w-0">
                  <span className="block text-lg font-extrabold leading-none">{statusCount(st)}</span>
                  <span className="text-muted-foreground block truncate text-[11px]">{INQUIRY_STATUS[st].label}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Bộ lọc */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[13rem] flex-1">
            <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 z-10 size-4 -translate-y-1/2" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên / SĐT / xe…" className="h-9 pl-8" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTER.map((f) => (
              <button key={f.value} type="button" onClick={() => setStatusF(f.value)}
                className={cn('rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                  statusF === f.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-primary/40 hover:text-primary')}>
                {f.label}
              </button>
            ))}
          </div>
          <DatePicker value={fromDate} onChange={setFromDate} placeholder="Từ ngày" className="w-32" />
          <DatePicker value={toDate} onChange={setToDate} minDate={fromDate || undefined} placeholder="Đến ngày" className="w-32" />
          {barActive && <Button variant="ghost" size="sm" onClick={clearBar}>Xoá lọc ngày</Button>}
        </div>

        {/* Danh sách thẻ */}
        {isError ? (
          <p className="text-muted-foreground">Chưa kết nối được máy chủ.</p>
        ) : isLoading ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : rows.length === 0 ? (
          <div className="border-border text-muted-foreground flex flex-col items-center gap-2 rounded-xl border py-16 text-center">
            <Calendar className="size-8 opacity-40" />
            <p className="text-sm">Không có đơn nào.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((i) => {
              const st = statusInfo(i.status)
              const expanded = expandedId === i.id
              return (
                <div key={i.id} className={cn('border-border bg-card overflow-hidden rounded-xl border transition', expanded && 'ring-1 ring-primary/20')}>
                  <button type="button" onClick={() => setExpandedId(expanded ? null : i.id)} className="hover:bg-secondary/30 flex w-full items-center gap-3 p-3 text-left transition-colors">
                    <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-bold">
                      {i.avatar_url ? <img src={i.avatar_url} alt="" className="h-full w-full object-cover" /> : i.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-bold">{i.name}</span>
                        <Badge variant={st.variant}>{st.label}</Badge>
                      </div>
                      <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        <span className="inline-flex items-center gap-1"><Phone className="size-3" /> {i.phone}</span>
                        {carLabel(i) && <span className="inline-flex items-center gap-1"><CarIcon className="size-3" /> {carLabel(i)}</span>}
                        {i.start_at && i.end_at && <span className="inline-flex items-center gap-1"><Calendar className="size-3" /> {fmtDate(i.start_at)} → {fmtDate(i.end_at)}</span>}
                      </div>
                    </div>
                    <span className="text-muted-foreground hidden shrink-0 text-xs sm:block">{fmtDate(i.created_at)}</span>
                    <ChevronDown className={cn('text-muted-foreground size-4 shrink-0 transition-transform', expanded && 'rotate-180')} />
                  </button>
                  {expanded && (
                    <InquiryDetailPanel
                      inquiry={i}
                      onSetStatus={(s) => setStatus.mutate({ id: i.id, status: s })}
                      onCancel={() => { setCancelReason(''); setCancelling(i) }}
                      onViewCar={() => i.car_id && setViewCarId(i.car_id)}
                      onDelete={() => setRemoving(i)}
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá liên hệ này?"
        description={<>Xoá yêu cầu của <b>{removing?.name}</b>. Hành động này không thể hoàn tác.</>}
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, { onSuccess: () => { toast.success('Đã xoá'); setRemoving(null) } })}
      />

      {/* Huỷ lịch - bắt buộc nhập lý do */}
      <Dialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <DialogContent className="max-w-md" isDirty={Boolean(cancelReason.trim())}>
          <DialogHeader>
            <DialogTitle>Huỷ lịch của {cancelling?.name}?</DialogTitle>
            <DialogDescription>Nhập lý do huỷ. Xe sẽ được mở lại cho khoảng thời gian này.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              autoFocus
              placeholder="Vd: khách đổi lịch, xe hỏng…"
              className="resize-none"
            />
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelling(null)} disabled={cancelM.isPending}>Quay lại</Button>
            <Button
              variant="destructive"
              disabled={cancelM.isPending}
              onClick={() => {
                if (!cancelReason.trim()) { toast.error('Nhập lý do huỷ'); return }
                cancelling && cancelM.mutate({ id: cancelling.id, reason: cancelReason.trim() }, { onSuccess: () => { toast.success('Đã huỷ lịch'); setCancelling(null) } })
              }}
            >
              Xác nhận huỷ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CarInfoModal carId={viewCarId} onOpenChange={(o) => !o && setViewCarId(null)} />
    </>
  )
}

/** Ảnh bìa xe (fetch theo id) - hiển thị trong thẻ "Xe muốn thuê". */
function CarThumb({ carId }: { carId: string }) {
  const { data: car } = useCar(carId)
  if (car?.coverImage) return <img src={car.coverImage} alt="" className="h-full w-full object-cover" />
  return <CarIcon className="text-muted-foreground size-6" />
}

function InfoRow({ icon: Icon, label, value }: { icon?: typeof Phone; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="mt-0.5 flex items-center gap-1.5 font-medium">
        {Icon && <Icon className="text-muted-foreground size-3.5 shrink-0" />}
        {value || '-'}
      </div>
    </div>
  )
}

function InquiryDetailPanel({
  inquiry,
  onSetStatus,
  onCancel,
  onViewCar,
  onDelete,
}: {
  inquiry: Inquiry
  onSetStatus: (s: string) => void
  onCancel: () => void
  onViewCar: () => void
  onDelete: () => void
}) {
  const s = statusInfo(inquiry.status)
  const next = NEXT_STATUS[inquiry.status]
  const car = carLabel(inquiry)
  const phoneDigits = inquiry.phone.replace(/\s/g, '')
  const days =
    inquiry.start_at && inquiry.end_at
      ? Math.max(1, Math.ceil((new Date(inquiry.end_at).getTime() - new Date(inquiry.start_at).getTime()) / 86_400_000))
      : null
  const { data: carData } = useCar(inquiry.car_id ?? '')
  const daily = carData?.dailyPrice ?? 0
  const total = days ? daily * days : 0

  return (
    <div className="bg-muted/20 p-5">
      {/* Header + hành động tiếp nhận */}
      <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="bg-primary/10 text-primary grid size-14 shrink-0 place-items-center overflow-hidden rounded-full text-xl font-bold">
          {inquiry.avatar_url
            ? <img src={inquiry.avatar_url} alt="" className="h-full w-full object-cover" />
            : inquiry.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">{inquiry.name}</h3>
            <Badge variant={s.variant}>{s.label}</Badge>
          </div>
          <div className="text-muted-foreground mt-0.5 text-sm">Gửi lúc {fmtDateTime(inquiry.created_at)}</div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><a href={`tel:${phoneDigits}`}><Phone className="size-4" /> Gọi</a></Button>
          <Button asChild variant="outline" size="sm" className="gap-1.5">
            <a href={zaloLink(phoneDigits)} target="_blank" rel="noreferrer"><ZaloLogo className="size-4 rounded" /> Zalo</a>
          </Button>
          {next && (
            <Button size="sm" onClick={() => onSetStatus(next.to)}>
              <CheckCircle2 className="size-4" /> {next.label}
            </Button>
          )}
          {inquiry.status !== 'done' && inquiry.status !== 'cancelled' && inquiry.status !== 'failed' && (
            <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={onCancel}>
              <XCircle className="size-4" /> Huỷ lịch
            </Button>
          )}
          {(inquiry.status === 'cancelled' || inquiry.status === 'failed') && (
            <Button variant="outline" size="sm" onClick={() => onSetStatus('contacted')}>
              <RotateCcw className="size-4" /> Mở lại
            </Button>
          )}
        </div>
      </div>

      {inquiry.status === 'cancelled' || inquiry.status === 'failed' ? (
        <div className="border-destructive/30 bg-destructive/5 text-destructive mb-4 rounded-xl border px-4 py-2.5 text-sm">
          <span className="inline-flex items-center gap-2 font-medium"><XCircle className="size-4" /> Đã huỷ lịch.</span>
          {inquiry.cancel_reason && <span className="ml-1">Lý do: {inquiry.cancel_reason}</span>}
        </div>
      ) : (
      /* Tiến trình xử lý */
      <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1">
        {STATUS_FLOW.map((st, i) => {
          const done = STATUS_FLOW.indexOf(inquiry.status as any) >= i
          return (
            <div key={st} className="flex flex-1 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSetStatus(st)}
                title={`Đặt trạng thái: ${INQUIRY_STATUS[st].label}`}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition',
                  done ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:bg-secondary/70',
                )}
              >
                <span className={cn('grid size-4 place-items-center rounded-full text-[10px]', done ? 'bg-white/25' : 'bg-white')}>{i + 1}</span>
                {INQUIRY_STATUS[st].label}
              </button>
              {i < STATUS_FLOW.length - 1 && <span className={cn('h-0.5 flex-1 rounded', done ? 'bg-primary' : 'bg-border')} />}
            </div>
          )
        })}
      </div>
      )}

      {/* Xe muốn thuê - có ảnh xe, bấm xem thông tin */}
      {car && (
        <div className="border-border bg-card mb-4 flex items-center gap-3 rounded-xl border p-3">
          <div className="bg-muted grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg">
            {inquiry.car_id ? <CarThumb carId={inquiry.car_id} /> : <CarIcon className="text-muted-foreground size-6" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-muted-foreground text-xs">Xe muốn thuê</div>
            <div className="truncate font-semibold">{car}</div>
          </div>
          {inquiry.car_id && (
            <Button variant="outline" size="sm" onClick={onViewCar}><Eye className="size-4" /> Xem chi tiết</Button>
          )}
        </div>
      )}

      <div className="border-border bg-card rounded-xl border p-5">
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
          <InfoRow icon={Phone} label="Điện thoại" value={<a href={`tel:${phoneDigits}`} className="hover:text-primary">{inquiry.phone}</a>} />
          <InfoRow icon={Mail} label="Email" value={inquiry.email ? <a href={`mailto:${inquiry.email}`} className="hover:text-primary">{inquiry.email}</a> : '-'} />
          <InfoRow icon={Calendar} label="Nhận xe" value={fmtDateTime(inquiry.start_at)} />
          <InfoRow icon={Calendar} label="Trả xe" value={fmtDateTime(inquiry.end_at)} />
          <InfoRow label="Số ngày thuê" value={days ? `${days} ngày` : '-'} />
          <div className="col-span-2 sm:col-span-3">
            <InfoRow icon={inquiry.pickup === 'delivery' ? Truck : MapPin} label="Hình thức nhận xe" value={pickupLabel(inquiry.pickup)} />
          </div>
          {inquiry.pickup === 'delivery' && inquiry.delivery_address && (
            <div className="col-span-2 sm:col-span-3">
              <InfoRow icon={MapPin} label="Địa chỉ giao xe" value={inquiry.delivery_address} />
            </div>
          )}
        </div>
        {daily > 0 && days && (
          <div className="border-border mt-4 flex items-center justify-between border-t pt-4 text-sm">
            <span className="text-muted-foreground">{formatMoney(daily)} × {days} ngày</span>
            <span className="text-primary text-base font-extrabold">{formatMoney(total)}</span>
          </div>
        )}
        {inquiry.message && (
          <div className="border-border mt-4 border-t pt-4">
            <div className="text-muted-foreground text-xs">Lời nhắn của khách</div>
            <p className="mt-1 whitespace-pre-line text-sm">{inquiry.message}</p>
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={onDelete}>
          <Trash2 className="size-4" /> Xoá yêu cầu
        </Button>
      </div>
    </div>
  )
}
