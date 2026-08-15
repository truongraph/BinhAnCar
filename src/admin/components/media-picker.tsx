import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Images, Loader2, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { fetchMediaFiles, type MediaFile } from '@/features/content/api'
import { cn } from '@/lib/utils'

/** Ảnh nhỏ, 8 cột × 5 hàng cho mỗi trang. */
const PAGE_SIZE = 40

/** Nguồn ảnh - suy từ đường dẫn trong Storage (giống trang Thư viện Media). */
const sourceOf = (f: MediaFile) =>
  f.path.startsWith('gallery/') ? 'Ảnh hoạt động'
    : f.path.startsWith('cars/') ? 'Ảnh xe'
      : 'Ảnh bài viết'

/**
 * Hộp chọn ảnh từ kho Storage - dùng lại ảnh đã tải lên thay vì tải trùng.
 * `taken` là các URL đã dùng: hiện mờ và không chọn lại được.
 */
export function MediaPickerDialog({
  open, onOpenChange, onPick, taken = [], multiple = true,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onPick: (urls: string[]) => void
  taken?: string[]
  multiple?: boolean
}) {
  const [files, setFiles] = useState<MediaFile[] | null>(null)
  const [error, setError] = useState(false)
  const [search, setSearch] = useState('')
  const [source, setSource] = useState('all')
  const [sel, setSel] = useState<string[]>([])
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (!open) return
    setSel([]); setSearch(''); setSource('all'); setError(false); setFiles(null); setPage(1)
    fetchMediaFiles().then(setFiles).catch(() => { setFiles([]); setError(true) })
  }, [open])

  // Đổi bộ lọc thì về trang đầu, tránh đứng ở trang trống.
  useEffect(() => { setPage(1) }, [search, source])

  const takenSet = useMemo(() => new Set(taken), [taken])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (files ?? []).filter((f) => {
      if (source !== 'all' && sourceOf(f) !== source) return false
      if (q && !f.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [files, search, source])

  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE))
  const pageItems = shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const toggle = (url: string) => {
    if (takenSet.has(url)) return
    setSel((s) => (s.includes(url) ? s.filter((u) => u !== url) : multiple ? [...s, url] : [url]))
  }

  const confirm = () => {
    if (!sel.length) return
    onPick(sel)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl" allowBackdropClose>
        <DialogHeader className="pr-14">
          <DialogTitle className="flex items-center gap-2 text-base">
            <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-lg">
              <Images className="size-4" />
            </span>
            Chọn ảnh từ thư viện
          </DialogTitle>
          <p className="text-muted-foreground text-xs">Toàn bộ ảnh đã tải lên hệ thống - chọn lại thay vì tải trùng.</p>
        </DialogHeader>

        <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b px-5 py-3">
          <div className="relative w-full sm:min-w-[200px] sm:flex-1">
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên file…" className="pl-9" />
          </div>
          <Select value={source} onValueChange={setSource}>
            <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả nguồn</SelectItem>
              <SelectItem value="Ảnh xe">Ảnh xe</SelectItem>
              <SelectItem value="Ảnh bài viết">Ảnh bài viết</SelectItem>
              <SelectItem value="Ảnh hoạt động">Ảnh hoạt động</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <DialogBody className="p-4">
          {files === null ? (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8">
              {Array.from({ length: 24 }).map((_, i) => <Skeleton key={i} className="aspect-square w-full" />)}
            </div>
          ) : error ? (
            <EmptyState
              title="Không đọc được thư viện"
              description="Hãy chạy supabase/migrate-content.sql để tạo kho ảnh trước."
            />
          ) : shown.length === 0 ? (
            <EmptyState
              icon={Images}
              title={files.length === 0 ? 'Kho ảnh đang trống' : 'Không có ảnh khớp bộ lọc'}
              description={files.length === 0 ? 'Hãy tải ảnh lên trước, ảnh sẽ tự vào kho.' : undefined}
            />
          ) : (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8">
              {pageItems.map((f) => {
                const used = takenSet.has(f.url)
                const on = sel.includes(f.url)
                return (
                  <button
                    key={`${f.bucket}/${f.path}`}
                    type="button"
                    onClick={() => toggle(f.url)}
                    title={used ? `${f.name} - đã dùng cho xe này` : f.name}
                    className={cn(
                      'border-border relative aspect-square overflow-hidden rounded-md border-2 transition',
                      on ? 'border-emerald-500 ring-2 ring-emerald-500/40' : 'hover:border-emerald-400',
                      used && 'cursor-not-allowed opacity-40',
                    )}
                  >
                    <img src={f.url} alt={f.name} loading="lazy" className="size-full object-cover" />
                    {on && (
                      <>
                        <span className="absolute inset-0 bg-emerald-500/25" />
                        <span className="absolute right-0.5 top-0.5 grid size-4 place-items-center rounded-full bg-emerald-500 text-white">
                          <Check className="size-2.5" />
                        </span>
                      </>
                    )}
                    {used && (
                      <span className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-[9px] font-medium text-white">
                        Đã dùng
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </DialogBody>

        {/* Phân trang - kho ảnh lớn thì cuộn mãi không tới nơi */}
        {totalPages > 1 && (
          <div className="border-border flex shrink-0 items-center justify-between gap-2 border-t px-4 py-2">
            <span className="text-muted-foreground text-xs">
              Ảnh {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, shown.length)} trong {shown.length}
            </span>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="size-7" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="size-4" />
              </Button>
              <span className="text-muted-foreground px-1 text-xs tabular-nums">{page} / {totalPages}</span>
              <Button variant="outline" size="icon" className="size-7" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          <span className="text-muted-foreground self-center text-sm">
            {files === null ? <Loader2 className="size-4 animate-spin" /> : `Đã chọn ${sel.length} ảnh`}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>Huỷ</Button>
            <Button
              size="sm"
              onClick={confirm}
              disabled={!sel.length}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Check className="size-4" /> Dùng {sel.length || ''} ảnh
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
