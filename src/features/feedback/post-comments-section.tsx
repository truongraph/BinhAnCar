import { useEffect, useMemo, useState } from 'react'
import { Loader2, MessageSquare, Reply, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { fetchPostComments, submitPostComment, type PostComment } from '@/features/feedback/api'
import { cn } from '@/lib/utils'

const fmtWhen = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** Khối bình luận dưới bài viết — có trả lời một cấp. */
export function PostCommentsSection({ postId }: { postId: string }) {
  const [list, setList] = useState<PostComment[] | null>(null)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  /** Đang trả lời bình luận nào (null = viết bình luận mới). */
  const [replyTo, setReplyTo] = useState<PostComment | null>(null)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [content, setContent] = useState('')

  useEffect(() => {
    setList(null); setDone(false); setReplyTo(null)
    fetchPostComments(postId).then(setList).catch(() => setList([]))
  }, [postId])

  /** Gom thành cây một cấp: bình luận gốc kèm danh sách trả lời. */
  const threads = useMemo(() => {
    const arr = list ?? []
    const roots = arr.filter((c) => !c.parentId)
    return roots.map((root) => ({ root, replies: arr.filter((c) => c.parentId === root.id) }))
  }, [list])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) { setErr('Vui lòng nhập tên của bạn'); return }
    if (!content.trim()) { setErr('Vui lòng nhập nội dung bình luận'); return }
    setSending(true)
    try {
      await submitPostComment({ postId, parentId: replyTo?.id ?? null, name, email, content })
      setDone(true); setContent(''); setReplyTo(null)
    } catch (e2) {
      setErr((e2 as { message?: string }).message ?? 'Gửi bình luận thất bại, vui lòng thử lại')
    } finally {
      setSending(false)
    }
  }

  const total = (list ?? []).length

  // Không tự kẻ ngang / giới hạn bề ngang: khối này nằm sẵn trong thẻ trắng của trang.
  return (
    <section>
      <h2 className="mb-5 flex items-center gap-2 text-[1.25rem] font-extrabold">
        <MessageSquare className="text-primary size-5" />
        Bình luận
        {total > 0 && <span className="bg-secondary text-muted-foreground rounded-full px-2 py-0.5 text-sm">{total}</span>}
      </h2>

      {/* Danh sách bình luận */}
      {list === null ? (
        <div className="text-muted-foreground grid place-items-center py-8"><Loader2 className="size-5 animate-spin" /></div>
      ) : threads.length === 0 ? (
        <p className="text-muted-foreground border-border rounded-xl border border-dashed py-8 text-center text-sm">
          Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ ý kiến!
        </p>
      ) : (
        <ul className="space-y-4">
          {threads.map(({ root, replies }) => (
            <li key={root.id}>
              <Comment c={root} onReply={() => setReplyTo(root)} />
              {replies.length > 0 && (
                <ul className="border-border mt-3 space-y-3 border-l-2 pl-4 sm:pl-6">
                  {replies.map((r) => <li key={r.id}><Comment c={r} /></li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Form gửi */}
      <form onSubmit={submit} className="border-border bg-secondary/30 mt-6 rounded-2xl border p-4 sm:p-5">
        <p className="mb-3 text-sm font-semibold">
          {replyTo ? (
            <span className="flex flex-wrap items-center gap-2">
              Trả lời <b>{replyTo.name}</b>
              <button type="button" onClick={() => setReplyTo(null)} className="text-primary text-xs font-medium hover:underline">
                Huỷ trả lời
              </button>
            </span>
          ) : 'Để lại bình luận'}
        </p>

        {done && (
          <div className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            Cảm ơn bạn! Bình luận sẽ hiển thị sau khi được kiểm duyệt.
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tên của bạn" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Anh Minh" />
          </Field>
          <Field label="Email" hint="Không hiển thị công khai.">
            <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="ban@email.com" />
          </Field>
        </div>

        <Field label="Nội dung" required className="mt-3">
          <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={4} placeholder="Chia sẻ ý kiến của bạn…" />
        </Field>

        {err && <p className="text-destructive mt-2 text-sm">{err}</p>}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button type="submit" variant="brand" disabled={sending}>
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Gửi bình luận
          </Button>
          <span className="text-muted-foreground text-xs">Bình luận hiển thị sau khi được kiểm duyệt.</span>
        </div>
      </form>
    </section>
  )
}

function Comment({ c, onReply }: { c: PostComment; onReply?: () => void }) {
  return (
    <div className={cn('border-border bg-card rounded-xl border p-4', c.isAdmin && 'border-primary/30 bg-primary/5')}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold',
            c.isAdmin ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground',
          )}
        >
          {c.name.trim().slice(0, 1).toUpperCase() || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <span className="text-sm font-semibold">{c.name}</span>
            {c.isAdmin && (
              <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[10px] font-bold">Bình An Car</span>
            )}
            <span className="text-muted-foreground ml-auto text-xs">{fmtWhen(c.createdAt)}</span>
          </div>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{c.content}</p>
          {onReply && (
            <button
              type="button"
              onClick={onReply}
              className="text-muted-foreground hover:text-primary mt-2 inline-flex items-center gap-1 text-xs font-medium transition-colors"
            >
              <Reply className="size-3.5" /> Trả lời
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
