import { Upload, X } from 'lucide-react'
import type { ChangeEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'

const MAX_FILE = 3_000_000 // 3MB ảnh gốc
const MAX_SIZE = 128 // px - thu nhỏ icon để không phình cấu hình

/** Đọc file ảnh, thu nhỏ về tối đa MAX_SIZE px (PNG giữ nền trong suốt), trả data URL. */
function resizeToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('read'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('img'))
      img.onload = () => {
        const scale = Math.min(1, MAX_SIZE / Math.max(img.width, img.height))
        const w = Math.max(1, Math.round(img.width * scale))
        const h = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) return reject(new Error('ctx'))
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/png'))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  })
}

/** Ô upload icon nhỏ: preview tròn + nút xoá; trống thì hiện nút tải ảnh. */
export function IconUpload({
  value,
  onChange,
  hint,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  hint?: ReactNode
  placeholder?: ReactNode
}) {
  const onPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_FILE) { alert('Ảnh quá lớn (tối đa 3MB).'); return }
    try { onChange(await resizeToDataUrl(file)) } catch { alert('Không đọc được ảnh này.') }
  }

  return (
    <div className="flex items-center gap-3">
      {value ? (
        <div className="border-border relative size-12 shrink-0 overflow-hidden rounded-full border">
          <img src={value} alt="" className="size-full object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            title="Xoá icon"
            className="absolute right-0 top-0 rounded-full bg-black/55 p-0.5 text-white"
          >
            <X className="size-3" />
          </button>
        </div>
      ) : (
        <div className="border-border text-muted-foreground grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-dashed">
          {placeholder ?? <Upload className="size-4" />}
        </div>
      )}
      <div className="min-w-0">
        <label className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition', 'border-border hover:border-primary/50 hover:text-primary')}>
          <Upload className="size-4" />
          {value ? 'Đổi icon' : 'Tải icon'}
          <input type="file" accept="image/*" className="hidden" onChange={onPick} />
        </label>
        {hint && <p className="text-muted-foreground mt-1 text-xs">{hint}</p>}
      </div>
    </div>
  )
}
