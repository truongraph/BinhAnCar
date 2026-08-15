import { useEffect, useMemo, useState } from 'react'
import {
  ExternalLink, Info, Loader2, Map, MapPin, PhoneCall, Plus, Save, Search, Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { PageHeader } from '@/components/common/page-header'
import { SectionCard } from '@/admin/components/section-card'
import { fetchSettings, saveSettings } from '@/lib/backend'
import { useSettings } from '@/store/settings'
import type { ContactBranch } from '@/types'

const SEO_TITLE_MAX = 60
const SEO_DESC_MAX = 160

/** Rút `src` nếu người dùng dán nguyên đoạn <iframe …> của Google Maps. */
function normalizeMapUrl(raw: string): string {
  const m = raw.match(/src=["']([^"']+)["']/)
  return (m ? m[1]! : raw).trim()
}

export function ContactPageAdmin() {
  const settings = useSettings((s) => s.settings)
  const applyStore = useSettings((s) => s.set)
  const [form, setForm] = useState(settings.contactPage)
  const [saved, setSaved] = useState(settings.contactPage)
  const [saving, setSaving] = useState(false)

  useEffect(() => { setForm(settings.contactPage); setSaved(settings.contactPage) }, [settings.contactPage])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const setBranch = (i: number, patch: Partial<ContactBranch>) =>
    setForm((f) => ({ ...f, branches: f.branches.map((b, n) => (n === i ? { ...b, ...patch } : b)) }))

  const submit = async () => {
    setSaving(true)
    try {
      const latest = await fetchSettings()
      const next = { ...latest, contactPage: { ...form, mapEmbedUrl: normalizeMapUrl(form.mapEmbedUrl) } }
      await saveSettings(next)
      applyStore(next)
      setForm(next.contactPage)
      setSaved(next.contactPage)
      toast.success('Đã lưu trang liên hệ')
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Nội dung' }, { label: 'Trang liên hệ' }]}
        subtitle="Nội dung hiển thị ở trang /lien-he trên website."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <a href="/lien-he" target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Xem trang</a>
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
          <div className="min-w-0 space-y-4">
          <SectionCard icon={PhoneCall} title="Phần đầu trang" desc="Tiêu đề và lời dẫn hiện trên cùng trang liên hệ.">
            <Field label="Tiêu đề" hint="Bỏ trống sẽ dùng “Liên hệ với chúng tôi”.">
              <Input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Liên hệ với chúng tôi" />
            </Field>
            <Field label="Mô tả ngắn">
              <Textarea value={form.subtitle} onChange={(e) => set({ subtitle: e.target.value })} rows={2} placeholder="Gọi hotline hoặc chat Zalo - chúng tôi tư vấn và báo giá nhanh nhất." />
            </Field>
            <Field label="Ghi chú thêm" hint="Hiện dưới các kênh liên hệ (VD: giờ hỗ trợ ngoài giờ hành chính).">
              <Textarea value={form.note} onChange={(e) => set({ note: e.target.value })} rows={2} />
            </Field>

            <div className="border-border bg-secondary/30 text-muted-foreground rounded-xl border p-3 text-xs leading-relaxed">
              <p className="text-foreground mb-1 flex items-center gap-1.5 font-semibold">
                <Info className="size-3.5 shrink-0" /> Hotline, Zalo, email lấy ở đâu?
              </p>
              Các kênh liên hệ hiện trên trang này lấy từ <b className="text-foreground">Hệ thống › Cấu hình website</b>,
              không nhập ở đây để khỏi phải sửa hai nơi.
            </div>
          </SectionCard>

          <SectionCard
            icon={Map}
            title="Bản đồ"
            desc="Google Maps → Chia sẻ → Nhúng bản đồ → sao chép. Dán cả đoạn <iframe> cũng được, hệ thống tự lấy đường dẫn."
          >
            <Field label="Link nhúng Google Maps">
              <Textarea
                value={form.mapEmbedUrl}
                onChange={(e) => set({ mapEmbedUrl: e.target.value })}
                rows={2}
                placeholder="https://www.google.com/maps/embed?pb=…"
              />
            </Field>
            {form.mapEmbedUrl ? (
              <div className="border-border overflow-hidden rounded-xl border">
                <div className="border-border text-muted-foreground bg-secondary/30 border-b px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide">
                  Xem trước
                </div>
                <iframe
                  src={normalizeMapUrl(form.mapEmbedUrl)}
                  title="Xem trước bản đồ"
                  className="h-64 w-full"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            ) : (
              <div className="border-border text-muted-foreground grid h-32 place-items-center rounded-xl border border-dashed text-sm">
                Dán link nhúng để xem trước bản đồ
              </div>
            )}
          </SectionCard>

          <SectionCard
            icon={MapPin}
            title="Chi nhánh / điểm giao xe"
            desc="Bỏ trống thì trang chỉ hiện địa chỉ chính trong Cấu hình website."
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set({ branches: [...form.branches, { name: '', address: '', phone: '', mapUrl: '' }] })}
              >
                <Plus className="size-4" /> Thêm chi nhánh
              </Button>
            }
          >
            {form.branches.length === 0 ? (
              <p className="text-muted-foreground text-sm">Chưa có chi nhánh nào - bấm “Thêm chi nhánh” nếu công ty có nhiều điểm giao xe.</p>
            ) : (
              <div className="space-y-3">
                {form.branches.map((b, i) => (
                  <div key={i} className="border-border bg-secondary/30 space-y-3 rounded-xl border p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-sm font-semibold">
                        <span className="bg-primary text-primary-foreground grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold">
                          {i + 1}
                        </span>
                        {b.name.trim() || `Chi nhánh ${i + 1}`}
                      </span>
                      <button
                        type="button"
                        title="Xoá chi nhánh"
                        onClick={() => set({ branches: form.branches.filter((_, n) => n !== i) })}
                        className="text-destructive hover:bg-destructive/10 grid size-8 shrink-0 place-items-center rounded-lg"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="Tên chi nhánh">
                        <Input value={b.name} onChange={(e) => setBranch(i, { name: e.target.value })} placeholder="Chi nhánh Quận 7" />
                      </Field>
                      <Field label="Số điện thoại">
                        <Input value={b.phone} onChange={(e) => setBranch(i, { phone: e.target.value })} placeholder="0900 000 000" />
                      </Field>
                    </div>
                    <Field label="Địa chỉ">
                      <Input value={b.address} onChange={(e) => setBranch(i, { address: e.target.value })} placeholder="123 Nguyễn Văn Linh, Quận 7, TP.HCM" />
                    </Field>
                    <Field label="Link chỉ đường (tuỳ chọn)" hint="Dán link chia sẻ từ Google Maps để khách bấm là mở chỉ đường.">
                      <Input value={b.mapUrl} onChange={(e) => setBranch(i, { mapUrl: e.target.value })} placeholder="https://maps.app.goo.gl/…" />
                    </Field>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          </div>

          {/* ── Cột phải: SEO dính theo khi cuộn ── */}
          <div className="min-w-0 space-y-4 xl:sticky xl:top-0">
          <SectionCard icon={Search} title="SEO" desc="Tiêu đề và mô tả hiện trên Google. Bỏ trống sẽ tự sinh theo tên công ty.">
            <Field label="Tiêu đề SEO" hint={`${form.seoTitle.length}/${SEO_TITLE_MAX} ký tự - dài hơn sẽ bị Google cắt bớt.`}>
              <Input value={form.seoTitle} onChange={(e) => set({ seoTitle: e.target.value })} placeholder="Liên hệ - Bình An Car" />
            </Field>
            <Field label="Mô tả SEO" hint={`${form.seoDescription.length}/${SEO_DESC_MAX} ký tự.`}>
              <Textarea value={form.seoDescription} onChange={(e) => set({ seoDescription: e.target.value })} rows={2} />
            </Field>

            <div className="border-border bg-secondary/30 rounded-xl border p-3">
              <p className="text-muted-foreground mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide">
                <Info className="size-3.5" /> Xem trước trên Google
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400">binhancar.vn › lien-he</p>
              <p className="truncate text-[15px] font-medium text-blue-800 dark:text-blue-300">
                {form.seoTitle || `Liên hệ - ${settings.companyName}`}
              </p>
              <p className="text-muted-foreground line-clamp-2 text-xs">
                {form.seoDescription || form.subtitle || 'Mô tả sẽ hiện ở đây.'}
              </p>
            </div>
          </SectionCard>
          </div>
        </div>
      </div>
    </div>
  )
}
