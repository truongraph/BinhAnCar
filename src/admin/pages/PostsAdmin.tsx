import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown, ChevronLeft, ChevronRight, Eye, EyeOff, FileText, MoreHorizontal, Pencil, Plus,
  Search, SlidersHorizontal, Trash2, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader, pageNumbers } from '@/components/common/page-header'
import { ImageHoverPreview } from '@/admin/components/image-hover-preview'
import {
  deletePost, fetchPostsAdmin, setPostPublished, type Post, type PostType,
} from '@/features/content/api'
import { normalizeVN } from '@/lib/format'
import { cn } from '@/lib/utils'

const META: Record<PostType, { title: string; crumb: string; subtitle: string; noun: string; newLabel: string; path: string; listPath: string }> = {
  service: {
    title: 'Dịch vụ',
    crumb: 'Bài dịch vụ',
    subtitle: 'Các bài giới thiệu dịch vụ hiển thị ở trang /dich-vu.',
    noun: 'bài dịch vụ',
    newLabel: 'Viết bài dịch vụ',
    path: '/dich-vu',
    listPath: '/admin/services',
  },
  news: {
    title: 'Tin tức',
    crumb: 'Bài tin tức',
    subtitle: 'Bài viết hiển thị ở trang /tin-tuc.',
    noun: 'bài viết',
    newLabel: 'Viết bài mới',
    path: '/tin-tuc',
    listPath: '/admin/news',
  },
  page: {
    title: 'Trang',
    crumb: 'Trang phụ',
    subtitle: 'Các trang nội dung tự tạo (Chính sách, Tuyển dụng…), hiển thị tại /<đường-dẫn>.',
    noun: 'trang',
    newLabel: 'Tạo trang mới',
    path: '',
    listPath: '/admin/pages',
  },
}

const TABS = [
  { k: 'all', label: 'Tất cả' },
  { k: 'published', label: 'Đã đăng' },
  { k: 'draft', label: 'Bản nháp' },
] as const

const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'updated', label: 'Vừa sửa gần đây' },
  { value: 'title', label: 'Tiêu đề A → Z' },
]

const fmtDate = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function PostsAdmin({ type }: { type: PostType }) {
  const meta = META[type]
  const navigate = useNavigate()
  const [list, setList] = useState<Post[] | null>(null)
  const [error, setError] = useState(false)
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [removing, setRemoving] = useState<Post | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkDelete, setBulkDelete] = useState<string[] | null>(null)

  const load = () => {
    setError(false)
    fetchPostsAdmin(type).then(setList).catch(() => { setList([]); setError(true) })
  }
  useEffect(() => { setList(null); setPage(1); setSelected(new Set()); load() }, [type])

  /* ---------- Lọc: tính base trước để đếm số bài cho từng tab ---------- */
  const base = useMemo(() => {
    const q = normalizeVN(search)
    return (list ?? []).filter((p) => !q || normalizeVN(`${p.title} ${p.excerpt} ${p.slug}`).includes(q))
  }, [list, search])

  const counts = useMemo(() => ({
    all: base.length,
    published: base.filter((p) => p.published).length,
    draft: base.filter((p) => !p.published).length,
  }), [base])

  const filtered = useMemo(() => {
    const byTab = base.filter((p) => {
      if (tab === 'published') return p.published
      if (tab === 'draft') return !p.published
      return true
    })
    const day = (p: Post) => p.publishedAt ?? p.createdAt
    const sorted = [...byTab]
    if (sort === 'oldest') sorted.sort((a, b) => day(a).localeCompare(day(b)))
    else if (sort === 'updated') sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    else if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title, 'vi'))
    else sorted.sort((a, b) => day(b).localeCompare(day(a)))
    return sorted
  }, [base, tab, sort])

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)

  const allChecked = rows.length > 0 && rows.every((p) => selected.has(p.id))
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s)
    if (allChecked) rows.forEach((p) => n.delete(p.id))
    else rows.forEach((p) => n.add(p.id))
    return n
  })
  const toggleOne = (id: string) => setSelected((s) => {
    const n = new Set(s)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })

  const togglePublish = async (p: Post) => {
    try {
      await setPostPublished(p.id, !p.published)
      toast.success(p.published ? 'Đã chuyển về bản nháp' : 'Đã đăng bài lên website')
      load()
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Không đổi được trạng thái')
    }
  }

  /** Đăng / gỡ hàng loạt các bài đang chọn. */
  const bulkPublish = async (published: boolean) => {
    const ids = [...selected]
    try {
      await Promise.all(ids.map((id) => setPostPublished(id, published)))
      toast.success(published ? `Đã đăng ${ids.length} bài` : `Đã chuyển ${ids.length} bài về nháp`)
      setSelected(new Set())
      load()
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Thao tác thất bại')
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: meta.title }, { label: meta.crumb }]}
        subtitle={meta.subtitle}
        actions={
          <Button variant="brand" size="sm" onClick={() => navigate(`${meta.listPath}/new`)}>
            <Plus className="h-4 w-4" /> {meta.newLabel}
          </Button>
        }
      />

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Tabs - kèm số bài khớp từ khoá đang tìm */}
          <div className="border-border no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b px-2">
            {TABS.map((t) => {
              const on = tab === t.k
              return (
                <button
                  key={t.k}
                  onClick={() => { setTab(t.k); setPage(1) }}
                  className={cn(
                    'relative flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition-colors',
                    on ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.label}
                  <span className={cn(
                    'grid h-5 min-w-[1.375rem] place-items-center rounded-full px-1.5 text-[11px] font-bold leading-none',
                    on ? 'bg-primary/10 text-primary' : 'bg-secondary text-muted-foreground',
                  )}>
                    {counts[t.k]}
                  </span>
                  {on && <span className="bg-primary absolute inset-x-3 -bottom-px h-0.5 rounded-full" />}
                </button>
              )
            })}
          </div>

          {/* Thanh tìm + sắp xếp */}
          <div className="border-border shrink-0 space-y-2 border-b p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:min-w-[240px] sm:flex-1">
                <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
                <Input
                  placeholder="Tìm theo tiêu đề, mô tả ngắn, đường dẫn…"
                  className="pl-9 pr-9"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => { setSearch(''); setPage(1) }}
                    aria-label="Xoá từ khoá"
                    className="text-muted-foreground hover:text-foreground absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded"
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

            {search.trim() && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground text-xs">Đang lọc:</span>
                <button
                  type="button"
                  onClick={() => { setSearch(''); setPage(1) }}
                  className="bg-primary/10 text-primary hover:bg-primary/20 inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1.5 text-xs font-medium transition-colors"
                >
                  “{search.trim()}” <X className="size-3" />
                </button>
                <span className="text-muted-foreground ml-1 inline-flex items-center gap-1 text-xs">
                  <SlidersHorizontal className="size-3" /> {total} kết quả
                </span>
              </div>
            )}
          </div>

          {list === null ? (
            <div className="flex-1 space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
          ) : error ? (
            <EmptyState
              full
              title="Không tải được danh sách"
              description={type === 'page'
                ? 'Hãy chạy supabase/migrate-pages.sql trong SQL Editor trước.'
                : 'Hãy chạy supabase/migrate-content.sql trong SQL Editor trước.'}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              full
              icon={FileText}
              title={search.trim() ? 'Không có kết quả khớp' : `Chưa có ${meta.noun} nào`}
              description={search.trim() ? 'Thử từ khoá khác hoặc xoá bộ lọc.' : `Bấm “${meta.newLabel}” để tạo mục đầu tiên.`}
              action={search.trim()
                ? <Button variant="outline" onClick={() => setSearch('')}><X className="h-4 w-4" /> Xoá bộ lọc</Button>
                : <Button variant="brand" onClick={() => navigate(`${meta.listPath}/new`)}><Plus className="h-4 w-4" /> {meta.newLabel}</Button>}
            />
          ) : (
            <>
              {selected.size > 0 && (
                <div className="border-border bg-primary/5 flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2 text-sm">
                  <span className="text-primary font-medium">Đã chọn {selected.size} mục</span>
                  <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:underline">Bỏ chọn</button>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => void bulkPublish(true)}>
                      <Eye className="h-4 w-4" /> Đăng
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => void bulkPublish(false)}>
                      <EyeOff className="h-4 w-4" /> Chuyển nháp
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => setBulkDelete([...selected])}>
                      <Trash2 className="h-4 w-4" /> Xoá
                    </Button>
                  </div>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-[680px] table-fixed text-sm">
                  {/* Bề rộng cố định: cột bài viết vừa đủ, ba cột còn lại luôn thấy rõ */}
                  <colgroup>
                    <col className="w-10" />
                    <col />
                    <col className="w-[130px]" />
                    <col className="w-[140px]" />
                    <col className="w-[110px]" />
                  </colgroup>
                  <thead className="border-border text-muted-foreground sticky top-0 z-10 border-b bg-slate-50 text-left text-xs uppercase shadow-[0_1px_0_0_hsl(var(--border))] [&_th]:bg-slate-50 dark:[&_th]:bg-secondary">
                    <tr>
                      <th className="p-3"><Checkbox checked={allChecked} onCheckedChange={toggleAll} aria-label="Chọn tất cả" /></th>
                      {['Bài viết', 'Ngày đăng', 'Trạng thái', 'Thao tác'].map((h) => (
                        <th key={h} className="whitespace-nowrap p-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {rows.map((p) => {
                      const checked = selected.has(p.id)
                      return (
                        <tr
                          key={p.id}
                          className={cn('hover:bg-accent/40 cursor-pointer', checked && 'bg-primary/5')}
                          onClick={() => navigate(`${meta.listPath}/${p.id}`)}
                        >
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <Checkbox checked={checked} onCheckedChange={() => toggleOne(p.id)} aria-label={`Chọn ${p.title}`} />
                          </td>
                          <td className="p-3">
                            <div className="flex max-w-[34rem] items-center gap-2.5">
                              <ImageHoverPreview src={p.coverUrl} alt={p.title || 'Bài viết'} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{p.title || '(Chưa có tiêu đề)'}</p>
                                {/* Dòng phụ: trích mô tả ngắn, cắt bớt nếu dài */}
                                <p className="text-muted-foreground truncate text-xs" title={p.excerpt || undefined}>
                                  {p.excerpt || '-'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="text-muted-foreground whitespace-nowrap p-3">{fmtDate(p.publishedAt ?? p.createdAt)}</td>
                          <td className="p-3">
                            {p.published ? (
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" /> Đã đăng
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" /> Bản nháp
                              </span>
                            )}
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => navigate(`${meta.listPath}/${p.id}`)}
                                title="Sửa bài"
                                className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                  <DropdownMenuItem onClick={() => navigate(`${meta.listPath}/${p.id}`)}><Pencil className="h-4 w-4" /> Sửa bài</DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => void togglePublish(p)}>
                                    {p.published ? <><EyeOff className="h-4 w-4" /> Chuyển về nháp</> : <><Eye className="h-4 w-4" /> Đăng lên website</>}
                                  </DropdownMenuItem>
                                  {p.published && (
                                    <DropdownMenuItem asChild>
                                      <a href={`${meta.path}/${p.slug}`} target="_blank" rel="noreferrer"><Eye className="h-4 w-4" /> Xem trên web</a>
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => setRemoving(p)} className="text-rose-600">
                                    <Trash2 className="h-4 w-4" /> Xoá bài
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {list !== null && total > 0 && (
            <div className="border-border flex shrink-0 flex-col items-center justify-between gap-3 border-t p-3 sm:flex-row">
              <p className="text-muted-foreground text-sm">
                Hiển thị {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trong {total} kết quả
              </p>
              <div className="flex items-center gap-3">
                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1) }}>
                  <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>{[10, 20, 50].map((n) => <SelectItem key={n} value={String(n)}>{n} / trang</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {pageNumbers(page, totalPages).map((n, i) => n === '…'
                    ? <span key={`e${i}`} className="text-muted-foreground px-1">…</span>
                    : (
                      <button
                        key={n}
                        onClick={() => setPage(n)}
                        className={cn(
                          'grid h-8 min-w-8 place-items-center rounded-lg border px-2 text-sm',
                          n === page ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá bài viết này?"
        description={<>Xoá <b>{removing?.title}</b>. Hành động này không thể hoàn tác.</>}
        onConfirm={async () => {
          if (!removing) return
          try {
            await deletePost(removing.id)
            toast.success('Đã xoá bài viết')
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
        title={`Xoá ${bulkDelete?.length ?? 0} mục đã chọn?`}
        description="Toàn bộ mục đã chọn sẽ bị xoá khỏi hệ thống. Hành động này không thể hoàn tác."
        onConfirm={async () => {
          const ids = bulkDelete ?? []
          try {
            await Promise.all(ids.map((id) => deletePost(id)))
            toast.success(`Đã xoá ${ids.length} mục`)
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
