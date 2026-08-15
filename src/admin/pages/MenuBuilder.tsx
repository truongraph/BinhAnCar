import { useEffect, useMemo, useState } from 'react'
import {
  ChevronDown, ChevronUp, FileText, Home, IndentDecrease, IndentIncrease, Info, Link2, Loader2,
  ListTree, Newspaper, RotateCcw, Save, Trash2, Wrench, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/common/page-header'
import { fetchPostsAdmin, type Post } from '@/features/content/api'
import { fetchSettings, saveSettings } from '@/lib/backend'
import { menuHref } from '@/lib/menu'
import { useSettings } from '@/store/settings'
import { DEFAULT_MENU, type SiteMenuItem } from '@/types'
import { cn } from '@/lib/utils'

const KIND_META: Record<SiteMenuItem['kind'], { label: string; icon: LucideIcon }> = {
  builtin: { label: 'Trang cố định', icon: Home },
  page: { label: 'Trang phụ', icon: FileText },
  post: { label: 'Bài viết', icon: Newspaper },
  url: { label: 'Liên kết', icon: Link2 },
}

/** Trang cố định có sẵn của website - luôn thêm được vào menu. */
const BUILTIN_PAGES = [
  { ref: '/', label: 'Trang chủ' },
  { ref: '/gioi-thieu', label: 'Giới thiệu' },
  { ref: '/search', label: 'Kho xe' },
  { ref: '/dich-vu', label: 'Dịch vụ' },
  { ref: '/tin-tuc', label: 'Tin tức' },
  { ref: '/thu-vien-anh', label: 'Thư viện ảnh' },
  { ref: '/khach-hang', label: 'Khách hàng đánh giá' },
  { ref: '/lien-he', label: 'Liên hệ' },
  { ref: '/chinh-sach-bao-mat', label: 'Chính sách bảo mật' },
]

const rid = () => `m-${Math.random().toString(36).slice(2, 9)}`

/** Nút biểu tượng nhỏ trong danh sách menu. */
function IconBtn({ title, onClick, disabled, danger, children }: {
  title: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'grid size-7 place-items-center rounded transition-colors disabled:opacity-30',
        danger ? 'text-destructive hover:bg-destructive/10' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

/** Khối "Thêm mục menu" bên trái - gập/mở như WordPress. */
function AddPanel({
  title, icon: Icon, defaultOpen, children,
}: {
  title: string; icon: LucideIcon; defaultOpen?: boolean; children: React.ReactNode
}) {
  const [open, setOpen] = useState(!!defaultOpen)
  return (
    <div className="border-border bg-card overflow-hidden rounded-md border">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="hover:bg-accent/40 flex w-full items-center gap-2 px-3 py-2.5 text-sm font-semibold"
      >
        <Icon className="text-muted-foreground size-4" />
        <span className="flex-1 text-left">{title}</span>
        <ChevronDown className={cn('text-muted-foreground size-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="border-border border-t p-3">{children}</div>}
    </div>
  )
}

/** Danh sách chọn nhiều + nút "Thêm vào menu". */
function CheckAdd({
  items, empty, onAdd,
}: {
  items: { key: string; label: string }[]
  empty: string
  onAdd: (keys: string[]) => void
}) {
  const [sel, setSel] = useState<Set<string>>(new Set())
  const toggle = (k: string) => setSel((s) => {
    const n = new Set(s)
    n.has(k) ? n.delete(k) : n.add(k)
    return n
  })
  return (
    <>
      <div className="border-border bg-background mb-2.5 max-h-52 overflow-y-auto rounded border p-2">
        {items.length === 0 ? (
          <p className="text-muted-foreground px-1 py-1.5 text-[13px]">{empty}</p>
        ) : items.map((it) => (
          <label key={it.key} className="hover:bg-secondary/60 flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm">
            <Checkbox checked={sel.has(it.key)} onCheckedChange={() => toggle(it.key)} />
            <span className="truncate">{it.label}</span>
          </label>
        ))}
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={!sel.size}
        onClick={() => { onAdd([...sel]); setSel(new Set()) }}
      >
        Thêm vào menu
      </Button>
    </>
  )
}

export function MenuBuilder() {
  const settings = useSettings((s) => s.settings)
  const applyStore = useSettings((s) => s.set)

  const [menu, setMenu] = useState<SiteMenuItem[]>(settings.menu)
  const [saving, setSaving] = useState(false)
  const [pages, setPages] = useState<Post[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [linkLabel, setLinkLabel] = useState('')
  const [linkUrl, setLinkUrl] = useState('')

  useEffect(() => { setMenu(settings.menu) }, [settings.menu])

  useEffect(() => {
    fetchPostsAdmin('page').then(setPages).catch(() => {})
    fetchPostsAdmin('news').then(setPosts).catch(() => {})
  }, [])

  const dirty = JSON.stringify(menu) !== JSON.stringify(settings.menu)
  const topCount = menu.filter((m) => !m.parent).length
  const childCount = menu.length - topCount

  /* ---------- thao tác trên menu ---------- */
  const patch = (id: string, p: Partial<SiteMenuItem>) =>
    setMenu((m) => m.map((x) => (x.id === id ? { ...x, ...p } : x)))
  const remove = (id: string) =>
    setMenu((m) => m.filter((x) => x.id !== id && x.parent !== id))
  const push = (items: SiteMenuItem[]) => setMenu((m) => [...m, ...items])

  const move = (id: string, dir: -1 | 1) => setMenu((m) => {
    const i = m.findIndex((x) => x.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= m.length) return m
    const next = [...m]
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    return next
  })

  /** Thụt vào → thành mục con của mục cấp 1 gần nhất phía trên. */
  const indent = (id: string) => setMenu((m) => {
    const arr = [...m]
    const i = arr.findIndex((x) => x.id === id)
    if (i <= 0) return m
    let pIdx = -1
    for (let k = i - 1; k >= 0; k--) if (!arr[k]!.parent) { pIdx = k; break }
    if (pIdx < 0) return m
    arr[i] = { ...arr[i]!, parent: arr[pIdx]!.id }
    return arr
  })
  const outdent = (id: string) => setMenu((m) =>
    m.map((x) => (x.id === id ? { ...x, parent: undefined } : x)))

  const resetAuto = () => { setMenu(DEFAULT_MENU.map((i) => ({ ...i, id: rid() }))); toast.success('Đã dựng lại menu mặc định') }

  const submit = async () => {
    setSaving(true)
    try {
      const latest = await fetchSettings()
      const next = { ...latest, menu }
      await saveSettings(next)
      applyStore(next)
      toast.success('Đã lưu menu điều hướng')
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  /* ---------- các mục còn thêm được ---------- */
  const usedRefs = useMemo(() => new Set(menu.map((m) => `${m.kind}:${m.ref}`)), [menu])
  const builtinAvail = BUILTIN_PAGES
    .filter((b) => !usedRefs.has(`builtin:${b.ref}`))
    .map((b) => ({ key: b.ref, label: b.label }))
  const pageAvail = pages
    .filter((p) => !usedRefs.has(`page:${p.slug}`))
    .map((p) => ({ key: p.slug, label: `${p.title}${p.published ? '' : ' (nháp)'}` }))
  const postAvail = posts
    .filter((p) => !usedRefs.has(`post:${p.slug}`))
    .map((p) => ({ key: p.slug, label: `${p.title}${p.published ? '' : ' (nháp)'}` }))

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Nội dung' }, { label: 'Menu điều hướng' }]}
        subtitle="Thanh menu trên đầu website - chọn mục bên trái để thêm, sắp thứ tự bên phải."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={resetAuto}>
              <RotateCcw className="h-4 w-4" /> Menu mặc định
            </Button>
            <Button variant="brand" size="sm" onClick={() => void submit()} disabled={saving || !dirty}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {dirty ? 'Lưu menu' : 'Đã lưu'}
            </Button>
          </>
        }
      />

      <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        {/* ── Trái: thêm mục ── */}
        <div className="space-y-3 lg:max-h-full lg:overflow-y-auto lg:pr-0.5">
          <div className="border-border bg-secondary/30 text-muted-foreground rounded-xl border p-3 text-xs leading-relaxed">
            <p className="text-foreground mb-1.5 flex items-center gap-1.5 font-semibold">
              <Info className="size-3.5 shrink-0" /> Menu này hiện ở đâu?
            </p>
            <p>
              Đây là <b className="text-foreground">thanh menu trên đầu website</b> mà khách nhìn thấy.
              Chọn mục ở dưới để thêm vào menu, rồi sắp thứ tự ở cột bên phải.
            </p>
            <p className="mt-2">Sửa xong nhớ bấm <b className="text-foreground">Lưu menu</b> ở góc trên.</p>
          </div>

          <h2 className="text-muted-foreground px-0.5 text-[11px] font-bold uppercase tracking-wide">Thêm mục menu</h2>

          <AddPanel title="Trang cố định" icon={Home} defaultOpen>
            <CheckAdd
              items={builtinAvail}
              empty="Đã thêm hết trang cố định."
              onAdd={(keys) => push(keys.map((k) => ({
                id: rid(),
                label: BUILTIN_PAGES.find((b) => b.ref === k)?.label ?? k,
                kind: 'builtin' as const,
                ref: k,
              })))}
            />
          </AddPanel>

          <AddPanel title="Trang phụ" icon={FileText}>
            <CheckAdd
              items={pageAvail}
              empty="Chưa có trang phụ nào - tạo ở mục Trang."
              onAdd={(keys) => push(keys.map((k) => ({
                id: rid(),
                label: pages.find((p) => p.slug === k)?.title ?? k,
                kind: 'page' as const,
                ref: k,
              })))}
            />
          </AddPanel>

          <AddPanel title="Bài viết" icon={Newspaper}>
            <CheckAdd
              items={postAvail}
              empty="Chưa có bài viết nào."
              onAdd={(keys) => push(keys.map((k) => ({
                id: rid(),
                label: posts.find((p) => p.slug === k)?.title ?? k,
                kind: 'post' as const,
                ref: k,
              })))}
            />
          </AddPanel>

          <AddPanel title="Liên kết tuỳ chỉnh" icon={Link2}>
            <div className="space-y-2.5">
              <Field label="Đường dẫn">
                <Input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://… hoặc /duong-dan" />
              </Field>
              <Field label="Tên hiển thị">
                <Input value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="VD: Fanpage" />
              </Field>
              <Button
                size="sm"
                variant="outline"
                disabled={!linkUrl.trim()}
                onClick={() => {
                  push([{ id: rid(), label: linkLabel.trim() || linkUrl.trim(), kind: 'url', ref: linkUrl.trim(), newTab: /^https?:/.test(linkUrl.trim()) }])
                  setLinkUrl(''); setLinkLabel('')
                }}
              >
                Thêm vào menu
              </Button>
            </div>
          </AddPanel>
        </div>

        {/* ── Phải: cấu trúc menu ── */}
        <Card className="flex min-h-0 flex-col lg:max-h-full">
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
              <span className="bg-primary/10 text-primary inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold">
                <ListTree className="size-4" /> {topCount} mục chính
              </span>
              {childCount > 0 && (
                <span className="bg-secondary text-muted-foreground shrink-0 rounded-full px-2.5 py-1 text-xs font-medium">
                  {childCount} menu con
                </span>
              )}
              <span className="text-muted-foreground ml-auto text-xs">Kéo thứ tự bằng nút ↑ ↓</span>
            </div>

            <div className="min-h-0 flex-1 lg:overflow-y-auto">
            {menu.length === 0 ? (
              <p className="text-muted-foreground py-14 text-center text-sm">
                Menu đang trống - chọn mục bên trái để thêm.
              </p>
            ) : (
              <div className="space-y-1.5 p-3">
                {menu.map((item, i) => {
                  const meta = KIND_META[item.kind]
                  const Icon = meta.icon
                  const isChild = !!item.parent
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'border-border bg-card group flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors',
                        isChild && 'ml-7 border-dashed',
                      )}
                    >
                      <span className="text-muted-foreground w-5 shrink-0 text-right text-[11px] tabular-nums">{i + 1}</span>
                      <span className="bg-secondary text-muted-foreground grid size-7 shrink-0 place-items-center rounded-md">
                        <Icon className="size-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <Input
                          value={item.label}
                          onChange={(e) => patch(item.id, { label: e.target.value })}
                          className="h-8 border-transparent bg-transparent px-1.5 text-sm font-medium hover:border-input focus:border-input"
                        />
                        <p className="text-muted-foreground truncate px-1.5 text-[11px]">
                          {meta.label} · {menuHref(item)}
                          {item.newTab ? ' · mở tab mới' : ''}
                        </p>
                      </div>

                      {/* Nút thao tác chỉ rõ khi rê chuột / đang nhập, cho danh sách đỡ rối */}
                      <div className="flex shrink-0 items-center gap-0.5 opacity-50 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                        <IconBtn title="Đưa lên" disabled={i === 0} onClick={() => move(item.id, -1)}><ChevronUp className="size-3.5" /></IconBtn>
                        <IconBtn title="Đưa xuống" disabled={i === menu.length - 1} onClick={() => move(item.id, 1)}><ChevronDown className="size-3.5" /></IconBtn>
                        {isChild ? (
                          <IconBtn title="Đưa ra ngoài" onClick={() => outdent(item.id)}><IndentDecrease className="size-3.5" /></IconBtn>
                        ) : (
                          <IconBtn title="Thụt vào thành menu con" disabled={i === 0} onClick={() => indent(item.id)}><IndentIncrease className="size-3.5" /></IconBtn>
                        )}
                        <IconBtn title="Xoá khỏi menu" danger onClick={() => remove(item.id)}><Trash2 className="size-3.5" /></IconBtn>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            </div>

            <div className="border-border text-muted-foreground shrink-0 border-t p-3 text-xs leading-relaxed">
              <Wrench className="mr-1 inline size-3.5" />
              Mục thụt vào sẽ thành menu con của mục cấp 1 ngay phía trên. Xoá một mục cấp 1 sẽ xoá luôn menu con của nó.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
