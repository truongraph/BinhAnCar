import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, X, ZoomIn, ZoomOut } from 'lucide-react'
import { cn } from '@/lib/utils'

/* =====================================================================
   KHUNG XEM ẢNH TOÀN MÀN HÌNH (dùng chung)
   ---------------------------------------------------------------------
   Trước đây khung này viết riêng trong trang chi tiết xe. Nay tách ra để ảnh
   trong bài viết / dịch vụ / trang giới thiệu cũng bấm xem được với đúng thao
   tác quen tay như vậy:
     · vuốt NGANG  → sang ảnh trước / ảnh sau (băng ảnh đi theo tay)
     · vuốt DỌC    → kéo xuống để đóng, cả nền mờ dần theo
     · bấm nền đen → đóng; phím ←/→/Esc cho máy tính
   ===================================================================== */

export interface LightboxImage {
  url: string
  alt?: string
}

/** Ngưỡng vuốt ngang (px) mới coi là muốn đổi ảnh - thấp hơn thì coi như lỡ tay. */
const SWIPE_X = 60
/** Ngưỡng kéo dọc (px) mới coi là muốn đóng. */
const SWIPE_Y = 110

export function ImageLightbox({
  images,
  index,
  onIndex,
  onClose,
  download = false,
  thumbs = true,
}: {
  images: LightboxImage[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  /** Hiện nút tải ảnh về máy. */
  download?: boolean
  /** Hiện dải ảnh nhỏ phía dưới. */
  thumbs?: boolean
}) {
  const [zoom, setZoom] = useState(1)
  /* Kéo ảnh xuống để đóng (kiểu app xem ảnh): dragY là quãng đã kéo.
     dragX là quãng vuốt ngang - băng ảnh đi theo tay rồi mới chốt sang ảnh kế. */
  const [dragY, setDragY] = useState(0)
  const [dragX, setDragX] = useState(0)
  /* Quãng kéo nằm trong ref chứ không chỉ ở state: vuốt nhanh thì mấy sự kiện
     chạm rơi vào cùng một lượt cập nhật của React, lúc thả tay đọc state vẫn
     thấy 0 và ảnh không đổi. Ref thì luôn là số mới nhất. */
  const dragRef = useRef<{ x: number; y: number; dx: number; dy: number; axis: '' | 'x' | 'y' } | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)

  const goto = (i: number) => {
    onIndex((i + images.length) % images.length)
    setZoom(1)
    setDragX(0)
    setDragY(0)
  }

  // Dải ảnh nhỏ dưới khung: luôn kéo ảnh đang xem vào tầm nhìn.
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-thumb="${index}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
  }, [index])

  // Máy tính: mũi tên trái/phải đổi ảnh, Esc đóng.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') goto(index - 1)
      else if (e.key === 'ArrowRight') goto(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!images.length) return null
  const current = images[Math.min(index, images.length - 1)]

  return createPortal(
    <div
      className="animate-in fade-in pointer-events-auto fixed inset-0 z-[100] flex flex-col bg-black duration-200"
      onClick={onClose}
      style={{
        // Đang kéo dọc thì cả lớp phủ đi theo tay và mờ dần.
        transform: dragY ? `translateY(${dragY}px)` : undefined,
        opacity: dragY ? Math.max(0.25, 1 - Math.abs(dragY) / 500) : undefined,
        transition: dragRef.current ? 'none' : 'transform .25s ease-out, opacity .25s ease-out',
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm font-medium">
          {index + 1} / {images.length}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))}
            disabled={zoom <= 1}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="size-5" />
          </button>
          <span className="w-12 text-center text-sm">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
            disabled={zoom >= 3}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
            aria-label="Phóng to"
          >
            <ZoomIn className="size-5" />
          </button>
          {download && (
            <a
              href={current?.url}
              download
              target="_blank"
              rel="noopener noreferrer"
              className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
              aria-label="Tải ảnh"
            >
              <Download className="size-5" />
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="grid size-10 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
            aria-label="Đóng"
          >
            <X className="size-6" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        {/* Băng ảnh trượt ngang - đổi ảnh là dịch băng, không dựng lại thẻ nên không giật */}
        {/* KHÔNG chặn sự kiện ở băng ảnh: bấm vào khoảng đen quanh ảnh là
            đóng luôn, chỉ riêng tấm ảnh mới chặn. */}
        <div
          className="flex h-full w-full"
          style={{
            transform: `translateX(calc(-${index * 100}% + ${dragX}px))`,
            // Đang kéo thì bám tay (không hiệu ứng), thả ra mới trượt mượt về chỗ.
            transition: dragRef.current ? 'none' : 'transform .5s cubic-bezier(0.22,1,0.36,1)',
          }}
          onTouchStart={(e) => {
            // Đang phóng to thì để ngón tay dùng cho việc kéo ảnh, không đổi ảnh.
            if (zoom > 1) return
            const t = e.touches[0]!
            dragRef.current = { x: t.clientX, y: t.clientY, dx: 0, dy: 0, axis: '' }
          }}
          onTouchMove={(e) => {
            const d = dragRef.current
            if (!d) return
            const t = e.touches[0]!
            const dx = t.clientX - d.x
            const dy = t.clientY - d.y
            // Quyết định hướng MỘT LẦN: nghiêng dọc là kéo để đóng, nghiêng ngang là đổi ảnh.
            if (!d.axis) {
              if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
              d.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'
            }
            if (d.axis === 'y') { d.dy = dy; setDragY(dy) }
            else {
              /* Ảnh đầu/cuối thì kéo nặng tay hẳn (chia 3) - vẫn nhúc nhích cho
                 biết là có nhận thao tác, nhưng thấy rõ là hết ảnh. */
              const edge = (dx > 0 && index === 0) || (dx < 0 && index === images.length - 1)
              d.dx = dx
              setDragX(edge ? dx / 3 : dx)
            }
          }}
          onTouchEnd={() => {
            const d = dragRef.current
            dragRef.current = null
            if (d?.axis === 'y') {
              // Kéo đủ xa thì đóng, chưa đủ thì trả ảnh về chỗ cũ.
              if (Math.abs(d.dy) > SWIPE_Y) onClose()
              else setDragY(0)
              return
            }
            if (d?.axis === 'x' && Math.abs(d.dx) > SWIPE_X) goto(index + (d.dx < 0 ? 1 : -1))
            else setDragX(0)
          }}
        >
          {images.map((img, i) => (
            <div key={i} className="flex h-full w-full shrink-0 items-center justify-center px-4">
              <img
                src={img.url}
                alt={img.alt ?? ''}
                loading={i === index ? 'eager' : 'lazy'}
                decoding="async"
                onClick={(e) => e.stopPropagation()}
                style={{ transform: `scale(${i === index ? zoom : 1})` }}
                className="max-h-full max-w-full object-contain transition-transform duration-200"
              />
            </div>
          ))}
        </div>

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); goto(index - 1) }}
              className="absolute left-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Ảnh trước"
            >
              <ChevronLeft className="size-6" />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); goto(index + 1) }}
              className="absolute right-4 top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
              aria-label="Ảnh sau"
            >
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
      </div>

      {thumbs && images.length > 1 && (
        <div
          className="overflow-x-auto px-4 py-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* w-max + mx-auto: ít ảnh thì căn giữa, nhiều ảnh thì cuộn ngang mà không cắt mất ảnh đầu */}
          <div ref={stripRef} className="mx-auto flex w-max gap-2">
            {images.map((img, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goto(i)}
                data-thumb={i}
                className={cn(
                  'relative aspect-[16/11] h-16 shrink-0 overflow-hidden rounded-lg',
                  i === index ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100',
                )}
              >
                <img src={img.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}

/**
 * Bọc quanh một khối NỘI DUNG (bài viết, dịch vụ, trang giới thiệu): bấm vào ảnh
 * nào trong đó là mở khung xem ảnh, vuốt qua lại được giữa tất cả ảnh của khối.
 *
 * Bắt sự kiện ở thẻ cha thay vì gắn vào từng ảnh, vì phần lớn nội dung là HTML
 * thô do trang quản trị sinh ra - không chèn được thuộc tính vào từng thẻ <img>.
 * Ảnh nằm trong liên kết thì để nguyên: người ta bấm là muốn đi tới liên kết đó.
 */
export function ZoomableImages({ children, className }: { children: React.ReactNode; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [list, setList] = useState<LightboxImage[]>([])
  const [index, setIndex] = useState<number | null>(null)

  const onClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    if (target.tagName !== 'IMG') return
    if (target.closest('a')) return
    const imgs = Array.from(boxRef.current?.querySelectorAll('img') ?? []).filter((el) => !el.closest('a'))
    const at = imgs.indexOf(target as HTMLImageElement)
    if (at < 0) return
    e.preventDefault()
    setList(imgs.map((el) => ({ url: el.currentSrc || el.src, alt: el.alt })))
    setIndex(at)
  }

  return (
    <>
      {/* `[&_img]:cursor-zoom-in`: con trỏ hình kính lúp cho biết ảnh bấm được. */}
      <div ref={boxRef} onClick={onClick} className={cn('[&_img]:cursor-zoom-in', className)}>
        {children}
      </div>
      {index !== null && (
        <ImageLightbox images={list} index={index} onIndex={setIndex} onClose={() => setIndex(null)} />
      )}
    </>
  )
}
