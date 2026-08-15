import { useEffect, useMemo, useState } from 'react'
import { Loader2, MessageSquarePlus, Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { fetchCarReviews, submitCarReview, type CarReview } from '@/features/feedback/api'
import { cn } from '@/lib/utils'

const fmtDate = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Dải sao — bấm được khi truyền `onPick`. */
function Stars({ value, size = 16, onPick }: { value: number; size?: number; onPick?: (n: number) => void }) {
  const [hover, setHover] = useState(0)
  const shown = hover || value
  return (
    <span className="inline-flex items-center gap-0.5" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= shown
        const star = (
          <Star
            style={{ width: size, height: size }}
            className={cn('transition-colors', on ? 'fill-amber-400 text-amber-400' : 'text-slate-300')}
          />
        )
        return onPick ? (
          <button
            key={n}
            type="button"
            aria-label={`${n} sao`}
            onMouseEnter={() => setHover(n)}
            onClick={() => onPick(n)}
            className="transition-transform hover:scale-110"
          >
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        )
      })}
    </span>
  )
}

/** Khối đánh giá dưới trang chi tiết xe: điểm tổng, danh sách, form gửi. */
export function CarReviewsSection({ carId, carName }: { carId: string; carName: string }) {
  const [list, setList] = useState<CarReview[] | null>(null)
  const [open, setOpen] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [rating, setRating] = useState(5)
  const [content, setContent] = useState('')

  useEffect(() => {
    setList(null); setDone(false); setOpen(false)
    fetchCarReviews(carId).then(setList).catch(() => setList([]))
  }, [carId])

  const stats = useMemo(() => {
    const arr = list ?? []
    const total = arr.length
    const avg = total ? arr.reduce((s, r) => s + r.rating, 0) / total : 0
    // Số lượng theo từng mức sao, dùng vẽ thanh phân bố.
    const bars = [5, 4, 3, 2, 1].map((n) => ({
      n,
      count: arr.filter((r) => r.rating === n).length,
      pct: total ? Math.round((arr.filter((r) => r.rating === n).length / total) * 100) : 0,
    }))
    return { total, avg, bars }
  }, [list])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) { setErr('Vui lòng nhập tên của bạn'); return }
    if (!content.trim()) { setErr('Vui lòng viết vài dòng nhận xét'); return }
    setSending(true)
    try {
      await submitCarReview({ carId, name, phone, rating, content })
      setDone(true); setOpen(false)
      setName(''); setPhone(''); setContent(''); setRating(5)
    } catch (e2) {
      setErr((e2 as { message?: string }).message ?? 'Gửi đánh giá thất bại, vui lòng thử lại')
    } finally {
      setSending(false)
    }
  }

  return (
    <div id="sec-danh-gia" className="mt-5 scroll-mt-32 max-lg:px-4">
      {/* Khối đánh giá LUÔN có khung viền đầy đủ (kể cả điện thoại) để tách hẳn
          với phần nội dung xe phía trên. */}
      <div className="border-border bg-card shadow-card rounded-2xl border p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-foreground text-base font-extrabold">Đánh giá xe này</h2>
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
            <MessageSquarePlus className="size-4" /> Viết đánh giá
          </Button>
        </div>
        <div className="mt-3.5">
      {done && (
        <div className="mb-4 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          Cảm ơn bạn đã đánh giá! Nội dung sẽ hiển thị sau khi được kiểm duyệt.
        </div>
      )}

      {list === null ? (
        <div className="text-muted-foreground grid place-items-center py-10"><Loader2 className="size-5 animate-spin" /></div>
      ) : stats.total === 0 ? (
        <div className="text-muted-foreground py-6 text-center text-sm">
          Chưa có đánh giá nào cho xe này.
          {!open && (
            <button type="button" onClick={() => setOpen(true)} className="text-primary ml-1 font-semibold hover:underline">
              Hãy là người đầu tiên!
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
          {/* Điểm tổng + phân bố sao */}
          <div className="border-border bg-secondary/30 h-fit rounded-2xl border p-5 text-center">
            <p className="text-primary text-4xl font-extrabold leading-none">{stats.avg.toFixed(1)}</p>
            <div className="mt-2 flex justify-center"><Stars value={Math.round(stats.avg)} size={18} /></div>
            <p className="text-muted-foreground mt-1.5 text-sm">{stats.total} đánh giá</p>

            <div className="mt-4 space-y-1.5">
              {stats.bars.map((b) => (
                <div key={b.n} className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground w-6 text-right">{b.n}★</span>
                  <span className="bg-secondary h-1.5 flex-1 overflow-hidden rounded-full">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${b.pct}%` }} />
                  </span>
                  <span className="text-muted-foreground w-5 text-right">{b.count}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Danh sách đánh giá */}
          <ul className="space-y-3">
            {(list ?? []).map((r) => (
              <li key={r.id} className="border-border bg-card rounded-2xl border p-4">
                <div className="flex items-start gap-3">
                  <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-full font-bold">
                    {r.name.trim().slice(0, 1).toUpperCase() || '?'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold">{r.name}</span>
                      <Stars value={r.rating} />
                      <span className="text-muted-foreground ml-auto text-xs">{fmtDate(r.createdAt)}</span>
                    </div>
                    {r.content && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed">{r.content}</p>}

                    {r.adminReply && (
                      <div className="border-primary/30 bg-primary/5 mt-3 rounded-lg border-l-2 px-3 py-2">
                        <p className="text-primary mb-0.5 text-[11px] font-bold uppercase tracking-wide">Phản hồi từ Bình An Car</p>
                        <p className="whitespace-pre-line text-sm">{r.adminReply}</p>
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
        </div>
      </div>

      {/* Hộp thoại viết đánh giá */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg" isDirty={!!name.trim() || !!content.trim()}>
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>Đánh giá xe</DialogTitle>
              <p className="text-muted-foreground truncate text-sm">{carName}</p>
            </DialogHeader>

            <DialogBody className="space-y-3.5">
              <div>
                <p className="text-muted-foreground mb-1.5 text-sm">Bạn chấm mấy sao?</p>
                <div className="flex items-center gap-3">
                  <Stars value={rating} size={30} onPick={setRating} />
                  <span className="text-lg font-bold">{rating}/5</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tên của bạn" required>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Anh Minh" />
                </Field>
                <Field label="Số điện thoại" hint="Không hiển thị công khai.">
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0900 000 000" />
                </Field>
              </div>

              <Field label="Nhận xét" required>
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={4}
                  placeholder="Xe sạch sẽ, giao xe đúng hẹn, thủ tục nhanh…"
                />
              </Field>

              {err && (
                <p className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm">
                  {err}
                </p>
              )}

              <p className="text-muted-foreground text-xs">Đánh giá hiển thị trên website sau khi được kiểm duyệt.</p>
            </DialogBody>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={sending}>Huỷ</Button>
              <Button type="submit" variant="brand" disabled={sending}>
                {sending && <Loader2 className="size-4 animate-spin" />} Gửi đánh giá
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
