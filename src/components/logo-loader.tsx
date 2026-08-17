import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * Đã hiện màn hình chờ có logo lần nào chưa (tính cho cả phiên xem web).
 * Cố ý để ở cấp module: chỉ lần chờ ĐẦU TIÊN mới cho thấy logo, những lần
 * chuyển trang sau chỉ chừa chỗ trống - xem tiếp cho mượt, không chớp logo liên tục.
 */
let shownOnce = false

/**
 * Màn hình chờ dùng chung khi mở một trang lần đầu (mã trang đang tải, dữ liệu
 * đang về…). Điện thoại: phủ kín màn hình. Máy tính: chỉ chiếm vùng nội dung.
 */
export function LogoLoader({ className }: { className?: string }) {
  const [first] = useState(() => !shownOnce)
  useEffect(() => { shownOnce = true }, [])

  // Lần thứ hai trở đi: chỉ giữ chỗ, không hiện logo nữa.
  if (!first) return <div className="min-h-[40vh]" />

  return (
    <div className={cn('grid place-items-center bg-white', 'min-h-[100svh] sm:min-h-[60vh]', className)}>
      <img
        src="/logodung.webp"
        alt=""
        className="w-[150px] max-w-[45vw] animate-pulse motion-reduce:animate-none"
      />
    </div>
  )
}
