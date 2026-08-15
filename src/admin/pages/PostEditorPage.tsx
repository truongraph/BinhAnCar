import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, Eye, ImagePlus, Images, Loader2, Save, Search, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { MediaPickerDialog } from '@/admin/components/media-picker'
import { blocksToHtml } from '@/features/content/blocks'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { EditorPage } from '@/admin/components/editor-page'
import {
  deletePost, fetchPost, savePost, slugify, uploadMedia, type Post, type PostType,
} from '@/features/content/api'

/**
 * Cột phải cuộn cùng nội dung, tới khi hết chiều cao thì đứng lại chờ cột trái.
 * `position: sticky` chỉ với `bottom` không ăn khi khối cao hơn vùng cuộn, nên
 * tính sẵn `top` âm = (chiều cao vùng cuộn − chiều cao cột) rồi dính theo `top`.
 */
function StickyAside({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const scroller = (() => {
      let n: HTMLElement | null = el.parentElement
      while (n) {
        if (/(auto|scroll)/.test(getComputedStyle(n).overflowY)) return n
        n = n.parentElement
      }
      return null
    })()
    const calc = () => {
      const vh = scroller?.clientHeight ?? window.innerHeight
      setTop(Math.min(0, vh - el.offsetHeight - 24))
    }
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    if (scroller) ro.observe(scroller)
    return () => ro.disconnect()
  }, [])

  return (
    <div className="min-w-0">
      <div ref={ref} className="space-y-4 lg:sticky" style={{ top }}>
        {children}
      </div>
    </div>
  )
}

/** Độ dài khuyến nghị để Google không cắt mất phần đuôi. */
const SEO_TITLE_MAX = 60
const SEO_DESC_MAX = 160

const META: Record<PostType, { listPath: string; sitePath: string; listLabel: string; newLabel: string; hint: string }> = {
  service: {
    listPath: '/admin/services',
    sitePath: '/dich-vu',
    listLabel: 'Danh sách bài dịch vụ',
    newLabel: 'Viết bài dịch vụ mới',
    hint: 'VD: Thuê xe tự lái theo tháng',
  },
  news: {
    listPath: '/admin/news',
    sitePath: '/tin-tuc',
    listLabel: 'Danh sách tin tức',
    newLabel: 'Viết bài mới',
    hint: 'VD: Ưu đãi thuê xe dịp lễ 2/9',
  },
  page: {
    listPath: '/admin/pages',
    sitePath: '',
    listLabel: 'Danh sách trang phụ',
    newLabel: 'Tạo trang mới',
    hint: 'VD: Chính sách bảo mật',
  },
}

export function PostEditorPage({ type }: { type: PostType }) {
  const meta = META[type]
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()

  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(!isNew)
  const [notFound, setNotFound] = useState(false)

  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [content, setContent] = useState('')
  const [seoTitle, setSeoTitle] = useState('')
  const [seoDescription, setSeoDescription] = useState('')
  // Bài mới mặc định ĐĂNG luôn - đỡ phải nhớ đổi trạng thái.
  const [published, setPublished] = useState(true)

  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const coverRef = useRef<HTMLInputElement>(null)
  const [coverLib, setCoverLib] = useState(false)
  // Sửa bài cũ thì không tự đổi đường dẫn theo tiêu đề nữa.
  const slugTouched = useRef(!isNew)

  useEffect(() => {
    if (isNew) { setLoading(false); return }
    let alive = true
    setLoading(true)
    fetchPost(id!)
      .then((p) => {
        if (!alive) return
        if (!p) { setNotFound(true); return }
        setPost(p)
        setTitle(p.title); setSlug(p.slug); setExcerpt(p.excerpt)
        setCoverUrl(p.coverUrl); setContent(p.content); setPublished(p.published)
        // Bài từng soạn bằng khối: đổi khối thành HTML để sửa tiếp bằng trình soạn này.
        if ((p.blocks?.length ?? 0) > 0) setContent(p.content || blocksToHtml(p.blocks))
        setSeoTitle(p.seoTitle); setSeoDescription(p.seoDescription)
        slugTouched.current = true
      })
      .catch(() => alive && setNotFound(true))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [id, isNew])

  useEffect(() => {
    if (slugTouched.current) return
    setSlug(slugify(title))
  }, [title])

  const dirty =
    title !== (post?.title ?? '') || slug !== (post?.slug ?? '') || excerpt !== (post?.excerpt ?? '')
    || coverUrl !== (post?.coverUrl ?? '') || content !== (post?.content ?? '')
    || seoTitle !== (post?.seoTitle ?? '') || seoDescription !== (post?.seoDescription ?? '')
    || published !== (post?.published ?? true)

  const pickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 8_000_000) { toast.error('Ảnh quá lớn (tối đa 8MB)'); return }
    setUploading(true)
    try {
      setCoverUrl(await uploadMedia(file, 'posts'))
    } catch (e2) {
      toast.error('Tải ảnh thất bại: ' + ((e2 as { message?: string }).message ?? ''))
    } finally {
      setUploading(false)
    }
  }

  const submit = async (opts: { publish?: boolean } = {}) => {
    setErr(null)
    if (!title.trim()) { setErr('Nhập tiêu đề bài viết'); return }
    const finalSlug = slug.trim() || slugify(title)
    if (!finalSlug) { setErr('Đường dẫn không hợp lệ - hãy nhập thủ công'); return }
    const willPublish = opts.publish ?? published
    setSaving(true)
    try {
      const saved = await savePost({
        id: post?.id,
        type,
        title: title.trim(),
        slug: finalSlug,
        excerpt: excerpt.trim(),
        coverUrl,
        content,
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        published: willPublish,
      })
      toast.success(willPublish ? 'Đã đăng bài lên website' : 'Đã lưu bản nháp')
      setPost(saved)
      setPublished(saved.published)
      // Tạo mới xong thì đổi URL sang bài vừa tạo để bấm Lưu tiếp là cập nhật.
      if (isNew) navigate(`${meta.listPath}/${saved.id}`, { replace: true })
    } catch (e) {
      const msg = (e as { message?: string }).message ?? 'Lưu thất bại'
      setErr(msg.includes('duplicate') ? 'Đường dẫn này đã dùng cho bài khác - đổi đường dẫn.' : msg)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <EditorPage backTo={meta.listPath} backLabel={meta.listLabel} title="Đang tải bài viết…">
        <div className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      </EditorPage>
    )
  }

  if (notFound) {
    return (
      <EditorPage backTo={meta.listPath} backLabel={meta.listLabel} title="Không tìm thấy bài viết">
        <Card>
          <CardContent className="text-muted-foreground py-16 text-center text-sm">
            Bài viết không tồn tại hoặc đã bị xoá.
          </CardContent>
        </Card>
      </EditorPage>
    )
  }

  return (
    <EditorPage
      backTo={meta.listPath}
      backLabel={meta.listLabel}
      title={post ? title || 'Sửa bài viết' : meta.newLabel}
      subtitle={published ? 'Đang hiển thị trên website' : 'Bản nháp - chưa hiện trên website'}
      dirty={dirty}
      maxWidth="max-w-[1500px]"
      actions={
        <>
          {post?.published && (
            <Button variant="outline" size="sm" asChild>
              <a href={`${meta.sitePath}/${post.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> Xem trên web
              </a>
            </Button>
          )}
          {post && (
            <Button variant="outline" size="sm" onClick={() => setRemoving(true)}>
              <Trash2 className="text-destructive size-4" /> Xoá
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => void submit({ publish: false })} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Lưu nháp
          </Button>
          <Button variant="brand" size="sm" onClick={() => void submit({ publish: true })} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Eye className="size-4" />}
            {published ? 'Cập nhật' : 'Đăng bài'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {err && (
          <div className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border px-4 py-3 text-sm">
            {err}
          </div>
        )}

        {/* Bố cục 2 cột kiểu WordPress: nội dung bên trái, thiết lập bên phải */}
        {/* items-stretch để cột phải có chỗ trượt rồi dừng lại (sticky theo mép dưới) */}
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* ── Cột trái: nội dung bài ── */}
        <Card>
          <CardContent className="space-y-5 p-5">
            <Field label="Tiêu đề" required>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={meta.hint}
                autoFocus={isNew}
                className="h-12 text-lg font-bold"
              />
            </Field>

            <Field label="Mô tả ngắn" hint="1–2 câu tóm tắt, hiện ở danh sách bài và khi chia sẻ.">
              <Textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={2} placeholder="Tóm tắt ngắn gọn nội dung bài…" />
            </Field>

            <Field label="Nội dung bài viết">
              <RichTextEditor value={content} onChange={setContent} />
            </Field>
          </CardContent>
        </Card>

        {/*
          Cột phải cuộn cùng nội dung; khi trôi hết chiều cao của nó thì dừng
          lại chờ cột trái cuộn tiếp (sticky theo mép dưới).
        */}
        <StickyAside>
          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="font-bold">Ảnh đại diện</h2>
              <div className="border-border bg-muted relative grid h-36 w-full place-items-center overflow-hidden rounded-xl border">
                {coverUrl ? (
                  <>
                    <img src={coverUrl} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setCoverUrl('')}
                      title="Bỏ ảnh"
                      className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white hover:bg-black/75"
                    >
                      <X className="size-4" />
                    </button>
                  </>
                ) : (
                  <span className="text-muted-foreground flex flex-col items-center gap-1.5 text-sm">
                    <ImagePlus className="size-6" /> Chưa có ảnh đại diện
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => coverRef.current?.click()}>
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                  {uploading ? 'Đang tải…' : 'Tải ảnh lên'}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setCoverLib(true)}>
                  <Images className="size-4" /> Chọn từ thư viện
                </Button>
                <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={pickCover} />
              </div>
              <MediaPickerDialog
                open={coverLib}
                onOpenChange={setCoverLib}
                multiple={false}
                onPick={(urls) => urls[0] && setCoverUrl(urls[0])}
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-5">
              <div>
                <h2 className="flex items-center gap-2 font-bold"><Search className="text-primary size-4" /> SEO</h2>
                <p className="text-muted-foreground text-xs">Bỏ trống sẽ dùng tiêu đề và mô tả ngắn của bài.</p>
              </div>
              <Field label="Tiêu đề SEO" hint={`${seoTitle.length}/${SEO_TITLE_MAX} ký tự — dài hơn sẽ bị Google cắt bớt.`}>
                <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder={title || meta.hint} />
              </Field>
              <Field label="Mô tả SEO" hint={`${seoDescription.length}/${SEO_DESC_MAX} ký tự.`}>
                <Textarea value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} rows={3} placeholder={excerpt || 'Tóm tắt hiện trên kết quả tìm kiếm…'} />
              </Field>

              {/* Xem trước dòng kết quả tìm kiếm */}
              <div className="border-border bg-secondary/30 rounded-xl border p-3">
                <p className="text-muted-foreground mb-1.5 text-[11px] font-bold uppercase tracking-wide">Xem trước trên Google</p>
                <p className="truncate text-xs text-emerald-700 dark:text-emerald-400">
                  binhancar.vn{meta.sitePath}/{slug || '…'}
                </p>
                <p className="line-clamp-2 text-[15px] font-medium text-blue-800 dark:text-blue-300">
                  {seoTitle || title || 'Tiêu đề bài viết'}
                </p>
                <p className="text-muted-foreground line-clamp-2 text-xs">
                  {seoDescription || excerpt || 'Mô tả sẽ hiện ở đây.'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-4 p-5">
              <h2 className="font-bold">Thiết lập đăng</h2>
              <Field label="Trạng thái">
                <Select value={published ? 'published' : 'draft'} onValueChange={(v) => setPublished(v === 'published')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Bản nháp - chưa hiện trên web</SelectItem>
                    <SelectItem value="published">Đăng - hiện trên website</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Đường dẫn" hint={`${meta.sitePath}/${slug || '…'}`}>
                <Input
                  value={slug}
                  onChange={(e) => { slugTouched.current = true; setSlug(slugify(e.target.value)) }}
                  placeholder="tu-dong-theo-tieu-de"
                />
              </Field>
              <p className="text-muted-foreground text-xs leading-relaxed">
                Đổi đường dẫn của bài đã đăng sẽ làm hỏng các liên kết cũ đang trỏ tới bài.
              </p>
            </CardContent>
          </Card>
        </StickyAside>
        </div>
      </div>

      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Xoá bài viết này?"
        description={<>Xoá <b>{post?.title}</b>. Hành động này không thể hoàn tác.</>}
        onConfirm={async () => {
          if (!post) return
          try {
            await deletePost(post.id)
            toast.success('Đã xoá bài viết')
            navigate(meta.listPath)
          } catch (e) {
            toast.error((e as { message?: string }).message ?? 'Xoá thất bại')
          }
        }}
      />
    </EditorPage>
  )
}
