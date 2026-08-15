import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Armchair, Calendar, Cog, Fuel, Gauge, ImageOff, Loader2, Palette, Pencil, Tag, type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { useCar } from '@/features/cars/hooks/use-cars'
import { FUEL_LABELS, TRANSMISSION_LABELS } from '@/features/cars/constants'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Modal chỉ để XEM thông tin xe (admin) - không có phần đặt/thuê. */
export function CarInfoModal({ carId, onOpenChange }: { carId: string | null; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate()
  return (
    <Dialog open={!!carId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl" allowBackdropClose>
        {carId && <CarInfoBody carId={carId} onEdit={() => navigate(`/admin/cars/${carId}`)} />}
      </DialogContent>
    </Dialog>
  )
}

function CarInfoBody({ carId, onEdit }: { carId: string; onEdit: () => void }) {
  const { data: car, isLoading, isError } = useCar(carId)
  const [active, setActive] = useState(0)

  // Đổi xe khác thì quay lại ảnh đầu, tránh giữ chỉ số ảnh của xe trước.
  useEffect(() => { setActive(0) }, [carId])

  if (isLoading) {
    return (
      <>
        <DialogHeader><DialogTitle>Thông tin xe</DialogTitle></DialogHeader>
        <DialogBody>
          <div className="text-muted-foreground grid place-items-center py-24"><Loader2 className="size-6 animate-spin" /></div>
        </DialogBody>
      </>
    )
  }
  if (isError || !car) {
    return (
      <>
        <DialogHeader><DialogTitle>Thông tin xe</DialogTitle></DialogHeader>
        <DialogBody><p className="text-muted-foreground py-20 text-center">Không tìm thấy xe.</p></DialogBody>
      </>
    )
  }

  const rawImages = car.images.length > 0 ? car.images : car.coverImage ? [{ url: car.coverImage, isCover: true }] : []
  const cover = rawImages.find((i) => i.isCover)
  const images = cover ? [cover, ...rawImages.filter((i) => i !== cover)] : rawImages
  const title = [car.brand, car.model, car.version].filter(Boolean).join(' ')
  const hidden = car.status === 'HIDDEN'

  const specs: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: Cog, label: 'Truyền động', value: TRANSMISSION_LABELS[car.transmission] ?? car.transmission },
    { icon: Armchair, label: 'Số ghế', value: `${car.seats} chỗ` },
    { icon: Fuel, label: 'Nhiên liệu', value: FUEL_LABELS[car.fuel] ?? car.fuel },
    { icon: Calendar, label: 'Năm SX', value: String(car.year) },
    {
      icon: Gauge,
      label: 'Tiêu hao',
      value: car.fuelConsumption ? `${car.fuelConsumption}L/100km` : car.fuel === 'ELECTRIC' ? 'Xe điện' : '-',
    },
    ...(car.color ? [{ icon: Palette, label: 'Màu xe', value: car.color }] : []),
  ]

  return (
    <>
      <DialogHeader className="pr-14">
        <DialogTitle className="truncate text-base">{title}</DialogTitle>
        <p className="text-muted-foreground truncate text-xs">
          {car.vehicleType ? `${car.vehicleType} · ` : ''}{car.year}
          {car.licensePlate ? ` · Biển số ${car.licensePlate}` : ''}
        </p>
      </DialogHeader>

      <DialogBody className="p-0">
        {/* Ảnh trái · thông tin phải - đỡ phải cuộn dài như xếp dọc */}
        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div className="min-w-0">
            <div className="bg-muted aspect-[4/3] overflow-hidden rounded-xl">
              {images[active]?.url ? (
                <img src={images[active].url} alt={title} className="h-full w-full object-cover" />
              ) : (
                <div className="text-muted-foreground grid h-full place-items-center gap-1.5 text-sm">
                  <ImageOff className="mx-auto size-6 opacity-60" />
                  Chưa có ảnh
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-0.5">
                {images.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActive(i)}
                    className={cn(
                      'bg-muted size-14 shrink-0 overflow-hidden rounded-lg border-2 transition',
                      i === active ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100',
                    )}
                  >
                    <img src={img.url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="min-w-0 space-y-4">
            {/* Giá + trạng thái */}
            <div className="border-border bg-secondary/40 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3">
              <div className="min-w-0">
                <p className="text-muted-foreground text-xs">{car.priceNote ? 'Giá thuê' : 'Giá thuê theo ngày'}</p>
                <p className="text-primary text-xl font-extrabold leading-tight">
                  {car.priceNote || (car.dailyPrice != null ? `${formatMoney(car.dailyPrice)}đ` : 'Chưa đặt giá')}
                </p>
              </div>
              <span className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                hidden
                  ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
              )}>
                <span className={cn('size-1.5 rounded-full', hidden ? 'bg-slate-400' : 'bg-emerald-500')} />
                {hidden ? 'Tạm ẩn' : 'Đang hiển thị'}
              </span>
            </div>

            {/* Thông số */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {specs.map((sp) => (
                <div key={sp.label} className="border-border rounded-lg border px-3 py-2">
                  <p className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                    <sp.icon className="size-3.5 shrink-0" /> {sp.label}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-semibold">{sp.value}</p>
                </div>
              ))}
            </div>

            {/* Tiện nghi */}
            {car.features.length > 0 && (
              <div>
                <p className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                  <Tag className="size-3.5" /> Tiện nghi ({car.features.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {car.features.map((f) => (
                    <span key={f} className="bg-secondary rounded-full px-2.5 py-1 text-xs font-medium">{f}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Mô tả */}
            {car.description && (
              <div>
                <p className="text-muted-foreground mb-1.5 text-xs font-bold uppercase tracking-wide">Mô tả</p>
                <p className="text-foreground/90 whitespace-pre-line text-sm leading-relaxed">{car.description}</p>
              </div>
            )}
          </div>
        </div>
      </DialogBody>

      <DialogFooter>
        <Button variant="brand" size="sm" onClick={onEdit}>
          <Pencil className="size-4" /> Sửa thông tin xe
        </Button>
      </DialogFooter>
    </>
  )
}
