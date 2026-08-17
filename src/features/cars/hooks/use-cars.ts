import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchCarBusy, fetchBusyCarIds } from '@/lib/backend'
import { loadAllCars, loadCar, filterCars, mapListItem, mapDetail, type SearchQuery } from '@/features/cars/data'
import type { CarListItem, CarDetail, CarReview } from '@/features/cars/types'

const PAGE_SIZE = 20

/** Danh sách xe rút gọn (home / xe tương tự). */
export function useSearchCars({
  limit = 12,
  sort = 'newest',
  enabled = true,
}: {
  limit?: number
  sort?: string
  /** false = chưa cần, đừng gọi máy chủ vội (xem useNearViewport). */
  enabled?: boolean
} = {}) {
  const [data, setData] = useState<{ data: CarListItem[] }>()
  const [isLoading, setLoading] = useState(true)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    ;(async () => {
      try {
        const cars = await loadAllCars()
        const filtered = filterCars(cars, { sort })
        if (alive) setData({ data: filtered.slice(0, limit).map(mapListItem) })
      } catch { if (alive) setData({ data: [] }) } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [limit, sort, enabled])
  return { data, isLoading }
}

/**
 * Báo true khi phần tử sắp lọt vào tầm nhìn (mặc định còn cách 600px).
 *
 * Dùng để HOÃN mấy khối nằm cuối trang: khối "xe tương tự" ở trang chi tiết xe
 * phải tải cả danh sách kho xe (đo được 54KB) - kéo về ngay lúc mở trang thì nó
 * tranh băng thông với ảnh chiếc xe khách đang muốn xem, mà khối đó nằm tít
 * dưới cùng, phần lớn khách còn chưa cuộn tới.
 */
export function useNearViewport(margin = '600px') {
  /* Ref dạng HÀM chứ không phải useRef: lúc trang còn đang tải, phần tử mốc chưa
     được vẽ ra nên useRef vẫn null, mà effect thì không chạy lại lần nào nữa -
     rốt cuộc không bao giờ dò được. Ref hàm được gọi ĐÚNG lúc phần tử xuất hiện. */
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!el || near) return
    const io = new IntersectionObserver(
      (entries) => { if (entries[0]?.isIntersecting) { setNear(true); io.disconnect() } },
      { rootMargin: margin },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [el, near, margin])
  return { ref: setEl, near }
}

/**
 * Tập giá trị đang có xe - dùng để bộ lọc chỉ hiện lựa chọn ra kết quả,
 * kèm khoảng giá thấp nhất/cao nhất của kho xe.
 */
export function useCarFacets() {
  const [facets, setFacets] = useState<{
    brandIds: Set<string>
    modelIds: Set<string>
    typeIds: Set<string>
    seats: Set<number>
    fuels: Set<string>
    transmissions: Set<string>
    features: Set<string>
    colors: Set<string>
    /** Số xe của từng hãng - hiện kế bên tên hãng ở bộ lọc. */
    brandCounts: Record<string, number>
    minPrice: number
    maxPrice: number
  } | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const cars = await loadAllCars()
        if (!alive) return
        const prices = cars.map((c) => c.daily_price ?? 0).filter((n) => n > 0)
        const brandCounts: Record<string, number> = {}
        for (const c of cars) if (c.brand_id) brandCounts[c.brand_id] = (brandCounts[c.brand_id] ?? 0) + 1
        setFacets({
          brandIds: new Set(cars.map((c) => c.brand_id).filter(Boolean) as string[]),
          modelIds: new Set(cars.map((c) => c.model_id).filter(Boolean) as string[]),
          typeIds: new Set(cars.map((c) => c.vehicle_type_id).filter(Boolean) as string[]),
          seats: new Set(cars.map((c) => c.seats)),
          fuels: new Set(cars.map((c) => c.fuel).filter(Boolean) as string[]),
          transmissions: new Set(cars.map((c) => c.transmission).filter(Boolean) as string[]),
          features: new Set(cars.flatMap((c) => c.features ?? [])),
          colors: new Set(cars.map((c) => c.color ?? '').filter(Boolean)),
          brandCounts,
          minPrice: prices.length ? Math.min(...prices) : 0,
          maxPrice: prices.length ? Math.max(...prices) : 0,
        })
      } catch { if (alive) setFacets(null) }
    })()
    return () => { alive = false }
  }, [])

  return facets
}

/** Tìm xe có phân trang cuộn vô hạn (trang /search). */
export function useInfiniteSearchCars(query: SearchQuery) {
  const key = JSON.stringify(query)
  const [all, setAll] = useState<CarListItem[]>([])
  const [page, setPage] = useState(1)
  const [isLoading, setLoading] = useState(true)
  const [isFetching, setFetching] = useState(true)
  const [isError, setError] = useState(false)
  const [isFetchingNextPage, setFetchingNext] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true); setFetching(true); setError(false); setPage(1)
    ;(async () => {
      try {
        const cars = await loadAllCars()
        const filtered = filterCars(cars, query).map(mapListItem)
        if (alive) setAll(filtered)
      } catch { if (alive) setError(true) } finally { if (alive) { setLoading(false); setFetching(false) } }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const shown = all.slice(0, page * PAGE_SIZE)
  const hasNextPage = shown.length < all.length
  const data = useMemo(() => ({ pages: [{ data: shown }] }), [shown])

  const fetchNextPage = () => {
    if (!hasNextPage || isFetchingNextPage) return
    setFetchingNext(true)
    setTimeout(() => { setPage((p) => p + 1); setFetchingNext(false) }, 400)
  }

  return { data, isLoading, isError, isFetching, hasNextPage, isFetchingNextPage, fetchNextPage, total: all.length }
}

/** Chi tiết 1 xe. */
export function useCar(carId: string) {
  const [data, setData] = useState<CarDetail>()
  const [isLoading, setLoading] = useState(true)
  const [isError, setError] = useState(false)
  useEffect(() => {
    let alive = true
    setLoading(true); setError(false)
    loadCar(carId)
      .then((c) => {
        if (!alive) return
        if (c) setData(mapDetail(c)); else setError(true)
      })
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [carId])
  return { data, isLoading, isError }
}

/** Khoảng ngày BẬN của xe (đơn đang giữ + lịch bận admin) - để khoá lịch. */
export function useCarBusy(carId: string) {
  const [data, setData] = useState<{ startAt: string; endAt: string }[]>([])
  useEffect(() => {
    let alive = true
    if (!carId) { setData([]); return }
    fetchCarBusy(carId)
      .then((r) => { if (alive) setData(r.map((x) => ({ startAt: x.startAt, endAt: x.endAt }))) })
      .catch(() => { if (alive) setData([]) })
    return () => { alive = false }
  }, [carId])
  return { data }
}

/** Tập ID xe ĐANG BẬN hôm nay (đã cọc / đang thuê / lịch bận) - nạp 1 lần, dùng chung. */
let busyPromise: Promise<string[]> | null = null
let busyCache: Set<string> | null = null
export function useBusyCarIds(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(busyCache ?? new Set())
  useEffect(() => {
    let alive = true
    if (busyCache) { setIds(busyCache); return }
    if (!busyPromise) busyPromise = fetchBusyCarIds()
    busyPromise.then((arr) => { busyCache = new Set(arr); if (alive) setIds(busyCache) }).catch(() => {})
    return () => { alive = false }
  }, [])
  return ids
}

/** Chưa có hệ thống đánh giá → danh sách rỗng. */
export function useCarReviews(_carId: string) {
  return { data: { data: [] as CarReview[], meta: { total: 0 } } }
}
