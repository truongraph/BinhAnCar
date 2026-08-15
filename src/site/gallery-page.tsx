import { useEffect, useState } from 'react'
import { Images, Loader2, X } from 'lucide-react'
import { fetchGallery, type GalleryImage } from '@/features/content/api'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useSettings } from '@/store/settings'

const fmtDate = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function GalleryPage() {
  const s = useSettings((x) => x.settings)
  const [list, setList] = useState<GalleryImage[] | null>(null)
  const [zoom, setZoom] = useState<GalleryImage | null>(null)

  usePageMeta({
    title: `Thư viện ảnh - ${s.companyName}`,
    description: `Hình ảnh giao xe cho khách hàng và hoạt động của ${s.companyName}.`,
  })

  useEffect(() => {
    fetchGallery().then(setList).catch(() => setList([]))
  }, [])

  // Đóng ảnh phóng to bằng phím Esc.
  useEffect(() => {
    if (!zoom) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setZoom(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoom])

  return (
    <div className="container py-10 md:py-14">
      <header className="mb-8 max-w-2xl">
        <span className="text-gold text-sm font-bold uppercase tracking-wide">{s.companyName}</span>
        <h1 className="mt-1.5 text-3xl font-extrabold md:text-4xl">Thư viện ảnh</h1>
        <p className="text-muted-foreground mt-3 text-base leading-relaxed">
          Hình ảnh giao xe cho khách hàng và các hoạt động của chúng tôi.
        </p>
      </header>

      {list === null ? (
        <div className="text-muted-foreground grid place-items-center py-24"><Loader2 className="size-6 animate-spin" /></div>
      ) : list.length === 0 ? (
        <div className="border-border text-muted-foreground rounded-2xl border border-dashed py-20 text-center">
          <Images className="mx-auto mb-3 size-8 opacity-40" />
          Thư viện ảnh đang được cập nhật.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setZoom(img)}
              className="border-border group overflow-hidden rounded-xl border text-left transition hover:shadow-md"
            >
              <div className="bg-muted aspect-[4/3] overflow-hidden">
                <img
                  src={img.url}
                  alt={img.caption}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
                />
              </div>
              {(img.caption || img.takenAt) && (
                <div className="px-3 py-2.5">
                  {img.caption && <p className="line-clamp-2 text-sm font-medium leading-snug">{img.caption}</p>}
                  {img.takenAt && <p className="text-muted-foreground mt-0.5 text-xs">{fmtDate(img.takenAt)}</p>}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Xem ảnh phóng to */}
      {zoom && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/85 p-4"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-label={zoom.caption || 'Ảnh phóng to'}
        >
          <button
            type="button"
            onClick={() => setZoom(null)}
            aria-label="Đóng"
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="size-5" />
          </button>
          <img
            src={zoom.url}
            alt={zoom.caption}
            className="max-h-[82vh] max-w-full rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          {zoom.caption && <p className="mt-4 max-w-2xl text-center text-sm text-white/90">{zoom.caption}</p>}
        </div>
      )}
    </div>
  )
}
