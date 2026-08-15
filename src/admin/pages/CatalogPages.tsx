import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertTriangle, Building2, CarFront, Cog, Fuel, Images, Layers, Loader2, Palette, Pencil, Plus,
  Save, Search, Sparkles, Trash2, Upload, Users, X, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader } from '@/components/common/page-header'
import { MediaPickerDialog } from '@/admin/components/media-picker'
import { uploadMedia } from '@/features/content/api'
import { IconPicker } from '@/features/catalog/components/icon-picker'
import { catalogIcon } from '@/features/catalog/icons'
import {
  useAllModels, useBrands, useCatalogOptions, useCreateBrand, useCreateCatalogOption, useCreateModel,
  useCreateVehicleType, useDeleteBrand, useDeleteCatalogOption, useDeleteModel, useDeleteVehicleType,
  useUpdateBrand, useUpdateCatalogOption, useUpdateModel, useUpdateVehicleType, useVehicleTypes,
} from '@/features/catalog/hooks/use-catalog'
import { normalizeVN } from '@/lib/format'
import type { CatalogGroup } from '@/types'
import { cn } from '@/lib/utils'

const errMsg = (e: unknown, fallback: string) => (e as { message?: string })?.message ?? fallback

/* ==================================================================
   Khung 2 CỘT dùng chung: FORM bên trái · DANH SÁCH bên phải
   ================================================================== */
function TwoPane({
  crumb, subtitle, icon: Icon, formTitle, formHint, form, editing, onCancelEdit,
  count, search, onSearch, children,
}: {
  crumb: string
  subtitle: string
  icon: LucideIcon
  formTitle: string
  formHint?: string
  form: ReactNode
  /** Đang sửa mục nào đó - đổi màu thẻ form cho khỏi nhầm với thêm mới. */
  editing?: boolean
  onCancelEdit?: () => void
  count: number
  search: string
  onSearch: (v: string) => void
  children: ReactNode
}) {
  // Bấm Esc để thoát chế độ sửa, khỏi phải rê chuột tìm nút huỷ.
  useEffect(() => {
    if (!editing || !onCancelEdit) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancelEdit() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, onCancelEdit])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader items={[{ label: 'Danh mục xe' }, { label: crumb }]} subtitle={subtitle} />

      {/*
        Desktop: khung cao đúng bằng vùng nội dung, hai cột TỰ CUỘN bên trong nên
        breadcrumb luôn nằm yên. Mobile: xếp dọc, cuộn cả trang như bình thường.
      */}
      <div className="grid min-h-0 flex-1 items-start gap-4 lg:grid-cols-[21rem_minmax(0,1fr)] lg:items-stretch lg:overflow-hidden">
        {/* ── Trái: form thêm / sửa. Bọc trong div để thẻ cao vừa nội dung,
             không kéo dài hết cột như trước. ── */}
        <div className="min-w-0 lg:max-h-full lg:overflow-y-auto lg:pr-0.5">
          <Card className={cn('overflow-hidden', editing && 'ring-gold/50 ring-2')}>
            <div className={cn(
              'border-border flex items-center gap-2.5 border-b px-4 py-3',
              editing ? 'bg-gold/10' : 'bg-secondary/30',
            )}>
              <span className={cn(
                'grid size-8 shrink-0 place-items-center rounded-lg',
                editing ? 'bg-gold/20 text-gold' : 'bg-primary/10 text-primary',
              )}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-bold">{formTitle}</h2>
                {formHint && <p className="text-muted-foreground truncate text-[11px]">{formHint}</p>}
              </div>
              {editing && onCancelEdit && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  title="Huỷ sửa (Esc)"
                  className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-7 shrink-0 place-items-center rounded-lg"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <CardContent className="p-4">{form}</CardContent>
          </Card>
        </div>

        {/* ── Phải: danh sách ── */}
        <Card className="flex min-h-0 flex-col lg:max-h-full">
          <CardContent className="flex min-h-0 flex-1 flex-col p-0">
            <div className="border-border flex shrink-0 flex-wrap items-center justify-between gap-2 border-b p-3">
              <span className="bg-primary/10 text-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold">
                {count} mục
              </span>
              <div className="relative w-full sm:w-64">
                <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2" />
                <Input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Tìm trong danh sách…" className="pl-8" />
              </div>
            </div>
            <div className="min-h-0 flex-1 lg:overflow-y-auto">{children}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

/** Nút Lưu / Thêm dùng chung ở cuối mọi form danh mục. */
function FormActions({ editing, pending, addLabel, onCancel }: {
  editing: boolean; pending: boolean; addLabel: string; onCancel: () => void
}) {
  return (
    <div className="flex gap-2 pt-1">
      <Button type="submit" variant="brand" className="flex-1" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : editing ? <Save className="size-4" /> : <Plus className="size-4" />}
        {editing ? 'Lưu thay đổi' : addLabel}
      </Button>
      {editing && (
        <Button type="button" variant="outline" onClick={onCancel} title="Huỷ sửa (Esc)">
          <X className="size-4" /> Huỷ
        </Button>
      )}
    </div>
  )
}

/** Một dòng trong danh sách bên phải. */
function Row({
  icon, iconNode, title, desc, badge, active, onEdit, onDelete,
}: {
  icon?: LucideIcon
  iconNode?: ReactNode
  title: string
  desc?: string
  badge?: string
  active?: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const Icon = icon
  return (
    <div
      className={cn(
        'border-border hover:bg-accent/40 flex items-center gap-3 border-b px-4 py-3 transition-colors last:border-b-0',
        active && 'bg-primary/5',
      )}
    >
      <span className="bg-secondary text-muted-foreground grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg">
        {iconNode ?? (Icon ? <Icon className="size-[18px]" /> : null)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {desc && <p className="text-muted-foreground truncate text-xs">{desc}</p>}
      </div>
      {badge && <span className="text-muted-foreground shrink-0 text-xs">{badge}</span>}
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="icon" onClick={onEdit} title="Sửa"><Pencil className="size-4" /></Button>
        <Button variant="ghost" size="icon" onClick={onDelete} title="Xoá"><Trash2 className="text-destructive size-4" /></Button>
      </div>
    </div>
  )
}

function ListState({ loading, empty, emptyText }: { loading: boolean; empty: boolean; emptyText: string }) {
  if (loading) return <div className="space-y-2 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
  if (empty) return <EmptyState title={emptyText} description="Dùng form bên trái để thêm mục mới." />
  return null
}

/* ==================================================================
   HÃNG XE
   ================================================================== */
export function BrandsPage() {
  const { data: brands = [], isLoading } = useBrands()
  const create = useCreateBrand()
  const update = useUpdateBrand()
  const del = useDeleteBrand()

  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [logo, setLogo] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const logoRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const pending = create.isPending || update.isPending

  /** Cảnh báo sớm khi tên đã tồn tại - đỡ phải bấm Lưu mới biết bị trùng. */
  const dupName = useMemo(() => {
    const q = normalizeVN(name)
    return !!q && brands.some((b) => b.id !== editing && normalizeVN(b.name) === q)
  }, [brands, name, editing])

  const reset = () => { setEditing(null); setName(''); setLogo(''); setErr(null) }
  const startEdit = (b: { id: string; name: string; logo?: string | null }) => {
    setEditing(b.id); setName(b.name); setLogo(b.logo ?? ''); setErr(null)
    nameRef.current?.focus()
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) { setErr('Nhập tên hãng'); return }
    try {
      const payload = { name: name.trim(), logo: logo.trim() || undefined }
      if (editing) await update.mutateAsync({ id: editing, input: payload })
      else await create.mutateAsync(payload)
      toast.success(editing ? 'Đã lưu hãng xe' : 'Đã thêm hãng xe')
      reset()
    } catch (e2) { setErr(errMsg(e2, 'Không lưu được hãng')) }
  }

  const shown = brands.filter((b) => !search || normalizeVN(b.name).includes(normalizeVN(search)))

  return (
    <>
      <TwoPane
        crumb="Hãng xe"
        subtitle="Hãng xe hiện ở bộ lọc kho xe và trang chi tiết xe."
        icon={Building2}
        formTitle={editing ? 'Sửa hãng xe' : 'Thêm hãng xe'}
        formHint={editing ? 'Đang sửa mục đã chọn' : 'Logo nên là ảnh PNG nền trong suốt'}
        editing={!!editing}
        onCancelEdit={reset}
        count={brands.length}
        search={search}
        onSearch={setSearch}
        form={
          <form onSubmit={onSubmit} className="space-y-3.5">
            <Field label="Tên hãng" required error={err ?? undefined} hint={dupName ? undefined : undefined}>
              <Input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Mazda" />
            </Field>
            {dupName && (
              <p className="border-gold/40 bg-gold/10 text-gold-foreground flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Đã có hãng tên “{name.trim()}” trong danh sách.
              </p>
            )}

            <Field label="Logo" hint="Bỏ trống cũng được - danh sách sẽ hiện icon mặc định.">
              <div className="flex items-start gap-3">
                <span className="border-border grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border bg-white">
                  {logo
                    ? <img src={logo} alt="" className="size-full object-contain p-1" />
                    : <Building2 className="text-muted-foreground/40 size-6" />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => logoRef.current?.click()}>
                    {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                    {uploading ? 'Đang tải…' : 'Tải ảnh lên'}
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                    <Images className="size-4" /> Chọn từ thư viện
                  </Button>
                  {logo && (
                    <button type="button" onClick={() => setLogo('')} className="text-destructive text-xs hover:underline">
                      Xoá logo
                    </button>
                  )}
                  <input
                    ref={logoRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0]
                      e.target.value = ''
                      if (!file) return
                      setUploading(true)
                      try { setLogo(await uploadMedia(file, 'brands')) }
                      catch (e2) { setErr(errMsg(e2, 'Tải logo thất bại')) }
                      finally { setUploading(false) }
                    }}
                  />
                </div>
              </div>
            </Field>

            <FormActions editing={!!editing} pending={pending} addLabel="Thêm hãng" onCancel={reset} />
          </form>
        }
      >
        <ListState loading={isLoading} empty={shown.length === 0} emptyText="Chưa có hãng xe nào" />
        {shown.map((b) => (
          <Row
            key={b.id}
            active={editing === b.id}
            iconNode={b.logo
              ? <img src={b.logo} alt="" className="size-8 object-contain" />
              : <Building2 className="size-[18px]" />}
            title={b.name}
            desc={`${b.modelCount ?? 0} dòng xe`}
            badge={`${b.carCount ?? 0} xe`}
            onEdit={() => startEdit(b)}
            onDelete={() => setRemoving({ id: b.id, name: b.name })}
          />
        ))}
      </TwoPane>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        multiple={false}
        onPick={(urls) => urls[0] && setLogo(urls[0])}
      />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Xoá hãng "${removing?.name}"?`}
        description="Mọi dòng xe thuộc hãng này cũng bị xoá. Không thể hoàn tác."
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, {
          onSuccess: () => { toast.success('Đã xoá hãng xe'); setRemoving(null); if (editing === removing.id) reset() },
          onError: (e) => toast.error(errMsg(e, 'Không xoá được - hãng còn xe đang dùng')),
        })}
      />
    </>
  )
}

/* ==================================================================
   DÒNG XE
   ================================================================== */
export function ModelsPage() {
  const { data: brands = [] } = useBrands()
  const { data: models = [], isLoading } = useAllModels()
  const create = useCreateModel()
  const update = useUpdateModel()
  const del = useDeleteModel()

  const [editing, setEditing] = useState<string | null>(null)
  const [brandId, setBrandId] = useState('')
  const [name, setName] = useState('')
  const [segment, setSegment] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filterBrand, setFilterBrand] = useState('all')
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const pending = create.isPending || update.isPending

  const brandName = (id: string) => brands.find((b) => b.id === id)?.name ?? '-'
  const nameRef = useRef<HTMLInputElement>(null)

  /** Trùng tên trong CÙNG hãng mới là trùng - hai hãng khác nhau được đặt trùng tên. */
  const dupName = useMemo(() => {
    const q = normalizeVN(name)
    return !!q && !!brandId && models.some((m) => m.id !== editing && m.brandId === brandId && normalizeVN(m.name) === q)
  }, [models, name, brandId, editing])

  const reset = () => { setEditing(null); setName(''); setSegment(''); setErr(null) }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!brandId) { setErr('Chọn hãng xe'); return }
    if (!name.trim()) { setErr('Nhập tên dòng xe'); return }
    try {
      const payload = { name: name.trim(), segment: segment.trim() || undefined }
      if (editing) await update.mutateAsync({ id: editing, input: payload })
      else await create.mutateAsync({ brandId, ...payload })
      toast.success(editing ? 'Đã lưu dòng xe' : 'Đã thêm dòng xe')
      reset()
    } catch (e2) { setErr(errMsg(e2, 'Không lưu được dòng xe')) }
  }

  const shown = models.filter((m) => {
    if (filterBrand !== 'all' && m.brandId !== filterBrand) return false
    if (search && !normalizeVN(`${m.name} ${brandName(m.brandId)}`).includes(normalizeVN(search))) return false
    return true
  })

  return (
    <>
      <TwoPane
        icon={CarFront}
        editing={!!editing}
        onCancelEdit={reset}
        crumb="Dòng xe"
        subtitle="Dòng xe luôn thuộc một hãng (VD: Mazda → CX-5)."
        formTitle={editing ? 'Sửa dòng xe' : 'Thêm dòng xe'}
        count={models.length}
        search={search}
        onSearch={setSearch}
        form={
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Hãng xe" required>
              <Select value={brandId} onValueChange={setBrandId} disabled={!!editing}>
                <SelectTrigger><SelectValue placeholder="Chọn hãng" /></SelectTrigger>
                <SelectContent>{brands.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </Field>
            <Field label="Tên dòng xe" required error={err ?? undefined}>
              <Input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: CX-5" />
            </Field>
            {dupName && (
              <p className="border-gold/40 bg-gold/10 text-gold flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Hãng này đã có dòng xe cùng tên.
              </p>
            )}
            <Field label="Phân khúc (tuỳ chọn)">
              <Input value={segment} onChange={(e) => setSegment(e.target.value)} placeholder="VD: C-SUV" />
            </Field>
            <FormActions editing={!!editing} pending={pending} addLabel="Thêm dòng" onCancel={reset} />
          </form>
        }
      >
        <div className="border-border border-b p-3">
          <Select value={filterBrand} onValueChange={setFilterBrand}>
            <SelectTrigger className="w-full sm:w-56"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả hãng xe</SelectItem>
              {brands.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <ListState loading={isLoading} empty={shown.length === 0} emptyText="Chưa có dòng xe nào" />
        {shown.map((m) => (
          <Row
            key={m.id}
            active={editing === m.id}
            icon={CarFront}
            title={m.name}
            desc={`${brandName(m.brandId)}${m.segment ? ` · ${m.segment}` : ''}`}
            badge={`${m.carCount ?? 0} xe`}
            onEdit={() => { setEditing(m.id); setBrandId(m.brandId); setName(m.name); setSegment(m.segment ?? ''); setErr(null); nameRef.current?.focus() }}
            onDelete={() => setRemoving({ id: m.id, name: m.name })}
          />
        ))}
      </TwoPane>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Xoá dòng xe "${removing?.name}"?`}
        description="Hành động này không thể hoàn tác."
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, {
          onSuccess: () => { toast.success('Đã xoá dòng xe'); setRemoving(null); if (editing === removing.id) reset() },
          onError: (e) => toast.error(errMsg(e, 'Không xoá được - dòng xe còn xe đang dùng')),
        })}
      />
    </>
  )
}

/* ==================================================================
   LOẠI XE
   ================================================================== */
export function VehicleTypesPage() {
  const { data: types = [], isLoading } = useVehicleTypes()
  const create = useCreateVehicleType()
  const update = useUpdateVehicleType()
  const del = useDeleteVehicleType()

  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [seats, setSeats] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [description, setDescription] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const pending = create.isPending || update.isPending

  const nameRef = useRef<HTMLInputElement>(null)

  const reset = () => { setEditing(null); setName(''); setSeats(''); setSortOrder('0'); setDescription(''); setErr(null) }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) { setErr('Nhập tên loại xe'); return }
    try {
      const payload = {
        name: name.trim(),
        seats: seats ? Number(seats) : undefined,
        sortOrder: Number(sortOrder) || 0,
        description: description.trim() || undefined,
      }
      if (editing) await update.mutateAsync({ id: editing, input: payload })
      else await create.mutateAsync(payload)
      toast.success(editing ? 'Đã lưu loại xe' : 'Đã thêm loại xe')
      reset()
    } catch (e2) { setErr(errMsg(e2, 'Không lưu được loại xe')) }
  }

  const shown = types.filter((t) => !search || normalizeVN(t.name).includes(normalizeVN(search)))

  return (
    <>
      <TwoPane
        icon={CarFront}
        editing={!!editing}
        onCancelEdit={reset}
        crumb="Loại xe"
        subtitle="Kiểu dáng thân xe: Sedan, SUV, MPV, Bán tải…"
        formTitle={editing ? 'Sửa loại xe' : 'Thêm loại xe'}
        formHint="Số nhỏ ở ô thứ tự sẽ hiện trước trong bộ lọc."
        count={types.length}
        search={search}
        onSearch={setSearch}
        form={
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Tên loại xe" required error={err ?? undefined}>
              <Input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: 5 chỗ (CUV Gầm cao)" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Số ghế"><Input type="number" value={seats} onChange={(e) => setSeats(e.target.value)} placeholder="5" /></Field>
              <Field label="Thứ tự"><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} /></Field>
            </div>
            <Field label="Mô tả (tuỳ chọn)">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <FormActions editing={!!editing} pending={pending} addLabel="Thêm loại" onCancel={reset} />
          </form>
        }
      >
        <ListState loading={isLoading} empty={shown.length === 0} emptyText="Chưa có loại xe nào" />
        {shown.map((t) => (
          <Row
            key={t.id}
            active={editing === t.id}
            icon={CarFront}
            title={t.name}
            desc={[t.seats ? `${t.seats} chỗ` : null, t.description].filter(Boolean).join(' · ') || undefined}
            badge={`${t.carCount ?? 0} xe`}
            onEdit={() => {
              setEditing(t.id); setName(t.name); setSeats(t.seats?.toString() ?? '')
              setSortOrder(t.sortOrder?.toString() ?? '0'); setDescription(t.description ?? ''); setErr(null)
              nameRef.current?.focus()
            }}
            onDelete={() => setRemoving({ id: t.id, name: t.name })}
          />
        ))}
      </TwoPane>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Xoá loại xe "${removing?.name}"?`}
        description="Xe đang dùng loại này sẽ chuyển về “chưa phân loại”."
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, {
          onSuccess: () => { toast.success('Đã xoá loại xe'); setRemoving(null); if (editing === removing.id) reset() },
          onError: (e) => toast.error(errMsg(e, 'Không xoá được')),
        })}
      />
    </>
  )
}

/* ==================================================================
   NHÓM TUỲ CHỌN (số ghế, truyền động, nhiên liệu, tiện ích, phiên bản, màu sắc)
   ================================================================== */
type GroupCfg = {
  title: string
  crumb: string
  desc: string
  icon: LucideIcon
  valueKind: 'number' | 'text' | 'enum'
  valuePlaceholder?: string
  labelPlaceholder?: string
  /** Nhãn của ô "giá trị" - đặt tên cụ thể dễ hiểu hơn chữ "Giá trị" chung chung. */
  valueLabel?: string
  enumValues?: { value: string; label: string }[]
  autoLabel?: (v: string) => string
  /** FEATURE chọn thêm icon lucide, lưu ở cột `icon`. */
  extra?: 'icon'
}

export const GROUP_CFG: Record<CatalogGroup, GroupCfg> = {
  SEATS: {
    title: 'Số ghế', crumb: 'Số ghế', icon: Users,
    desc: 'Số chỗ ngồi hiển thị khi thêm xe & bộ lọc.',
    valueKind: 'number', valueLabel: 'Số chỗ', valuePlaceholder: 'VD: 5', labelPlaceholder: 'VD: 5 chỗ',
    autoLabel: (v) => `${v} chỗ`,
  },
  YEAR: {
    title: 'Năm sản xuất', crumb: 'Năm sản xuất', icon: Layers,
    desc: 'Các năm cho phép chọn khi thêm xe.',
    valueKind: 'number', valueLabel: 'Năm', valuePlaceholder: 'VD: 2024', labelPlaceholder: 'VD: 2024', autoLabel: (v) => v,
  },
  TRANSMISSION: {
    title: 'Truyền động', crumb: 'Truyền động', icon: Cog,
    desc: 'Loại hộp số - danh sách cố định, chỉ đổi được tên hiển thị.',
    valueKind: 'enum', valueLabel: 'Loại hộp số',
    labelPlaceholder: 'VD: Số tự động',
    enumValues: [{ value: 'AUTOMATIC', label: 'Số tự động' }, { value: 'MANUAL', label: 'Số sàn' }],
  },
  FUEL: {
    title: 'Nhiên liệu', crumb: 'Nhiên liệu', icon: Fuel,
    desc: 'Loại nhiên liệu - danh sách cố định, chỉ đổi được tên hiển thị.',
    valueKind: 'enum', valueLabel: 'Loại nhiên liệu', labelPlaceholder: 'VD: Xăng',
    enumValues: [
      { value: 'GASOLINE', label: 'Xăng' }, { value: 'DIESEL', label: 'Dầu' },
      { value: 'ELECTRIC', label: 'Điện' }, { value: 'HYBRID', label: 'Hybrid' },
    ],
  },
  FEATURE: {
    title: 'Tiện ích', crumb: 'Tiện ích', icon: Sparkles,
    desc: 'Tiện nghi/trang bị của xe - mỗi mục một icon.',
    valueKind: 'text', labelPlaceholder: 'VD: Cửa sổ trời', extra: 'icon',
  },
  VERSION: {
    title: 'Phiên bản', crumb: 'Phiên bản', icon: Layers,
    desc: 'Trim/bản của dòng xe: Luxury, Premium, Signature…',
    valueKind: 'text', labelPlaceholder: 'VD: Bản Signature',
  },
  COLOR: {
    title: 'Màu sắc', crumb: 'Màu sắc', icon: Palette,
    desc: 'Màu ngoại thất để chọn khi thêm xe và lọc ở kho xe. Chỉ cần nhập tên màu.',
    valueKind: 'text', labelPlaceholder: 'VD: Trắng ngọc trai',
  },
}

export function CatalogOptionsPage({ group }: { group: CatalogGroup }) {
  const cfg = GROUP_CFG[group]
  const { data: options = [], isLoading } = useCatalogOptions(group)
  const create = useCreateCatalogOption()
  const update = useUpdateCatalogOption()
  const del = useDeleteCatalogOption()

  const [editing, setEditing] = useState<string | null>(null)
  const [value, setValue] = useState('')
  /** Mã gốc của mục đang sửa - giữ nguyên để xe cũ đang dùng không bị mất tham chiếu. */
  const [origValue, setOrigValue] = useState('')
  const [label, setLabel] = useState('')
  const [icon, setIcon] = useState('')
  const [sortOrder, setSortOrder] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [removing, setRemoving] = useState<{ id: string; label: string } | null>(null)
  const pending = create.isPending || update.isPending

  const isEnum = cfg.valueKind === 'enum'
  // Nhóm chữ (tiện ích, phiên bản, màu sắc): mã và tên hiển thị luôn trùng nhau
  // nên chỉ hỏi MỘT ô tên, khỏi bắt người dùng đoán "giá trị" là gì.
  const isText = cfg.valueKind === 'text'
  const nextOrder = useMemo(() => (options.at(-1)?.sortOrder ?? 0) + 1, [options])
  const usedValues = options.map((o) => o.value)
  const enumAvail = (cfg.enumValues ?? []).filter((ev) => !usedValues.includes(ev.value) || ev.value === value)
  const enumFull = isEnum && enumAvail.length === 0 && !editing

  // Đổi nhóm → dọn form.
  useEffect(() => {
    setEditing(null); setValue(''); setOrigValue(''); setLabel(''); setIcon(''); setSortOrder(''); setErr(null); setSearch('')
  }, [group])

  const reset = () => {
    setEditing(null); setValue(''); setOrigValue(''); setLabel(''); setIcon(''); setSortOrder(''); setErr(null)
  }

  const pickEnum = (v: string) => {
    setValue(v)
    const found = cfg.enumValues?.find((e) => e.value === v)
    if (found && !label) setLabel(found.label)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)

    if (isText) {
      // Sửa mục cũ thì giữ nguyên mã đã lưu; thêm mới thì lấy luôn tên làm mã.
      const nameText = label.trim()
      if (!nameText) { setErr('Nhập tên'); return }
      await save(editing ? origValue : nameText, nameText)
      return
    }

    const finalValue = value.trim()
    if (!finalValue) { setErr('Nhập giá trị'); return }
    await save(finalValue, label.trim() || cfg.autoLabel?.(finalValue) || finalValue)
  }

  const save = async (finalValue: string, finalLabel: string) => {
    const payload = {
      value: finalValue,
      label: finalLabel,
      icon: icon || undefined,
      sortOrder: sortOrder ? Number(sortOrder) : nextOrder,
    }
    try {
      if (editing) await update.mutateAsync({ id: editing, input: payload })
      else await create.mutateAsync({ group, ...payload })
      toast.success(editing ? 'Đã lưu' : 'Đã thêm mục')
      reset()
    } catch (e2) { setErr(errMsg(e2, 'Không lưu được mục')) }
  }

  const shown = options.filter((o) => !search || normalizeVN(`${o.label} ${o.value}`).includes(normalizeVN(search)))

  return (
    <>
      <TwoPane
        icon={cfg.icon}
        editing={!!editing}
        onCancelEdit={reset}
        crumb={cfg.crumb}
        subtitle={cfg.desc}
        formTitle={editing ? `Sửa · ${cfg.title}` : `Thêm · ${cfg.title}`}
        formHint={isEnum ? 'Danh sách cố định theo hệ thống - chỉ đổi được tên hiển thị.' : undefined}
        count={options.length}
        search={search}
        onSearch={setSearch}
        form={
          <form onSubmit={onSubmit} className="space-y-4">
            {isText ? (
              /* Một ô duy nhất: nhập tên là xong. */
              <Field
                label="Tên"
                required
                error={err ?? undefined}
                hint={editing && origValue !== label ? `Mã đã lưu: ${origValue} (giữ nguyên để xe cũ không mất dữ liệu)` : undefined}
              >
                <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={cfg.labelPlaceholder} />
              </Field>
            ) : (
              <>
                <Field label={cfg.valueLabel ?? 'Giá trị'} required error={err ?? undefined}>
                  {isEnum ? (
                    enumFull ? (
                      <div className="border-border bg-secondary/50 text-muted-foreground rounded-lg border px-3 py-2 text-[13px] leading-relaxed">
                        Nhóm này đã khai báo đủ {cfg.enumValues?.length} giá trị hệ thống. Muốn sửa tên
                        hiển thị thì bấm nút sửa ở danh sách bên phải.
                      </div>
                    ) : (
                      <Select value={value} onValueChange={pickEnum} disabled={Boolean(editing)}>
                        <SelectTrigger><SelectValue placeholder="Chọn giá trị" /></SelectTrigger>
                        <SelectContent>
                          {enumAvail.map((ev) => <SelectItem key={ev.value} value={ev.value}>{ev.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )
                  ) : (
                    <Input
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={cfg.valuePlaceholder}
                      inputMode={cfg.valueKind === 'number' ? 'numeric' : undefined}
                    />
                  )}
                </Field>

                <Field label="Tên hiển thị" hint={cfg.autoLabel ? 'Bỏ trống sẽ tự sinh từ giá trị.' : undefined}>
                  <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={cfg.labelPlaceholder} />
                </Field>
              </>
            )}

            {cfg.extra === 'icon' && (
              <Field label="Biểu tượng">
                <IconPicker value={icon} onChange={setIcon} />
              </Field>
            )}

            <Field label="Thứ tự hiển thị" hint="Bỏ trống sẽ xếp cuối danh sách.">
              <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} placeholder={String(nextOrder)} />
            </Field>

            <FormActions editing={!!editing} pending={pending || enumFull} addLabel="Thêm mục" onCancel={reset} />

          </form>
        }
      >
        <ListState loading={isLoading} empty={shown.length === 0} emptyText={`Chưa có mục ${cfg.title.toLowerCase()} nào`} />
        {shown.map((o) => {
          const Icon = o.icon ? catalogIcon(o.icon) : cfg.icon
          return (
            <Row
              key={o.id}
              active={editing === o.id}
              iconNode={<Icon className="size-[18px]" />}
              title={o.label}
              desc={o.value === o.label ? undefined : `Mã: ${o.value}`}
              badge={`#${o.sortOrder}`}
              onEdit={() => {
                setEditing(o.id); setValue(o.value); setOrigValue(o.value); setLabel(o.label)
                setIcon(o.icon ?? ''); setSortOrder(String(o.sortOrder)); setErr(null)
              }}
              onDelete={() => setRemoving({ id: o.id, label: o.label })}
            />
          )
        })}
      </TwoPane>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Xoá "${removing?.label}"?`}
        description="Mục này sẽ không còn xuất hiện khi thêm xe và ở bộ lọc."
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, {
          onSuccess: () => { toast.success('Đã xoá'); setRemoving(null); if (editing === removing.id) reset() },
          onError: (e) => toast.error(errMsg(e, 'Không xoá được')),
        })}
      />
    </>
  )
}
