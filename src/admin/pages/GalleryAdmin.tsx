import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown, Check, ChevronLeft, ChevronRight, ExternalLink, Images, Info, Loader2, Pencil,
  Search, Trash2, Upload, X,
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
import { MediaPickerDialog } from '@/admin/components/media-picker'
import {
  addGalleryImages, deleteGalleryImage, fetchGallery, uploadMedia, type GalleryImage,
} from '@/features/content/api'
import { normalizeVN } from '@/lib/format'
import { cn } from '@/lib/utils'

/** 6 cột × 4 hàng cho mỗi trang. */
const PAGE_SIZE = 24

const SORTS = [
  { value: 'newest', label: 'Mới thêm trước' },
  { value: 'oldest', label: 'Cũ nhất trước' },
  { value: 'taken', label: 'Ngày chụp mới nhất' },
  { value: 'caption', label: 'Chú thích A → Z' },
]

const fmtDate = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function GalleryAdmin() {
  const navigate = useNavigate()
  const [list, setList] = useState<GalleryImage[] | null>(null)
  const [error, setError] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [removing, setRemoving] = useState<GalleryImage | null>(null)
  const [bulkDelete, setBulkDelete] = useState<string[] | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pickerOpen, setPickerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const fileRef = useRef<HTMLInputElement>(null)

  const load = () => {
    setError(false)
    fetchGallery().then(setList).catch(() => { setList([]); setError(true) })
  }
  useEffect(load, [])
  useEffect(() => { setPage(1) }, [search, sort])

  /* ---------- Tải ảnh ---------- */
  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    setUploading(files.length)
    const urls: string[] = []
    try {
      for (const file of files) {
        if (file.size > 8_000_000) { toast.error(`Ảnh "${file.name}" quá lớn (tối đa 8MB)`); continue }
        urls.push(await uploadMedia(file, 'gallery'))
        setUploading((n) => n - 1)
      }
      if (urls.length) {
        await addGalleryImages(urls.map((url) => ({ url })))
        toast.success(`Đã thêm ${urls.length} ảnh`)
        load()
      }
    } catch (err) {
      toast.error('Tải ảnh thất bại: ' + ((err as { message?: string }).message ?? ''))
    } finally {
      setUploading(0)
    }
  }

  /** Thêm ảnh đã có sẵn trong kho, bỏ qua ảnh đã nằm trong danh sách này. */
  const addFromLibrary = async (urls: string[]) => {
    const have = new Set((list ?? []).map((i) => i.url))
    const fresh = urls.filter((u) => !have.has(u))
    if (!fresh.length) { toast.info('Các ảnh này đã có trong danh sách'); return }
    try {
      await addGalleryImages(fresh.map((url) => ({ url })))
      toast.success(`Đã thêm ${fresh.length} ảnh từ kho`)
      load()
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Thêm ảnh thất bại')
    }
  }

  /* ---------- Lọc + sắp xếp + phân trang ---------- */
  const shown = useMemo(() => {
    const q = normalizeVN(search)
    const arr = (list ?? []).filter((i) => !q || normalizeVN(i.caption).includes(q))
    const sorted = [...arr]
    if (sort === 'oldest') sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    else if (sort === 'taken') sorted.sort((a, b) => (b.takenAt ?? '').localeCompare(a.takenAt ?? ''))
    else if (sort === 'caption') sorted.sort((a, b) => a.caption.localeCompare(b.caption, 'vi'))
    else sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return sorted
  }, [list, search, sort])

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const rows = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const allChecked = rows.length > 0 && rows.every((i) => selected.has(i.id))
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s)
    if (allChecked) rows.forEach((i) => n.delete(i.id))
    else rows.forEach((i) => n.add(i.id))
    return n
  })
  const toggleOne = (id: string) => setSelected((s) => {
    const n = new Set(s)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })

  const noCaption = (list ?? []).filter((i) => !i.caption.trim()).length

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Nội dung' }, { label: 'Hình ảnh hoạt động' }]}
        subtitle="Ảnh giao xe, bàn giao xe và hoạt động của Bình An Car - hiển thị ở trang /thu-vien-anh."
        actions={
          <Button variant="outline" size="sm" asChild>
            <a href="/thu-vien-anh" target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Xem trên web</a>
          </Button>
        }
      />

      <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        {/* ══════════ Trái: thêm ảnh + giải thích ══════════ */}
        <div className="min-w-0 space-y-3 lg:max-h-full lg:overflow-y-auto lg:pr-0.5">
          <Card className="overflow-hidden">
            <div className="border-border bg-secondary/30 flex items-center gap-2.5 border-b px-4 py-3">
              <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-lg">
                <Upload className="size-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold">Thêm ảnh hoạt động</h2>
                <p className="text-muted-foreground text-[11px]">Tải mới hoặc lấy lại ảnh có sẵn</p>
              </div>
            </div>
            <CardContent className="space-y-2.5 p-4">
              <button
                type="button"
                disabled={uploading > 0}
                onClick={() => fileRef.current?.click()}
                className={cn(
                  'border-border text-muted-foreground hover:border-primary/60 hover:bg-primary/5 hover:text-primary',
                  'flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed py-6 transition-colors',
                  uploading > 0 && 'pointer-events-none opacity-60',
                )}
              >
                {uploading > 0 ? <Loader2 className="size-6 animate-spin" /> : <Upload className="size-6" />}
                <span className="text-sm font-medium">
                  {uploading > 0 ? `Đang tải ${uploading} ảnh…` : 'Tải ảnh từ máy'}
                </span>
                <span className="text-muted-foreground text-xs">Chọn được nhiều ảnh · tối đa 8MB mỗi ảnh</span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />

              <Button variant="outline" size="sm" className="w-full" onClick={() => setPickerOpen(true)}>
                <Images className="size-4" /> Chọn từ thư viện Media
              </Button>
            </CardContent>
          </Card>

          {/* Ghi chú phân biệt hai kho ảnh - hay bị nhầm nhất */}
          <div className="border-border bg-secondary/30 text-muted-foreground rounded-xl border p-3 text-xs leading-relaxed">
            <p className="text-foreground mb-1.5 flex items-center gap-1.5 font-semibold">
              <Info className="size-3.5 shrink-0" /> Mục này dùng để làm gì?
            </p>
            <p>
              Đây là <b className="text-foreground">album hoạt động hiện trên website</b> tại trang
              {' '}<i>Thư viện ảnh</i>: ảnh giao xe, bàn giao xe, sự kiện của công ty. Khách vào web sẽ thấy
              những ảnh này kèm chú thích.
            </p>
            <p className="mt-2">
              Khác với <b className="text-foreground">Thư viện Media</b> - đó là kho chứa mọi file ảnh đã tải
              lên (ảnh xe, ảnh bài viết…), chỉ dùng nội bộ và không hiện ra web.
            </p>
            <p className="mt-2">
              Nên đặt <b className="text-foreground">chú thích</b> cho từng ảnh: chú thích hiện dưới ảnh trên
              website và giúp tìm lại ảnh nhanh hơn.
            </p>
          </div>
        </div>

        {/* ══════════ Phải: danh sách ảnh ══════════ */}
        <Card className="flex min-h-0 flex-col lg:max-h-full">
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            {/* Thanh công cụ */}
            <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
              <span className="bg-primary/10 text-primary inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold">
                <Images className="size-4" /> {list?.length ?? 0} ảnh
              </span>
              {noCaption > 0 && (
                <span className="bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300 shrink-0 rounded-full px-2.5 py-1 text-xs font-medium">
                  {noCaption} ảnh chưa có chú thích
                </span>
              )}
              <div className="relative w-full sm:ml-auto sm:w-56">
                <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo chú thích…" className="pl-8 pr-8" />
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

            {/* Thanh thao tác hàng loạt */}
            {selected.size > 0 && (
              <div className="border-border bg-primary/5 flex shrink-0 items-center gap-3 border-b px-3 py-2 text-sm">
                <span className="text-primary font-medium">Đã chọn {selected.size} ảnh</span>
                <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:underline">Bỏ chọn</button>
                <Button variant="destructive" size="sm" className="ml-auto" onClick={() => setBulkDelete([...selected])}>
                  <Trash2 className="size-4" /> Xoá đã chọn
                </Button>
              </div>
            )}

            {list === null ? (
              <div className="grid flex-1 grid-cols-2 gap-3 p-4 sm:grid-cols-4 xl:grid-cols-6">
                {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="aspect-[4/3] w-full" />)}
              </div>
            ) : error ? (
              <EmptyState full title="Không tải được danh sách" description="Hãy chạy supabase/migrate-content.sql trong SQL Editor trước." />
            ) : rows.length === 0 ? (
              <EmptyState
                full
                icon={Images}
                title={search.trim() ? 'Không có ảnh khớp chú thích' : 'Chưa có ảnh hoạt động nào'}
                description={search.trim()
                  ? 'Thử từ khoá khác hoặc xoá ô tìm.'
                  : 'Tải lên ảnh giao xe cho khách hoặc hình ảnh hoạt động của công ty.'}
                action={search.trim()
                  ? <Button variant="outline" onClick={() => setSearch('')}><X className="size-4" /> Xoá tìm kiếm</Button>
                  : <Button variant="brand" onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Tải ảnh lên</Button>}
              />
            ) : (
              <div className="min-h-0 flex-1 overflow-auto p-3">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
                  {rows.map((img) => {
                    const checked = selected.has(img.id)
                    return (
                      <figure
                        key={img.id}
                        className={cn(
                          'border-border group relative overflow-hidden rounded-lg border transition',
                          checked && 'border-emerald-500 ring-2 ring-emerald-500/40',
                        )}
                      >
                        <div className="bg-muted aspect-[4/3]">
                          <img src={img.url} alt={img.caption} className="h-full w-full object-cover" loading="lazy" />
                        </div>
                        <figcaption className="px-2 py-1.5">
                          <p className={cn('truncate text-xs font-medium', !img.caption && 'text-muted-foreground italic')}>
                            {img.caption || 'Chưa có chú thích'}
                          </p>
                          <p className="text-muted-foreground text-[10px]">{fmtDate(img.takenAt) || fmtDate(img.createdAt)}</p>
                        </figcaption>

                        {/* Ô tích chọn - luôn hiện khi đã chọn, còn lại hiện khi rê chuột */}
                        <button
                          type="button"
                          onClick={() => toggleOne(img.id)}
                          title={checked ? 'Bỏ chọn' : 'Chọn ảnh'}
                          className={cn(
                            'absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-md border-2 transition',
                            checked
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-white/80 bg-black/30 text-transparent opacity-0 group-hover:opacity-100',
                          )}
                        >
                          <Check className="size-3.5" />
                        </button>

                        <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition group-hover:opacity-100">
                          <button
                            type="button"
                            onClick={() => navigate(`/admin/gallery/${img.id}`)}
                            title="Sửa chú thích"
                            className="grid size-7 place-items-center rounded-md bg-black/55 text-white hover:bg-black/75"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemoving(img)}
                            title="Xoá ảnh"
                            className="grid size-7 place-items-center rounded-md bg-black/55 text-white hover:bg-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </figure>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Phân trang */}
            {list !== null && shown.length > 0 && (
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
      </div>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        taken={(list ?? []).map((i) => i.url)}
        onPick={(urls) => void addFromLibrary(urls)}
      />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá ảnh này khỏi trang hoạt động?"
        description="Ảnh sẽ không còn hiển thị trên website. File gốc vẫn nằm trong Thư viện Media."
        onConfirm={async () => {
          if (!removing) return
          try {
            await deleteGalleryImage(removing.id)
            toast.success('Đã xoá ảnh')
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
        description="Các ảnh này sẽ không còn hiển thị trên website. File gốc vẫn nằm trong Thư viện Media."
        onConfirm={async () => {
          const ids = bulkDelete ?? []
          try {
            await Promise.all(ids.map((id) => deleteGalleryImage(id)))
            toast.success(`Đã xoá ${ids.length} ảnh`)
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
