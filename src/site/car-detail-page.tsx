import { useParams } from 'react-router-dom'
import { CarDetailView } from '@/features/cars/components/car-detail-view'
import { useCar } from '@/features/cars/hooks/use-cars'
import { useSettings } from '@/store/settings'
import { usePageMeta, useJsonLd } from '@/hooks/use-page-meta'
import { formatMoney, discountedPrice } from '@/lib/format'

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
  const { id } = useParams()
  return (
    // Điện thoại: nền trắng, nội dung tràn sát mép. Máy tính giữ nền xám + thẻ.
    <div className="min-h-screen bg-white lg:bg-[#F8FAFC]">
      {/* pb lớn trên điện thoại: chừa chỗ cho thanh giá + thanh menu cố định ở đáy */}
      <div className="container  max-lg:pt-0 py-6 md:py-8">
        {id && <CarMeta carId={id} />}
        {id && <CarDetailView carId={id} />}
      </div>
    </div>
  )
}
