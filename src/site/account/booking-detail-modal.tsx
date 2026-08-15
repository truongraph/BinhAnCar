import { Calendar, Car, Clock, Mail, MapPin, Phone, StickyNote, Truck, User } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useCar } from '@/features/cars/hooks/use-cars'
import { TRANSMISSION_LABELS } from '@/features/cars/constants'
import { statusInfo } from '@/features/inquiries/status'
import { formatMoney } from '@/lib/format'
import type { Inquiry } from '@/types'
import { cn } from '@/lib/utils'
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const p2 = (n: number) => String(n).padStart(2, '0')
const fmt = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${p2(d.getHours())}:${p2(d.getMinutes())} ${WD[d.getDay()]}, ${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Nhãn tiêu đề nhóm. */
function Label({ children }: { children: React.ReactNode }) {
  return <div className="text-foreground mb-2 text-sm font-bold">{children}</div>
}

/** Popup CHI TIẾT LỊCH HẸN (chỉ đọc) - cùng phong cách modal gửi yêu cầu thuê xe. */
export function BookingDetailModal({
  open,
  onOpenChange,
  inquiry,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  inquiry: Inquiry | null
}) {
  const { data: car } = useCar(inquiry?.car_id ?? '')
  if (!inquiry) return null

  const st = statusInfo(inquiry.status)
  const name = car ? [car.brand, car.model, car.version, car.year].filter(Boolean).join(' ') : ''
  const plate = car?.licensePlate?.trim()
  const days = inquiry.start_at && inquiry.end_at
    ? Math.max(1, Math.ceil((new Date(inquiry.end_at).getTime() - new Date(inquiry.start_at).getTime()) / 86_400_000))
    : 0
  const daily = car?.dailyPrice ?? 0
  const total = daily * days
  const deposit = inquiry.deposit_amount ?? 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" allowBackdropClose>
        <DialogHeader className="pr-12">
          <DialogTitle>Chi tiết lịch hẹn</DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-5">
          {/* Trạng thái + thời điểm đặt */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant={st.variant}>{st.label}</Badge>
            <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs">
              <Clock className="size-3.5" /> Đặt lúc {fmt(inquiry.created_at)}
            </span>
          </div>

          {/* Xe */}
          <div className="flex gap-3">
            <div className="bg-muted size-20 shrink-0 overflow-hidden rounded-xl">
              {car?.coverImage ? (
                <img src={car.coverImage} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="text-muted-foreground grid h-full place-items-center"><Car className="size-6" /></div>
              )}
            </div>
            <div className="min-w-0">
              {plate && <div className="text-muted-foreground text-xs font-semibold">{plate}</div>}
              <h3 className="font-bold uppercase leading-snug">{name || 'Xe (chưa rõ)'}</h3>
              {car && (
                <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                  <span>{TRANSMISSION_LABELS[car.transmission] ?? car.transmission}</span>
                  <span>· {car.seats} chỗ</span>
                </div>
              )}
              {daily > 0 && (
                <div className="text-primary mt-1 text-sm font-bold">
                  {formatMoney(daily)} <span className="text-muted-foreground font-normal">/ngày</span>
                </div>
              )}
            </div>
          </div>

          {/* Thời gian thuê */}
          <div>
            <Label>Thời gian thuê xe</Label>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-muted-foreground inline-flex items-center gap-1.5"><Calendar className="size-3.5" /> Bắt đầu</div>
                <div className="mt-1 font-medium">{fmt(inquiry.start_at)}</div>
              </div>
              <div>
                <div className="text-muted-foreground inline-flex items-center gap-1.5"><Calendar className="size-3.5" /> Kết thúc</div>
                <div className="mt-1 font-medium">{fmt(inquiry.end_at)}</div>
              </div>
            </div>
            {days > 0 && (
              <span className="bg-primary/10 text-primary mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold">{days} ngày</span>
            )}
          </div>

          {/* Hình thức nhận xe */}
          <div>
            <Label>Hình thức nhận xe</Label>
            {inquiry.pickup === 'delivery' ? (
              <div className="space-y-1.5 text-sm">
                <div className="inline-flex items-center gap-1.5 font-medium text-green-600"><Truck className="size-4" /> Giao xe tận nơi</div>
                {inquiry.delivery_address && (
                  <div className="text-foreground/90 flex items-start gap-1.5"><MapPin className="text-muted-foreground mt-0.5 size-3.5 shrink-0" /> {inquiry.delivery_address}</div>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 text-sm"><MapPin className="text-primary size-4" /> Tôi tự đến lấy xe</div>
            )}
          </div>

          {/* Giá tham khảo */}
          {daily > 0 && (
            <div>
              <Label>Giá tham khảo</Label>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Đơn giá thuê</span><span className="font-medium">{formatMoney(daily)} /ngày</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Số ngày</span><span className="font-medium">{days} ngày</span></div>
                <div className="border-border flex items-center justify-between border-t pt-2"><span className="font-bold">Tạm tính</span><span className="text-primary text-base font-extrabold">{formatMoney(total)}</span></div>
                {deposit > 0 && (
                  <>
                    <div className="flex justify-between"><span className="text-muted-foreground">Đã đặt cọc</span><span className="font-medium text-emerald-600">− {formatMoney(deposit)}</span></div>
                    <div className="border-border flex items-center justify-between border-t pt-2"><span className="font-bold">Còn lại khi nhận xe</span><span className="text-base font-extrabold">{formatMoney(Math.max(0, total - deposit))}</span></div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Lời nhắn */}
          {inquiry.message && (
            <div>
              <Label>Lời nhắn của bạn</Label>
              <div className="bg-muted/40 text-foreground/90 flex items-start gap-2 rounded-xl p-3 text-sm">
                <StickyNote className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                <span className="whitespace-pre-line">{inquiry.message}</span>
              </div>
            </div>
          )}

          {/* Thông tin liên hệ */}
          <div>
            <Label>Thông tin liên hệ</Label>
            <div className="space-y-2 text-sm">
              <div className="flex items-center gap-2"><User className="text-muted-foreground size-4 shrink-0" /> {inquiry.name}</div>
              <a href={`tel:${inquiry.phone}`} className="hover:text-primary flex items-center gap-2"><Phone className="text-muted-foreground size-4 shrink-0" /> {inquiry.phone}</a>
              {inquiry.email && <div className="flex items-center gap-2"><Mail className="text-muted-foreground size-4 shrink-0" /> {inquiry.email}</div>}
            </div>
          </div>

          {(inquiry.status === 'cancelled' || inquiry.status === 'failed') && (
            <div>
              <Label>Lý do huỷ</Label>
              <div className="rounded-lg bg-red-100/50 px-4 py-3 text-sm text-red-600">
                {inquiry.cancel_reason || 'Lịch đã bị huỷ.'}
              </div>
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          {inquiry.car_id && (
            <Link to={`/cars/${inquiry.car_id}`} className={cn(buttonVariants({ variant: 'brand' }))}>Xem xe</Link>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
