import {
  Users, Cog, Fuel, Zap, Leaf, Bluetooth, Camera, Aperture, Gauge, Navigation, Sun,
  Armchair, MonitorPlay, Usb, ShieldCheck, Disc, CreditCard, Map, Video, Baby,
  AlertTriangle, ShieldAlert, Car, Settings2, type LucideIcon,
} from 'lucide-react'

const REGISTRY: Record<string, LucideIcon> = {
  Users, Cog, Fuel, Zap, Leaf, Bluetooth, Camera, Aperture, Gauge, Navigation, Sun,
  Armchair, MonitorPlay, Usb, ShieldCheck, Disc, CreditCard, Map, Video, Baby,
  AlertTriangle, ShieldAlert, Car, Settings2,
}

/** Danh sách tên icon cho phần chọn icon ở admin. */
export const ICON_NAMES = Object.keys(REGISTRY)

/** Render 1 icon theo tên (hoặc emoji). Trả về icon mặc định nếu không khớp. */
export function CatalogIcon({ name, className }: { name?: string | null; className?: string }) {
  if (name && !REGISTRY[name] && /\p{Emoji}/u.test(name)) {
    return <span className={className}>{name}</span>
  }
  const Icon = (name && REGISTRY[name]) || Settings2
  return <Icon className={className} />
}
