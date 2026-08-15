import {
  ShieldCheck, Wallet, Car, IdCard, Gauge, SprayCan, Clock, AlertTriangle, FileText,
  MapPin, KeyRound, CreditCard, ClipboardCheck, Fuel, type LucideIcon,
} from 'lucide-react'

/** Bộ icon cho các mục Điều khoản thuê xe. */
export const TERM_ICONS: Record<string, LucideIcon> = {
  shield: ShieldCheck, wallet: Wallet, car: Car, id: IdCard, gauge: Gauge, clean: SprayCan,
  clock: Clock, alert: AlertTriangle, doc: FileText, map: MapPin, key: KeyRound, card: CreditCard,
  clipboard: ClipboardCheck, fuel: Fuel,
}
export const TERM_ICON_KEYS = Object.keys(TERM_ICONS)

export function termIcon(key?: string | null): LucideIcon {
  return (key && TERM_ICONS[key]) || FileText
}
