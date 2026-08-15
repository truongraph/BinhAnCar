import type { FuelType, TransmissionType } from '@/types'

export const FUEL_LABELS: Record<FuelType, string> = {
  GASOLINE: 'Xăng',
  DIESEL: 'Dầu',
  ELECTRIC: 'Điện',
  HYBRID: 'Hybrid',
}

export const TRANSMISSION_LABELS: Record<TransmissionType, string> = {
  AUTOMATIC: 'Số tự động',
  MANUAL: 'Số sàn',
}

export const STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Đang hiển thị',
  HIDDEN: 'Đang ẩn',
}

export const FUEL_OPTIONS: { value: FuelType; label: string }[] = [
  { value: 'GASOLINE', label: 'Xăng' },
  { value: 'DIESEL', label: 'Dầu' },
  { value: 'ELECTRIC', label: 'Điện' },
  { value: 'HYBRID', label: 'Hybrid' },
]

export const TRANSMISSION_OPTIONS: { value: TransmissionType; label: string }[] = [
  { value: 'AUTOMATIC', label: 'Số tự động' },
  { value: 'MANUAL', label: 'Số sàn' },
]

export const SEAT_OPTIONS = [2, 4, 5, 7, 9, 16]

// Danh sách năm cho dropdown (mới → cũ)
export const YEAR_OPTIONS: number[] = Array.from({ length: 26 }, (_, i) => 2026 - i)

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp → cao' },
  { value: 'price_desc', label: 'Giá cao → thấp' },
] as const
