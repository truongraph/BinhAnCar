// Hooks quản lý xe cho ADMIN (react-query) - đấu vào backend Supabase.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchCars, fetchCar, saveCar, deleteCar, setCarStatus, type CarInput } from '@/lib/backend'
import { mapListItem, mapDetail } from '@/features/cars/data'
import type { CarListItem, CarDetail } from '@/features/cars/types'

/** Danh sách xe (gồm cả xe ẩn) cho trang quản lý. */
export function useAdminCars() {
  return useQuery({
    queryKey: ['admin-cars'],
    queryFn: async (): Promise<{ data: CarListItem[] }> => {
      const cars = await fetchCars({ includeHidden: true, sort: 'newest' })
      return { data: cars.map(mapListItem) }
    },
  })
}

/** Chi tiết 1 xe (form sửa / panel). */
export function useCar(id: string | undefined) {
  return useQuery({
    queryKey: ['admin-car', id],
    queryFn: async (): Promise<CarDetail | null> => {
      if (!id) return null
      const c = await fetchCar(id)
      return c ? mapDetail(c) : null
    },
    enabled: !!id,
  })
}

function invalidate(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ['admin-cars'] })
  qc.invalidateQueries({ queryKey: ['catalog-counts'] })
}

export function useCreateCar() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CarInput) => saveCar(input),
    onSuccess: () => invalidate(qc),
  })
}
export function useUpdateCar(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CarInput) => saveCar({ ...input, id }),
    onSuccess: () => {
      invalidate(qc)
      qc.invalidateQueries({ queryKey: ['admin-car', id] })
    },
  })
}
export function useDeleteCar() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => deleteCar(id), onSuccess: () => invalidate(qc) })
}
export function useSetCarHidden() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => setCarStatus(id, hidden ? 'HIDDEN' : 'AVAILABLE'),
    onSuccess: () => invalidate(qc),
  })
}
