import {
  AlertTriangle, Aperture, Baby, Bluetooth, Camera, CreditCard, Disc, Gauge, Map, MonitorPlay,
  Navigation, ShieldAlert, ShieldCheck, Sun, Usb, Video, type LucideIcon,
} from 'lucide-react'

export const FUEL_LABELS: Record<string, string> = {
  GASOLINE: 'Xăng',
  DIESEL: 'Dầu',
  ELECTRIC: 'Điện',
  HYBRID: 'Hybrid',
}

export const TRANSMISSION_LABELS: Record<string, string> = {
  AUTOMATIC: 'Số tự động',
  MANUAL: 'Số sàn',
}

export const PRICE_KIND_LABELS: Record<string, string> = {
  DAILY: 'Ngày thường',
  WEEKEND: 'Cuối tuần',
  HOLIDAY: 'Ngày lễ',
  MONTHLY: 'Tháng',
}

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'name_asc', label: 'Tên A → Z' },
  { value: 'name_desc', label: 'Tên Z → A' },
  { value: 'price_desc', label: 'Giá cao nhất' },
  { value: 'price_asc', label: 'Giá thấp nhất' },
]

export const SEAT_OPTIONS = [4, 5, 7, 16]

/** Danh sách tính năng để lọc (khớp chuỗi trong Car.features) - kèm icon giống form thêm xe. */
export const CAR_FEATURES_WITH_ICONS: { name: string; icon: LucideIcon }[] = [
  { name: 'Bản đồ', icon: Map },
  { name: 'Bluetooth', icon: Bluetooth },
  { name: 'Camera 360', icon: Aperture },
  { name: 'Camera hành trình', icon: Video },
  { name: 'Camera lùi', icon: Camera },
  { name: 'Cảm biến lốp', icon: Gauge },
  { name: 'Cảm biến va chạm', icon: ShieldAlert },
  { name: 'Cảnh báo tốc độ', icon: AlertTriangle },
  { name: 'Cửa sổ trời', icon: Sun },
  { name: 'Định vị GPS', icon: Navigation },
  { name: 'Ghế trẻ em', icon: Baby },
  { name: 'Khe cắm USB', icon: Usb },
  { name: 'Lốp dự phòng', icon: Disc },
  { name: 'Màn hình DVD', icon: MonitorPlay },
  { name: 'ETC', icon: CreditCard },
  { name: 'Túi khí an toàn', icon: ShieldCheck },
]
export const CAR_FEATURE_OPTIONS = CAR_FEATURES_WITH_ICONS.map((f) => f.name)

/** Khoảng giá / năm / mức tiêu thụ cho thanh kéo range. */
export const PRICE_RANGE = { min: 0, max: 3_000_000, step: 50_000 }
export const YEAR_RANGE = { min: 2010, max: 2026, step: 1 }
export const CONSUMPTION_RANGE = { min: 3, max: 20, step: 1 }
