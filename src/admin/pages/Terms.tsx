import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle, ArrowDown, ArrowUp, Check, ExternalLink, FileText, IdCard, Loader2, Plus,
  Receipt, RotateCcw, Save, ShieldCheck, Trash2, X, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import type { SiteSettings, RentalTerm, CancelRule, Surcharge } from '@/types'
import {
  DEFAULT_SETTINGS, DEFAULT_RENTAL_TERMS, DEFAULT_RENTAL_DOCS, DEFAULT_COLLATERAL_LINES,
  DEFAULT_SURCHARGES, DEFAULT_INCIDENT_POLICY,
} from '@/types'
import { fetchSettings, saveSettings } from '@/lib/backend'
import { useSettings } from '@/store/settings'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/common/page-header'
import { groupThousands, parseThousands } from '@/lib/format'
import { cn } from '@/lib/utils'

type Active = { kind: 'term'; i: number } | { kind: 'docs' | 'collateral' | 'surcharge' | 'incident' }

const OTHERS: { kind: 'docs' | 'collateral' | 'surcharge' | 'incident'; label: string; icon: LucideIcon }[] = [
  { kind: 'docs', label: 'Giấy tờ thuê xe', icon: IdCard },
  { kind: 'collateral', label: 'Tài sản thế chấp', icon: ShieldCheck },
  { kind: 'surcharge', label: 'Phụ phí phát sinh', icon: Receipt },
  { kind: 'incident', label: 'Sự cố / va quẹt', icon: AlertTriangle },
]

export function Terms() {
  const applyStore = useSettings((x) => x.set)
  const [s, setS] = useState<SiteSettings>(DEFAULT_SETTINGS)
  /** Bản đã lưu trên máy chủ - dùng để biết còn thay đổi nào chưa lưu không. */
  const [saved, setSaved] = useState<SiteSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [active, setActive] = useState<Active>({ kind: 'term', i: 0 })
  const [resetAll, setResetAll] = useState(false)

  useEffect(() => {
    fetchSettings()
      .then((v) => { setS(v); setSaved(v) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setS((x) => ({ ...x, [k]: v }))

  /** Chỉ so 5 khoá của trang này, tránh báo "chưa lưu" vì trang khác đổi cấu hình. */
  const dirty = useMemo(() => {
    if (!saved) return false
    const pick = (x: SiteSettings) => JSON.stringify([
      x.rentalTerms, x.rentalDocs, x.collateralLines, x.surcharges, x.incidentPolicy,
    ])
    return pick(s) !== pick(saved)
  }, [s, saved])

  // Nhắc trước khi đóng tab nếu còn thay đổi chưa lưu.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const save = async () => {
    setSaving(true)
    try {
      // Đọc lại bản mới nhất rồi ghi đè đúng 5 khoá của trang này.
      const latest = await fetchSettings()
      const next: SiteSettings = {
        ...latest,
        rentalTerms: s.rentalTerms,
        rentalDocs: s.rentalDocs,
        collateralLines: s.collateralLines,
        surcharges: s.surcharges,
        incidentPolicy: s.incidentPolicy,
      }
      await saveSettings(next)
      applyStore(next)
      setS(next)
      setSaved(next)
      toast.success('Đã lưu điều khoản')
    } catch (e) {
      toast.error('Lưu thất bại: ' + ((e as { message?: string }).message ?? ''))
    } finally {
      setSaving(false)
    }
  }

  const setTerm = (i: number, patch: Partial<RentalTerm>) =>
    set('rentalTerms', s.rentalTerms.map((t, idx) => (idx === i ? { ...t, ...patch } : t)))
  const addTerm = () => {
    set('rentalTerms', [...s.rentalTerms, { icon: 'doc', title: '', lines: [''] }])
    setActive({ kind: 'term', i: s.rentalTerms.length })
  }
  const removeTerm = (i: number) => {
    set('rentalTerms', s.rentalTerms.filter((_, idx) => idx !== i))
    setActive({ kind: 'term', i: Math.max(0, i - 1) })
  }
  const moveTerm = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= s.rentalTerms.length) return
    const arr = [...s.rentalTerms]
    ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
    set('rentalTerms', arr)
    setActive({ kind: 'term', i: j })
  }

  const counts = {
    docs: s.rentalDocs.length,
    collateral: s.collateralLines.length,
    surcharge: s.surcharges.length,
    incident: s.incidentPolicy.length,
  }
  const totalLines = s.rentalTerms.reduce((n, t) => n + t.lines.length, 0)

  const isTerm = (i: number) => active.kind === 'term' && active.i === i
  const menuBtn = (on: boolean) =>
    cn('flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
      on ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground/80 hover:bg-secondary')

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Kho xe' }, { label: 'Thiết lập điều khoản' }]}
        subtitle={loading
          ? 'Đang tải…'
          : `${s.rentalTerms.length} mục điều khoản · ${totalLines} dòng nội dung · hiển thị ở trang chi tiết xe`}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/search" target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Xem trên web</a>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setResetAll(true)}>
              <RotateCcw className="size-4" /> Khôi phục mặc định
            </Button>
            <Button variant="brand" size="sm" onClick={() => void save()} disabled={saving || !dirty}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? 'Đang lưu…' : dirty ? 'Lưu thay đổi' : 'Đã lưu'}
            </Button>
          </>
        }
      />

      {loading ? (
        <Card className="min-h-0 flex-1">
          <CardContent className="space-y-3 p-5">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
          </CardContent>
        </Card>
      ) : (
        <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
          {/* ── Trái: mục lục ── */}
          <Card className="flex min-h-0 flex-col lg:max-h-full">
            <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2">
              <div>
                <div className="text-muted-foreground flex items-center justify-between px-2 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wide">
                  Điều khoản thuê xe
                  <span className="bg-secondary text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px]">{s.rentalTerms.length}</span>
                </div>
                <div className="space-y-0.5">
                  {s.rentalTerms.map((t, i) => (
                    <button key={i} type="button" onClick={() => setActive({ kind: 'term', i })} className={menuBtn(isTerm(i))}>
                      <span className={cn(
                        'grid size-5 shrink-0 place-items-center rounded text-[10px] font-bold',
                        isTerm(i) ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
                      )}>
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{t.title || `Mục ${i + 1}`}</span>
                      <span className="text-muted-foreground shrink-0 text-[11px]">{t.lines.length}</span>
                    </button>
                  ))}
                  <button type="button" onClick={addTerm} className="text-primary hover:bg-secondary flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium">
                    <Plus className="size-[18px] shrink-0" /> Thêm mục
                  </button>
                </div>
              </div>

              <div>
                <div className="text-muted-foreground px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-wide">Nội dung khác</div>
                <div className="space-y-0.5">
                  {OTHERS.map((o) => {
                    const on = active.kind === o.kind
                    return (
                      <button key={o.kind} type="button" onClick={() => setActive({ kind: o.kind })} className={menuBtn(on)}>
                        <o.icon className={cn('size-[18px] shrink-0', on ? 'text-primary' : 'text-muted-foreground')} />
                        <span className="min-w-0 flex-1 truncate">{o.label}</span>
                        <span className="text-muted-foreground shrink-0 text-[11px]">{counts[o.kind]}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ── Phải: nội dung mục đang chọn ── */}
          <div className="min-h-0 lg:max-h-full lg:overflow-y-auto lg:pr-0.5">
            {active.kind === 'term' && (
              s.rentalTerms[active.i] ? (
                <TermEditor
                  term={s.rentalTerms[active.i]!}
                  index={active.i}
                  total={s.rentalTerms.length}
                  onChange={(patch) => setTerm(active.i, patch)}
                  onMove={(dir) => moveTerm(active.i, dir)}
                  onRemove={() => removeTerm(active.i)}
                />
              ) : (
                <Panel icon={FileText} title="Chưa có mục nào" desc="Bấm “Thêm mục” ở cột trái để tạo mục điều khoản đầu tiên.">
                  <Button variant="brand" onClick={addTerm}><Plus className="size-4" /> Thêm mục</Button>
                </Panel>
              )
            )}

            {active.kind === 'docs' && (
              <Panel icon={IdCard} title="Giấy tờ thuê xe" desc="Giấy tờ khách cần mang khi nhận xe - mỗi dòng một giấy tờ."
                onReset={() => set('rentalDocs', DEFAULT_RENTAL_DOCS)}>
                <LineList lines={s.rentalDocs} onChange={(v) => set('rentalDocs', v)} placeholder="VD: GPLX ô tô còn hiệu lực" />
              </Panel>
            )}

            {active.kind === 'collateral' && (
              <Panel icon={ShieldCheck} title="Tài sản thế chấp (thế chân)" desc="Mỗi dòng là một quy định về tài sản thế chấp."
                onReset={() => set('collateralLines', DEFAULT_COLLATERAL_LINES)}>
                <LineList lines={s.collateralLines} onChange={(v) => set('collateralLines', v)} placeholder="VD: 01 xe máy hoặc ô tô có cà vẹt" />
              </Panel>
            )}

            {active.kind === 'surcharge' && (
              <Panel icon={Receipt} title="Phụ phí có thể phát sinh" desc="Hiện ở trang chi tiết xe - tên phí · số tiền · mô tả."
                onReset={() => set('surcharges', DEFAULT_SURCHARGES)}>
                <SurchargeEditor rows={s.surcharges} onChange={(v) => set('surcharges', v)} />
              </Panel>
            )}

            {active.kind === 'incident' && (
              <Panel icon={AlertTriangle} title="Sự cố / va quẹt" desc="Mỗi dòng: tình huống · dấu ✓ hoặc ✗ · cách xử lý."
                onReset={() => set('incidentPolicy', DEFAULT_INCIDENT_POLICY)}>
                <PolicyEditor rows={s.incidentPolicy} onChange={(r) => set('incidentPolicy', r)}
                  whenPlaceholder="Tình huống (VD: Khi xảy ra va quẹt)" feePlaceholder="Cách xử lý (VD: Gọi ngay công ty…)" />
              </Panel>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetAll}
        onOpenChange={setResetAll}
        title="Khôi phục toàn bộ điều khoản?"
        description="Mọi nội dung bạn đã sửa ở cả 5 phần sẽ bị thay bằng bản mặc định. Chưa ghi vào máy chủ cho tới khi bạn bấm Lưu thay đổi."
        confirmText="Khôi phục"
        onConfirm={() => {
          setS((x) => ({
            ...x,
            rentalTerms: DEFAULT_RENTAL_TERMS,
            rentalDocs: DEFAULT_RENTAL_DOCS,
            collateralLines: DEFAULT_COLLATERAL_LINES,
            surcharges: DEFAULT_SURCHARGES,
            incidentPolicy: DEFAULT_INCIDENT_POLICY,
          }))
          setActive({ kind: 'term', i: 0 })
          setResetAll(false)
          toast.success('Đã khôi phục bản mặc định - nhớ bấm Lưu thay đổi')
        }}
      />
    </div>
  )
}

/* ==================== Khối nội dung ==================== */
function Panel({ icon: Icon, title, desc, onReset, children }: {
  icon: LucideIcon; title: string; desc?: string; onReset?: () => void; children: React.ReactNode
}) {
  return (
    <Card className="overflow-hidden">
      <div className="border-border bg-secondary/30 flex items-center gap-3 border-b px-5 py-3">
        <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-lg"><Icon className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold">{title}</h2>
          {desc && <p className="text-muted-foreground truncate text-xs">{desc}</p>}
        </div>
        {onReset && (
          <Button type="button" variant="ghost" size="sm" onClick={onReset} title="Khôi phục riêng phần này">
            <RotateCcw className="size-4" /> Mặc định
          </Button>
        )}
      </div>
      <CardContent className="p-5">{children}</CardContent>
    </Card>
  )
}

function TermEditor({
  term, index, total, onChange, onMove, onRemove,
}: {
  term: RentalTerm
  index: number
  total: number
  onChange: (patch: Partial<RentalTerm>) => void
  onMove: (dir: -1 | 1) => void
  onRemove: () => void
}) {
  const [removing, setRemoving] = useState(false)
  return (
    <>
      <Card className="overflow-hidden">
        <div className="border-border bg-secondary/30 flex items-center gap-2 border-b px-4 py-3">
          <span className="bg-primary text-primary-foreground grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">{index + 1}</span>
          <Input
            className="flex-1 font-semibold"
            value={term.title}
            onChange={(e) => onChange({ title: e.target.value })}
            placeholder="Tiêu đề mục (VD: Cọc giữ xe)"
          />
          <div className="flex shrink-0 items-center">
            <Button type="button" variant="ghost" size="icon" title="Đưa lên trên" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" title="Đưa xuống dưới" disabled={index === total - 1} onClick={() => onMove(1)}><ArrowDown className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon" className="text-destructive" title="Xoá mục này" onClick={() => setRemoving(true)}><Trash2 className="size-4" /></Button>
          </div>
        </div>
        <CardContent className="p-5">
          <p className="text-muted-foreground mb-2.5 text-xs font-bold uppercase tracking-wide">Nội dung · mỗi dòng một ý</p>
          <LineList lines={term.lines} onChange={(v) => onChange({ lines: v })} placeholder="Nội dung dòng…" />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Xoá mục "${term.title || `Mục ${index + 1}`}"?`}
        description="Toàn bộ dòng nội dung trong mục này sẽ bị xoá."
        onConfirm={() => { setRemoving(false); onRemove() }}
      />
    </>
  )
}

/**
 * Danh sách dòng: gõ Enter để xuống dòng mới, có nút đổi thứ tự.
 * Nhập nhanh bằng bàn phím nên không phải rê chuột bấm "Thêm dòng" mỗi lần.
 */
function LineList({ lines, onChange, placeholder }: { lines: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const refs = useRef<(HTMLInputElement | null)[]>([])
  /** Dòng cần đưa con trỏ vào sau khi render (thêm mới / đổi thứ tự). */
  const focusIdx = useRef<number | null>(null)

  useEffect(() => {
    if (focusIdx.current == null) return
    refs.current[focusIdx.current]?.focus()
    focusIdx.current = null
  })

  const setLine = (i: number, v: string) => onChange(lines.map((l, idx) => (idx === i ? v : l)))
  const addAt = (i: number) => {
    const next = [...lines]
    next.splice(i, 0, '')
    focusIdx.current = i
    onChange(next)
  }
  const remove = (i: number) => {
    onChange(lines.filter((_, idx) => idx !== i))
    focusIdx.current = Math.max(0, i - 1)
  }
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= lines.length) return
    const next = [...lines]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    focusIdx.current = j
    onChange(next)
  }

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'Enter') { e.preventDefault(); addAt(i + 1) }
    // Xoá hết chữ rồi bấm Backspace lần nữa → bỏ luôn dòng trống.
    else if (e.key === 'Backspace' && lines[i] === '' && lines.length > 1) { e.preventDefault(); remove(i) }
    else if (e.key === 'ArrowUp' && e.altKey) { e.preventDefault(); move(i, -1) }
    else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); move(i, 1) }
  }

  return (
    <div className="space-y-2">
      {lines.map((l, i) => (
        <div key={i} className="group flex items-center gap-2">
          <span className="text-muted-foreground w-5 shrink-0 text-right text-xs tabular-nums">{i + 1}.</span>
          <Input
            ref={(el) => { refs.current[i] = el }}
            value={l}
            onChange={(e) => setLine(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(e, i)}
            placeholder={placeholder}
          />
          <div className="flex shrink-0 items-center opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <button type="button" title="Đưa lên (Alt + ↑)" disabled={i === 0} onClick={() => move(i, -1)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-7 place-items-center rounded disabled:opacity-30">
              <ArrowUp className="size-3.5" />
            </button>
            <button type="button" title="Đưa xuống (Alt + ↓)" disabled={i === lines.length - 1} onClick={() => move(i, 1)}
              className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-7 place-items-center rounded disabled:opacity-30">
              <ArrowDown className="size-3.5" />
            </button>
            <button type="button" title="Xoá dòng" onClick={() => remove(i)}
              className="text-destructive hover:bg-destructive/10 grid size-7 place-items-center rounded">
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ))}
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => addAt(lines.length)}>
          <Plus className="size-4" /> Thêm dòng
        </Button>
        <span className="text-muted-foreground hidden text-xs sm:inline">
          Mẹo: bấm <kbd className="border-border bg-secondary rounded border px-1 text-[10px]">Enter</kbd> để xuống dòng mới
        </span>
      </div>
    </div>
  )
}

/** Trình soạn phụ phí (tên · số tiền(đ) · đơn vị · mô tả). */
function SurchargeEditor({ rows, onChange }: { rows: Surcharge[]; onChange: (v: Surcharge[]) => void }) {
  const setRow = (i: number, patch: Partial<Surcharge>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const add = () => onChange([...rows, { title: '', amount: null, unit: '', desc: '' }])
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i))

  const quick = (i: number, r: Surcharge, text: string) => (
    <button
      type="button"
      onClick={() => setRow(i, { note: r.note?.trim() === text ? '' : text })}
      className={cn('shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition',
        r.note?.trim() === text ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:bg-secondary')}
    >
      {text}
    </button>
  )

  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => {
        const hasNote = !!r.note?.trim()
        return (
          <div key={i} className="border-border bg-secondary/30 rounded-xl border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-card border-border text-muted-foreground grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold">{i + 1}</span>
              <Input className="min-w-[10rem] flex-1 font-medium" value={r.title} onChange={(e) => setRow(i, { title: e.target.value })} placeholder="Tên phí (VD: Phí vượt giới hạn)" />
              <div className="relative w-32 shrink-0">
                <Input
                  inputMode="numeric"
                  disabled={hasNote}
                  className="text-primary pr-6 text-right font-semibold disabled:opacity-40"
                  value={groupThousands(String(r.amount ?? ''))}
                  onChange={(e) => setRow(i, { amount: parseThousands(e.target.value) })}
                  placeholder="0"
                />
                <span className="text-muted-foreground pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm">đ</span>
              </div>
              <Input className="w-20 shrink-0" disabled={hasNote} value={r.unit} onChange={(e) => setRow(i, { unit: e.target.value })} placeholder="/km" title="Đơn vị (tuỳ chọn): /km, /giờ…" />
              <button type="button" title="Xoá phí" onClick={() => remove(i)}
                className="text-destructive hover:bg-destructive/10 grid size-8 shrink-0 place-items-center rounded-lg">
                <Trash2 className="size-4" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Input
                className="min-w-[12rem] flex-1"
                value={r.note ?? ''}
                onChange={(e) => setRow(i, { note: e.target.value })}
                placeholder="Ghi chú thay cho giá tiền (VD: Miễn phí)"
                title="Nếu nhập, phần này hiển thị thay cho giá tiền"
              />
              {quick(i, r, 'Miễn phí')}
              {quick(i, r, 'Không giới hạn km')}
            </div>
            <Textarea className="mt-2" rows={2} value={r.desc} onChange={(e) => setRow(i, { desc: e.target.value })} placeholder="Mô tả chi tiết phụ phí…" />
          </div>
        )
      })}
      <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="size-4" /> Thêm phụ phí</Button>
    </div>
  )
}

/** Trình soạn bảng (Sự cố / va quẹt). */
function PolicyEditor({
  rows, onChange, whenPlaceholder, feePlaceholder,
}: {
  rows: CancelRule[]
  onChange: (rows: CancelRule[]) => void
  whenPlaceholder: string
  feePlaceholder: string
}) {
  const setRow = (i: number, patch: Partial<CancelRule>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const add = () => onChange([...rows, { when: '', sub: '', fee: '', ok: true }])
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={i} className="border-border bg-secondary/30 rounded-xl border p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRow(i, { ok: !r.ok })}
              title={r.ok ? 'Đang là "nên làm" - bấm để đổi thành "không nên"' : 'Đang là "không nên" - bấm để đổi thành "nên làm"'}
              className={cn('grid size-8 shrink-0 place-items-center rounded-full text-white transition-colors',
                r.ok ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-destructive hover:opacity-90')}
            >
              {r.ok ? <Check className="size-4" /> : <X className="size-4" />}
            </button>
            <Input className="flex-1" value={r.when} onChange={(e) => setRow(i, { when: e.target.value })} placeholder={whenPlaceholder} />
            <button type="button" title="Xoá dòng" onClick={() => remove(i)}
              className="text-destructive hover:bg-destructive/10 grid size-8 shrink-0 place-items-center rounded-lg">
              <Trash2 className="size-4" />
            </button>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Input value={r.sub} onChange={(e) => setRow(i, { sub: e.target.value })} placeholder="Ghi chú nhỏ (tuỳ chọn)" />
            <Input value={r.fee} onChange={(e) => setRow(i, { fee: e.target.value })} placeholder={feePlaceholder} />
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={add}><Plus className="size-4" /> Thêm dòng</Button>
    </div>
  )
}
