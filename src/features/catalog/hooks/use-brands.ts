import { useEffect, useState } from 'react'
import {
  fetchBrands, fetchModels, fetchVehicleTypes, fetchOptions,
} from '@/lib/backend'
import { loadAllCars } from '@/features/cars/data'
import type { Brand, VehicleType, CarModel, CatalogOption, CatalogGroup } from '../api/catalog.api'

/** Đếm số xe (đang hiển thị) theo brand/model/vehicleType. */
async function counts() {
  const cars = await loadAllCars()
  const brand: Record<string, number> = {}
  const model: Record<string, number> = {}
  const type: Record<string, number> = {}
  for (const c of cars) {
    brand[c.brand_id] = (brand[c.brand_id] ?? 0) + 1
    model[c.model_id] = (model[c.model_id] ?? 0) + 1
    if (c.vehicle_type_id) type[c.vehicle_type_id] = (type[c.vehicle_type_id] ?? 0) + 1
  }
  return { brand, model, type }
}

export function useBrands() {
  const [data, setData] = useState<Brand[]>()
  const [isLoading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        /* KHÔNG kéo về toàn bộ car_models nữa (286 dòng) - trước đây tải chỉ để
           đếm số dòng xe mỗi hãng, mà website không hiển thị con số đó ở đâu cả.
           Bỏ đi là bớt hẳn một truy vấn nặng trên đường tải trang. */
        const [brands, cnt] = await Promise.all([fetchBrands(), counts()])
        const mapped: Brand[] = brands.map((b) => ({
          id: b.id, name: b.name, logo: b.logo ?? null,
          modelCount: 0, carCount: cnt.brand[b.id] ?? 0,
        }))
        if (alive) setData(mapped)
      } catch { if (alive) setData([]) } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [])
  return { data, isLoading }
}

export function useVehicleTypes() {
  const [data, setData] = useState<VehicleType[]>()
  const [isLoading, setLoading] = useState(true)
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [types, cnt] = await Promise.all([fetchVehicleTypes(), counts()])
        const mapped: VehicleType[] = types.map((t) => ({
          id: t.id, name: t.name, slug: t.slug, seats: t.seats, description: t.description,
          sortOrder: t.sort_order, carCount: cnt.type[t.id] ?? 0,
        }))
        if (alive) setData(mapped)
      } catch { if (alive) setData([]) } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [])
  return { data, isLoading }
}

export function useModels(brandId: string) {
  const [data, setData] = useState<CarModel[]>()
  const [isLoading, setLoading] = useState(false)
  useEffect(() => {
    if (!brandId) { setData([]); return }
    let alive = true
    setLoading(true)
    ;(async () => {
      try {
        const [models, cnt] = await Promise.all([fetchModels(brandId), counts()])
        const mapped: CarModel[] = models.map((m) => ({
          id: m.id, brandId: m.brand_id, name: m.name, segment: m.segment, carCount: cnt.model[m.id] ?? 0,
        }))
        if (alive) setData(mapped)
      } catch { if (alive) setData([]) } finally { if (alive) setLoading(false) }
    })()
    return () => { alive = false }
  }, [brandId])
  return { data, isLoading }
}

export function useCatalogOptions(group: CatalogGroup) {
  const [data, setData] = useState<CatalogOption[]>()
  useEffect(() => {
    let alive = true
    fetchOptions(group)
      .then((opts) => {
        if (!alive) return
        setData(opts.map((o) => ({
          id: o.id, group: o.group as CatalogGroup, value: o.value, label: o.label,
          icon: o.icon, sortOrder: o.sort_order,
        })))
      })
      .catch(() => alive && setData([]))
    return () => { alive = false }
  }, [group])
  return { data }
}
