import {
  AirVent, AlertTriangle, Aperture, Armchair, Baby, BatteryCharging, Bluetooth, Camera, Car,
  CarFront, Caravan, CircleParking, Cog, Compass, CreditCard, Disc, Fan, Fuel, Gauge, KeyRound,
  Leaf, Lock, Map, MapPin, MonitorPlay, Music, Navigation, PlugZap, Radio, Settings2, ShieldAlert,
  ShieldCheck, Smartphone, Snowflake, Sofa, Speaker, Sparkles, Sun, Thermometer, Truck, Tv,
  Umbrella, Usb, Users, Video, Wifi, Wind, Wrench, Zap, type LucideIcon,
} from 'lucide-react'

/** Bộ icon danh mục (key chuỗi ↔ component lucide) - đồng bộ với admin. */
export const CATALOG_ICONS: Record<string, LucideIcon> = {
  Users, Armchair, Sofa, Cog, Settings2, Fuel, Zap, Leaf, PlugZap, BatteryCharging, Map, MapPin,
  Navigation, Compass, Bluetooth, Wifi, Usb, Aperture, Camera, Video, Gauge, ShieldAlert,
  ShieldCheck, AlertTriangle, Sun, Snowflake, AirVent, Wind, Fan, Thermometer, Baby, Disc,
  MonitorPlay, Tv, Radio, Music, Speaker, Smartphone, Truck, Car, CarFront, Caravan, CreditCard,
  KeyRound, Lock, CircleParking, Umbrella, Wrench, Sparkles,
}

/** Danh sách key icon (cho IconPicker). */
export const CATALOG_ICON_KEYS = Object.keys(CATALOG_ICONS)

/** Trả về component icon theo key; mặc định Sparkles nếu không khớp. */
export function catalogIcon(key?: string | null): LucideIcon {
  return (key && CATALOG_ICONS[key]) || Sparkles
}
