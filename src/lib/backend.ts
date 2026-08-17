// ============================================================
//  TẦNG TRUY XUẤT DỮ LIỆU (Supabase)
//  Tất cả thao tác thêm/sửa/xoá với DB đều đi qua file này.
// ============================================================
import { supabase, supabaseAdmin, STORAGE_BUCKET } from '@/lib/supabase'
import type {
  Brand, CarModel, VehicleType, CatalogOption, Car, CarImage, Inquiry, Customer, SiteSettings,
} from '@/types'
import { DEFAULT_ABOUT_PAGE, DEFAULT_CONTACT_PAGE, DEFAULT_MENU, DEFAULT_SETTINGS } from '@/types'
import { ACTIVE_HOLD, WEBSITE_LOCK } from '@/features/inquiries/status'
import { normalizeVN } from '@/lib/format'
import { compressImage } from '@/lib/image'
import { r2Enabled, uploadToR2 } from '@/lib/r2'

/** Client mặc định (website/khách + đọc công khai). */
function db() {
  if (!supabase) throw new Error('Chưa cấu hình Supabase (.env).')
  return supabase
}

/** Client QUẢN TRỊ (phiên admin riêng) - dùng cho ghi dữ liệu & đọc theo quyền admin. */
function adb() {
  if (!supabaseAdmin) throw new Error('Chưa cấu hình Supabase (.env).')
  return supabaseAdmin
}

/* ---------------- HÃNG XE ---------------- */
export async function fetchBrands(): Promise<Brand[]> {
  const { data, error } = await db()
    .from('brands').select('*').order('sort_order').order('name')
  if (error) throw error
  return (data ?? []) as Brand[]
}
export async function saveBrand(b: Partial<Brand>): Promise<Brand> {
  const row = { name: b.name, logo: b.logo ?? null, sort_order: b.sort_order ?? 0 }
  const q = b.id
    ? adb().from('brands').update(row).eq('id', b.id).select().single()
    : adb().from('brands').insert(row).select().single()
  const { data, error } = await q
  if (error) throw error
  return data as Brand
}
export async function deleteBrand(id: string) {
  const { error } = await adb().from('brands').delete().eq('id', id)
  if (error) throw error
}

/* ---------------- MẪU XE ---------------- */
export async function fetchModels(brandId?: string): Promise<CarModel[]> {
  let q = db().from('car_models').select('*').order('name')
  if (brandId) q = q.eq('brand_id', brandId)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as CarModel[]
}
export async function saveModel(m: Partial<CarModel>): Promise<CarModel> {
  const row = { brand_id: m.brand_id, name: m.name, segment: m.segment ?? null }
  const q = m.id
    ? adb().from('car_models').update(row).eq('id', m.id).select().single()
    : adb().from('car_models').insert(row).select().single()
  const { data, error } = await q
  if (error) throw error
  return data as CarModel
}
export async function deleteModel(id: string) {
  const { error } = await adb().from('car_models').delete().eq('id', id)
  if (error) throw error
}

/* ---------------- LOẠI XE ---------------- */
export async function fetchVehicleTypes(): Promise<VehicleType[]> {
  const { data, error } = await db()
    .from('vehicle_types').select('*').order('sort_order').order('name')
  if (error) throw error
  return (data ?? []) as VehicleType[]
}
export async function saveVehicleType(v: Partial<VehicleType>): Promise<VehicleType> {
  const slug = (v.slug || v.name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const row = { name: v.name, slug, seats: v.seats ?? null, description: v.description ?? null, sort_order: v.sort_order ?? 0 }
  const q = v.id
    ? adb().from('vehicle_types').update(row).eq('id', v.id).select().single()
    : adb().from('vehicle_types').insert(row).select().single()
  const { data, error } = await q
  if (error) throw error
  return data as VehicleType
}
export async function deleteVehicleType(id: string) {
  const { error } = await adb().from('vehicle_types').delete().eq('id', id)
  if (error) throw error
}

/* ---------------- TUỲ CHỌN (options) ---------------- */
export async function fetchOptions(group?: string): Promise<CatalogOption[]> {
  let q = db().from('catalog_options').select('*').order('sort_order').order('label')
  if (group) q = q.eq('group', group)
  const { data, error } = await q
  if (error) throw error
  return (data ?? []) as CatalogOption[]
}
export async function saveOption(o: Partial<CatalogOption>): Promise<CatalogOption> {
  const row = { group: o.group, value: o.value, label: o.label, icon: o.icon ?? null, sort_order: o.sort_order ?? 0 }
  const q = o.id
    ? adb().from('catalog_options').update(row).eq('id', o.id).select().single()
    : adb().from('catalog_options').insert(row).select().single()
  const { data, error } = await q
  if (error) throw error
  return data as CatalogOption
}
export async function deleteOption(id: string) {
  const { error } = await adb().from('catalog_options').delete().eq('id', id)
  if (error) throw error
}

/* ---------------- XE ---------------- */
export interface CarQuery {
  q?: string
  brandId?: string
  modelId?: string
  vehicleTypeId?: string
  seats?: number
  fuel?: string
  transmission?: string
  features?: string[]
  minPrice?: number
  maxPrice?: number
  /** Các kiểu sắp xếp - khớp với SORT_OPTIONS ở trang kho xe. */
  sort?: 'newest' | 'oldest' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc' | 'rating'
  includeHidden?: boolean   // admin xem cả xe ẩn
  /** Trang khách: chỉ lấy các cột cần cho thẻ xe + bộ lọc (nhẹ hơn một nửa). */
  light?: boolean
}

const CAR_SELECT = `
  *,
  brand:brands(*),
  model:car_models(*),
  vehicleType:vehicle_types(*),
  images:car_images(*)
`

/* Bản GỌN cho trang khách: chỉ các cột thật sự dùng để hiện thẻ xe và lọc.
   Bản đầy đủ ở trên kéo về cả mô tả, điều khoản, ghi chú nội bộ… - đo được
   100KB cho 34 xe, tải trên 4G mất hơn một giây và giành băng thông với ảnh
   banner. Bản gọn còn chưa tới một nửa. Trang chi tiết xe vẫn dùng bản đầy đủ. */
const CAR_SELECT_LIGHT = `
  id, name, year, seats, fuel, transmission, features, color, fuel_consumption,
  daily_price, price_note, discount, discount_type, rating_avg, rating_count,
  status, sort_order, created_at, brand_id, model_id, vehicle_type_id,
  brand:brands(id,name), model:car_models(id,name), vehicleType:vehicle_types(id,name),
  images:car_images(url,is_cover,sort_no)
`

/** Sắp ảnh (bìa lên đầu) + tính sẵn ảnh bìa. Dùng cho cả dữ liệu máy chủ nhúng sẵn. */
export function shapeCar(row: any): Car {
  const images: CarImage[] = (row.images ?? []).slice().sort(
    (a: CarImage, b: CarImage) => (b.is_cover ? 1 : 0) - (a.is_cover ? 1 : 0) || a.sort_no - b.sort_no,
  )
  return {
    ...row,
    images,
    coverImage: images.find((i) => i.is_cover)?.url ?? images[0]?.url ?? null,
  } as Car
}

export async function fetchCars(query: CarQuery = {}): Promise<Car[]> {
  let q = db().from('cars').select(query.light ? CAR_SELECT_LIGHT : CAR_SELECT)
  if (!query.includeHidden) q = q.eq('status', 'AVAILABLE')
  if (query.brandId) q = q.eq('brand_id', query.brandId)
  if (query.modelId) q = q.eq('model_id', query.modelId)
  if (query.vehicleTypeId) q = q.eq('vehicle_type_id', query.vehicleTypeId)
  if (query.seats) q = q.eq('seats', query.seats)
  if (query.fuel) q = q.eq('fuel', query.fuel)
  if (query.transmission) q = q.eq('transmission', query.transmission)
  if (query.features && query.features.length) q = q.contains('features', query.features)
  if (query.minPrice != null) q = q.gte('daily_price', query.minPrice)
  if (query.maxPrice != null) q = q.lte('daily_price', query.maxPrice)

  if (query.sort === 'price_asc') q = q.order('daily_price', { ascending: true, nullsFirst: false })
  else if (query.sort === 'price_desc') q = q.order('daily_price', { ascending: false, nullsFirst: false })
  else if (query.sort === 'oldest') q = q.order('sort_order', { ascending: false }).order('created_at', { ascending: true })
  else q = q.order('sort_order').order('created_at', { ascending: false })

  const { data, error } = await q
  if (error) throw error
  let cars = (data ?? []).map(shapeCar)
  /* Lọc từ khoá phía khách: hãng xe · tên xe · dòng xe · phiên bản.
     KHÔNG tìm theo biển số (thông tin nội bộ). Gõ có dấu hay không đều ra,
     và mỗi từ có thể nằm rải rác nên tách từ khoá rồi khớp lần lượt. */
  if (query.q) {
    const words = normalizeVN(query.q).split(/\s+/).filter(Boolean)
    if (words.length) {
      cars = cars.filter((c) => {
        const hay = normalizeVN(
          `${c.brand?.name ?? ''} ${c.model?.name ?? ''} ${c.name ?? ''}`,
        )
        return words.every((w) => hay.includes(w))
      })
    }
  }
  return cars
}

export async function fetchCar(id: string): Promise<Car | null> {
  const { data, error } = await db().from('cars').select(CAR_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? shapeCar(data) : null
}

export interface CarInput extends Partial<Car> {
  imageList?: CarImage[]   // danh sách ảnh (url + cover) để lưu
}

export async function saveCar(input: CarInput): Promise<string> {
  const { imageList, id, brand, model, vehicleType, images, coverImage, created_at, updated_at, ...rest } = input
  const row: any = {
    brand_id: rest.brand_id,
    model_id: rest.model_id,
    vehicle_type_id: rest.vehicle_type_id ?? null,
    name: rest.name ?? null,
    license_plate: rest.license_plate ?? null,
    year: rest.year ?? new Date().getFullYear(),
    color: rest.color ?? null,
    seats: rest.seats ?? 5,
    fuel: rest.fuel ?? 'GASOLINE',
    transmission: rest.transmission ?? 'AUTOMATIC',
    features: rest.features ?? [],
    description: rest.description ?? null,
    fuel_consumption: rest.fuel_consumption ?? null,
    daily_price: rest.daily_price ?? null,
    price_note: rest.price_note ?? '',
    weekend_price: rest.weekend_price ?? null,
    holiday_price: rest.holiday_price ?? null,
    monthly_price: rest.monthly_price ?? null,
    discount: rest.discount ?? 0,
    discount_type: rest.discount_type ?? null,
    status: rest.status ?? 'AVAILABLE',
    sort_order: rest.sort_order ?? 0,
  }

  let carId = id as string | undefined
  if (carId) {
    const { error } = await adb().from('cars').update(row).eq('id', carId)
    if (error) throw error
  } else {
    const { data, error } = await adb().from('cars').insert(row).select('id').single()
    if (error) throw error
    carId = data.id as string
  }

  // Đồng bộ ảnh: xoá hết rồi chèn lại (đơn giản, chắc chắn đúng thứ tự)
  if (imageList) {
    await adb().from('car_images').delete().eq('car_id', carId)
    if (imageList.length) {
      const rows = imageList.map((img, i) => ({
        car_id: carId, url: img.url, is_cover: img.is_cover || i === 0 ? img.is_cover : false, sort_no: i,
      }))
      // đảm bảo có đúng 1 ảnh bìa
      if (!rows.some((r) => r.is_cover) && rows.length) rows[0].is_cover = true
      const { error } = await adb().from('car_images').insert(rows)
      if (error) throw error
    }
  }
  return carId!
}

export async function deleteCar(id: string) {
  const { error } = await adb().from('cars').delete().eq('id', id)
  if (error) throw error
}
export async function setCarStatus(id: string, status: 'AVAILABLE' | 'HIDDEN') {
  const { error } = await adb().from('cars').update({ status }).eq('id', id)
  if (error) throw error
}

/* ---------------- UPLOAD ẢNH ----------------
   Cấu hình R2 rồi thì ảnh mới lên Cloudflare R2 (rẻ, không tính phí băng thông
   đi ra); chưa cấu hình thì vẫn dùng Supabase Storage như trước. Ảnh cũ lưu
   đường dẫn tuyệt đối trong CSDL nên đổi kho không ảnh hưởng gì tới chúng. */
export async function uploadCarImage(file: File): Promise<string> {
  const client = adb()
  const optimized = await compressImage(file, { maxDim: 1600, quality: 0.82 })
  if (r2Enabled) return uploadToR2(optimized, 'cars')
  const ext = optimized.name.split('.').pop() || 'jpg'
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  const path = `cars/${rand}.${ext}`
  const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, optimized, {
    cacheControl: '3600', upsert: false, contentType: optimized.type,
  })
  if (error) throw error
  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** Upload ảnh cấu hình site (logo/favicon/hero) lên Storage, thư mục `site/`. */
export async function uploadSiteImage(file: File, opts: { maxDim?: number } = {}): Promise<string> {
  const client = adb()
  const optimized = await compressImage(file, { maxDim: opts.maxDim ?? 1920, quality: 0.85 })
  if (r2Enabled) return uploadToR2(optimized, 'site')
  const ext = optimized.name.split('.').pop() || 'jpg'
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  const path = `site/${rand}.${ext}`
  const { error } = await client.storage.from(STORAGE_BUCKET).upload(path, optimized, {
    cacheControl: '3600', upsert: false, contentType: optimized.type,
  })
  if (error) throw error
  const { data } = client.storage.from(STORAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/* ---------------- LIÊN HỆ / YÊU CẦU ---------------- */
export async function submitInquiry(i: {
  name: string; phone: string; email?: string; avatar_url?: string; user_id?: string | null; car_id?: string | null; message?: string
  start_at?: string | null; end_at?: string | null; pickup?: string | null; delivery_address?: string | null
}) {
  const { error } = await db().from('inquiries').insert({
    name: i.name, phone: i.phone, email: i.email || null, avatar_url: i.avatar_url || '', user_id: i.user_id || null,
    car_id: i.car_id || null, message: i.message || null,
    start_at: i.start_at || null, end_at: i.end_at || null, pickup: i.pickup || null,
    delivery_address: i.delivery_address || null,
  })
  return { ok: !error, error }
}

/** Lịch hẹn / yêu cầu thuê xe của KHÁCH đang đăng nhập (RLS chỉ trả về của chính mình). */
export async function fetchMyInquiries(): Promise<Inquiry[]> {
  if (!supabase) return []
  const { data: u } = await supabase.auth.getUser()
  const uid = u.user?.id
  if (!uid) return []
  const { data, error } = await supabase
    .from('inquiries')
    .select('*, car:cars(name, brand:brands(name), model:car_models(name))')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
  if (error) return []
  return (data ?? []).map((r: any) => ({
    ...r,
    car: r.car ? { name: r.car.name, brand: r.car.brand?.name, model: r.car.model?.name } : null,
  })) as Inquiry[]
}
export async function fetchInquiries(): Promise<Inquiry[]> {
  const { data, error } = await adb()
    .from('inquiries')
    .select('*, car:cars(name, brand:brands(name), model:car_models(name))')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((r: any) => ({
    ...r,
    car: r.car ? { name: r.car.name, brand: r.car.brand?.name, model: r.car.model?.name } : null,
  })) as Inquiry[]
}
export async function updateInquiryStatus(id: string, status: string): Promise<{ cancelled: number }> {
  const { error } = await adb().from('inquiries').update({ status }).eq('id', id)
  if (error) throw error
  // Chuyển sang đã cọc / đang thuê → tự huỷ các lịch khác trùng ngày của xe.
  if (WEBSITE_LOCK.includes(status as any)) {
    const { data } = await adb().from('inquiries').select('car_id, start_at, end_at').eq('id', id).single()
    if (data?.car_id && data.start_at && data.end_at) {
      const n = await cancelOverlappingHolds(data.car_id, data.start_at, data.end_at, id)
      return { cancelled: n }
    }
  }
  return { cancelled: 0 }
}
export async function deleteInquiry(id: string) {
  const { error } = await adb().from('inquiries').delete().eq('id', id)
  if (error) throw error
}

/* ---------------- LỊCH XE (đặt lịch / xe bận) ---------------- */
export interface CarBusyRange { startAt: string; endAt: string; type: 'booking' | 'block'; reason: string | null }
export interface ScheduleEvent {
  id: string
  type: 'booking' | 'block'
  startAt: string
  endAt: string
  status: string | null       // trạng thái đơn (booking) - null với block
  name: string                // tên khách (booking) / lý do (block)
  phone: string
  note: string | null
  cancelReason: string | null
  deposit: number | null      // tiền cọc đã nhận (booking)
  email: string | null
  createdAt: string | null
}

/** Một khoảng giữ xe của TOÀN ĐỘI (mọi xe) từ hiện tại trở đi - cho thống kê + badge. */
export interface FleetHold { carId: string; type: 'booking' | 'block'; status: string | null; startAt: string; endAt: string }

/** Khoảng BẬN của 1 xe từ hiện tại trở đi (public, chỉ ngày/giờ) - để website khoá lịch. */
export async function fetchCarBusy(carId: string): Promise<CarBusyRange[]> {
  if (!supabase || !carId) return []
  const { data, error } = await supabase.rpc('car_busy', { p_car_id: carId })
  if (error) { console.warn('[backend] fetchCarBusy', error.message); return [] }
  return (data ?? []).map((r: any) => ({
    startAt: r.start_at, endAt: r.end_at, type: r.kind as 'booking' | 'block', reason: r.reason ?? null,
  }))
}

/** Lịch sử thuê của 1 khách (cho panel khách hàng ở admin). */
export interface CustomerBooking { id: string; carName: string; status: string; startAt: string | null; endAt: string | null; total: number; createdAt: string }
export async function fetchCustomerBookings(userId: string): Promise<CustomerBooking[]> {
  if (!userId) return []
  const { data, error } = await adb().from('inquiries')
    .select('id, status, start_at, end_at, created_at, car:cars(name, daily_price, brand:brands(name), model:car_models(name))')
    .eq('user_id', userId).order('created_at', { ascending: false })
  if (error) { console.warn('[backend] fetchCustomerBookings', error.message); return [] }
  return (data ?? []).map((r: any) => {
    const days = r.start_at && r.end_at ? Math.max(1, Math.ceil((new Date(r.end_at).getTime() - new Date(r.start_at).getTime()) / 86_400_000)) : 0
    const daily = r.car?.daily_price ?? 0
    const carName = r.car ? (r.car.name || `${r.car.brand?.name ?? ''} ${r.car.model?.name ?? ''}`.trim()) : ''
    return { id: r.id, carName, status: r.status, startAt: r.start_at, endAt: r.end_at, total: daily * days, createdAt: r.created_at }
  })
}

/** ID các xe ĐANG BẬN ngay bây giờ (đã cọc / đang thuê / lịch bận) - cho badge website. */
export async function fetchBusyCarIds(): Promise<string[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('busy_car_ids')
  if (error) { console.warn('[backend] fetchBusyCarIds', error.message); return [] }
  return (data ?? []).map((r: any) => (typeof r === 'string' ? r : r.busy_car_ids)).filter(Boolean)
}

/**
 * Xe đã bị GIỮ CHẮC CHẮN (đã cọc / đang thuê) hoặc lịch bận trong [startAt, endAt) chưa?
 * Đơn chưa cọc (new/contacted) KHÔNG chặn - nhiều khách vẫn đặt trùng được cho tới khi có người cọc.
 */
async function carHasOverlap(carId: string, startAt: string, endAt: string): Promise<boolean> {
  const [inq, blk] = await Promise.all([
    adb().from('inquiries').select('id', { count: 'exact', head: true })
      .eq('car_id', carId).in('status', WEBSITE_LOCK).lt('start_at', endAt).gt('end_at', startAt),
    adb().from('car_blocks').select('id', { count: 'exact', head: true })
      .eq('car_id', carId).lt('start_at', endAt).gt('end_at', startAt),
  ])
  return (inq.count ?? 0) > 0 || (blk.count ?? 0) > 0
}

const AUTO_CANCEL_REASON = 'Đã có khách hàng đặt cọc trước cho khoảng ngày này.'
/** Khi 1 đơn đã CỌC/THUÊ, tự huỷ mọi đơn khác của xe bị trùng ngày (trừ keepId). */
async function cancelOverlappingHolds(carId: string, startAt: string, endAt: string, keepId: string): Promise<number> {
  const { data, error } = await adb().from('inquiries').select('id')
    .eq('car_id', carId).in('status', ACTIVE_HOLD).neq('id', keepId)
    .lt('start_at', endAt).gt('end_at', startAt)
  if (error || !data?.length) return 0
  const ids = (data as any[]).map((r) => r.id)
  await adb().from('inquiries').update({ status: 'cancelled', cancel_reason: AUTO_CANCEL_REASON }).in('id', ids)
  return ids.length
}

/** Xe bị giữ chắc chắn / bận trong [startAt,endAt) - BỎ QUA 1 đơn + 1 block (dùng khi sửa). */
async function carHasOverlapExcept(carId: string, startAt: string, endAt: string, exceptInq?: string, exceptBlk?: string): Promise<boolean> {
  let inqQ = adb().from('inquiries').select('id', { count: 'exact', head: true })
    .eq('car_id', carId).in('status', WEBSITE_LOCK).lt('start_at', endAt).gt('end_at', startAt)
  if (exceptInq) inqQ = inqQ.neq('id', exceptInq)
  let blkQ = adb().from('car_blocks').select('id', { count: 'exact', head: true })
    .eq('car_id', carId).lt('start_at', endAt).gt('end_at', startAt)
  if (exceptBlk) blkQ = blkQ.neq('id', exceptBlk)
  const [inq, blk] = await Promise.all([inqQ, blkQ])
  return (inq.count ?? 0) > 0 || (blk.count ?? 0) > 0
}

/** SỬA lịch thuê (đổi ngày/giờ, khách, ghi chú, trạng thái, cọc). */
export async function adminUpdateBooking(id: string, input: { carId: string; name: string; phone: string; startAt: string; endAt: string; note?: string; status: string; deposit?: number }): Promise<{ ok: boolean; msg?: string; cancelled?: number }> {
  if (await carHasOverlapExcept(input.carId, input.startAt, input.endAt, id)) return { ok: false, msg: 'Xe đã có khách đặt cọc / đang thuê / bận trong khoảng này.' }
  const { error } = await adb().from('inquiries').update({
    car_id: input.carId, name: input.name, phone: input.phone, status: input.status,
    start_at: input.startAt, end_at: input.endAt, message: input.note || null,
    deposit_amount: input.deposit && input.deposit > 0 ? input.deposit : null,
  }).eq('id', id)
  if (error) return { ok: false, msg: error.message }
  let cancelled = 0
  if (WEBSITE_LOCK.includes(input.status as any)) cancelled = await cancelOverlappingHolds(input.carId, input.startAt, input.endAt, id)
  return { ok: true, cancelled }
}

/** SỬA lịch bận (đổi ngày/giờ, lý do). */
export async function updateCarBlock(id: string, input: { carId: string; startAt: string; endAt: string; reason?: string }): Promise<{ ok: boolean; msg?: string }> {
  if (await carHasOverlapExcept(input.carId, input.startAt, input.endAt, undefined, id)) return { ok: false, msg: 'Trùng lịch đã cọc / đang thuê / bận khác.' }
  const { error } = await adb().from('car_blocks').update({
    car_id: input.carId, start_at: input.startAt, end_at: input.endAt, reason: input.reason || null,
  }).eq('id', id)
  if (error) return { ok: false, msg: error.message }
  return { ok: true }
}

/** Admin đặt LỊCH THUÊ hộ khách → tạo đơn (khoá lịch xe). status mặc định 'contacted'. */
export async function adminCreateBooking(input: { carId: string; name: string; phone: string; startAt: string; endAt: string; note?: string; status?: string; deposit?: number; userId?: string; email?: string; pickup?: string; address?: string }): Promise<{ ok: boolean; msg?: string; cancelled?: number }> {
  if (await carHasOverlap(input.carId, input.startAt, input.endAt)) return { ok: false, msg: 'Xe đã có khách đặt cọc / đang thuê trong khoảng này.' }
  const status = input.status || 'contacted'
  const { data, error } = await adb().from('inquiries').insert({
    car_id: input.carId, name: input.name, phone: input.phone, status,
    start_at: input.startAt, end_at: input.endAt, pickup: input.pickup || 'self', message: input.note || null,
    deposit_amount: input.deposit && input.deposit > 0 ? input.deposit : null,
    user_id: input.userId || null, email: input.email || null,
    delivery_address: input.address || null,
  }).select('id').single()
  if (error) return { ok: false, msg: error.message }
  // Đơn tạo ra đã CHẮC CHẮN → huỷ các lịch khác trùng ngày.
  let cancelled = 0
  if (WEBSITE_LOCK.includes(status as any) && data?.id) {
    cancelled = await cancelOverlappingHolds(input.carId, input.startAt, input.endAt, data.id)
  }
  return { ok: true, cancelled }
}

/** Huỷ đơn thuê (có lý do) - xe được mở lại. */
export async function cancelInquiry(id: string, reason: string) {
  const { error } = await adb().from('inquiries').update({ status: 'cancelled', cancel_reason: reason || null }).eq('id', id)
  if (error) throw error
}

/** Admin tạo LỊCH BẬN (bảo dưỡng / giữ xe) - khoá lịch xe. */
export async function createCarBlock(input: { carId: string; startAt: string; endAt: string; reason?: string }): Promise<{ ok: boolean; msg?: string }> {
  if (await carHasOverlap(input.carId, input.startAt, input.endAt)) return { ok: false, msg: 'Xe đã bận trong khoảng thời gian này.' }
  const { error } = await adb().from('car_blocks').insert({
    car_id: input.carId, start_at: input.startAt, end_at: input.endAt, reason: input.reason || null,
  })
  if (error) return { ok: false, msg: error.message }
  return { ok: true }
}

export async function deleteCarBlock(id: string) {
  const { error } = await adb().from('car_blocks').delete().eq('id', id)
  if (error) throw error
}

/** Toàn bộ LỊCH BẬN (mọi xe) - cho trang quản lý riêng. */
export interface CarBlockRow { id: string; carId: string; startAt: string; endAt: string; reason: string | null; createdAt: string }
export async function fetchCarBlocks(): Promise<CarBlockRow[]> {
  const { data, error } = await adb().from('car_blocks')
    .select('id, car_id, start_at, end_at, reason, created_at')
    .order('start_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map((r: any) => ({ id: r.id, carId: r.car_id, startAt: r.start_at, endAt: r.end_at, reason: r.reason ?? null, createdAt: r.created_at }))
}

/** Sự kiện lịch (đơn đang giữ + lịch bận) của 1 xe trong khoảng [from, to) - cho lịch admin. */
export async function fetchCarSchedule(carId: string, from: string, to: string): Promise<ScheduleEvent[]> {
  if (!carId) return []
  const [inq, blk] = await Promise.all([
    adb().from('inquiries').select('id, name, phone, email, status, message, cancel_reason, deposit_amount, start_at, end_at, created_at')
      .eq('car_id', carId).in('status', ACTIVE_HOLD)
      .not('start_at', 'is', null).not('end_at', 'is', null)
      .lt('start_at', to).gt('end_at', from),
    adb().from('car_blocks').select('id, reason, start_at, end_at, created_at')
      .eq('car_id', carId).lt('start_at', to).gt('end_at', from),
  ])
  if (inq.error) throw inq.error
  if (blk.error) throw blk.error
  const events: ScheduleEvent[] = []
  for (const r of inq.data ?? []) {
    events.push({ id: r.id, type: 'booking', startAt: r.start_at, endAt: r.end_at, status: r.status, name: r.name || 'Khách', phone: r.phone || '', note: r.message ?? null, cancelReason: r.cancel_reason ?? null, deposit: r.deposit_amount ?? null, email: r.email ?? null, createdAt: r.created_at ?? null })
  }
  for (const r of (blk.data ?? []) as any[]) {
    events.push({ id: r.id, type: 'block', startAt: r.start_at, endAt: r.end_at, status: null, name: r.reason || 'Lịch bận', phone: '', note: null, cancelReason: null, deposit: null, email: null, createdAt: r.created_at ?? null })
  }
  return events.sort((a, b) => a.startAt.localeCompare(b.startAt))
}

/** Cập nhật tiền cọc của 1 đơn (nhập/sửa trực tiếp trong popup lịch). */
export async function setInquiryDeposit(id: string, amount: number) {
  const { error } = await adb().from('inquiries').update({ deposit_amount: amount > 0 ? amount : null }).eq('id', id)
  if (error) throw error
}

/** QUẢN TRỊ tạo nhanh khách hàng (qua Edge Function `admin-create-customer`). */
export async function createCustomer(input: {
  email: string; password: string; fullName: string; phone: string
  provinceCode?: string; provinceName?: string; wardCode?: string; wardName?: string; addressDetail?: string
}): Promise<{ ok: boolean; id?: string; msg?: string }> {
  const { data, error } = await adb().functions.invoke('admin-create-customer', { body: input })
  if (error) {
    let msg = error.message || 'Không gọi được hàm thêm khách'
    try { const ctx = (error as any).context; if (ctx?.json) { const j = await ctx.json(); if (j?.error) msg = j.error } } catch { /* bỏ qua */ }
    if ((error as any).name === 'FunctionsFetchError' || /failed to send a request/i.test(msg)) {
      msg = 'Chưa gọi được hàm thêm khách - hãy deploy: supabase functions deploy admin-create-customer --no-verify-jwt'
    }
    return { ok: false, msg }
  }
  if ((data as any)?.error) return { ok: false, msg: (data as any).error }
  return { ok: true, id: (data as any)?.id }
}

/** Chạy các file migrate (.sql) lên Supabase qua Edge Function `db-migrate`. */
export async function runDbMigrations(files: { name: string; sql: string }[]): Promise<{ results?: { name: string; ok: boolean; error?: string }[]; error?: string }> {
  const { data, error } = await adb().functions.invoke('db-migrate', { body: { files } })
  if (error) {
    let msg = error.message || 'Không gọi được Edge Function db-migrate'
    // Thử đọc lỗi JSON do hàm trả về (403/500…).
    try {
      const ctx = (error as any).context
      if (ctx && typeof ctx.json === 'function') { const j = await ctx.json(); if (j?.error) msg = j.error }
    } catch { /* bỏ qua */ }
    // Không gửi được request = chưa deploy hoặc hàm lỗi khi khởi động.
    if ((error as any).name === 'FunctionsFetchError' || /failed to send a request/i.test(msg)) {
      msg = 'Chưa gọi được hàm db-migrate - hàm chưa được deploy hoặc bị lỗi khi khởi động. Hãy chạy: supabase functions deploy db-migrate --no-verify-jwt (hoặc dùng cách thủ công bên dưới).'
    }
    return { error: msg }
  }
  return { results: (data as any)?.results }
}

/** Đơn thuê đang hoạt động (kèm giá xe) - cho agenda "cần làm" + doanh thu. */
export interface AgendaBooking {
  id: string; carId: string | null; carName: string; name: string; phone: string
  status: string; startAt: string; endAt: string; daily: number; deposit: number
}
const AGENDA_SELECT = 'id, car_id, name, phone, status, start_at, end_at, deposit_amount, car:cars(daily_price, name, brand:brands(name), model:car_models(name))'
const mapAgenda = (r: any): AgendaBooking => ({
  id: r.id, carId: r.car_id,
  carName: r.car ? (r.car.name || `${r.car.brand?.name ?? ''} ${r.car.model?.name ?? ''}`.trim()) : '',
  name: r.name || 'Khách', phone: r.phone || '', status: r.status,
  startAt: r.start_at, endAt: r.end_at,
  daily: r.car?.daily_price ?? 0, deposit: r.deposit_amount ?? 0,
})
export async function fetchAgenda(): Promise<AgendaBooking[]> {
  const { data, error } = await adb().from('inquiries').select(AGENDA_SELECT)
    .in('status', ACTIVE_HOLD)
    .not('start_at', 'is', null).not('end_at', 'is', null)
    .order('start_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map(mapAgenda)
}

/** Đơn tính DOANH THU (đã liên hệ → hoàn tất, loại huỷ) từ mốc thời gian. */
const REVENUE_STATUSES = ['contacted', 'deposit', 'renting', 'done']
export async function fetchRevenueBookings(fromIso: string): Promise<AgendaBooking[]> {
  const { data, error } = await adb().from('inquiries').select(AGENDA_SELECT)
    .in('status', REVENUE_STATUSES)
    .not('start_at', 'is', null).not('end_at', 'is', null)
    .gte('start_at', fromIso)
    .order('start_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map(mapAgenda)
}

/** Mọi khoảng giữ xe của TOÀN ĐỘI từ hiện tại → tính thống kê + trạng thái từng xe. */
export async function fetchFleetHolds(): Promise<FleetHold[]> {
  const nowIso = new Date().toISOString()
  const [inq, blk] = await Promise.all([
    adb().from('inquiries').select('car_id, status, start_at, end_at')
      .in('status', ACTIVE_HOLD).not('start_at', 'is', null).not('end_at', 'is', null).gt('end_at', nowIso),
    adb().from('car_blocks').select('car_id, start_at, end_at').gt('end_at', nowIso),
  ])
  if (inq.error) throw inq.error
  if (blk.error) throw blk.error
  const out: FleetHold[] = []
  for (const r of (inq.data ?? []) as any[]) if (r.car_id) out.push({ carId: r.car_id, type: 'booking', status: r.status, startAt: r.start_at, endAt: r.end_at })
  for (const r of (blk.data ?? []) as any[]) if (r.car_id) out.push({ carId: r.car_id, type: 'block', status: null, startAt: r.start_at, endAt: r.end_at })
  return out
}

/* ---------------- KHÁCH HÀNG (tài khoản đã đăng ký) ---------------- */
export async function fetchCustomers(): Promise<Customer[]> {
  const base = 'id, full_name, phone, email, province_code, province_name, ward_code, ward_name, address_detail, avatar_url, locked, created_at, is_admin'
  let res: { data: any[] | null; error: { message: string } | null } = await adb()
    .from('profiles')
    .select(`${base}, delete_requested`)
    .eq('is_admin', false)
    .order('created_at', { ascending: false })
  // Cột delete_requested chưa có (migration cũ) → đọc lại không cần cột đó.
  if (res.error && /delete_requested/i.test(res.error.message)) {
    console.warn('[backend] fetchCustomers: thiếu cột delete_requested - hãy chạy lại migrate-profiles.sql. Tạm bỏ qua cột này.')
    res = await adb()
      .from('profiles')
      .select(base)
      .eq('is_admin', false)
      .order('created_at', { ascending: false })
  }
  if (res.error) { console.error('[backend] fetchCustomers lỗi:', res.error.message, res.error) ; throw res.error }
  return (res.data ?? []).map((r: any) => ({
    id: r.id, full_name: r.full_name ?? '', phone: r.phone ?? '', email: r.email ?? '',
    province_code: r.province_code ?? '', province_name: r.province_name ?? '',
    ward_code: r.ward_code ?? '', ward_name: r.ward_name ?? '', address_detail: r.address_detail ?? '',
    avatar_url: r.avatar_url ?? '', locked: !!r.locked, delete_requested: !!r.delete_requested, created_at: r.created_at,
  })) as Customer[]
}

/** Khoá / mở khoá tài khoản khách hàng. */
export async function setCustomerLocked(id: string, locked: boolean) {
  const { error } = await adb().from('profiles').update({ locked, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw error
}

/** Xoá hồ sơ khách hàng (đăng nhập sau đó sẽ báo không tồn tại). */
export async function deleteCustomer(id: string) {
  const { error } = await adb().from('profiles').delete().eq('id', id)
  if (error) throw error
}

/** Quản trị đặt lại mật khẩu cho khách hàng (RPC admin_set_customer_password). */
export async function adminSetCustomerPassword(id: string, password: string) {
  const { error } = await adb().rpc('admin_set_customer_password', { target_id: id, new_password: password })
  if (error) throw error
}

/* ---------------- XE YÊU THÍCH (theo tài khoản) ---------------- */
export async function fetchFavorites(): Promise<string[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('favorites').select('car_id')
  if (error) return []
  return (data ?? []).map((r: any) => r.car_id as string)
}
export async function addFavorite(carId: string) {
  const client = db()
  const { data: u } = await client.auth.getUser()
  const uid = u.user?.id
  if (!uid) throw new Error('Chưa đăng nhập')
  const { error } = await client.from('favorites').upsert({ user_id: uid, car_id: carId }, { onConflict: 'user_id,car_id' })
  if (error) throw error
}
export async function removeFavorite(carId: string) {
  const { error } = await db().from('favorites').delete().eq('car_id', carId)
  if (error) throw error
}

/* ---------------- EMAIL ĐẶT XE (SMTP Gmail) ---------------- */
export interface BookingEmailCfg {
  enabled: boolean
  smtp_host: string
  smtp_port: number
  smtp_user: string
  smtp_pass: string
  mail_from: string
  mail_to: string
}
export const DEFAULT_EMAIL_CFG: BookingEmailCfg = {
  enabled: false, smtp_host: 'smtp.gmail.com', smtp_port: 465, smtp_user: '', smtp_pass: '', mail_from: '', mail_to: '',
}

export async function fetchBookingEmail(): Promise<BookingEmailCfg | null> {
  if (!supabaseAdmin) return null
  const { data, error } = await adb().from('booking_email').select('*').eq('id', 1).maybeSingle()
  if (error) { console.warn('[backend] fetchBookingEmail', error.message); return null }
  return data ? { ...DEFAULT_EMAIL_CFG, ...(data as any) } : DEFAULT_EMAIL_CFG
}

export async function saveBookingEmail(cfg: BookingEmailCfg): Promise<{ ok: boolean; msg?: string }> {
  if (!supabase) return { ok: false, msg: 'Chưa cấu hình máy chủ (Supabase).' }
  const { error } = await adb().from('booking_email').upsert(
    { id: 1, ...cfg, smtp_port: Number(cfg.smtp_port) || 465, updated_at: new Date().toISOString() },
    { onConflict: 'id' },
  )
  if (!error) return { ok: true }
  const missing = /schema cache|does not exist|booking_email/i.test(error.message)
  return { ok: false, msg: missing ? 'Chưa tạo bảng booking_email. Hãy chạy supabase/migrate-email.sql trong SQL Editor rồi thử lại.' : error.message }
}

type MailPayload = {
  name: string; phone: string; email?: string; car?: string
  start_at?: string; end_at?: string; pickup?: string; delivery_address?: string
  note?: string; total?: string; company?: string; primary?: string; accent?: string; test?: boolean
}

/** Gửi email đặt xe qua Edge Function (không chặn luồng - lỗi chỉ log). */
export async function sendBookingEmailEdge(p: MailPayload): Promise<{ ok: boolean; msg?: string }> {
  if (!supabase) return { ok: false }
  try {
    const { data, error } = await supabase.functions.invoke('send-booking-email', { body: p })
    if (error) {
      // Lấy thông báo lỗi THẬT do Edge Function trả về (nếu có) để dễ chẩn đoán.
      let detail = ''
      try {
        const ctx = (error as any).context
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.json()
          detail = body?.error || ''
        }
      } catch { /* bỏ qua */ }
      return {
        ok: false,
        msg: detail
          ? `Lỗi từ máy chủ gửi mail: ${detail}`
          : 'Gửi email thất bại. Kiểm tra: (1) đã DEPLOY Edge Function "send-booking-email" chưa, (2) App Password Gmail đúng chưa, (3) đã bật "Gửi email xác nhận" chưa.',
      }
    }
    if ((data as any)?.error) return { ok: false, msg: (data as any).error }
    if ((data as any)?.skipped === 'disabled') return { ok: false, msg: 'Chưa bật "Gửi email xác nhận khi khách đặt xe" (tick vào ô đó rồi Lưu).' }
    return { ok: true }
  } catch (e) {
    console.warn('[backend] sendBookingEmailEdge', e)
    return { ok: false, msg: 'Không gọi được Edge Function send-booking-email - nhiều khả năng CHƯA DEPLOY. Xem hướng dẫn deploy bên dưới.' }
  }
}

export async function updateCustomer(
  id: string,
  patch: Partial<Pick<Customer, 'full_name' | 'phone' | 'email' | 'avatar_url' | 'province_code' | 'province_name' | 'ward_code' | 'ward_name' | 'address_detail'>>,
) {
  const { error } = await adb()
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw error
}

/* ---------------- CẤU HÌNH WEBSITE ---------------- */
export async function fetchSettings(): Promise<SiteSettings> {
  if (!supabase) return DEFAULT_SETTINGS
  const { data, error } = await supabase.from('site_settings').select('data').eq('id', 1).maybeSingle()
  if (error || !data) return DEFAULT_SETTINGS
  const d = data.data as Partial<SiteSettings>
  return {
    ...DEFAULT_SETTINGS, ...d,
    heroSlides: d.heroSlides ?? [],
    menu: d.menu?.length ? d.menu : DEFAULT_MENU,
  }
}
export async function saveSettings(s: SiteSettings) {
  const { error } = await adb().from('site_settings')
    .upsert({ id: 1, data: s, updated_at: new Date().toISOString() }, { onConflict: 'id' })
  if (error) throw error
}

/* ---------------- THỐNG KÊ (dashboard) ---------------- */
export async function fetchCounts() {
  const client = adb()
  const [cars, brands, models, inq, inqTotal, customers] = await Promise.all([
    client.from('cars').select('id', { count: 'exact', head: true }),
    client.from('brands').select('id', { count: 'exact', head: true }),
    client.from('car_models').select('id', { count: 'exact', head: true }),
    client.from('inquiries').select('id', { count: 'exact', head: true }).eq('status', 'new'),
    client.from('inquiries').select('id', { count: 'exact', head: true }),
    client.from('profiles').select('id', { count: 'exact', head: true }).eq('is_admin', false),
  ])
  return {
    cars: cars.count ?? 0,
    brands: brands.count ?? 0,
    models: models.count ?? 0,
    newInquiries: inq.count ?? 0,
    inquiries: inqTotal.count ?? 0,
    customers: customers.count ?? 0,
  }
}

/** Ngày tạo của các lượt đặt xe gần đây (để vẽ biểu đồ). */
export async function fetchInquiryDates(limit = 500): Promise<string[]> {
  const { data, error } = await adb()
    .from('inquiries')
    .select('created_at')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return []
  return (data ?? []).map((r: any) => r.created_at as string)
}

/** Vài liên hệ/đặt xe gần đây nhất - cho Dashboard. */
export async function fetchRecentInquiries(limit = 6): Promise<Inquiry[]> {
  const { data, error } = await adb()
    .from('inquiries')
    .select('*, car:cars(name, brand:brands(name), model:car_models(name))')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) return []
  return (data ?? []).map((r: any) => ({
    ...r,
    car: r.car ? { name: r.car.name, brand: r.car.brand?.name, model: r.car.model?.name } : null,
  })) as Inquiry[]
}

