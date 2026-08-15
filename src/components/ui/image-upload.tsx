import { Loader2, Upload, X } from 'lucide-react'
import { useState, type ChangeEvent, type ReactNode } from 'react'
import { uploadSiteImage } from '@/lib/backend'
import { cn } from '@/lib/utils'

const MAX_FILE = 8_000_000 // 8MB ảnh gốc

/** Ô upload ảnh chữ nhật (logo/favicon/hero) - lưu lên Supabase Storage, trả URL công khai. */
export function ImageUpload({
  value,
  onChange,
  hint,
  maxDim = 1920,
  aspect = 'video',
  placeholder,
  className,
}: {
  value: string
  onChange: (url: string) => void
  hint?: ReactNode
  maxDim?: number
  aspect?: 'video' | 'square' | 'wide'
  placeholder?: ReactNode
  className?: string
}) {
  const [uploading, setUploading] = useState(false)

  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_FILE) { alert('Ảnh quá lớn (tối đa 8MB).'); return }
    setUploading(true)
    try { onChange(await uploadSiteImage(file, { maxDim })) }
    catch (err: any) { alert('Tải ảnh thất bại: ' + (err?.message ?? '')) }
    finally { setUploading(false) }
  }

  const aspectCls = aspect === 'square' ? 'aspect-square max-w-40' : aspect === 'wide' ? 'aspect-[3/1] max-w-72' : 'aspect-video max-w-96'

  return (
    <div className={cn('space-y-2', className)}>
      <div className={cn('border-border bg-secondary/30 relative w-full overflow-hidden rounded-xl border', aspectCls)}>
        {value ? (
          <img src={value} alt="" className="size-full object-contain" />
        ) : (
          <div className="text-muted-foreground grid size-full place-items-center">
            {placeholder ?? <Upload className="size-6" />}
          </div>
        )}
        {uploading && (
          <div className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="text-primary size-6 animate-spin" />
          </div>
        )}
        {value && !uploading && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Xoá ảnh"
            className="absolute right-2 top-2 rounded-full bg-black/55 p-1 text-white transition hover:bg-black/70"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="border-border hover:border-primary/50 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition">
          <Upload className="size-4" />
          {value ? 'Đổi ảnh' : 'Tải ảnh lên'}
          <input type="file" accept="image/*" className="hidden" onChange={onPick} disabled={uploading} />
        </label>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      </div>
    </div>
  )
}
