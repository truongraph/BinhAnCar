import { ImagePlus, Loader2 } from 'lucide-react'
import { useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const V = 288 // kích thước khung cắt (px)
const OUT = 400 // kích thước ảnh xuất (px)

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Modal chọn + chỉnh (kéo/zoom) ảnh đại diện → cắt vuông → data URL. */
export function AvatarCropModal({
  open,
  onOpenChange,
  saving,
  onSave,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  saving?: boolean
  onSave: (dataUrl: string) => void
}) {
  const [src, setSrc] = useState<string | null>(null)
  const [nat, setNat] = useState({ w: 0, h: 0 })
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  const base = nat.w && nat.h ? Math.max(V / nat.w, V / nat.h) : 1
  const k = base * zoom
  const imgW = nat.w * k
  const imgH = nat.h * k

  const clampPos = (x: number, y: number, kk = k) => ({
    x: clamp(x, V - nat.w * kk, 0),
    y: clamp(y, V - nat.h * kk, 0),
  })

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setNat({ w: img.width, h: img.height })
        const b = Math.max(V / img.width, V / img.height)
        setZoom(1)
        setPos({ x: (V - img.width * b) / 2, y: (V - img.height * b) / 2 })
        setSrc(reader.result as string)
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  const onDown = (e: RPointerEvent) => {
    if (!src) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
  }
  const onMove = (e: RPointerEvent) => {
    if (!drag.current) return
    const d = drag.current
    setPos(clampPos(d.x + (e.clientX - d.px), d.y + (e.clientY - d.py)))
  }
  const onUp = () => {
    drag.current = null
  }

  const onZoom = (z: number) => {
    const kOld = base * zoom
    const kNew = base * z
    const cx = (V / 2 - pos.x) / kOld
    const cy = (V / 2 - pos.y) / kOld
    setPos(clampPos(V / 2 - cx * kNew, V / 2 - cy * kNew, kNew))
    setZoom(z)
  }

  const onConfirm = () => {
    if (!src) return
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = OUT
      canvas.height = OUT
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const s = OUT / V
      ctx.drawImage(img, pos.x * s, pos.y * s, imgW * s, imgH * s)
      onSave(canvas.toDataURL('image/jpeg', 0.9))
    }
    img.src = src
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" isDirty={Boolean(src)}>
        <DialogHeader>
          <DialogTitle>Cập nhật ảnh đại diện</DialogTitle>
        </DialogHeader>
        <DialogBody className="space-y-4 text-center">

        <label className="bg-primary hover:bg-primary/90 text-primary-foreground mx-auto inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold">
          <ImagePlus className="size-4" /> Chọn hình
          <input type="file" accept="image/*" className="hidden" onChange={pickFile} />
        </label>

        {src ? (
          <>
            <div
              className="relative mx-auto touch-none select-none overflow-hidden rounded-full bg-slate-200 ring-4 ring-primary/10"
              style={{ width: V, height: V, maxWidth: '100%' }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
            >
              <img
                src={src}
                alt=""
                draggable={false}
                className="absolute max-w-none cursor-grab active:cursor-grabbing"
                style={{ left: pos.x, top: pos.y, width: imgW, height: imgH }}
              />
              {/* Lưới 3x3 hỗ trợ căn ảnh */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="border border-white/40" />
                ))}
              </div>
            </div>

            <div className="text-muted-foreground text-xs">Kéo để di chuyển · dùng thanh trượt để phóng to</div>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => onZoom(Number(e.target.value))}
              className="accent-primary w-full"
            />

            <Button size="lg" className="w-full" disabled={saving} onClick={onConfirm}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              {saving ? 'Đang lưu…' : 'Cập nhật ảnh'}
            </Button>
          </>
        ) : (
          <p className="text-muted-foreground py-6 text-sm">Chọn một ảnh để bắt đầu cắt/căn chỉnh.</p>
        )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
