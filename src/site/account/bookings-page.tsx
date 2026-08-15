import { CalendarCheck, Car, ChevronRight, MapPin, StickyNote, Truck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCar } from '@/features/cars/hooks/use-cars'
import { INQUIRY_STATUS, STATUS_FLOW, statusInfo } from '@/features/inquiries/status'
import { fetchMyInquiries } from '@/lib/backend'
import { BookingDetailModal } from '@/site/account/booking-detail-modal'
import type { Inquiry } from '@/types'
import { cn } from '@/lib/utils'

const FILTERS = [
  { value: '', label: 'Tất cả' },
  ...STATUS_FLOW.map((s) => ({ value: s, label: INQUIRY_STATUS[s].label })),
  { value: 'cancelled', label: INQUIRY_STATUS.cancelled.label },
]
const pad = (n: number) => String(n).padStart(2, '0')
const fmtDate = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
const fmtVnd = (n?: number | null) => (n ? `${Math.round(n / 1000)}K` : null)

function BookingCard({ i, onDetail }: { i: Inquiry; onDetail: () => void }) {
  const { data: car } = useCar(i.car_id ?? '')
  const st = statusInfo(i.status)
  const name = car ? [car.brand, car.model, car.version].filter(Boolean).join(' ') : ''
  const plate = car?.licensePlate?.trim()
  const days = i.start_at && i.end_at
    ? Math.max(1, Math.ceil((new Date(i.end_at).getTime() - new Date(i.start_at).getTime()) / 86_400_000))
    : null
  const total = car?.dailyPrice && days ? car.dailyPrice * days : null

  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onDetail}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onDetail() } }}
      className="hover:border-primary/40 cursor-pointer overflow-hidden p-0 transition hover:shadow-md"
    >
      {/* Thanh trạng thái */}
      <div className="bg-muted/40 border-border flex items-center justify-between gap-2 border-b px-4 py-2">
        <Badge variant={st.variant}>{st.label}</Badge>
        <span className="text-muted-foreground text-xs">Đặt lúc {fmtDate(i.created_at)}</span>
      </div>

      <CardContent className="flex items-start gap-3.5 p-3.5 sm:gap-4 sm:p-4">
        {/* Ảnh xe nhỏ */}
        <div className="bg-muted h-20 w-28 shrink-0 overflow-hidden rounded-lg sm:h-24 sm:w-36">
          {car?.coverImage ? (
            <img src={car.coverImage} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          ) : (
            <div className="text-muted-foreground grid h-full place-items-center"><Car className="size-6" /></div>
          )}
        </div>

        {/* Thông tin */}
        <div className="min-w-0 flex-1">
          {plate && <div className="text-muted-foreground text-xs font-semibold">{plate}</div>}
          <h3 className="truncate text-sm font-bold uppercase leading-snug sm:text-base">{name || 'Xe (chưa rõ)'}</h3>

          <div className="text-foreground/80 mt-1.5 flex items-center gap-1.5 text-xs sm:text-sm">
            <CalendarCheck className="text-muted-foreground size-3.5 shrink-0" />
            <span className="truncate">{fmtDate(i.start_at)} → {fmtDate(i.end_at)}</span>
          </div>
          <div className="text-muted-foreground mt-1 flex items-center gap-1.5 text-xs sm:text-sm">
            {i.pickup === 'delivery' ? <Truck className="size-3.5 shrink-0" /> : <MapPin className="size-3.5 shrink-0" />}
            <span className="truncate">{i.pickup === 'delivery' ? 'Giao xe tận nơi' : 'Tự đến lấy xe'}</span>
          </div>
        </div>

        {/* Cột phải: giá + hành động */}
        <div className="flex shrink-0 flex-col items-end justify-between self-stretch text-right">
          <div>
            {days && <div className="text-muted-foreground text-[11px]">{days} ngày</div>}
            {total != null ? (
              <div className="text-brand-green text-base font-extrabold sm:text-lg">{fmtVnd(total)}</div>
            ) : car?.dailyPrice ? (
              <div className="text-brand-green text-sm font-bold">{fmtVnd(car.dailyPrice)}/ngày</div>
            ) : null}
          </div>
          <span className="text-primary mt-2 inline-flex items-center gap-0.5 text-xs font-semibold sm:text-sm">
            Xem chi tiết <ChevronRight className="size-3.5" />
          </span>
        </div>
      </CardContent>

      {/* Tiến trình đơn */}
      {STATUS_FLOW.includes(i.status as any) && (() => {
        const cur = STATUS_FLOW.indexOf(i.status as any)
        return (
          <div className="border-border border-t px-3.5 py-2.5 sm:px-4">
            <div className="flex items-center gap-1.5">
              {STATUS_FLOW.map((s, idx) => (
                <span key={s} className={cn('h-1.5 flex-1 rounded-full transition-colors', idx <= cur ? 'bg-primary' : 'bg-border')} />
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              <span className="text-primary font-semibold">{st.label}</span>
              <span className="text-muted-foreground">Bước {cur + 1}/{STATUS_FLOW.length}</span>
            </div>
          </div>
        )
      })()}

      {/* Lời nhắn / huỷ */}
      {(i.message || i.status === 'cancelled' || i.status === 'failed') && (
        <div className="border-border space-y-2 border-t px-3.5 py-3 sm:px-4">
          {i.message && (
            <div className="text-foreground/80 flex items-start gap-1.5 text-xs sm:text-sm">
              <StickyNote className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />
              <span className="whitespace-pre-line"><span className="font-semibold">Lời nhắn:</span> {i.message}</span>
            </div>
          )}
          {(i.status === 'cancelled' || i.status === 'failed') && (
            <div className="text-destructive text-xs sm:text-sm">
              {i.cancel_reason
                ? <><span className="font-semibold">Lý do huỷ:</span> {i.cancel_reason}</>
                : 'Lịch đã bị huỷ.'}{' '}
              Bạn có thể <Link to={`/cars/${i.car_id ?? ''}`} onClick={(e) => e.stopPropagation()} className="font-semibold underline">đặt lại</Link>.
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

export function BookingsPage() {
  const [list, setList] = useState<Inquiry[] | null>(null)
  const [filter, setFilter] = useState('')
  const [detail, setDetail] = useState<Inquiry | null>(null)

  useEffect(() => {
    fetchMyInquiries().then(setList).catch(() => setList([]))
  }, [])

  const shown = useMemo(() => (list ?? []).filter((i) => !filter || i.status === filter), [list, filter])

  return (
    <div className="space-y-4">
      <h2 className="flex items-center gap-2 text-lg font-bold sm:text-xl">
        <CalendarCheck className="text-primary size-5" /> Lịch hẹn của tôi
        {list && list.length > 0 && (
          <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 text-sm font-semibold">{list.length}</span>
        )}
      </h2>

      {list && list.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => {
            const count = f.value ? list.filter((i) => i.status === f.value).length : list.length
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                  filter === f.value
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-white text-foreground/80 hover:border-primary/50 hover:text-primary',
                )}
              >
                {f.label}
                <span className={cn('rounded-full px-1.5 text-[11px] font-bold', filter === f.value ? 'bg-white/20' : 'bg-secondary text-muted-foreground')}>{count}</span>
              </button>
            )
          })}
        </div>
      )}

      {list === null ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : list.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="bg-secondary text-muted-foreground grid size-16 place-items-center rounded-full">
              <CalendarCheck className="size-8" />
            </div>
            <p className="font-medium">Bạn chưa có lịch hẹn nào</p>
            <p className="text-muted-foreground text-sm">Chọn xe và gửi yêu cầu thuê, lịch hẹn sẽ hiện ở đây.</p>
            <Link to="/search" className={cn(buttonVariants(), 'mt-1')}>Khám phá kho xe</Link>
          </CardContent>
        </Card>
      ) : shown.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">Không có lịch hẹn ở trạng thái này.</p>
      ) : (
        <div className="space-y-3.5">
          {shown.map((i) => <BookingCard key={i.id} i={i} onDetail={() => setDetail(i)} />)}
        </div>
      )}

      <BookingDetailModal open={!!detail} onOpenChange={(o) => !o && setDetail(null)} inquiry={detail} />
    </div>
  )
}
