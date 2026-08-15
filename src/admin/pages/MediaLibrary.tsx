import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpDown, Check, ChevronLeft, ChevronRight, Copy, Grid2X2, HardDrive, Images, Info, List,
  Loader2, Trash2, Upload, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { deleteMediaFile, fetchMediaFiles, uploadMediaFiles, type MediaFile } from '@/features/content/api'
import { cn } from '@/lib/utils'

/** 8 cột × 5 hàng cho mỗi trang. */
const PAGE_SIZE = 40

const SORTS = [
  { value: 'newest', label: 'Mới tải lên trước' },
  { value: 'oldest', label: 'Cũ nhất trước' },
  { value: 'big', label: 'Dung lượng lớn nhất' },
  { value: 'name', label: 'Tên file A → Z' },
]

const fmtSize = (n: number) =>
  n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`

const fmtDate = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

/** Nguồn ảnh - suy từ đường dẫn trong Storage. */
const sourceOf = (f: MediaFile) =>
  f.path.startsWith('gallery/') ? 'Ảnh hoạt động'
    : f.path.startsWith('cars/') ? 'Ảnh xe'
      : f.path.startsWith('brands/') ? 'Logo hãng'
        : 'Ảnh bài viết'

const SOURCES = ['Ảnh xe', 'Ảnh bài viết', 'Ảnh hoạt động', 'Logo hãng']

export function MediaLibrary() {
  const [files, setFiles] = useState<MediaFile[] | null>(null)
  const [error, setError] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('all')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [removing, setRemoving] = useState<MediaFile | null>(null)
  const [bulkDelete, setBulkDelete] = useState<MediaFile[] | null>(null)
  /** Vị trí ảnh đang xem trong danh sách hiện tại - có vị trí mới bấm qua/lại được. */
  const [previewIdx, setPreviewIdx] = useState<number | null>(null)
  const [view, setView] = useState<'grid' | 'list'>(() =>
    (localStorage.getItem('bac.media.view') === 'list' ? 'list' : 'grid'))
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => { localStorage.setItem('bac.media.view', view) }, [view])

  const load = () => {
    setError(false)
    fetchMediaFiles().then(setFiles).catch(() => { setFiles([]); setError(true) })
  }
  useEffect(load, [])
  useEffect(() => { setPage(1) }, [search, source, sort])

  // Esc đóng · mũi tên trái/phải chuyển ảnh.
  useEffect(() => {
    if (previewIdx == null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewIdx(null)
      else if (e.key === 'ArrowRight') setPreviewIdx((i) => (i == null ? i : Math.min(i + 1, rows.length - 1)))
      else if (e.key === 'ArrowLeft') setPreviewIdx((i) => (i == null ? i : Math.max(i - 1, 0)))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!picked.length) return
    setUploading(true)
    try {
      const ok = picked.filter((f) => {
        if (f.size > 8_000_000) { toast.error(`Ảnh "${f.name}" quá lớn (tối đa 8MB)`); return false }
        return true
      })
      if (ok.length) {
        await uploadMediaFiles(ok)
        toast.success(`Đã tải lên ${ok.length} ảnh`)
        load()
      }
    } catch (err) {
      toast.error('Tải ảnh thất bại: ' + ((err as { message?: string }).message ?? ''))
    } finally {
      setUploading(false)
    }
  }

  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast.success('Đã sao chép liên kết ảnh') }
    catch { toast.error('Không sao chép được - hãy copy thủ công') }
  }

  /* ---------- Lọc + sắp xếp + phân trang ---------- */
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    const arr = (files ?? []).filter((f) => {
      if (source !== 'all' && sourceOf(f) !== source) return false
      if (q && !f.name.toLowerCase().includes(q)) return false
      return true
    })
    const sorted = [...arr]
    if (sort === 'oldest') sorted.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))
    else if (sort === 'big') sorted.sort((a, b) => b.size - a.size)
    else if (sort === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name))
    else sorted.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    return sorted
  }, [files, search, source, sort])

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const rows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const key = (f: MediaFile) => `${f.bucket}/${f.path}`
  const allChecked = rows.length > 0 && rows.every((f) => selected.has(key(f)))
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s)
    if (allChecked) rows.forEach((f) => n.delete(key(f)))
    else rows.forEach((f) => n.add(key(f)))
    return n
  })
  const toggleOne = (f: MediaFile) => setSelected((s) => {
    const n = new Set(s)
    const k = key(f)
    n.has(k) ? n.delete(k) : n.add(k)
    return n
  })

  const totalSize = (files ?? []).reduce((s, f) => s + f.size, 0)
  const shownSize = shown.reduce((s, f) => s + f.size, 0)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Nội dung' }, { label: 'Thư viện Media' }]}
        subtitle="Kho chứa mọi ảnh đã tải lên hệ thống - xem, sao chép liên kết hoặc xoá khỏi máy chủ."
        actions={
          <>
            <Button variant="brand" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
              {uploading ? 'Đang tải…' : 'Tải ảnh lên'}
            </Button>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
          </>
        }
      />

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Thanh công cụ */}
          <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
            <span className="bg-primary/10 text-primary inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold">
              <Images className="size-4" /> {files?.length ?? 0} ảnh
            </span>
            <span className="text-muted-foreground inline-flex shrink-0 items-center gap-1 text-xs">
              <HardDrive className="size-3.5" /> {fmtSize(totalSize)}
              {shown.length !== (files?.length ?? 0) && ` · lọc còn ${fmtSize(shownSize)}`}
            </span>
            <div className="relative w-full sm:ml-auto sm:w-52">
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên file…" className="pr-8" />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Xoá từ khoá"
                  className="text-muted-foreground hover:text-foreground absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger className={cn('w-full sm:w-40', source !== 'all' && 'border-primary text-primary font-medium')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả nguồn</SelectItem>
                {SOURCES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            {/* Đổi kiểu hiển thị: lưới ảnh hay danh sách chi tiết */}
            <div className="border-input flex shrink-0 items-center rounded-md border p-0.5">
              <button
                type="button"
                onClick={() => setView('grid')}
                title="Xem dạng lưới ảnh"
                className={cn('grid size-8 place-items-center rounded transition-colors',
                  view === 'grid' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}
              >
                <Grid2X2 className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                title="Xem dạng danh sách"
                className={cn('grid size-8 place-items-center rounded transition-colors',
                  view === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}
              >
                <List className="size-4" />
              </button>
            </div>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-full sm:w-48">
                <span className="flex min-w-0 items-center gap-1.5">
                  <ArrowUpDown className="text-muted-foreground size-3.5 shrink-0" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Ghi chú phân biệt với Hình ảnh hoạt động */}
          <div className="border-border text-muted-foreground flex shrink-0 items-start gap-1.5 border-b px-3 py-2 text-xs leading-relaxed">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <p>
              Đây là <b className="text-foreground">kho file nội bộ</b>, không phải album hiện trên web.
              Xoá ở đây là <b className="text-foreground">xoá file thật</b> - xe hoặc bài viết đang dùng ảnh đó sẽ mất ảnh.
              Muốn sửa album khách nhìn thấy thì vào <b className="text-foreground">Hình ảnh hoạt động</b>.
            </p>
          </div>

          {/* Thao tác hàng loạt */}
          {selected.size > 0 && (
            <div className="border-border bg-primary/5 flex shrink-0 items-center gap-3 border-b px-3 py-2 text-sm">
              <span className="text-primary font-medium">Đã chọn {selected.size} ảnh</span>
              <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:underline">Bỏ chọn</button>
              <Button
                variant="destructive"
                size="sm"
                className="ml-auto"
                onClick={() => setBulkDelete(shown.filter((f) => selected.has(key(f))))}
              >
                <Trash2 className="size-4" /> Xoá đã chọn
              </Button>
            </div>
          )}

          {files === null ? (
            <div className="grid flex-1 grid-cols-4 gap-2 p-3 sm:grid-cols-6 md:grid-cols-8">
              {Array.from({ length: 24 }).map((_, i) => <Skeleton key={i} className="aspect-square w-full" />)}
            </div>
          ) : error ? (
            <EmptyState full title="Không đọc được thư viện" description="Hãy chạy supabase/migrate-content.sql để tạo kho ảnh trước." />
          ) : rows.length === 0 ? (
            <EmptyState
              full
              icon={Images}
              title={files.length === 0 ? 'Kho ảnh đang trống' : 'Không có ảnh khớp bộ lọc'}
              description={files.length === 0
                ? 'Ảnh tải lên ở bài viết, kho xe và trang hoạt động đều tự vào đây.'
                : 'Thử đổi từ khoá hoặc chọn nguồn khác.'}
              action={files.length === 0
                ? <Button variant="brand" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Tải ảnh lên</Button>
                : <Button variant="outline" onClick={() => { setSearch(''); setSource('all') }}><X className="size-4" /> Xoá bộ lọc</Button>}
            />
          ) : view === 'list' ? (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-border text-muted-foreground sticky top-0 z-10 border-b bg-slate-50 text-left text-xs uppercase shadow-[0_1px_0_0_hsl(var(--border))] [&_th]:bg-slate-50 dark:[&_th]:bg-secondary">
                  <tr>
                    <th className="w-10 p-3">
                      <button onClick={toggleAll} title="Chọn cả trang" className="text-muted-foreground hover:text-foreground">
                        <Check className="size-4" />
                      </button>
                    </th>
                    {['Ảnh', 'Tên file', 'Nguồn', 'Dung lượng', 'Ngày tải', 'Thao tác'].map((h) => (
                      <th key={h} className="p-3 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-border divide-y">
                  {rows.map((f, i) => {
                    const checked = selected.has(key(f))
                    return (
                      <tr key={key(f)} className={cn('hover:bg-accent/40', checked && 'bg-primary/5')}>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => toggleOne(f)}
                            title={checked ? 'Bỏ chọn' : 'Chọn ảnh'}
                            className={cn('grid size-5 place-items-center rounded border-2 transition',
                              checked ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-input text-transparent hover:border-emerald-400')}
                          >
                            <Check className="size-3" />
                          </button>
                        </td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setPreviewIdx(i)}
                            className="bg-muted block size-12 overflow-hidden rounded-md"
                            title="Xem ảnh lớn"
                          >
                            <img src={f.url} alt={f.name} loading="lazy" className="size-full object-cover" />
                          </button>
                        </td>
                        <td className="max-w-[280px] p-3">
                          <p className="truncate font-medium" title={f.name}>{f.name}</p>
                        </td>
                        <td className="text-muted-foreground p-3">{sourceOf(f)}</td>
                        <td className="text-muted-foreground p-3 tabular-nums">{fmtSize(f.size)}</td>
                        <td className="text-muted-foreground p-3">{fmtDate(f.createdAt)}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void copy(f.url)}
                              title="Sao chép liên kết"
                              className="border-border text-muted-foreground hover:bg-accent grid size-8 place-items-center rounded-lg border"
                            >
                              <Copy className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoving(f)}
                              title="Xoá ảnh"
                              className="border-border text-destructive hover:bg-destructive/10 grid size-8 place-items-center rounded-lg border"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-auto p-3">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                {rows.map((f, i) => {
                  const checked = selected.has(key(f))
                  return (
                    <div
                      key={key(f)}
                      className={cn(
                        'border-border group relative overflow-hidden rounded-lg border transition',
                        checked && 'border-emerald-500 ring-2 ring-emerald-500/40',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewIdx(i)}
                        className="bg-muted block aspect-square w-full overflow-hidden"
                        title={`${f.name} - bấm để xem lớn`}
                      >
                        <img src={f.url} alt={f.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
                      </button>

                      <div className="px-1.5 pb-1 pt-1">
                        <p className="truncate text-[10px] font-medium" title={f.name}>{f.name}</p>
                        <p className="text-muted-foreground truncate text-[10px]">{sourceOf(f)} · {fmtSize(f.size)}</p>
                      </div>

                      {/* Ô tích chọn */}
                      <button
                        type="button"
                        onClick={() => toggleOne(f)}
                        title={checked ? 'Bỏ chọn' : 'Chọn ảnh'}
                        className={cn(
                          'absolute left-1 top-1 grid size-5 place-items-center rounded border-2 transition',
                          checked
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-white/80 bg-black/30 text-transparent opacity-0 group-hover:opacity-100',
                        )}
                      >
                        <Check className="size-3" />
                      </button>

                      <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => void copy(f.url)}
                          title="Sao chép liên kết"
                          className="grid size-6 place-items-center rounded bg-black/55 text-white hover:bg-black/75"
                        >
                          <Copy className="size-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoving(f)}
                          title="Xoá ảnh"
                          className="grid size-6 place-items-center rounded bg-black/55 text-white hover:bg-rose-600"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Phân trang */}
          {files !== null && shown.length > 0 && (
            <div className="border-border flex shrink-0 flex-wrap items-center justify-between gap-2 border-t p-3">
              <div className="flex items-center gap-3">
                <button onClick={toggleAll} className="text-muted-foreground hover:text-foreground text-sm">
                  {allChecked ? 'Bỏ chọn trang này' : 'Chọn cả trang'}
                </button>
                <span className="text-muted-foreground text-sm">
                  Ảnh {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, shown.length)} trong {shown.length}
                </span>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="text-muted-foreground px-2 text-sm tabular-nums">{page} / {totalPages}</span>
                  <Button variant="outline" size="icon" className="size-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Xem ảnh lớn — bấm mũi tên hoặc phím ←/→ để qua ảnh khác */}
      {previewIdx != null && rows[previewIdx] && (() => {
        const cur = rows[previewIdx]!
        const go = (d: -1 | 1) => setPreviewIdx((i) => (i == null ? i : Math.min(Math.max(i + d, 0), rows.length - 1)))
        return (
          <div
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
            onClick={() => setPreviewIdx(null)}
            role="dialog"
            aria-label={cur.name}
          >
            <button
              type="button"
              onClick={() => setPreviewIdx(null)}
              aria-label="Đóng"
              className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="size-5" />
            </button>

            {/* Vị trí ảnh trong danh sách */}
            <span className="absolute left-4 top-5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
              {previewIdx + 1} / {rows.length}
            </span>

            {previewIdx > 0 && (
              <button
                type="button"
                aria-label="Ảnh trước"
                onClick={(e) => { e.stopPropagation(); go(-1) }}
                className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/30 sm:left-6"
              >
                <ChevronLeft className="size-6" />
              </button>
            )}
            {previewIdx < rows.length - 1 && (
              <button
                type="button"
                aria-label="Ảnh kế tiếp"
                onClick={(e) => { e.stopPropagation(); go(1) }}
                className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/30 sm:right-6"
              >
                <ChevronRight className="size-6" />
              </button>
            )}

            <img
              src={cur.url}
              alt={cur.name}
              className="max-h-[78vh] max-w-[86vw] rounded-xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />

            <div className="mt-4 text-center text-sm text-white/90" onClick={(e) => e.stopPropagation()}>
              <p className="font-medium">{cur.name}</p>
              <p className="mt-1 text-xs text-white/60">
                {sourceOf(cur)} · {fmtSize(cur.size)}{cur.createdAt ? ` · ${fmtDate(cur.createdAt)}` : ''}
              </p>
              {/* Nút sáng màu — nút viền mặc định chữ tối, đặt trên nền đen sẽ mất hút */}
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void copy(cur.url)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-white/25"
                >
                  <Copy className="size-4" /> Sao chép liên kết
                </button>
                <button
                  type="button"
                  onClick={() => { setRemoving(cur); setPreviewIdx(null) }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-rose-600"
                >
                  <Trash2 className="size-4" /> Xoá ảnh
                </button>
              </div>
              <p className="mt-2 text-[11px] text-white/40">Dùng phím ← → để xem ảnh khác · Esc để đóng</p>
            </div>
          </div>
        )
      })()}

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá ảnh khỏi kho?"
        description={
          <>
            Xoá <b>{removing?.name}</b> khỏi máy chủ. Mọi xe hoặc bài viết đang dùng ảnh này
            sẽ <b>mất ảnh</b>. Hành động này không thể hoàn tác.
          </>
        }
        onConfirm={async () => {
          if (!removing) return
          try {
            await deleteMediaFile(removing.bucket, removing.path)
            toast.success('Đã xoá ảnh khỏi kho')
            setRemoving(null)
            load()
          } catch (e) {
            toast.error((e as { message?: string }).message ?? 'Xoá thất bại')
          }
        }}
      />

      <ConfirmDialog
        open={!!bulkDelete}
        onOpenChange={(o) => !o && setBulkDelete(null)}
        title={`Xoá ${bulkDelete?.length ?? 0} ảnh đã chọn?`}
        description="Các file này bị xoá khỏi máy chủ. Xe hoặc bài viết đang dùng chúng sẽ mất ảnh. Không thể hoàn tác."
        onConfirm={async () => {
          const items = bulkDelete ?? []
          try {
            await Promise.all(items.map((f) => deleteMediaFile(f.bucket, f.path)))
            toast.success(`Đã xoá ${items.length} ảnh`)
          } catch (e) {
            toast.error((e as { message?: string }).message ?? 'Xoá thất bại')
          } finally {
            setBulkDelete(null)
            setSelected(new Set())
            load()
          }
        }}
      />
    </div>
  )
}
