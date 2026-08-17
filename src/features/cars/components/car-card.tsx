import { Car, Cog, Fuel, MapPin, Star, Users, Wallet } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { FadeImg } from '@/components/fade-img'
import { FavoriteButton } from '@/features/favorites/favorite-button'
import { useCarModal } from '@/features/cars/car-modal'
import { useBusyCarIds } from '@/features/cars/hooks/use-cars'
import { discountedPrice } from '@/lib/format'
import { cn } from '@/lib/utils'
import { FUEL_LABELS, TRANSMISSION_LABELS } from '../constants'
import type { CarListItem } from '../types'
import { carPath } from '@/features/cars/url'

const vnd = (n: number) => `${n.toLocaleString('vi-VN')} đ`

/** Một ô thông tin trên dải phủ đáy ảnh: icon · nhãn · giá trị. */
function OverlayCell({
  icon: Icon, label, value, strike, small,
}: {
  icon: typeof Cog; label: string; value: string; strike?: string
  /** Chữ nhỏ hơn - dùng cho ghi chú giá dài (VD: "7tr / 100km / 10 tiếng"). */
  small?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 text-white">
      <Icon className="size-4 shrink-0 opacity-80 sm:size-3.5" />
      <span className="min-w-0">
        <span className="block truncate text-[11px] leading-tight opacity-75 sm:text-[10px]">{label}</span>
        <span
          className={cn(
            'flex items-baseline gap-1.5 truncate font-bold leading-tight',
            small ? 'text-[12px] sm:text-[11px]' : 'text-[15px] sm:text-[13px]',
          )}
        >
          {value}
          {strike && <span className="text-[11px] font-medium line-through opacity-70 sm:text-[10px]">{strike}</span>}
        </span>
      </span>
    </div>
  )
}

export function CarCard({ car, modal = false, singlePhoto = false }: { car: CarListItem; modal?: boolean; singlePhoto?: boolean }) {
  const { openCar } = useCarModal()
  const { pathname } = useLocation()
  const busyIds = useBusyCarIds()
  const isBusy = busyIds.has(car.id)

  const orig = car.dailyPrice
  const final = orig != null ? discountedPrice(orig, car.discount, car.discountType) : null
  const hasDiscount = orig != null && final != null && final < orig
  const pct = hasDiscount && orig ? Math.round((1 - final! / orig) * 100) : 0

  // Lật ảnh ngay trên thẻ, không rời trang.
  // singlePhoto: chỉ lấy một ảnh → không có chấm, mũi tên hay vuốt đổi ảnh.
  const all = car.gallery.length ? car.gallery : car.coverImage ? [car.coverImage] : []
  const photos = singlePhoto ? all.slice(0, 1) : all
  const [idx, setIdx] = useState(0)

  /*
    VUỐT ẢNH TRÊN ĐIỆN THOẠI
    Bắt sự kiện chạm ở tầng DOM với passive:false để gọi được preventDefault -
    đó là cách duy nhất chặn hẳn việc trang cuộn dọc trong lúc vuốt ngang.
    Trong lúc kéo, ảnh được dịch bằng cách ghi thẳng style (không qua React)
    nên chạy theo ngón tay từng khung hình, không giật.
  */
  const boxRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const swiped = useRef(false)
  const idxRef = useRef(0)
  idxRef.current = idx

  useEffect(() => {
    const box = boxRef.current
    const track = trackRef.current
    if (!box || !track || photos.length < 2) return

    let sx = 0, sy = 0, dx = 0
    let dragging = false   // đã chạm
    let axis: '' | 'x' | 'y' = ''

    const setX = (px: number) => {
      track.style.transition = 'none'
      track.style.transform = `translateX(calc(-${idxRef.current * 100}% + ${px}px))`
    }
    const reset = () => {
      track.style.transition = ''
      track.style.transform = ''
    }

    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      sx = e.touches[0].clientX
      sy = e.touches[0].clientY
      dx = 0
      dragging = true
      axis = ''
    }
    const onMove = (e: TouchEvent) => {
      if (!dragging) return
      const t = e.touches[0]
      dx = t.clientX - sx
      const dy = t.clientY - sy
      if (!axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        // Phải nghiêng hẳn về phương ngang mới coi là vuốt ảnh
        axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'x' : 'y'
      }
      if (axis === 'y') {
        // Kéo dọc: để TRÌNH DUYỆT tự cuộn trang (ô ảnh đặt touch-action: pan-y).
        // Bản trước tự gọi window.scrollBy nhưng CSS có `scroll-behavior: smooth`
        // nên mỗi lần gọi lại chạy hoạt ảnh riêng, các lần gọi liên tiếp triệt
        // tiêu nhau → chạm vào ảnh là trang đứng im.
        return
      }
      const i = idxRef.current
      const over = (i === 0 && dx > 0) || (i === photos.length - 1 && dx < 0)
      setX(over ? dx * 0.35 : dx)
    }
    const onEnd = () => {
      if (!dragging) return
      dragging = false
      if (axis !== 'x') return
      axis = ''
      const w = box.clientWidth || 1
      reset()
      if (Math.abs(dx) > w * 0.18) {
        swiped.current = true
        const i = idxRef.current
        setIdx(dx < 0 ? Math.min(i + 1, photos.length - 1) : Math.max(i - 1, 0))
      }
      dx = 0
    }

    /* MÁY TÍNH: kéo chuột để đổi ảnh (đã bỏ hai nút mũi tên).
       Dùng lại đúng cách tính của cử chỉ chạm, chỉ khác nguồn sự kiện. */
    let mouseDown = false
    const mStart = (e: globalThis.MouseEvent) => {
      if (e.button !== 0) return
      mouseDown = true
      sx = e.clientX; sy = e.clientY; dx = 0; axis = ''
      e.preventDefault() // không cho trình duyệt "kéo ảnh" đi
    }
    const mMove = (e: globalThis.MouseEvent) => {
      if (!mouseDown) return
      dx = e.clientX - sx
      const dy = e.clientY - sy
      if (!axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      }
      if (axis !== 'x') return
      const i = idxRef.current
      const over = (i === 0 && dx > 0) || (i === photos.length - 1 && dx < 0)
      setX(over ? dx * 0.35 : dx)
    }
    const mEnd = () => {
      if (!mouseDown) return
      mouseDown = false
      if (axis !== 'x') return
      axis = ''
      const w = box.clientWidth || 1
      reset()
      if (Math.abs(dx) > w * 0.15) {
        swiped.current = true
        const i = idxRef.current
        setIdx(dx < 0 ? Math.min(i + 1, photos.length - 1) : Math.max(i - 1, 0))
      }
      dx = 0
    }

    box.addEventListener('touchstart', onStart, { passive: true })
    box.addEventListener('touchmove', onMove, { passive: false })
    box.addEventListener('touchend', onEnd, { passive: true })
    box.addEventListener('touchcancel', onEnd, { passive: true })
    box.addEventListener('mousedown', mStart)
    window.addEventListener('mousemove', mMove)
    window.addEventListener('mouseup', mEnd)
    return () => {
      box.removeEventListener('touchstart', onStart)
      box.removeEventListener('touchmove', onMove)
      box.removeEventListener('touchend', onEnd)
      box.removeEventListener('touchcancel', onEnd)
      box.removeEventListener('mousedown', mStart)
      window.removeEventListener('mousemove', mMove)
      window.removeEventListener('mouseup', mEnd)
    }
  }, [photos.length])

  const onClick = (e: MouseEvent) => {
    // Vừa vuốt đổi ảnh thì đừng mở trang chi tiết.
    if (swiped.current) { swiped.current = false; e.preventDefault(); return }
    if (!modal || e.metaKey || e.ctrlKey || e.button === 1) return
    // Trên mobile: không mở popup, điều hướng sang trang chi tiết xe.
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) return
    e.preventDefault()
    openCar(car.id)
  }

  /* Đang ở trang chi tiết xe mà bấm sang xe khác (khối "Gợi ý xe cho bạn") thì
     THAY chỗ trong lịch sử chứ không chồng thêm - nhờ vậy bấm X ở xe mới là về
     thẳng kho xe, không phải lùi qua từng chiếc đã xem. */
  const replaceHistory = /^\/cars\//.test(pathname)

  return (
    /* min-w-0: ô lưới không cho thẻ phình rộng hơn cột khi chữ dài (mobile) */
    <Link to={carPath(car)} replace={replaceHistory} onClick={onClick} className="block min-w-0">
      <Card className="group overflow-hidden transition-shadow hover:shadow-card-hover">
        {/* touch-none: trình duyệt KHÔNG tự xử lý cử chỉ chạm ở ô ảnh nữa -
            vuốt ngang đổi ảnh, kéo dọc thì mã tự cuộn trang. Nhờ vậy hết giật. */}
        <div
          ref={boxRef}
          className={cn(
            'bg-muted relative aspect-[16/11] select-none overflow-hidden',
            // Chỉ khoá cử chỉ khi thẻ có NHIỀU ảnh (cần vuốt đổi ảnh).
            // Thẻ một ảnh phải để trình duyệt tự xử lý, nếu không dải "Gợi ý xe"
            // sẽ không kéo ngang được khi đặt tay lên ảnh.
            // pan-y: trình duyệt lo cuộn DỌC (mượt, có đà), còn vuốt NGANG thì
            // trình duyệt không xử lý nên mã bên dưới tự lật ảnh.
            photos.length > 1 ? 'touch-pan-y sm:cursor-grab sm:active:cursor-grabbing' : 'touch-auto',
          )}
        >
          {photos.length > 0 ? (
            /* Dải ảnh trượt ngang - đổi ảnh bằng translateX nên có hiệu ứng trượt. */
            <div
              ref={trackRef}
              className="flex h-full w-full transition-transform duration-300 ease-out"
              style={{ transform: `translateX(-${idx * 100}%)` }}
            >
              {photos.map((src, i) => (
                // Mỗi ảnh có khung chờ riêng: chưa tải xong thì thấy ô xám nhấp
                // nháy chứ không phải ô trắng kèm biểu tượng ảnh vỡ.
                <div key={i} className="relative h-full w-full shrink-0">
                  <FadeImg
                    src={src}
                    /* Mô tả ảnh viết theo đúng cách người ta gõ khi tìm ("thuê xe
                       Toyota Vios 2023 tự lái"): Google đọc dòng này để hiểu ảnh
                       chụp gì và có nên đem ra làm ảnh minh hoạ kết quả không. */
                    alt={`Thuê xe ${car.brand} ${car.model}${car.year ? ` ${car.year}` : ''} tự lái`}
                    /* CỐ Ý không đánh dấu ưu tiên cho ảnh đầu của mỗi thẻ.
                       Trang chủ có 4 dải xe × 8 thẻ, phần lớn nằm ngoài màn hình
                       (dải kéo ngang) - để ưu tiên là trình duyệt tải hết ngay
                       lúc mở trang: đo được 56 ảnh ~11MB, FCP 8,5 giây trên 4G.
                       Để tải lười thì ảnh chỉ tải khi cuộn tới. */
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-muted-foreground grid h-full place-items-center">
              <Car className="size-10" />
            </div>
          )}

          <FavoriteButton carId={car.id} className="absolute right-3 top-3" />

          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {hasDiscount && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-extrabold text-white shadow-sm">-{pct}%</span>
            )}
            {isBusy && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm backdrop-blur">
                <span className="size-1.5 rounded-full bg-amber-400" /> Đang bận
              </span>
            )}
          </div>

          {photos.length > 1 && (
            <div className="absolute inset-x-0 top-3 z-10 flex justify-center gap-1">
              {photos.map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    'h-1 rounded-full bg-white shadow-[0_0_3px_rgba(0,0,0,0.6)] transition-all',
                    i === idx ? 'w-4 opacity-95' : 'w-1 opacity-50',
                  )}
                />
              ))}
            </div>
          )}

          {/* Dải phủ đáy ảnh: giá thuê + thông số nhanh */}
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-gradient-to-t from-[#01152f]/90 via-[#01152f]/90 to-transparent px-3 pb-2.5 pt-6">
            {/* Có ghi chú giá (xe chỉ nhận có tài…) thì hiện ghi chú thay giá ngày */}
            <OverlayCell
              icon={Wallet}
              label={car.priceNote ? 'Giá thuê' : hasDiscount ? 'Giá ngày (đã giảm)' : 'Giá thuê / ngày'}
              value={car.priceNote || (final != null ? vnd(final) : 'Liên hệ')}
              strike={!car.priceNote && hasDiscount && orig != null ? vnd(orig) : undefined}
              small={!!car.priceNote}
            />
            <span className="h-7 w-px shrink-0 bg-white/25" />
            <OverlayCell
              icon={Cog}
              label="Truyền động"
              value={TRANSMISSION_LABELS[car.transmission] ?? car.transmission}
            />
          </div>
        </div>

        <div className="px-3.5 pb-2.5 pt-3">
          <h3 className="group-hover:text-primary truncate text-[17px] font-bold transition-colors sm:text-[15px]">
            {[car.brand, car.model, car.version, car.year].filter(Boolean).join(' ')}
          </h3>
          <p className="text-muted-foreground mt-1 flex items-center gap-1.5 truncate text-[13.5px] sm:text-xs">
            {car.location ? (
              <>
                <MapPin className="size-3.5 shrink-0" />
                <span className="truncate">{car.location}</span>
                <span className="opacity-50">·</span>
              </>
            ) : null}
            <Fuel className="size-4 shrink-0 sm:size-3.5" />
            <span className="truncate">{FUEL_LABELS[car.fuel] ?? car.fuel}</span>
            <span className="opacity-50">·</span>
            <Users className="size-4 shrink-0 sm:size-3.5" />
            <span className="shrink-0">{car.seats} chỗ</span>

            {/* Điểm đánh giá nằm sát mép phải; xe chưa có đánh giá hiện 5 sao. */}
            <span
              className="ml-auto flex shrink-0 items-center gap-1"
              title={car.ratingCount > 0 ? `${car.ratingAvg.toFixed(1)}/5 · ${car.ratingCount} đánh giá` : 'Chưa có đánh giá'}
            >
              <Star className="size-4 shrink-0 fill-amber-400 text-amber-400 sm:size-3.5" />
              <b className="text-foreground">{(car.ratingCount > 0 ? car.ratingAvg : 5).toFixed(1)}</b>
            </span>
          </p>
        </div>
      </Card>
    </Link>
  )
}
