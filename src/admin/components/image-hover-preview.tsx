import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ImageOff } from 'lucide-react'
import { cn } from '@/lib/utils'

const PREVIEW = 260
const GAP = 12

/**
 * Ảnh thu nhỏ trong bảng, rê chuột vào thì hiện bản to bên cạnh.
 *
 * Bản to vẽ qua portal ra thẳng <body> vì vùng bảng có `overflow: auto` -
 * đặt absolute bên trong sẽ bị cắt mất.
 */
export function ImageHoverPreview({
  src, alt, className,
}: {
  src?: string | null
  alt: string
  className?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)

  const show = () => {
    const el = ref.current
    if (!el || !src) return
    const r = el.getBoundingClientRect()
    // Ưu tiên đặt bên phải; hết chỗ thì lật sang trái. Kẹp trong màn hình theo chiều dọc.
    const right = r.right + GAP
    const x = right + PREVIEW <= window.innerWidth ? right : Math.max(GAP, r.left - GAP - PREVIEW)
    const y = Math.min(
      Math.max(GAP, r.top + r.height / 2 - PREVIEW / 2),
      window.innerHeight - PREVIEW - GAP,
    )
    setPos({ x, y })
  }

  return (
    <>
      <div
        ref={ref}
        onMouseEnter={show}
        onMouseLeave={() => setPos(null)}
        className={cn('bg-muted grid h-9 w-12 shrink-0 place-items-center overflow-hidden rounded-md', className)}
      >
        {src
          ? <img src={src} alt={alt} className="h-full w-full object-cover" />
          : <ImageOff className="text-muted-foreground/50 h-4 w-4" />}
      </div>

      {pos && src && createPortal(
        <div
          style={{ left: pos.x, top: pos.y, width: PREVIEW }}
          className="border-border bg-card pointer-events-none fixed z-[60] overflow-hidden rounded-xl border shadow-2xl"
        >
          <img src={src} alt={alt} className="h-[195px] w-full object-cover" />
          <p className="truncate px-2.5 py-1.5 text-xs font-medium">{alt}</p>
        </div>,
        document.body,
      )}
    </>
  )
}
