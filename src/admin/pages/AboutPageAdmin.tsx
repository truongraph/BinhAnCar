import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, FileText, Info, Loader2, Save, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/common/page-header'
import { SectionCard } from '@/admin/components/section-card'
import { fetchSettings, saveSettings } from '@/lib/backend'
import { useSettings } from '@/store/settings'

/** Độ dài khuyến nghị để Google không cắt mất phần đuôi. */
const SEO_TITLE_MAX = 60
const SEO_DESC_MAX = 160

/**
 * Trang giới thiệu chỉ còn MỘT việc: soạn nội dung.
 * Mọi khối cũ (nhãn nhỏ, tiêu đề, đoạn dẫn, ảnh đầu trang, con số nổi bật) đã bỏ
 * vì trang /gioi-thieu nay hiển thị đúng những gì soạn ở đây - không còn khối viết cứng.
 */
export function AboutPageAdmin() {
  const settings = useSettings((s) => s.settings)
  const applyStore = useSettings((s) => s.set)
  const [form, setForm] = useState(settings.aboutPage)
  const [saved, setSaved] = useState(settings.aboutPage)
  const [saving, setSaving] = useState(false)

  // Đồng bộ khi cấu hình vừa nạp xong từ máy chủ.
  useEffect(() => { setForm(settings.aboutPage); setSaved(settings.aboutPage) }, [settings.aboutPage])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])

  // Nhắc trước khi đóng tab nếu còn thay đổi chưa lưu.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const submit = async () => {
    setSaving(true)
    try {
      // Đọc lại bản mới nhất rồi mới ghi, tránh đè mất thay đổi ở tab cấu hình khác.
      const latest = await fetchSettings()
      const next = { ...latest, aboutPage: form }
      await saveSettings(next)
      applyStore(next)
      setSaved(form)
      toast.success('Đã lưu trang giới thiệu')
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Nội dung' }, { label: 'Trang giới thiệu' }]}
        subtitle="Nội dung hiển thị ở trang /gioi-thieu trên website."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/gioi-thieu" target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Xem trang</a>
            </Button>
            <Button variant="brand" size="sm" onClick={() => void submit()} disabled={saving || !dirty}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? 'Đang lưu…' : dirty ? 'Lưu thay đổi' : 'Đã lưu'}
            </Button>
          </>
        }
      />

      <div className="-mx-3 min-h-0 flex-1 px-3 sm:-mx-4 sm:px-4 lg:overflow-y-auto">
        <div className="mx-auto grid w-full max-w-[1600px] items-start gap-4 pb-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <SectionCard
            icon={FileText}
            title="Nội dung giới thiệu"
            desc="Soạn như một bài viết - có tiêu đề, danh sách, ảnh chèn giữa bài. Toàn bộ trang /gioi-thieu hiện đúng phần này."
          >
            <RichTextEditor
              value={form.content}
              onChange={(html) => set({ content: html })}
              placeholder="Viết câu chuyện thương hiệu, cam kết dịch vụ, quy trình thuê xe, đội ngũ…"
            />
          </SectionCard>

          <div className="min-w-0 xl:sticky xl:top-0">
            <SectionCard icon={Search} title="SEO" desc="Tiêu đề và mô tả hiện trên Google. Bỏ trống sẽ tự sinh theo tên công ty.">
              <Field
                label="Tiêu đề SEO"
                hint={`${form.seoTitle.length}/${SEO_TITLE_MAX} ký tự - dài hơn sẽ bị Google cắt bớt.`}
              >
                <Input value={form.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder="Giới thiệu - Bình An Car" />
              </Field>
              <Field label="Mô tả SEO" hint={`${form.seoDescription.length}/${SEO_DESC_MAX} ký tự.`}>
                <Textarea value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} rows={3} />
              </Field>

              {/* Xem trước dòng kết quả tìm kiếm */}
              <div className="border-border bg-secondary/30 rounded-xl border p-3">
                <p className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
                  <Info className="size-3.5" /> Xem trước trên Google
                </p>
                <p className="text-xs text-emerald-700">binhancar.vn › gioi-thieu</p>
                <p className="truncate text-[15px] font-medium text-blue-800">
                  {form.seoTitle || `Giới thiệu - ${settings.companyName}`}
                </p>
                <p className="text-muted-foreground line-clamp-2 text-xs">
                  {form.seoDescription || 'Mô tả sẽ hiện ở đây.'}
                </p>
              </div>
            </SectionCard>
          </div>
        </div>
      </div>
    </div>
  )
}
