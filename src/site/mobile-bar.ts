import { useEffect } from 'react'
import { create } from 'zustand'

/**
 * Nội dung riêng cho thanh trên cùng ở ĐIỆN THOẠI.
 * Trang chi tiết (bài viết / dịch vụ) dùng cái này để thay chữ chung chung
 * "Chi tiết bài viết" bằng đúng tên bài, và bật nút chia sẻ khi cần.
 */
export type MobileBar = { title: string; share?: boolean } | null

/**
 * Mấy trang nằm sẵn ở thanh menu dưới (không có nút X, thanh trên cùng nền navy
 * đậm rồi nhạt dần xuống nội dung - giống trang chủ).
 */
export const isRootMobilePage = (pathname: string) => /^\/(gioi-thieu|dich-vu|tin-tuc)$/.test(pathname)

/** Dải chuyển sắc navy → trong suốt, dùng chung cho trang chủ và các trang gốc. */
export const NAVY_FADE =
  'bg-[linear-gradient(180deg,#01152F_0%,rgba(1,21,47,0.55)_38%,rgba(1,21,47,0.14)_70%,rgba(1,21,47,0)_100%)]'

export const useMobileBarStore = create<{ bar: MobileBar; set: (b: MobileBar) => void }>((set) => ({
  bar: null,
  set: (bar) => set({ bar }),
}))

/** Đặt (và tự dọn khi rời trang) nội dung thanh trên cùng cho điện thoại. */
export function useMobileBar(bar: MobileBar) {
  const set = useMobileBarStore((s) => s.set)
  const title = bar?.title ?? ''
  const share = !!bar?.share
  useEffect(() => {
    set(title ? { title, share } : null)
    return () => set(null)
  }, [title, share, set])
}
