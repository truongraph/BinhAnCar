import { Upload, X } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { cn } from '@/lib/utils'

const MAX = 2_500_000

export function PhotoSlot({
  label,
  value,
  onChange,
  round,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  round?: boolean
}) {
  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > MAX) {
      alert(`Ảnh "${file.name}" quá lớn (tối đa 2.5MB).`)
      return
    }
    const reader = new FileReader()
    reader.onload = () => onChange(reader.result as string)
    reader.readAsDataURL(file)
    e.target.value = ''
  }
  return (
    <div className="w-32">
      <div className="mb-1.5 text-center text-xs font-medium text-muted-foreground">{label}</div>
      {value ? (
        <div className={cn('group relative size-32 overflow-hidden border border-border', round ? 'rounded-full' : 'rounded-lg')}>
          <img src={value} alt="" className="size-full object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute right-1 top-1 rounded-full bg-black/50 p-1 text-white opacity-0 transition group-hover:opacity-100"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : (
        <label
          className={cn(
            'flex size-32 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-border text-muted-foreground hover:border-primary/50 hover:text-primary',
            round ? 'rounded-full' : 'rounded-lg',
          )}
        >
          <Upload className="size-5" />
          <span className="text-xs">Tải ảnh</span>
          <input type="file" accept="image/*" className="hidden" onChange={onPick} />
        </label>
      )}
    </div>
  )
}
