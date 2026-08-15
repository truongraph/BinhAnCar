import type { BadgeProps } from '@/components/ui/badge'

/** Trạng thái đơn thuê / lịch hẹn - nguồn dùng chung cho toàn hệ thống. */
export type InquiryStatus = 'new' | 'contacted' | 'deposit' | 'renting' | 'done' | 'cancelled' | 'failed'

export interface StatusMeta {
  label: string
  variant: BadgeProps['variant']
  dot: string // màu chấm (legend / calendar)
  bar: string // lớp cho thanh sự kiện trên lịch (nền + chữ)
  locks: boolean // có KHOÁ LỊCH Ở WEBSITE không (khách không đặt trùng được)
}

export const INQUIRY_STATUS: Record<string, StatusMeta> = {
  new: { label: 'Chờ xử lý', variant: 'warning', dot: 'bg-amber-400', bar: 'bg-amber-100 text-amber-800 border-amber-200', locks: false },
  contacted: { label: 'Đã xác nhận', variant: 'default', dot: 'bg-blue-500', bar: 'bg-blue-100 text-blue-800 border-blue-200', locks: false },
  deposit: { label: 'Đã đặt cọc', variant: 'default', dot: 'bg-violet-500', bar: 'bg-violet-100 text-violet-800 border-violet-200', locks: true },
  renting: { label: 'Đang thuê', variant: 'success', dot: 'bg-emerald-500', bar: 'bg-emerald-100 text-emerald-800 border-emerald-200', locks: true },
  done: { label: 'Hoàn tất', variant: 'secondary', dot: 'bg-slate-400', bar: 'bg-slate-100 text-slate-700 border-slate-200', locks: false },
  cancelled: { label: 'Đã huỷ', variant: 'destructive', dot: 'bg-red-500', bar: 'bg-red-100 text-red-700 border-red-200', locks: false },
  failed: { label: 'Không thành công', variant: 'destructive', dot: 'bg-red-400', bar: 'bg-red-100 text-red-700 border-red-200', locks: false },
}

export function statusInfo(s?: string | null): StatusMeta {
  return INQUIRY_STATUS[s ?? ''] ?? { label: s ?? '-', variant: 'secondary', dot: 'bg-slate-400', bar: 'bg-slate-100 text-slate-700 border-slate-200', locks: false }
}

/** Lịch bận (car_blocks) - luôn giữ xe. */
export const BLOCK_META: StatusMeta = { label: 'Lịch bận', variant: 'warning', dot: 'bg-orange-500', bar: 'bg-orange-100 text-orange-800 border-orange-200', locks: true }

/** Chuỗi tiến trình đơn thuê. */
export const STATUS_FLOW: InquiryStatus[] = ['new', 'contacted', 'deposit', 'renting', 'done']

/** Bước kế tiếp gợi ý (nút hành động nhanh). */
export const NEXT_STATUS: Record<string, { to: InquiryStatus; label: string } | null> = {
  new: { to: 'contacted', label: 'Xác nhận lịch' },
  contacted: { to: 'deposit', label: 'Đã nhận cọc' },
  deposit: { to: 'renting', label: 'Giao xe - Đang thuê' },
  renting: { to: 'done', label: 'Hoàn tất (trả xe)' },
  done: null,
  cancelled: null,
  failed: null,
}

/** Đơn CÒN HIỆU LỰC - hiển thị trên lịch admin + chặn admin tạo trùng. */
export const ACTIVE_HOLD: InquiryStatus[] = ['new', 'contacted', 'deposit', 'renting']

/**
 * Trạng thái KHOÁ LỊCH Ở WEBSITE - chỉ đơn đã CHẮC CHẮN mới chặn khách đặt trùng.
 * Đồng bộ với hàm SQL car_busy() (supabase/migrate-schedule.sql).
 */
export const WEBSITE_LOCK: InquiryStatus[] = ['deposit', 'renting']

/** Trạng thái admin có thể chọn khi tạo lịch thuê. */
export const CREATE_STATUSES: InquiryStatus[] = ['contacted', 'deposit', 'renting']
