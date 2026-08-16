// Hooks CRUD danh mục cho ADMIN (react-query) - đấu vào backend Supabase.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchBrands, saveBrand, deleteBrand,
  fetchModels, saveModel, deleteModel,
  fetchVehicleTypes, saveVehicleType, deleteVehicleType,
  fetchOptions, saveOption, deleteOption,
  fetchCars,
} from '@/lib/backend'
import type { Brand, VehicleType, CarModel, CatalogOption, CatalogGroup } from '../api/catalog.api'
import { loadAllCars } from '@/features/cars/data'

/* ---- đếm số xe theo brand/model/type (gồm cả xe ẩn) ---- */
function useCounts() {
  return useQuery({
    queryKey: ['catalog-counts'],
    queryFn: async () => {
      const cars = await fetchCars({ includeHidden: true })
      const brand: Record<string, number> = {}
      const model: Record<string, number> = {}
      const type: Record<string, number> = {}
      for (const c of cars) {
        brand[c.brand_id] = (brand[c.brand_id] ?? 0) + 1
        model[c.model_id] = (model[c.model_id] ?? 0) + 1
        if (c.vehicle_type_id) type[c.vehicle_type_id] = (type[c.vehicle_type_id] ?? 0) + 1
      }
      return { brand, model, type }
    },
  })
}

/* ============================================================
   BẢN NHẸ DÀNH CHO WEBSITE
   Bản dùng cho admin ở trên tốn kém một cách không cần thiết với trang khách:
     • useCounts   → tải LẠI toàn bộ danh sách xe lần thứ hai chỉ để đếm
     • useBrands   → kèm theo 286 dòng car_models chỉ để đếm số dòng xe mỗi hãng
   Đo trên 4G thấy đuôi tải kéo tới ~7,8 giây vì mấy truy vấn này xếp hàng nhau.

   Bản dưới đây đếm từ CHÍNH danh sách xe mà trang khách đã tải (loadAllCars có
   sẵn bộ đệm dùng chung) nên KHÔNG phát sinh thêm một lượt gọi mạng nào.
   ============================================================ */
function useSiteCounts() {
  return useQuery({
    queryKey: ['site-counts'],
    queryFn: async () => {
      const cars = await loadAllCars()
      const brand: Record<string, number> = {}
      const type: Record<string, number> = {}
      for (const c of cars) {
        if (c.brand_id) brand[c.brand_id] = (brand[c.brand_id] ?? 0) + 1
        if (c.vehicle_type_id) type[c.vehicle_type_id] = (type[c.vehicle_type_id] ?? 0) + 1
      }
      return { brand, type }
    },
    staleTime: 60_000,
  })
}

/** Danh sách hãng xe cho website - có số xe, KHÔNG kèm danh sách dòng xe. */
export function useSiteBrands() {
  const counts = useSiteCounts()
  return useQuery({
    queryKey: ['site-brands', counts.data],
    queryFn: async (): Promise<Brand[]> => {
      const brands = await fetchBrands()
      const c = counts.data ?? { brand: {} as Record<string, number> }
      return brands.map((b) => ({
        id: b.id, name: b.name, logo: b.logo ?? null, modelCount: 0, carCount: c.brand[b.id] ?? 0,
      }))
    },
    enabled: counts.isSuccess || counts.isError,
    staleTime: 60_000,
  })
}

/** Danh sách loại xe cho website. */
export function useSiteVehicleTypes() {
  const counts = useSiteCounts()
  return useQuery({
    queryKey: ['site-vehicle-types', counts.data],
    queryFn: async (): Promise<VehicleType[]> => {
      const types = await fetchVehicleTypes()
      const c = counts.data ?? { type: {} as Record<string, number> }
      return types.map((t) => ({
        id: t.id, name: t.name, slug: t.slug, seats: t.seats, description: t.description,
        sortOrder: t.sort_order, carCount: c.type[t.id] ?? 0,
      }))
    },
    enabled: counts.isSuccess || counts.isError,
    staleTime: 60_000,
  })
}

function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['brands'] })
  qc.invalidateQueries({ queryKey: ['models'] })
  qc.invalidateQueries({ queryKey: ['vehicle-types'] })
  qc.invalidateQueries({ queryKey: ['catalog-options'] })
  qc.invalidateQueries({ queryKey: ['catalog-counts'] })
}

/* ================= HÃNG ================= */
export function useBrands() {
  const counts = useCounts()
  return useQuery({
    queryKey: ['brands', counts.data],
    queryFn: async (): Promise<Brand[]> => {
      const [brands, models] = await Promise.all([fetchBrands(), fetchModels()])
      const modelCount: Record<string, number> = {}
      for (const m of models) modelCount[m.brand_id] = (modelCount[m.brand_id] ?? 0) + 1
      const c = counts.data ?? { brand: {}, model: {}, type: {} }
      return brands.map((b) => ({
        id: b.id, name: b.name, logo: b.logo ?? null,
        modelCount: modelCount[b.id] ?? 0, carCount: c.brand[b.id] ?? 0,
      }))
    },
    enabled: counts.isSuccess || counts.isError,
  })
}

export function useCreateBrand() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string; logo?: string }) => saveBrand({ name: input.name, logo: input.logo ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useUpdateBrand() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: { name: string; logo?: string } }) =>
      saveBrand({ id, name: input.name, logo: input.logo ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useDeleteBrand() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteBrand(id), onSuccess: () => invalidate(qc) })
}

/* ================= MẪU XE ================= */
export function useModels(brandId: string | undefined) {
  const counts = useCounts()
  return useQuery({
    queryKey: ['models', brandId, counts.data],
    queryFn: async (): Promise<CarModel[]> => {
      if (!brandId) return []
      const models = await fetchModels(brandId)
      const c = counts.data ?? { model: {} as Record<string, number> }
      return models.map((m) => ({
        id: m.id, brandId: m.brand_id, name: m.name, segment: m.segment, carCount: c.model[m.id] ?? 0,
      }))
    },
    enabled: !!brandId && (counts.isSuccess || counts.isError),
  })
}
/** Toàn bộ dòng xe của mọi hãng - cho trang danh mục 'Dòng xe'. */
export function useAllModels() {
  const counts = useCounts()
  return useQuery({
    queryKey: ['models', 'all', counts.data],
    queryFn: async (): Promise<CarModel[]> => {
      const models = await fetchModels()
      const c = counts.data ?? { model: {} as Record<string, number> }
      return models.map((m) => ({
        id: m.id, brandId: m.brand_id, name: m.name, segment: m.segment, carCount: c.model[m.id] ?? 0,
      }))
    },
    enabled: counts.isSuccess || counts.isError,
  })
}

export function useCreateModel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { brandId: string; name: string; segment?: string }) =>
      saveModel({ brand_id: input.brandId, name: input.name, segment: input.segment ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useUpdateModel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: { name: string; segment?: string } }) =>
      saveModel({ id, name: input.name, segment: input.segment ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useDeleteModel() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteModel(id), onSuccess: () => invalidate(qc) })
}

/* ================= LOẠI XE ================= */
export function useVehicleTypes() {
  const counts = useCounts()
  return useQuery({
    queryKey: ['vehicle-types', counts.data],
    queryFn: async (): Promise<VehicleType[]> => {
      const types = await fetchVehicleTypes()
      const c = counts.data ?? { type: {} as Record<string, number> }
      return types.map((t) => ({
        id: t.id, name: t.name, slug: t.slug, seats: t.seats, description: t.description,
        sortOrder: t.sort_order, carCount: c.type[t.id] ?? 0,
      }))
    },
    enabled: counts.isSuccess || counts.isError,
  })
}
export function useCreateVehicleType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string; seats?: number; sortOrder?: number; description?: string }) =>
      saveVehicleType({ name: input.name, seats: input.seats ?? null, sort_order: input.sortOrder ?? 0, description: input.description ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useUpdateVehicleType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: { name: string; seats?: number; sortOrder?: number; description?: string } }) =>
      saveVehicleType({ id, name: input.name, seats: input.seats ?? null, sort_order: input.sortOrder ?? 0, description: input.description ?? null }),
    onSuccess: () => invalidate(qc),
  })
}
export function useDeleteVehicleType() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteVehicleType(id), onSuccess: () => invalidate(qc) })
}

/* ================= TUỲ CHỌN (SEATS/YEAR/TRANSMISSION/FUEL/FEATURE) ================= */
export function useCatalogOptions(group?: CatalogGroup) {
  return useQuery({
    queryKey: ['catalog-options', group ?? 'all'],
    queryFn: async (): Promise<CatalogOption[]> => {
      const opts = await fetchOptions(group)
      return opts.map((o) => ({
        id: o.id, group: o.group as CatalogGroup, value: o.value, label: o.label, icon: o.icon, sortOrder: o.sort_order,
      }))
    },
  })
}
export function useCreateCatalogOption() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { group: CatalogGroup; value: string; label: string; icon?: string; sortOrder?: number }) =>
      saveOption({ group: input.group, value: input.value, label: input.label, icon: input.icon ?? null, sort_order: input.sortOrder ?? 0 }),
    onSuccess: () => invalidate(qc),
  })
}
export function useUpdateCatalogOption() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: { value: string; label: string; icon?: string; sortOrder?: number } }) =>
      saveOption({ id, value: input.value, label: input.label, icon: input.icon ?? null, sort_order: input.sortOrder ?? 0 }),
    onSuccess: () => invalidate(qc),
  })
}
export function useDeleteCatalogOption() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteOption(id), onSuccess: () => invalidate(qc) })
}
