import { useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * Ảnh có "khung chờ" nhấp nháy nhẹ trong lúc tải, tải xong mới mờ dần hiện ra.
 *
 * VÌ SAO CẦN: thẻ <img> trơn lúc chưa tải xong sẽ để lộ một mảng nền trống kèm
 * biểu tượng ảnh vỡ ở góc - mở trang thấy rất xấu. Ở đây luôn có khung xám nhấp
 * nháy che chỗ đó, ảnh chỉ hiện khi đã tải xong (hoặc lỗi thì bỏ khung chờ luôn).
 *
 * Thẻ cha PHẢI có `position: relative` và kích thước cố định (aspect-*).
 */
export function FadeImg({
  src,
  alt = '',
  className,
  imgClassName,
  priority,
}: {
  src: string
  alt?: string
  /** Class cho thẻ <img> (object-cover, size-full…). */
  className?: string
  /** Alias của `className` - giữ cho chỗ gọi đọc rõ nghĩa. */
  imgClassName?: string
  /** Ảnh nằm ngay đầu trang → tải sớm, ưu tiên cao. */
  priority?: boolean
}) {
  const [done, setDone] = useState(false)

  /* Ảnh ưu tiên (banner đầu trang) KHÔNG mờ dần: máy chủ đã khai báo nạp trước
     nên ảnh thường có sẵn ngay lúc React vẽ; thêm 500ms mờ dần vào nữa là tự
     mình đẩy lùi mốc "nội dung lớn nhất hiện ra" - chỉ số Google chấm nặng nhất.
     Ảnh thường vẫn mờ dần cho êm mắt. */
  const instant = !!priority

  return (
    <>
      {!done && !instant && <span aria-hidden className="bg-secondary absolute inset-0 animate-pulse" />}
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding={priority ? 'sync' : 'async'}
        onLoad={() => setDone(true)}
        onError={() => setDone(true)}
        className={cn(
          !instant && 'transition-opacity duration-500',
          !instant && (done ? 'opacity-100' : 'opacity-0'),
          className,
          imgClassName,
        )}
      />
    </>
  )
}
