import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CarDetailView } from '@/features/cars/components/car-detail-view'
import { useCar } from '@/features/cars/hooks/use-cars'
import { carIdFromParam, carPath } from '@/features/cars/url'
import { useIsMobile } from '@/hooks/use-is-mobile'
import { useSettings } from '@/store/settings'
import { usePageMeta, useJsonLd } from '@/hooks/use-page-meta'
import { formatMoney, discountedPrice } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Đặt tiêu đề & thẻ chia sẻ theo xe đang xem. */
function CarMeta({ carId }: { carId: string }) {
  const { data: car } = useCar(carId)
  const company = useSettings((x) => x.settings.companyName)
  const name = car ? [car.brand, car.model, car.version, car.year].filter(Boolean).join(' ') : ''
  const title = car ? `${name} - Thuê xe tự lái | ${company}` : undefined
  const description = car
    ? `Thuê ${name} tự lái${car.dailyPrice ? ` chỉ từ ${formatMoney(car.dailyPrice)}đ/ngày` : ''}. ${car.seats} chỗ · ${car.vehicleType ?? ''}. Đặt xe nhanh, giao tận nơi.`
    : undefined
  usePageMeta({ title, description, image: car?.coverImage ?? undefined })

  const price = car?.dailyPrice != null ? discountedPrice(car.dailyPrice, car.discount, car.discountType) : null
  useJsonLd(car ? {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    ...(car.coverImage ? { image: car.coverImage } : {}),
    ...(description ? { description } : {}),
    ...(car.brand ? { brand: { '@type': 'Brand', name: car.brand } } : {}),
    ...(price != null && price > 0 ? {
      offers: {
        '@type': 'Offer',
        price: String(price),
        priceCurrency: 'VND',
        availability: 'https://schema.org/InStock',
        url: typeof window !== 'undefined' ? window.location.href : undefined,
        seller: { '@type': 'Organization', name: company },
      },
    } : {}),
  } : null)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  useJsonLd(car ? {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${origin}/` },
      { '@type': 'ListItem', position: 2, name: 'Kho xe', item: `${origin}/search` },
      { '@type': 'ListItem', position: 3, name },
    ],
  } : null)
  return null
}

export function CarDetailPage() {
  const { id: param } = useParams()
  const navigate = useNavigate()
  const isMobile = useIsMobile(1023)
  // Địa chỉ giờ có dạng "toyota-camry-2020-<mã>"; link cũ chỉ có mã cũng nhận.
  const id = carIdFromParam(param)
  const { data: carForUrl } = useCar(id)

  /* Vào bằng link CŨ (chỉ có mã) thì thay địa chỉ trên thanh trình duyệt bằng
     bản có tên xe - không tải lại trang, không thêm một bước lùi. Nhờ vậy khách
     copy địa chỉ đang xem là ra link đẹp, còn link cũ vẫn mở được như thường.

     BẮT BUỘC kiểm tra `carForUrl.id === id`: bấm từ xe này sang xe khác thì địa
     chỉ đổi NGAY, nhưng dữ liệu xe mới phải chờ tải xong - trong khoảng giữa,
     `carForUrl` vẫn là xe CŨ. Thiếu phép kiểm tra này là địa chỉ xe mới bị ghi
     đè bằng đường dẫn của xe cũ: trên thanh địa chỉ ghi một xe, trên màn hình
     lại là xe khác. */
  useEffect(() => {
    if (!carForUrl || !param || carForUrl.id !== id) return
    const nice = carPath(carForUrl)
    if (`/cars/${param}` !== nice) window.history.replaceState(null, '', nice + window.location.search)
  }, [carForUrl, param, id])

  /* ĐIỆN THOẠI: trang xe TRƯỢT TỪ DƯỚI LÊN như một tấm thẻ, bấm X thì trượt
     xuống rồi mới rời trang. Máy tính giữ nguyên, không hoạt ảnh.
     'open' = đang chạy hoạt ảnh mở, 'idle' = đã yên vị (lúc này phải GỠ HẲN
     transform, vì phần tử cha có transform sẽ làm hỏng các thanh dính
     fixed/sticky bên trong - thanh giá, thanh tiêu đề đè trên ảnh…). */
  const [phase, setPhase] = useState<'below' | 'open' | 'idle' | 'closing'>(isMobile ? 'below' : 'idle')
  useEffect(() => {
    if (!isMobile) return
    /* Đợi hai khung hình: một khung để vẽ trạng thái "còn nằm dưới", khung sau
       mới kéo lên - chỉ đợi một khung thì hai trạng thái dễ rơi vào cùng lượt
       vẽ và mất hoạt ảnh. */
    let r2 = 0
    const r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(() => setPhase('open')) })
    const t = window.setTimeout(() => setPhase('idle'), 420)
    return () => { cancelAnimationFrame(r1); cancelAnimationFrame(r2); clearTimeout(t) }
  }, [isMobile])

  const close = () => {
    if (!isMobile) { navigate(-1); return }
    setPhase('closing')
    // Trượt xuống hết rồi mới rời trang (khớp với duration bên dưới).
    window.setTimeout(() => navigate(-1), 300)
  }

  const animating = phase !== 'idle'
  return (
    // Điện thoại: nền trắng, nội dung tràn sát mép. Máy tính giữ nền xám + thẻ.
    <div
      className={cn(
        'min-h-[100svh] bg-white lg:bg-[#F8FAFC]',
        animating && 'will-change-transform',
        (phase === 'open' || phase === 'closing') &&
          'transition-transform duration-300 ease-out',
        (phase === 'below' || phase === 'closing') && 'translate-y-full',
        phase === 'open' && 'translate-y-0',
      )}
    >
      {/* pb lớn trên điện thoại: chừa chỗ cho thanh giá + thanh menu cố định ở đáy */}
      <div className="container  max-lg:pt-0 py-6 md:py-8">
        {id && <CarMeta carId={id} />}
        {id && <CarDetailView carId={id} onClose={close} />}
      </div>
    </div>
  )
}
