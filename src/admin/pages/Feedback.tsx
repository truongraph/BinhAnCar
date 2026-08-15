import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpDown, Check, ExternalLink, MessageSquare, Phone, Reply, Search, Star, Trash2, X,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import {
  deleteComment, deleteReview, fetchAllComments, fetchAllReviews, replyComment, replyReview,
  setCommentStatus, setReviewStatus, type CarReview, type FeedbackStatus, type PostComment,
} from '@/features/feedback/api'
import { useAuth } from '@/store/auth'
import { normalizeVN } from '@/lib/format'
import { cn } from '@/lib/utils'

type Kind = 'reviews' | 'comments'

const STATUS_TABS: { k: FeedbackStatus | 'all'; label: string }[] = [
  { k: 'pending', label: 'Chờ duyệt' },
  { k: 'approved', label: 'Đã duyệt' },
  { k: 'rejected', label: 'Đã từ chối' },
  { k: 'all', label: 'Tất cả' },
]

const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'rating-desc', label: 'Điểm cao trước' },
  { value: 'rating-asc', label: 'Điểm thấp trước' },
]

const POST_KIND: Record<string, string> = { service: 'Dịch vụ', news: 'Tin tức', page: 'Trang' }

const fmtWhen = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

const carLabel = (r: CarReview) =>
  r.car ? ([r.car.brand, r.car.model].filter(Boolean).join(' ') || r.car.name || 'Xe đã xoá') : 'Xe đã xoá'

/** Dải 5 sao — dùng cả để xem và để chấm điểm. */
function Stars({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(
            size === 'md' ? 'size-5' : 'size-3.5',
            n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30',
          )}
        />
      ))}
    </span>
  )
}

function StatusChip({ status }: { status: FeedbackStatus }) {
  const map = {
    pending: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300', dot: 'bg-amber-500' },
    approved: { label: 'Đã duyệt', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300', dot: 'bg-emerald-500' },
    rejected: { label: 'Từ chối', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300', dot: 'bg-rose-500' },
  }[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', map.cls)}>
      <span className={cn('size-1.5 rounded-full', map.dot)} /> {map.label}
    </span>
  )
}

export function FeedbackAdmin() {
  const email = useAuth((s) => s.email)
  const [kind, setKind] = useState<Kind>('reviews')
  const [status, setStatus] = useState<FeedbackStatus | 'all'>('pending')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [target, setTarget] = useState('all')

  const [reviews, setReviews] = useState<CarReview[] | null>(null)
  const [comments, setComments] = useState<PostComment[] | null>(null)
  const [error, setError] = useState(false)

  const [replyTo, setReplyTo] = useState<CarReview | PostComment | null>(null)
  const [replyText, setReplyText] = useState('')
  const [replying, setReplying] = useState(false)
  const [removing, setRemoving] = useState<{ id: string; kind: Kind; who: string } | null>(null)

  const load = () => {
    setError(false)
    Promise.all([fetchAllReviews(), fetchAllComments()])
      .then(([r, c]) => { setReviews(r); setComments(c) })
      .catch(() => { setReviews([]); setComments([]); setError(true) })
  }
  useEffect(load, [])
  useEffect(() => { setStatus('pending'); setSearch(''); setTarget('all') }, [kind])

  /* ---------- Đếm theo trạng thái ---------- */
  const counts = useMemo(() => {
    const src: { status: FeedbackStatus }[] = kind === 'reviews' ? (reviews ?? []) : (comments ?? [])
    return {
      all: src.length,
      pending: src.filter((x) => x.status === 'pending').length,
      approved: src.filter((x) => x.status === 'approved').length,
      rejected: src.filter((x) => x.status === 'rejected').length,
    }
  }, [kind, reviews, comments])

  const pendingTotal = {
    reviews: (reviews ?? []).filter((r) => r.status === 'pending').length,
    comments: (comments ?? []).filter((c) => c.status === 'pending').length,
  }

  /* ---------- Danh sách xe / bài để lọc ---------- */
  const targets = useMemo(() => {
    if (kind === 'reviews') {
      const m = new Map<string, string>()
      ;(reviews ?? []).forEach((r) => m.set(r.carId, carLabel(r)))
      return [...m].map(([value, label]) => ({ value, label }))
    }
    const m = new Map<string, string>()
    ;(comments ?? []).forEach((c) => m.set(c.postId, c.post?.title || 'Bài đã xoá'))
    return [...m].map(([value, label]) => ({ value, label }))
  }, [kind, reviews, comments])

  /* ---------- Lọc + sắp xếp ---------- */
  const shownReviews = useMemo(() => {
    const q = normalizeVN(search)
    const arr = (reviews ?? []).filter((r) => {
      if (status !== 'all' && r.status !== status) return false
      if (target !== 'all' && r.carId !== target) return false
      if (q && !normalizeVN(`${r.name} ${r.phone} ${r.content} ${carLabel(r)}`).includes(q)) return false
      return true
    })
    const out = [...arr]
    if (sort === 'oldest') out.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    else if (sort === 'rating-desc') out.sort((a, b) => b.rating - a.rating)
    else if (sort === 'rating-asc') out.sort((a, b) => a.rating - b.rating)
    else out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return out
  }, [reviews, status, target, search, sort])

  const shownComments = useMemo(() => {
    const q = normalizeVN(search)
    const arr = (comments ?? []).filter((c) => {
      if (status !== 'all' && c.status !== status) return false
      if (target !== 'all' && c.postId !== target) return false
      if (q && !normalizeVN(`${c.name} ${c.email} ${c.content} ${c.post?.title ?? ''}`).includes(q)) return false
      return true
    })
    const out = [...arr]
    if (sort === 'oldest') out.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    else out.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return out
  }, [comments, status, target, search, sort])

  const loading = reviews === null || comments === null
  const rows: (CarReview | PostComment)[] = kind === 'reviews' ? shownReviews : shownComments

  /* ---------- Thao tác ---------- */
  const changeStatus = async (id: string, next: FeedbackStatus) => {
    try {
      if (kind === 'reviews') await setReviewStatus(id, next)
      else await setCommentStatus(id, next)
      toast.success(next === 'approved' ? 'Đã duyệt và hiển thị trên web' : 'Đã từ chối - không hiện trên web')
      load()
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Không đổi được trạng thái')
    }
  }

  const submitReply = async () => {
    if (!replyTo || !replyText.trim()) return
    setReplying(true)
    try {
      if ('rating' in replyTo) {
        await replyReview(replyTo.id, replyText)
      } else {
        await replyComment({
          postId: replyTo.postId,
          parentId: replyTo.id,
          name: (email ?? 'Quản trị').split('@')[0]!,
          content: replyText,
        })
      }
      toast.success('Đã gửi phản hồi')
      setReplyTo(null); setReplyText('')
      load()
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Gửi phản hồi thất bại')
    } finally {
      setReplying(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Tương tác' }, { label: kind === 'reviews' ? 'Đánh giá xe' : 'Bình luận bài viết' }]}
        subtitle="Khách gửi xong sẽ nằm ở mục Chờ duyệt - duyệt rồi mới hiện trên website."
      />

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Chọn loại: đánh giá xe hay bình luận bài */}
          <div className="border-border no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b px-2">
            {([
              { k: 'reviews' as Kind, label: 'Đánh giá xe', icon: Star, pending: pendingTotal.reviews },
              { k: 'comments' as Kind, label: 'Bình luận bài viết', icon: MessageSquare, pending: pendingTotal.comments },
            ]).map((t) => {
              const on = kind === t.k
              return (
                <button
                  key={t.k}
                  onClick={() => setKind(t.k)}
                  className={cn(
                    'relative flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition-colors',
                    on ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <t.icon className="size-4" /> {t.label}
                  {t.pending > 0 && (
                    <span className="grid h-5 min-w-[1.375rem] place-items-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold leading-none text-white">
                      {t.pending}
                    </span>
                  )}
                  {on && <span className="bg-primary absolute inset-x-3 -bottom-px h-0.5 rounded-full" />}
                </button>
              )
            })}
          </div>

          {/* Bộ lọc */}
          <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
            <div className="border-input flex shrink-0 items-center rounded-md border p-0.5">
              {STATUS_TABS.map((t) => (
                <button
                  key={t.k}
                  onClick={() => setStatus(t.k)}
                  className={cn(
                    'flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors',
                    status === t.k ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent',
                  )}
                >
                  {t.label}
                  <span className={cn('text-[10px] font-bold', status === t.k ? 'opacity-80' : 'opacity-60')}>
                    {counts[t.k]}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-full sm:ml-auto sm:w-56">
              <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={kind === 'reviews' ? 'Tìm theo tên, SĐT, nội dung…' : 'Tìm theo tên, nội dung…'}
                className="pl-8 pr-8"
              />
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

            <Select value={target} onValueChange={setTarget}>
              <SelectTrigger className={cn('w-full sm:w-52', target !== 'all' && 'border-primary text-primary font-medium')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{kind === 'reviews' ? 'Tất cả xe' : 'Tất cả bài viết'}</SelectItem>
                {targets.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>

            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-full sm:w-40">
                <span className="flex min-w-0 items-center gap-1.5">
                  <ArrowUpDown className="text-muted-foreground size-3.5 shrink-0" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                {SORTS.filter((o) => kind === 'reviews' || !o.value.startsWith('rating'))
                  .map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Danh sách */}
          {loading ? (
            <div className="flex-1 space-y-2 p-4">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
            </div>
          ) : error ? (
            <EmptyState
              full
              title="Không tải được dữ liệu"
              description="Hãy chạy supabase/migrate-feedback.sql trong SQL Editor trước."
            />
          ) : rows.length === 0 ? (
            <EmptyState
              full
              icon={kind === 'reviews' ? Star : MessageSquare}
              title={status === 'pending' ? 'Không có mục nào chờ duyệt' : 'Không có mục nào khớp bộ lọc'}
              description={status === 'pending'
                ? 'Mọi đánh giá và bình luận đã được xử lý xong.'
                : 'Thử đổi trạng thái hoặc xoá bớt bộ lọc.'}
            />
          ) : (
            <div className="min-h-0 flex-1 space-y-2.5 overflow-auto p-3">
              {rows.map((item) => {
                const isReview = 'rating' in item
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'border-border bg-card rounded-xl border p-3.5 transition-colors',
                      item.status === 'pending' && 'border-amber-300/70 bg-amber-50/40 dark:bg-amber-500/5',
                    )}
                  >
                    <div className="flex flex-wrap items-start gap-3">
                      <span className="bg-primary/10 text-primary grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold">
                        {item.name.trim().slice(0, 1).toUpperCase() || '?'}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold">{item.name || 'Khách'}</span>
                          {isReview && <Stars value={(item as CarReview).rating} />}
                          {!isReview && (item as PostComment).isAdmin && (
                            <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[10px] font-bold">Quản trị</span>
                          )}
                          <StatusChip status={item.status} />
                          <span className="text-muted-foreground ml-auto text-xs">{fmtWhen(item.createdAt)}</span>
                        </div>

                        {/* Gửi cho xe nào / bài nào */}
                        <p className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          {isReview ? (
                            <>
                              <span className="text-foreground font-medium">{carLabel(item as CarReview)}</span>
                              {(item as CarReview).car?.plate && <span>· {(item as CarReview).car!.plate}</span>}
                              {(item as CarReview).phone && (
                                <span className="inline-flex items-center gap-1">
                                  · <Phone className="size-3" /> {(item as CarReview).phone}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span className="bg-secondary rounded px-1.5 py-0.5 text-[10px] font-medium">
                                {POST_KIND[(item as PostComment).post?.type ?? ''] ?? 'Bài'}
                              </span>
                              <span className="text-foreground font-medium">{(item as PostComment).post?.title || 'Bài đã xoá'}</span>
                              {(item as PostComment).parentId && <span>· trả lời một bình luận</span>}
                            </>
                          )}
                        </p>

                        {item.content && (
                          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{item.content}</p>
                        )}

                        {isReview && (item as CarReview).adminReply && (
                          <div className="border-primary/30 bg-primary/5 mt-2.5 rounded-lg border-l-2 px-3 py-2">
                            <p className="text-primary mb-0.5 text-[11px] font-bold uppercase tracking-wide">Phản hồi của bạn</p>
                            <p className="whitespace-pre-line text-sm">{(item as CarReview).adminReply}</p>
                          </div>
                        )}

                        {/* Thao tác */}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {item.status !== 'approved' && (
                            <Button
                              size="sm"
                              className="bg-emerald-600 text-white hover:bg-emerald-700"
                              onClick={() => void changeStatus(item.id, 'approved')}
                            >
                              <Check className="size-4" /> Duyệt
                            </Button>
                          )}
                          {item.status !== 'rejected' && (
                            <Button size="sm" variant="outline" onClick={() => void changeStatus(item.id, 'rejected')}>
                              <X className="size-4" /> Từ chối
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReplyTo(item)
                              setReplyText(isReview ? (item as CarReview).adminReply : '')
                            }}
                          >
                            <Reply className="size-4" /> {isReview && (item as CarReview).adminReply ? 'Sửa phản hồi' : 'Trả lời'}
                          </Button>
                          {!isReview && (item as PostComment).post?.slug && (
                            <Button size="sm" variant="outline" asChild>
                              <a
                                href={`${(item as PostComment).post!.type === 'news' ? '/tin-tuc' : (item as PostComment).post!.type === 'service' ? '/dich-vu' : ''}/${(item as PostComment).post!.slug}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalLink className="size-4" /> Xem bài
                              </a>
                            </Button>
                          )}
                          <button
                            type="button"
                            title="Xoá vĩnh viễn"
                            onClick={() => setRemoving({ id: item.id, kind, who: item.name })}
                            className="text-destructive hover:bg-destructive/10 ml-auto grid size-8 place-items-center rounded-lg"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {!loading && rows.length > 0 && (
            <div className="border-border text-muted-foreground shrink-0 border-t p-3 text-sm">
              Hiển thị {rows.length} mục
            </div>
          )}
        </CardContent>
      </Card>

      {/* Hộp trả lời */}
      <ConfirmDialog
        open={!!replyTo}
        onOpenChange={(o) => { if (!o) { setReplyTo(null); setReplyText('') } }}
        title={replyTo && 'rating' in replyTo ? 'Phản hồi đánh giá' : 'Trả lời bình luận'}
        description={
          <div className="space-y-3 text-left">
            <p className="text-muted-foreground text-sm">
              Gửi tới <b className="text-foreground">{replyTo?.name}</b>. Phản hồi hiện công khai dưới nội dung của khách.
            </p>
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={4}
              autoFocus
              placeholder="Cảm ơn anh/chị đã tin tưởng Bình An Car…"
            />
          </div>
        }
        confirmText={replying ? 'Đang gửi…' : 'Gửi phản hồi'}
        destructive={false}
        loading={replying}
        onConfirm={() => void submitReply()}
      />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá vĩnh viễn?"
        description={<>Xoá nội dung của <b>{removing?.who}</b>. Hành động này không thể hoàn tác.</>}
        onConfirm={async () => {
          if (!removing) return
          try {
            if (removing.kind === 'reviews') await deleteReview(removing.id)
            else await deleteComment(removing.id)
            toast.success('Đã xoá')
          } catch (e) {
            toast.error((e as { message?: string }).message ?? 'Xoá thất bại')
          } finally {
            setRemoving(null)
            load()
          }
        }}
      />
    </div>
  )
}
