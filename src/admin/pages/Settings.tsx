import { useEffect, useMemo, useState } from 'react'
import {
  Loader2, Building2, Mail, Phone, Save, Send, Image as ImageIcon, ShieldCheck, Users, Star,
  Trash2, Plus, Car, Facebook, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import type { SiteSettings, HomeValueItem, HomeCategoryItem, HomeWhyUsItem, Testimonial } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'
import {
  fetchSettings, saveSettings, fetchBookingEmail, saveBookingEmail, sendBookingEmailEdge,
  DEFAULT_EMAIL_CFG, type BookingEmailCfg,
} from '@/lib/backend'
import { useSettings } from '@/store/settings'
import { useVehicleTypes } from '@/features/catalog/hooks/use-catalog'
import { Section, Field } from '@/admin/parts'
import { PageHeader } from '@/components/common/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'
import { IconUpload } from '@/components/ui/icon-upload'
import { ImageUpload } from '@/components/ui/image-upload'
import { MultiImageUpload } from '@/components/ui/image-upload-multi'
import { ZaloLogo } from '@/site/zalo-icon'
import { cn } from '@/lib/utils'

export function SettingsPage() {
  const applyStore = useSettings((s) => s.set)
  const [s, setS] = useState<SiteSettings>(DEFAULT_SETTINGS)
  const [saved, setSaved] = useState<SiteSettings>(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [tab, setTab] = useState('company')
  const { data: vehicleTypes = [] } = useVehicleTypes()

  useEffect(() => {
    fetchSettings()
      .then((v) => { setS(v); setSaved(v) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(saved), [s, saved])

  // Nhắc trước khi đóng tab nếu còn thay đổi chưa lưu.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setS((x) => ({ ...x, [k]: v }))

  const setHomeValue = (i: number, patch: Partial<HomeValueItem>) =>
    setS((x) => ({ ...x, homeValues: x.homeValues.map((v, idx) => (idx === i ? { ...v, ...patch } : v)) }))
  const setHomeAbout = (patch: Partial<SiteSettings['homeAbout']>) =>
    setS((x) => ({ ...x, homeAbout: { ...x.homeAbout, ...patch } }))
  const setHomeWhyUs = (patch: Partial<Omit<SiteSettings['homeWhyUs'], 'items'>>) =>
    setS((x) => ({ ...x, homeWhyUs: { ...x.homeWhyUs, ...patch } }))
  const setWhyUsItem = (i: number, patch: Partial<HomeWhyUsItem>) =>
    setS((x) => ({ ...x, homeWhyUs: { ...x.homeWhyUs, items: x.homeWhyUs.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) } }))

  const save = async () => {
    setSaving(true)
    try { await saveSettings(s); applyStore(s); setSaved(s); toast.success('Đã lưu cấu hình.') }
    catch (e: any) { toast.error('Lưu thất bại: ' + (e?.message ?? '')) } finally { setSaving(false) }
  }

  if (loading) return <div className="py-24 text-center text-muted-foreground">Đang tải…</div>

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Hệ thống' }, { label: 'Cấu hình website' }]}
        subtitle="Thông tin công ty, kênh liên hệ và nội dung các khối trên trang chủ."
        actions={
          <Button variant="brand" size="sm" onClick={save} disabled={saving || !dirty}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? 'Đang lưu…' : dirty ? 'Lưu thay đổi' : 'Đã lưu'}
          </Button>
        }
      />

      {/* Menu dọc bên trái · nội dung mục đang chọn bên phải */}
      <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        <Card className="flex min-h-0 flex-col lg:max-h-full">
          <CardContent className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
            {TABS.map((t) => {
              const on = tab === t.k
              return (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setTab(t.k)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors',
                    on ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground/80 hover:bg-secondary',
                  )}
                >
                  <t.icon className={cn('size-[18px] shrink-0', on ? 'text-primary' : 'text-muted-foreground')} />
                  <span className="min-w-0 flex-1 truncate">{t.label}</span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <div className="min-w-0 lg:max-h-full lg:overflow-y-auto lg:pr-0.5">
          <div className="pb-6">
      {tab === 'company' && (
              <Section title="Thông tin doanh nghiệp" icon={Building2}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tên công ty"><Input value={s.companyName} onChange={(e) => set('companyName', e.target.value)} /></Field>
                  <Field label="Slogan"><Input value={s.tagline} onChange={(e) => set('tagline', e.target.value)} /></Field>
                  <Field label="Logo" hint="Ảnh ngang, nền trong suốt (PNG) hiển thị đẹp nhất.">
                    <ImageUpload value={s.logo} onChange={(v) => set('logo', v)} aspect="wide" maxDim={800} />
                  </Field>
                  <Field label="Favicon" hint="Ảnh vuông, tối thiểu 192×192px - hiện ở tab trình duyệt.">
                    <ImageUpload value={s.faviconUrl} onChange={(v) => set('faviconUrl', v)} aspect="square" maxDim={512} />
                  </Field>
                </div>
              </Section>
      )}

      {tab === 'contact' && (
              <Section title="Liên hệ & Zalo" icon={Phone}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Hotline"><Input value={s.hotline} onChange={(e) => set('hotline', e.target.value)} placeholder="0900 000 000" /></Field>
                  <Field label="Zalo" hint="Nhập số điện thoại Zalo hoặc link zalo.me/…"><Input value={s.zalo} onChange={(e) => set('zalo', e.target.value)} placeholder="0900000000" /></Field>
                  <Field label="Email"><Input value={s.email} onChange={(e) => set('email', e.target.value)} /></Field>
                  <Field label="Facebook (URL)"><Input value={s.facebook} onChange={(e) => set('facebook', e.target.value)} placeholder="https://facebook.com/…" /></Field>
                  <Field label="Icon Zalo" hint="Tuỳ chọn - để trống sẽ dùng logo Zalo mặc định.">
                    <IconUpload
                      value={s.zaloIcon}
                      onChange={(v) => set('zaloIcon', v)}
                      placeholder={<span className="grid size-full place-items-center overflow-hidden rounded-full"><ZaloLogo className="size-full" /></span>}
                    />
                  </Field>
                  <Field label="Icon Facebook" hint="Tuỳ chọn - để trống sẽ dùng icon mặc định.">
                    <IconUpload
                      value={s.facebookIcon}
                      onChange={(v) => set('facebookIcon', v)}
                      placeholder={<span className="grid size-full place-items-center rounded-full bg-[#1877F2] text-white"><Facebook className="size-4 fill-current" /></span>}
                    />
                  </Field>
                  <Field label="Địa chỉ" className="sm:col-span-2"><Input value={s.address} onChange={(e) => set('address', e.target.value)} /></Field>
                  <Field label="Giờ làm việc" className="sm:col-span-2"><Input value={s.workingHours} onChange={(e) => set('workingHours', e.target.value)} /></Field>
                </div>
              </Section>
      )}

      {tab === 'banner' && (
              <Section
                title="Trang chủ - Banner"
                icon={ImageIcon}
                desc="Carousel ảnh đầu trang chủ (chỉ ảnh, không chữ). Tự chuyển 6 giây, khách bấm được qua/lại."
              >
                <div className="grid gap-4">
                  <Field
                    label="Ảnh banner"
                    hint="Ảnh ngang tỉ lệ ~21:9, tối thiểu 1600px để không vỡ nét. Thứ tự hiển thị theo số trên ảnh."
                  >
                    <MultiImageUpload value={s.heroSlides} onChange={(v) => set('heroSlides', v)} maxDim={2000} />
                  </Field>
                  <Field label="Ghi chú footer"><Input value={s.footerNote} onChange={(e) => set('footerNote', e.target.value)} /></Field>
                </div>
              </Section>
      )}

      {tab === 'values' && (
              <Section title="Trang chủ - Cam kết dịch vụ" icon={ShieldCheck} desc="Dải 4 ô hiện ngay dưới banner trang chủ.">
                <div className="grid gap-3 sm:grid-cols-2">
                  {s.homeValues.map((v, i) => (
                    <div key={i} className="space-y-2 rounded-xl border bg-secondary/30 p-3">
                      <Input className="font-medium" value={v.title} onChange={(e) => setHomeValue(i, { title: e.target.value })} placeholder="Tiêu đề" />
                      <Input value={v.desc} onChange={(e) => setHomeValue(i, { desc: e.target.value })} placeholder="Mô tả ngắn" />
                    </div>
                  ))}
                </div>
              </Section>
      )}

      {tab === 'about' && (
              <Section title="Trang chủ - Giới thiệu" icon={Building2} desc="Khối giới thiệu công ty (ảnh bên phải, chữ bên trái).">
                <div className="grid gap-4">
                  <Field label="Nhãn nhỏ"><Input value={s.homeAbout.eyebrow} onChange={(e) => setHomeAbout({ eyebrow: e.target.value })} /></Field>
                  <Field label="Tiêu đề"><Input value={s.homeAbout.title} onChange={(e) => setHomeAbout({ title: e.target.value })} /></Field>
                  <Field label="Nội dung" hint="Để dòng trống giữa các đoạn để tách đoạn văn.">
                    <Textarea rows={5} value={s.homeAbout.body} onChange={(e) => setHomeAbout({ body: e.target.value })} />
                  </Field>
                  <Field label="Ảnh">
                    <ImageUpload value={s.homeAbout.image} onChange={(v) => setHomeAbout({ image: v })} aspect="wide" maxDim={1600} className="sm:max-w-md" />
                  </Field>
                </div>
              </Section>
      )}

      {tab === 'cats' && (
              <Section title="Trang chủ - Giới thiệu theo dòng xe" icon={Car} desc="Mỗi mục tự kéo xe thật khớp bộ lọc (số ghế/loại xe) để hiển thị bên dưới.">
                <HomeCategoryEditor rows={s.homeCategories} onChange={(v) => set('homeCategories', v)} vehicleTypes={vehicleTypes} />
              </Section>
      )}

      {tab === 'why' && (
              <Section title="Trang chủ - Vì sao chọn chúng tôi" icon={Users}>
                <div className="grid gap-4">
                  <Field label="Nhãn nhỏ"><Input value={s.homeWhyUs.eyebrow} onChange={(e) => setHomeWhyUs({ eyebrow: e.target.value })} /></Field>
                  <Field label="Tiêu đề"><Input value={s.homeWhyUs.title} onChange={(e) => setHomeWhyUs({ title: e.target.value })} /></Field>
                  <Field label="Nội dung"><Textarea rows={3} value={s.homeWhyUs.body} onChange={(e) => setHomeWhyUs({ body: e.target.value })} /></Field>
                  <Field label="Ảnh">
                    <ImageUpload value={s.homeWhyUs.image} onChange={(v) => setHomeWhyUs({ image: v })} aspect="wide" maxDim={1600} className="sm:max-w-md" />
                  </Field>
                  <div>
                    <div className="text-sm font-medium">4 mục nổi bật</div>
                    <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
                      {s.homeWhyUs.items.map((it, i) => (
                        <div key={i} className="space-y-2 rounded-xl border bg-secondary/30 p-3">
                          <Input className="font-medium" value={it.title} onChange={(e) => setWhyUsItem(i, { title: e.target.value })} placeholder="Tiêu đề" />
                          <Input value={it.desc} onChange={(e) => setWhyUsItem(i, { desc: e.target.value })} placeholder="Mô tả ngắn" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </Section>
      )}

      {tab === 'testi' && (
              <Section title="Trang chủ - Phản hồi khách hàng" icon={Star}>
                <TestimonialEditor rows={s.testimonials} onChange={(v) => set('testimonials', v)} />
              </Section>
      )}

      {tab === 'email' && <EmailSettingsSection companyName={s.companyName} />}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Các mục cấu hình - hiện thành menu dọc bên trái. */
const TABS: { k: string; label: string; icon: LucideIcon }[] = [
  { k: 'company', label: 'Thông tin doanh nghiệp', icon: Building2 },
  { k: 'contact', label: 'Liên hệ & mạng xã hội', icon: Phone },
  { k: 'banner', label: 'Trang chủ - Banner', icon: ImageIcon },
  { k: 'values', label: 'Trang chủ - Cam kết', icon: ShieldCheck },
  { k: 'about', label: 'Trang chủ - Giới thiệu', icon: Building2 },
  { k: 'cats', label: 'Trang chủ - Dòng xe', icon: Car },
  { k: 'why', label: 'Trang chủ - Vì sao chọn', icon: Users },
  { k: 'testi', label: 'Trang chủ - Phản hồi', icon: Star },
  { k: 'email', label: 'Email đặt xe (SMTP)', icon: Mail },
]


/* ---------------- Cấu hình Email đặt xe (SMTP) ---------------- */
function EmailSettingsSection({ companyName }: { companyName: string }) {
  const [cfg, setCfg] = useState<BookingEmailCfg>(DEFAULT_EMAIL_CFG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    fetchBookingEmail().then((c) => { if (c) setCfg(c) }).finally(() => setLoading(false))
  }, [])
  const set = <K extends keyof BookingEmailCfg>(k: K, v: BookingEmailCfg[K]) => setCfg((x) => ({ ...x, [k]: v }))

  const save = async () => {
    setSaving(true)
    const r = await saveBookingEmail(cfg)
    setSaving(false)
    if (r.ok) toast.success('Đã lưu cấu hình email.')
    else toast.error(r.msg ?? 'Lưu thất bại.')
  }

  const test = async () => {
    setTesting(true)
    const r = await sendBookingEmailEdge({
      name: 'Khách kiểm tra', phone: '0900 000 000', car: 'Toyota Vios 2023',
      pickup: 'self', note: 'Đây là email thử - nếu bạn nhận được nghĩa là SMTP đã hoạt động.',
      company: companyName, test: true,
    })
    setTesting(false)
    if (r.ok) toast.success('Đã gửi email thử - kiểm tra hộp thư.')
    else toast.error(r.msg ?? 'Gửi thử thất bại.')
  }

  return (
    <Section title="Email đặt xe (SMTP Gmail)" icon={Mail}>
      {loading ? (
        <div className="text-muted-foreground py-4 text-sm">Đang tải…</div>
      ) : (
        <div className="space-y-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <Checkbox checked={cfg.enabled} onCheckedChange={(v) => set('enabled', v === true)} />
            Bật gửi email xác nhận khi khách đặt xe
          </label>
          <p className="text-muted-foreground text-xs">
            Dùng Gmail + <b>App Password</b> (Google Account → Bảo mật → Xác minh 2 bước → Mật khẩu ứng dụng).
            Cần deploy Edge Function: <code>supabase functions deploy send-booking-email --no-verify-jwt</code>.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SMTP host"><Input value={cfg.smtp_host} onChange={(e) => set('smtp_host', e.target.value)} placeholder="smtp.gmail.com" /></Field>
            <Field label="SMTP port"><Input inputMode="numeric" value={String(cfg.smtp_port)} onChange={(e) => set('smtp_port', Number(e.target.value.replace(/\D/g, '')) || 465)} placeholder="465" /></Field>
            <Field label="Email gửi (Gmail)"><Input type="email" value={cfg.smtp_user} onChange={(e) => set('smtp_user', e.target.value)} placeholder="ban@gmail.com" /></Field>
            <Field label="App Password"><PasswordInput value={cfg.smtp_pass} onChange={(e) => set('smtp_pass', e.target.value)} placeholder="16 ký tự" /></Field>
            <Field label="Tên hiển thị người gửi"><Input value={cfg.mail_from} onChange={(e) => set('mail_from', e.target.value)} placeholder="Bình An Car" /></Field>
            <Field label="Email quản trị nhận thông báo" hint="Tuỳ chọn - nhận thông báo mỗi khi có khách đặt xe."><Input type="email" value={cfg.mail_to} onChange={(e) => set('mail_to', e.target.value)} placeholder="quantri@gmail.com" /></Field>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />} Lưu cấu hình email</Button>
            <Button variant="outline" onClick={test} disabled={testing}>{testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Gửi email thử</Button>
          </div>
        </div>
      )}
    </Section>
  )
}

/** Trình soạn "Giới thiệu theo dòng xe" - mỗi mục có ảnh/chữ riêng + bộ lọc để tự kéo xe thật. */
function HomeCategoryEditor({
  rows, onChange, vehicleTypes,
}: {
  rows: HomeCategoryItem[]
  onChange: (v: HomeCategoryItem[]) => void
  vehicleTypes: { id: string; name: string }[]
}) {
  const setRow = (i: number, patch: Partial<HomeCategoryItem>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const add = () => onChange([...rows, {
    id: `cat-${Date.now()}`, label: 'Dịch vụ cho thuê xe tự lái', title: '', desc: '', image: '', seats: null, vehicleTypeId: '',
  }])
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.id} className="space-y-3 rounded-xl border bg-secondary/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">Mục {i + 1}</span>
            <Button type="button" variant="ghost" size="icon" className="text-destructive" title="Xoá mục" onClick={() => remove(i)}><Trash2 className="h-4 w-4" /></Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} placeholder="Nhãn nhỏ (VD: Dịch vụ cho thuê xe tự lái)" />
            <Input className="font-medium" value={r.title} onChange={(e) => setRow(i, { title: e.target.value })} placeholder="Tiêu đề (VD: Xe 4 chỗ)" />
          </div>
          <Textarea rows={2} value={r.desc} onChange={(e) => setRow(i, { desc: e.target.value })} placeholder="Mô tả ngắn" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Lọc theo số ghế" hint="Để trống = không lọc theo số ghế.">
              <Input
                inputMode="numeric"
                value={r.seats ?? ''}
                onChange={(e) => setRow(i, { seats: e.target.value ? Number(e.target.value.replace(/\D/g, '')) || null : null })}
                placeholder="VD: 4"
              />
            </Field>
            <Field label="Lọc theo loại xe" hint="Để trống = không lọc theo loại xe.">
              <select
                className="border-input bg-background h-10 w-full rounded-md border px-3 text-sm"
                value={r.vehicleTypeId}
                onChange={(e) => setRow(i, { vehicleTypeId: e.target.value })}
              >
                <option value="">Tất cả loại xe</option>
                {vehicleTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </Field>
          </div>
          <ImageUpload value={r.image} onChange={(v) => setRow(i, { image: v })} aspect="wide" maxDim={1600} className="sm:max-w-md" />
        </div>
      ))}
      <Button type="button" variant="outline" onClick={add}><Plus className="h-4 w-4" /> Thêm mục</Button>
    </div>
  )
}

/** Trình soạn phản hồi khách hàng. */
function TestimonialEditor({ rows, onChange }: { rows: Testimonial[]; onChange: (v: Testimonial[]) => void }) {
  const setRow = (i: number, patch: Partial<Testimonial>) => onChange(rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)))
  const add = () => onChange([...rows, { id: `tm-${Date.now()}`, name: '', role: '', content: '', rating: 5, avatar: '' }])
  const remove = (i: number) => onChange(rows.filter((_, idx) => idx !== i))

  return (
    <div className="space-y-3">
      {rows.map((r, i) => (
        <div key={r.id} className="rounded-xl border bg-secondary/30 p-3">
          <div className="flex items-start gap-3">
            <IconUpload value={r.avatar} onChange={(v) => setRow(i, { avatar: v })} />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="grid gap-2 sm:grid-cols-2">
                <Input value={r.name} onChange={(e) => setRow(i, { name: e.target.value })} placeholder="Tên khách hàng" />
                <Input value={r.role} onChange={(e) => setRow(i, { role: e.target.value })} placeholder="Ghi chú (VD: Khách thuê xe SUV)" />
              </div>
              <Textarea rows={2} value={r.content} onChange={(e) => setRow(i, { content: e.target.value })} placeholder="Nội dung phản hồi" />
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" onClick={() => setRow(i, { rating: n })}>
                    <Star className={cn('h-4 w-4', n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground')} />
                  </button>
                ))}
              </div>
            </div>
            <Button type="button" variant="ghost" size="icon" className="text-destructive shrink-0" title="Xoá" onClick={() => remove(i)}><Trash2 className="h-4 w-4" /></Button>
          </div>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={add}><Plus className="h-4 w-4" /> Thêm phản hồi</Button>
    </div>
  )
}
