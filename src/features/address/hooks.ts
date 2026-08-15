import { useQuery } from '@tanstack/react-query'

const BASE = 'https://provinces.open-api.vn/api/v2'

export interface AddrUnit {
  code: string
  name: string
}

/** Danh sách Tỉnh/Thành phố (chuẩn 2026, 2 cấp). */
export function useProvinces() {
  return useQuery({
    queryKey: ['addr', 'provinces'],
    staleTime: Infinity,
    queryFn: async (): Promise<AddrUnit[]> => {
      const res = await fetch(`${BASE}/p/`)
      const data = (await res.json()) as { code: number; name: string }[]
      return data.map((p) => ({ code: String(p.code), name: p.name }))
    },
  })
}

/** Danh sách Phường/Xã theo Tỉnh. */
export function useWards(provinceCode?: string) {
  return useQuery({
    queryKey: ['addr', 'wards', provinceCode],
    enabled: Boolean(provinceCode),
    staleTime: Infinity,
    queryFn: async (): Promise<AddrUnit[]> => {
      const res = await fetch(`${BASE}/p/${provinceCode}?depth=2`)
      const data = (await res.json()) as { wards?: { code: number; name: string }[] }
      return (data.wards ?? []).map((w) => ({ code: String(w.code), name: w.name }))
    },
  })
}
