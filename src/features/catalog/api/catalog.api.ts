// Kiểu danh mục - khớp shape web gốc (dữ liệu lấy từ Supabase qua adapter hooks).
export interface Brand {
  id: string
  name: string
  logo: string | null
  modelCount: number
  carCount: number
}

export interface VehicleType {
  id: string
  name: string
  slug: string
  seats: number | null
  description: string | null
  sortOrder: number
  carCount: number
}

export interface CarModel {
  id: string
  brandId: string
  name: string
  segment: string | null
  carCount: number
}

export type CatalogGroup = 'SEATS' | 'YEAR' | 'TRANSMISSION' | 'FUEL' | 'FEATURE' | 'VERSION' | 'COLOR'

export interface CatalogOption {
  id: string
  group: CatalogGroup
  value: string
  label: string
  icon: string | null
  sortOrder: number
}
