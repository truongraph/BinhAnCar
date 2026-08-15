import { ArrowLeft, ArrowRight, Loader2, Upload, X } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { uploadSiteImage } from '@/lib/backend'
import { cn } from '@/lib/utils'

const MAX_FILE = 8_000_000 // 8MB mỗi ảnh gốc

/**
 * Ô upload NHIỀU ảnh (banner carousel trang chủ) - chọn được nhiều file một lượt,
 * kéo thứ tự bằng nút ←/→, xoá từng ảnh. Lưu lên Supabase Storage, trả mảng URL công khai.
 */
export function MultiImageUpload({
  value,
  onChange,
  maxDim = 2000,
  max = 10,
  className,
}: {
  value: string[]
  onChange: (urls: string[]) => void
  maxDim?: number
  max?: number
  className?: string
}) {
  const [uploading, setUploading] = useState(false)

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    const room = max - value.length
    if (room <= 0) { alert(`Tối đa ${max} ảnh.`); return }
    const picked = files.slice(0, room)
    if (picked.some((f) => f.size > MAX_FILE)) { alert('Có ảnh quá lớn (tối đa 8MB mỗi ảnh).'); return }
    setUploading(true)
    try {
      const urls = await Promise.all(picked.map((f) => uploadSiteImage(f, { maxDim })))
      onChange([...value, ...urls])
    } catch (err: any) {
      alert('Tải ảnh thất bại: ' + (err?.message ?? ''))
    } finally {
      setUploading(false)
    }
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= value.length) return
    const next = [...value]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }

  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  return (
    <div className={cn('space-y-3', className)}>
      {value.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {value.map((src, i) => (
            <div key={`${src}-${i}`} className="border-border bg-secondary/30 relative overflow-hidden rounded-xl border">
              <div className="aspect-[21/9]">
                <img src={src} alt="" className="size-full object-cover" />
              </div>
              <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white">
                {i + 1}
              </span>
              <button
                type="button"
                onClick={() => remove(i)}
                title="Xoá ảnh"
                className="absolute right-2 top-2 rounded-full bg-black/55 p-1 text-white transition hover:bg-black/70"
              >
                <X className="size-3.5" />
              </button>
              <div className="absolute bottom-2 right-2 flex gap-1">
                <button
                  type="button"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  title="Lùi thứ tự"
                  className="rounded-full bg-black/55 p-1 text-white transition hover:bg-black/70 disabled:opacity-40"
                >
                  <ArrowLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, i + 1)}
                  disabled={i === value.length - 1}
                  title="Tiến thứ tự"
                  className="rounded-full bg-black/55 p-1 text-white transition hover:bg-black/70 disabled:opacity-40"
                >
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label
          className={cn(
            'border-border hover:border-primary/50 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition',
            (uploading || value.length >= max) && 'pointer-events-none opacity-60',
          )}
        >
          {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {uploading ? 'Đang tải…' : 'Thêm ảnh banner'}
          <input type="file" accept="image/*" multiple className="hidden" onChange={onPick} disabled={uploading} />
        </label>
        <p className="text-muted-foreground text-xs">
          {value.length}/{max} ảnh · chọn nhiều ảnh một lượt được
        </p>
      </div>
    </div>
  )
}
