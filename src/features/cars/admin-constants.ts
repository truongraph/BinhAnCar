import type { BadgeProps } from '@/components/ui/badge'
import type { CarListItem } from './types'

export const FUEL_OPTIONS = [
  { value: 'GASOLINE', label: 'Xăng' },
  { value: 'DIESEL', label: 'Dầu' },
  { value: 'ELECTRIC', label: 'Điện' },
  { value: 'HYBRID', label: 'Hybrid' },
]

export const TRANSMISSION_OPTIONS = [
  { value: 'AUTOMATIC', label: 'Số tự động' },
  { value: 'MANUAL', label: 'Số sàn' },
]

// Chỉ 2 trạng thái (không đặt lịch): Hiển thị / Tạm ẩn.
export const CAR_STATUS_OPTIONS = [
  { value: 'AVAILABLE', label: 'Đang hiển thị' },
  { value: 'HIDDEN', label: 'Tạm ẩn' },
]

export const CAR_STATUS_FILTER = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'AVAILABLE', label: 'Đang hiển thị' },
  { value: 'HIDDEN', label: 'Tạm ẩn' },
]

const CAR_DISPLAY: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  AVAILABLE: { label: 'Đang hiển thị', variant: 'success' },
  HIDDEN: { label: 'Tạm ẩn', variant: 'secondary' },
}

export function carStatusKey(car: { status: string }): 'AVAILABLE' | 'HIDDEN' {
  return car.status === 'HIDDEN' ? 'HIDDEN' : 'AVAILABLE'
}
export function carDisplayStatus(car: { status: string }) {
  return CAR_DISPLAY[carStatusKey(car)]
}
/** Không có hệ thống đặt lịch → xe không bao giờ "bận". */
export function carIsBusy(_car: CarListItem): boolean {
  return false
}
