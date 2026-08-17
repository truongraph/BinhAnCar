// Adapter: chuyển dữ liệu Supabase (Car của backend) → shape web gốc (CarListItem/CarDetail),
// kèm bộ lọc/sắp xếp phía client cho trang tìm xe.
import type { Car } from '@/types'
import { fetchCar, fetchCars, shapeCar } from '@/lib/backend'
import { normalizeVN } from '@/lib/format'
import type { CarListItem, CarDetail, CarPrice } from './types'

export function mapListItem(c: Car): CarListItem {
  return {
    id: c.id,
    licensePlate: c.license_plate ?? '',
    brand: c.brand?.name ?? '',
    model: c.model?.name ?? '',
    version: c.name ?? '',
    year: c.year,
    seats: c.seats,
    fuel: c.fuel,
    transmission: c.transmission,
    features: c.features ?? [],
    coverImage: c.coverImage ?? null,
    gallery: (c.images ?? []).map((i) => i.url).filter(Boolean),
    dailyPrice: c.daily_price ?? null,
    priceNote: (c.price_note ?? '').trim(),
    ratingAvg: Number(c.rating_avg) || 0,
    ratingCount: Number(c.rating_count) || 0,
    tripCount: 0,
    location: null,
    discount: c.discount ?? 0,
    discountType: c.discount_type ?? null,
    status: c.status,
    vehicleType: c.vehicleType?.name ?? null,
  }
}

export function mapDetail(c: Car): CarDetail {
  const prices: CarPrice[] = []
  if (c.daily_price != null) prices.push({ kind: 'DAILY', amount: c.daily_price })
  if (c.weekend_price != null) prices.push({ kind: 'WEEKEND', amount: c.weekend_price })
  if (c.holiday_price != null) prices.push({ kind: 'HOLIDAY', amount: c.holiday_price })
  if (c.monthly_price != null) prices.push({ kind: 'MONTHLY', amount: c.monthly_price })
  return {
    ...mapListItem(c),
    brandId: c.brand_id,
    modelId: c.model_id,
    vehicleTypeId: c.vehicle_type_id ?? null,
    color: c.color ?? '',
    fuelConsumption: c.fuel_consumption ?? null,
    description: c.description ?? null,
    terms: null,
    kmLimitEnabled: false,
    kmPerDay: null,
    kmOverageFee: null,
    deliveryEnabled: false,
    deliveryMaxKm: null,
    deliveryFeePerKm: null,
    deliveryFreeKm: null,
    collateralType: 'NONE',
    collateralAmount: null,
    images: (c.images ?? []).map((i) => ({ url: i.url, isCover: i.is_cover })),
    prices,
  }
}

/* -------- cache tải toàn bộ xe (dùng chung nhiều hook, tránh gọi lại liên tục) --------
   Hai bản riêng: trang khách lấy bản GỌN (chỉ cột để hiện thẻ xe + lọc, ~51KB
   thay vì ~101KB), admin lấy bản ĐẦY ĐỦ vì còn cần biển số, giá cuối tuần… */
type Cache = { at: number; promise: Promise<Car[]> } | null
let cacheLight: Cache = null
let cacheFull: Cache = null
const TTL = 20_000

export function loadAllCars(force = false, light = true): Promise<Car[]> {
  const now = Date.now()
  const hit = light ? cacheLight : cacheFull
  if (!force && hit && now - hit.at < TTL) return hit.promise
  const promise = fetchCars({ includeHidden: false, sort: 'newest', light }).catch((e) => {
    if (light) cacheLight = null; else cacheFull = null
    throw e
  })
  if (light) cacheLight = { at: now, promise }
  else cacheFull = { at: now, promise }
  return promise
}

/* -------- cache CHI TIẾT một xe --------
   Trang chi tiết xe gọi useCar ở ba chỗ (thẻ tiêu đề, nội dung, đổi địa chỉ),
   mỗi chỗ tự đi hỏi máy chủ một lần → đo được ĐÚNG MỘT truy vấn chạy 3 lần cho
   một lượt xem. Gom về đây: lượt đầu đi hỏi, hai lượt sau dùng chung kết quả
   đang chờ. TTL ngắn để bấm sang xe khác rồi quay lại vẫn thấy dữ liệu mới. */
const carCache = new Map<string, { at: number; promise: Promise<Car | null> }>()
const CAR_TTL = 15_000

/**
 * Chiếc xe mà MÁY CHỦ đã nhúng sẵn vào HTML (thẻ #__boot_car, xem middleware.ts).
 * Mở thẳng một trang xe thì có ngay dữ liệu, khỏi phải chờ chạy mã rồi mới hỏi
 * máy chủ - trang vẽ được từ khung hình đầu. Đọc MỘT LẦN rồi thôi: đi sang xe
 * khác mà vẫn đọc thẻ cũ thì ra nhầm xe.
 */
let bootCarUsed = false
function bootCar(): Car | null {
  if (bootCarUsed || typeof document === 'undefined') return null
  bootCarUsed = true
  const el = document.getElementById('__boot_car')
  if (!el?.textContent) return null
  try {
    // Dữ liệu thô từ máy chủ: phải sắp lại ảnh y như luồng thường mới dùng được.
    return shapeCar(JSON.parse(el.textContent))
  } catch {
    return null
  }
}

export function loadCar(id: string): Promise<Car | null> {
  const now = Date.now()
  const hit = carCache.get(id)
  if (hit && now - hit.at < CAR_TTL) return hit.promise

  const preloaded = bootCar()
  if (preloaded?.id === id) {
    const promise = Promise.resolve(preloaded)
    carCache.set(id, { at: now, promise })
    return promise
  }
  const promise = fetchCar(id).catch((e) => {
    carCache.delete(id)
    throw e
  })
  carCache.set(id, { at: now, promise })
  return promise
}

/* -------- lọc & sắp xếp theo tham số URL của trang tìm xe -------- */
export type SearchQuery = Record<string, string | undefined>

export function filterCars(raw: Car[], q: SearchQuery): Car[] {
  const csv = (v?: string) => (v ? v.split(',').filter(Boolean) : [])
  const modelIds = csv(q.modelIds)
  const features = csv(q.features)
  const minPrice = Number(q.minPrice) || 0
  const maxPrice = Number(q.maxPrice) || Infinity
  const maxCons = Number(q.maxConsumption) || Infinity
  const yearFrom = Number(q.yearFrom) || 0
  const yearTo = Number(q.yearTo) || Infinity
  // `seats` nhận cả nhiều giá trị: "4" hoặc "4,5" (gộp mấy dòng xe vào một khối).
  const seatsList = csv(q.seats).map(Number).filter((n) => !Number.isNaN(n))
  // Từ khoá: tìm theo HÃNG XE · DÒNG XE · TÊN XE. Không tìm biển số (thông tin nội bộ).
  // Bỏ dấu hai phía nên gõ "camry" hay "cam ry" có dấu/không dấu đều ra.
  const words = normalizeVN(q.q ?? '').split(/\s+/).filter(Boolean)

  let list = raw.filter((c) => {
    if (words.length) {
      const hay = normalizeVN(`${c.brand?.name ?? ''} ${c.model?.name ?? ''} ${c.name ?? ''}`)
      if (!words.every((w) => hay.includes(w))) return false
    }
    if (q.brandId && c.brand_id !== q.brandId) return false
    if (modelIds.length && !modelIds.includes(c.model_id)) return false
    if (q.vehicleTypeId && c.vehicle_type_id !== q.vehicleTypeId) return false
    if (q.fuel && c.fuel !== q.fuel) return false
    if (q.color && (c.color ?? '') !== q.color) return false
    if (q.transmission && c.transmission !== q.transmission) return false
    if (seatsList.length && !seatsList.includes(c.seats)) return false
    if (features.length && !features.every((f) => (c.features ?? []).includes(f))) return false
    const price = c.daily_price ?? 0
    if (price < minPrice || price > maxPrice) return false
    if (c.fuel_consumption != null && c.fuel_consumption > maxCons) return false
    if (c.year < yearFrom || c.year > yearTo) return false
    return true
  })

  const sort = q.sort || 'newest'
  // Tên xe đầy đủ - dùng cho kiểu sắp xếp theo bảng chữ cái.
  const fullName = (c: Car) => `${c.brand?.name ?? ''} ${c.model?.name ?? ''} ${c.name ?? ''}`.trim()

  if (sort === 'price_asc') list = [...list].sort((a, b) => (a.daily_price ?? Infinity) - (b.daily_price ?? Infinity))
  else if (sort === 'price_desc') list = [...list].sort((a, b) => (b.daily_price ?? -1) - (a.daily_price ?? -1))
  else if (sort === 'name_asc') list = [...list].sort((a, b) => fullName(a).localeCompare(fullName(b), 'vi'))
  else if (sort === 'name_desc') list = [...list].sort((a, b) => fullName(b).localeCompare(fullName(a), 'vi'))
  // Cũ nhất = đảo ngược thứ tự "mới nhất" của máy chủ.
  else if (sort === 'oldest') list = [...list].reverse()
  // 'newest' giữ nguyên thứ tự backend (sort_order → created_at desc)
  return list
}
