import {
  Building2, Car, CarFront, Cog, Database, FileText, Fuel, Images, LayoutDashboard, Layers,
  ListTree, MessageSquare, Newspaper, Palette, PhoneCall, Settings, Sparkles, Star, Store, Tags,
  Users, Wrench,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Mở ở tab mới (vd xem website). */
  newTab?: boolean
}

export interface NavGroup {
  /** Tiêu đề nhóm - bỏ trống thì các mục hiện thẳng, không có nhãn phân mục. */
  heading?: string
  /** Icon đại diện khi sidebar thu gọn (cả nhóm gộp thành 1 icon). */
  icon?: LucideIcon
  items: NavItem[]
}

/**
 * Menu sidebar quản trị.
 *
 * ĐANG TẠM ẨN theo yêu cầu (route vẫn còn, gõ thẳng URL vẫn vào được):
 * Lịch xe `/admin/schedule`, Lịch bận `/admin/blocks`,
 * Danh sách khách hàng `/admin/customers`, Lịch đặt xe `/admin/inquiries`.
 * Bỏ comment dòng tương ứng là hiện lại.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { label: 'Tổng quan', to: '/admin', icon: LayoutDashboard },
    ],
  },
  {
    heading: 'Kho xe',
    icon: Car,
    items: [
      { label: 'Danh sách xe', to: '/admin/cars', icon: Car },
      { label: 'Thiết lập điều khoản', to: '/admin/terms', icon: FileText },
      // { label: 'Lịch xe', to: '/admin/schedule', icon: CalendarDays },
      // { label: 'Lịch bận', to: '/admin/blocks', icon: CalendarOff },
      // { label: 'Danh sách khách hàng', to: '/admin/customers', icon: Users },
      // { label: 'Lịch đặt xe', to: '/admin/inquiries', icon: ClipboardList },
    ],
  },
  {
    // Mỗi danh mục là một trang riêng: form thêm/sửa bên trái, danh sách bên phải.
    heading: 'Danh mục xe',
    icon: Tags,
    items: [
      { label: 'Hãng xe', to: '/admin/catalog/brands', icon: Building2 },
      { label: 'Dòng xe', to: '/admin/catalog/models', icon: CarFront },
      { label: 'Loại xe', to: '/admin/catalog/types', icon: Car },
      { label: 'Số ghế', to: '/admin/catalog/seats', icon: Users },
      { label: 'Truyền động', to: '/admin/catalog/transmission', icon: Cog },
      { label: 'Nhiên liệu', to: '/admin/catalog/fuel', icon: Fuel },
      { label: 'Màu sắc', to: '/admin/catalog/colors', icon: Palette },
      { label: 'Tiện ích', to: '/admin/catalog/features', icon: Sparkles },
      { label: 'Phiên bản', to: '/admin/catalog/versions', icon: Layers },
    ],
  },
  {
    heading: 'Nội dung website',
    icon: Layers,
    items: [
      { label: 'Trang', to: '/admin/pages', icon: FileText },
      { label: 'Dịch vụ', to: '/admin/services', icon: Wrench },
      { label: 'Tin tức', to: '/admin/news', icon: Newspaper },
      { label: 'Menu điều hướng', to: '/admin/menu', icon: ListTree },
      { label: 'Hình ảnh hoạt động', to: '/admin/gallery', icon: Images },
      { label: 'Thư viện Media', to: '/admin/media', icon: Images },
      { label: 'Trang giới thiệu', to: '/admin/about', icon: Building2 },
      { label: 'Trang liên hệ', to: '/admin/contact', icon: PhoneCall },
    ],
  },
  {
    heading: 'Tương tác',
    icon: MessageSquare,
    items: [
      { label: 'Đánh giá & bình luận', to: '/admin/feedback', icon: Star },
    ],
  },
  {
    heading: 'Hệ thống',
    icon: Store,
    items: [
      { label: 'Cấu hình website', to: '/admin/settings', icon: Settings },
      { label: 'Đồng bộ CSDL', to: '/admin/database', icon: Database },
    ],
  },
]

/** Mọi đường dẫn trong menu - dùng để suy ra mục nào phải khớp CHÍNH XÁC. */
const ALL_PATHS = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.to))

/**
 * Mục có mục khác nằm bên dưới nó (`/admin` vs `/admin/cars`) thì phải khớp
 * đúng đường dẫn, nếu không hai mục cùng sáng một lúc.
 */
export const isExactMatchOnly = (to: string) =>
  ALL_PATHS.some((p) => p !== to && p.startsWith(`${to}/`))

/** Trang hiện tại có nằm trong mục này không - dùng để biết nhóm nào đang mở. */
export const isUnder = (pathname: string, to: string) =>
  isExactMatchOnly(to) ? pathname === to : pathname === to || pathname.startsWith(`${to}/`)

/** Nhãn mục đang mở - hiện ở breadcrumb trên header. */
export function currentNavLabel(pathname: string): string {
  for (const g of NAV_GROUPS) {
    for (const it of g.items) if (isUnder(pathname, it.to)) return it.label
  }
  if (pathname.startsWith('/admin/account')) return 'Thông tin tài khoản'
  return 'Quản trị website'
}
