import {
  AlertCircle, Car, ExternalLink, Eye, FileText, Images, Loader2, Percent, Plus, Sparkles, Star,
  Upload, Wallet, X, type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { MediaPickerDialog } from '@/admin/components/media-picker'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Card, CardContent } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  useBrands, useCatalogOptions, useCreateModel, useModels, useVehicleTypes,
} from '@/features/catalog/hooks/use-catalog'
import { catalogIcon } from '@/features/catalog/icons'
import { cn } from '@/lib/utils'
import { useCar, useCreateCar, useUpdateCar } from '../hooks/use-admin-cars'
import { CAR_STATUS_OPTIONS } from '../admin-constants'
import { uploadCarImage } from '@/lib/backend'
import { discountedPrice, formatMoney } from '@/lib/format'
import { CAR_FORM_DEFAULTS, carSchema, type CarFormValues } from './car-schema'

const DISCOUNT_TYPE_OPTIONS = [
  { value: '', label: 'Không giảm giá' },
  { value: 'PERCENT', label: 'Giảm theo %' },
  { value: 'AMOUNT', label: 'Giảm số tiền (đ)' },
]

/** Giới hạn phần trăm giảm trong khoảng 0–100. */
const clampPercent = (s: string) => {
  const d = s.replace(/\D/g, '')
  return d ? String(Math.min(100, Number(d))) : ''
}

type Img = { url: string; isCover: boolean }

const onlyDigits = (s: string) => s.replace(/\D/g, '')
const groupVnd = (s: string) => {
  const d = onlyDigits(s)
  return d ? Number(d).toLocaleString('vi-VN') : ''
}
const formatPlate = (raw: string): string => {
  const s = raw.toUpperCase().replace(/[^0-9A-Z]/g, '')
  const m = s.match(/^(\d{0,2})([A-Z]{0,2})(\d{0,5})/)
  if (!m) return s
  const [, prov = '', letters = '', nums = ''] = m
  let out = prov + letters
  if (nums) out += '-' + (nums.length > 3 ? `${nums.slice(0, -2)}.${nums.slice(-2)}` : nums)
  return out
}

export function CarForm({
  mode,
  carId,
  formId = 'car-form',
  onDone,
  onDirtyChange,
  onSubmittingChange,
}: {
  mode: 'create' | 'edit'
  carId?: string
  /** Nút Lưu nằm ở thanh trên nên cần id để nối vào form qua thuộc tính form=. */
  formId?: string
  onDone?: () => void
  /** Báo ngược lên trang cha để chặn rời trang khi đang sửa dở. */
  onDirtyChange?: (dirty: boolean) => void
  onSubmittingChange?: (submitting: boolean) => void
}) {
  const navigate = useNavigate()
  const { data: car } = useCar(mode === 'edit' ? carId : undefined)
  const create = useCreateCar()
  const update = useUpdateCar(carId ?? '')

  const currentYear = useMemo(() => new Date().getFullYear(), [])

  // Ảnh và tiện ích nằm ngoài react-hook-form (giống cách quanlysanbong xử lý
  // ảnh/tiện ích của sân) vì chúng là danh sách thao tác bằng chuột.
  const [features, setFeatures] = useState<string[]>([])
  const [images, setImages] = useState<Img[]>([])
  const [listTouched, setListTouched] = useState(false)

  const [uploading, setUploading] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [addingModel, setAddingModel] = useState(false)
  const [newModelName, setNewModelName] = useState('')

  const {
    control, register, handleSubmit, reset, watch, setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<CarFormValues>({ resolver: zodResolver(carSchema), defaultValues: CAR_FORM_DEFAULTS })

  const brandId = watch('brandId')
  const daily = watch('daily')
  const discount = watch('discount')
  const discountType = watch('discountType')

  const { data: brands = [] } = useBrands()
  const { data: models = [] } = useModels(brandId)
  const { data: vehicleTypes = [] } = useVehicleTypes()
  const { data: seatCat = [] } = useCatalogOptions('SEATS')
  const { data: transCat = [] } = useCatalogOptions('TRANSMISSION')
  const { data: fuelCat = [] } = useCatalogOptions('FUEL')
  const { data: versionCat = [] } = useCatalogOptions('VERSION')
  const { data: featureOpts = [] } = useCatalogOptions('FEATURE')
  const { data: colorCat = [] } = useCatalogOptions('COLOR')
  const createModel = useCreateModel()

  const dirty = isDirty || listTouched
  useEffect(() => { onDirtyChange?.(dirty) }, [dirty, onDirtyChange])
  useEffect(() => { onSubmittingChange?.(isSubmitting) }, [isSubmitting, onSubmittingChange])

  const seatOpts = seatCat.length
    ? seatCat.map((o) => ({ value: o.value, label: o.label }))
    : [2, 4, 5, 7, 9, 16].map((n) => ({ value: String(n), label: `${n} chỗ` }))
  const yearOpts = Array.from({ length: currentYear + 1 - 2005 }, (_, i) => currentYear + 1 - i).map((y) => ({
    value: String(y), label: String(y),
  }))
  const colorOpts = colorCat.map((o) => ({ value: o.value, label: o.label }))
  const versionOpts = [
    { value: '', label: '- Không có -' },
    ...versionCat.map((o) => ({ value: o.value, label: o.label })),
  ]
  const transOpts = transCat.length
    ? transCat.map((o) => ({ value: o.value, label: o.label }))
    : [{ value: 'AUTOMATIC', label: 'Số tự động' }, { value: 'MANUAL', label: 'Số sàn' }]
  const fuelOpts = fuelCat.length
    ? fuelCat.map((o) => ({ value: o.value, label: o.label }))
    : [
        { value: 'GASOLINE', label: 'Xăng' }, { value: 'DIESEL', label: 'Dầu' },
        { value: 'ELECTRIC', label: 'Điện' }, { value: 'HYBRID', label: 'Hybrid' },
      ]

  const addModelInline = async () => {
    if (!brandId || !newModelName.trim()) return
    try {
      const m = await createModel.mutateAsync({ brandId, name: newModelName.trim() })
      setValue('modelId', m.id, { shouldDirty: true, shouldValidate: true })
      setNewModelName('')
      setAddingModel(false)
    } catch (e) {
      setError((e as { message?: string }).message ?? 'Không tạo được mẫu xe')
    }
  }

  useEffect(() => {
    if (!car) return
    const find = (k: string) => car.prices.find((p) => p.kind === k)?.amount
    reset({
      brandId: car.brandId,
      modelId: car.modelId,
      vehicleTypeId: car.vehicleTypeId ?? '',
      licensePlate: car.licensePlate ?? '',
      version: car.version ?? '',
      year: String(car.year),
      color: car.color ?? '',
      seats: String(car.seats),
      fuel: car.fuel,
      transmission: car.transmission,
      fuelConsumption: car.fuelConsumption != null ? String(car.fuelConsumption) : '',
      description: car.description ?? '',
      status: car.status,
      daily: String(find('DAILY') ?? ''),
      priceNote: car.priceNote ?? '',
      weekend: String(find('WEEKEND') ?? ''),
      holiday: String(find('HOLIDAY') ?? ''),
      monthly: String(find('MONTHLY') ?? ''),
      discount: car.discount ? String(car.discount) : '',
      discountType: car.discountType ?? '',
    })
    setFeatures(car.features)
    setImages(car.images.map((i) => ({ url: i.url, isCover: i.isCover })))
    setListTouched(false)
  }, [car, reset])

  const toggleFeature = (f: string) => {
    setListTouched(true)
    setFeatures((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]))
  }

  const addImage = (url: string) => {
    setListTouched(true)
    setImages((prev) => [...prev, { url, isCover: prev.length === 0 }])
  }
  /** Thêm nhiều ảnh chọn từ thư viện, bỏ qua ảnh xe này đã có. */
  const addImages = (urls: string[]) => {
    setListTouched(true)
    setImages((prev) => {
      const have = new Set(prev.map((i) => i.url))
      const fresh = urls.filter((u) => !have.has(u)).map((url, n) => ({ url, isCover: prev.length === 0 && n === 0 }))
      return [...prev, ...fresh]
    })
  }
  const onPickFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    setUploading(true)
    try {
      for (const file of files) {
        if (file.size > 5_000_000) { setError(`Ảnh "${file.name}" quá lớn (tối đa 5MB).`); continue }
        const url = await uploadCarImage(file)
        addImage(url)
      }
    } catch (err) {
      setError('Tải ảnh thất bại: ' + ((err as { message?: string }).message ?? ''))
    } finally { setUploading(false) }
  }
  const removeImage = (idx: number) => {
    setListTouched(true)
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx)
      if (next.length > 0 && !next.some((i) => i.isCover)) next[0]!.isCover = true
      return [...next]
    })
  }
  const setCover = (idx: number) => {
    setListTouched(true)
    setImages((prev) => prev.map((img, i) => ({ ...img, isCover: i === idx })))
  }
  const moveImage = (from: number, to: number) => {
    setListTouched(true)
    setImages((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved!)
      return next
    })
  }

  const onSubmit = async (values: CarFormValues) => {
    setError(null)
    const payload = {
      brand_id: values.brandId,
      model_id: values.modelId,
      vehicle_type_id: values.vehicleTypeId || null,
      name: values.version.trim() || null,
      license_plate: values.licensePlate || null,
      year: Number(values.year),
      color: values.color || null,
      seats: Number(values.seats),
      fuel: values.fuel as never,
      transmission: values.transmission as never,
      fuel_consumption: values.fuelConsumption ? Number(values.fuelConsumption) : null,
      features,
      description: values.description || null,
      daily_price: values.daily ? Number(values.daily) : null,
      price_note: values.priceNote.trim(),
      weekend_price: values.weekend ? Number(values.weekend) : null,
      holiday_price: values.holiday ? Number(values.holiday) : null,
      monthly_price: values.monthly ? Number(values.monthly) : null,
      discount: values.discountType && values.discount ? Number(values.discount) : 0,
      discount_type: values.discountType && values.discount ? values.discountType : null,
      status: values.status as 'AVAILABLE' | 'HIDDEN',
      imageList: images.map((i, n) => ({ url: i.url, is_cover: i.isCover, sort_no: n })),
    }

    try {
      if (mode === 'create') await create.mutateAsync(payload)
      else await update.mutateAsync(payload)
      onDirtyChange?.(false)
      if (onDone) onDone()
      else navigate('/admin/cars')
    } catch (err) {
      setError((err as { message?: string }).message ?? 'Lưu xe thất bại')
    }
  }

  /** Nút Lưu ở thanh trên nên phải tự cuộn tới ô lỗi, không thì không thấy lỗi ở đâu. */
  const onInvalid = () => {
    requestAnimationFrame(() => {
      document.querySelector('#' + formId + ' [data-invalid]')?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
  }

  return (
    <form id={formId} onSubmit={handleSubmit(onSubmit, onInvalid)}>
      {/* Lỗi lưu hiện ngay đầu trang - nút Lưu nằm trên thanh tiêu đề nên
          báo lỗi ở cuối trang sẽ bị bỏ sót. */}
      {error && (
        <div className="border-destructive/30 bg-destructive/10 text-destructive mb-4 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/*
        Bố cục hai cột kiểu WordPress: nội dung chính bên trái, các khối phụ
        (ảnh, hiển thị, tiện ích) bên phải và dính theo khi cuộn.
      */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_23rem]">
        {/* ══════════ Cột trái ══════════ */}
        <div className="min-w-0 space-y-4">
          {/* ---------- Thông tin xe ---------- */}
          <FormCard icon={Car} title="Thông tin xe">
            <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Biển số xe">
                <Controller
                  control={control}
                  name="licensePlate"
                  render={({ field }) => (
                    <Input
                      value={field.value}
                      onChange={(e) => field.onChange(formatPlate(e.target.value))}
                      placeholder="51L-173.45"
                    />
                  )}
                />
              </Field>
              <Field label="Loại xe">
                <Controller
                  control={control}
                  name="vehicleTypeId"
                  render={({ field }) => (
                    <Combobox
                      options={vehicleTypes.map((t) => ({ value: t.id, label: t.seats != null ? `${t.name} · ${t.seats} chỗ` : t.name }))}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Chọn loại xe"
                    />
                  )}
                />
              </Field>
              <Field label="Hãng xe" required error={errors.brandId?.message}>
                <Controller
                  control={control}
                  name="brandId"
                  render={({ field }) => (
                    <Combobox
                      options={brands.map((b) => ({ value: b.id, label: b.name, image: b.logo }))}
                      value={field.value}
                      onChange={(v) => { field.onChange(v); setValue('modelId', '', { shouldDirty: true }) }}
                      placeholder="Chọn hãng xe"
                    />
                  )}
                />
              </Field>
              <Field
                label="Mẫu xe"
                required
                error={errors.modelId?.message}
                action={brandId && !addingModel ? (
                  <button type="button" onClick={() => setAddingModel(true)} className="text-primary inline-flex items-center gap-0.5 text-xs font-medium hover:underline">
                    <Plus className="size-3" /> Tạo mẫu mới
                  </button>
                ) : undefined}
              >
                {addingModel ? (
                  <div className="flex gap-2">
                    <Input autoFocus value={newModelName} onChange={(e) => setNewModelName(e.target.value)} placeholder="Tên mẫu xe mới…"
                      onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), void addModelInline())} />
                    <Button type="button" size="sm" onClick={() => void addModelInline()} disabled={createModel.isPending || !newModelName.trim()}>
                      {createModel.isPending ? '…' : 'Tạo'}
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setAddingModel(false); setNewModelName('') }}>Huỷ</Button>
                  </div>
                ) : (
                  <Controller
                    control={control}
                    name="modelId"
                    render={({ field }) => (
                      <Combobox
                        options={models.map((m) => ({ value: m.id, label: m.name }))}
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!brandId}
                        placeholder={brandId ? 'Chọn mẫu xe' : 'Chọn hãng xe trước'}
                        emptyText={brandId ? 'Hãng chưa có mẫu - bấm "Tạo mẫu mới"' : 'Chọn hãng trước'}
                      />
                    )}
                  />
                )}
              </Field>
              <Field label="Phiên bản" action={<CatalogLink to="/admin/catalog/versions" />}>
                <Controller
                  control={control}
                  name="version"
                  render={({ field }) => (
                    <Combobox options={versionOpts} value={field.value} onChange={field.onChange} />
                  )}
                />
              </Field>
              <Field label="Màu sắc" action={<CatalogLink to="/admin/catalog/colors" />}>
                <Controller
                  control={control}
                  name="color"
                  render={({ field }) => (
                    <Combobox
                      options={[{ value: '', label: '- Chưa chọn -' }, ...colorOpts]}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Chọn màu xe"
                    />
                  )}
                />
              </Field>
            </div>

            {/* Thông số kỹ thuật - tách khối riêng cho đỡ rối với phần định danh xe */}
            <div className="border-border mt-5 border-t pt-4">
              <p className="text-muted-foreground mb-3 text-[11px] font-bold uppercase tracking-wider">Thông số</p>
              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                <Field label="Số ghế" error={errors.seats?.message}>
                  <Controller
                    control={control}
                    name="seats"
                    render={({ field }) => <Combobox options={seatOpts} value={field.value} onChange={field.onChange} searchable={false} />}
                  />
                </Field>
                <Field label="Năm sản xuất" error={errors.year?.message}>
                  <Controller
                    control={control}
                    name="year"
                    render={({ field }) => <Combobox options={yearOpts} value={field.value} onChange={field.onChange} />}
                  />
                </Field>
                <Field label="Truyền động">
                  <Controller
                    control={control}
                    name="transmission"
                    render={({ field }) => <Combobox options={transOpts} value={field.value} onChange={field.onChange} searchable={false} />}
                  />
                </Field>
                <Field label="Nhiên liệu">
                  <Controller
                    control={control}
                    name="fuel"
                    render={({ field }) => <Combobox options={fuelOpts} value={field.value} onChange={field.onChange} searchable={false} />}
                  />
                </Field>
                <Field label="Tiêu thụ (L/100km)">
                  <Input type="number" placeholder="VD: 7" {...register('fuelConsumption')} />
                </Field>
              </div>
            </div>
          </FormCard>

          {/* ---------- Giá thuê ---------- */}
          <FormCard icon={Wallet} title="Giá thuê tham khảo" note="Đơn vị: đồng">
            <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Giá ngày" error={errors.daily?.message} hint="Bỏ trống → website hiện “Liên hệ”">
                <Controller
                  control={control}
                  name="daily"
                  render={({ field }) => (
                    <Input inputMode="numeric" placeholder="800.000" value={groupVnd(field.value)}
                      onChange={(e) => field.onChange(onlyDigits(e.target.value))} />
                  )}
                />
              </Field>
              <Field label="Giá cuối tuần">
                <Controller
                  control={control}
                  name="weekend"
                  render={({ field }) => (
                    <Input inputMode="numeric" placeholder="900.000" value={groupVnd(field.value)}
                      onChange={(e) => field.onChange(onlyDigits(e.target.value))} />
                  )}
                />
              </Field>
              <Field label="Giá lễ / tết">
                <Controller
                  control={control}
                  name="holiday"
                  render={({ field }) => (
                    <Input inputMode="numeric" placeholder="1.200.000" value={groupVnd(field.value)}
                      onChange={(e) => field.onChange(onlyDigits(e.target.value))} />
                  )}
                />
              </Field>
              <Field label="Giá tháng">
                <Controller
                  control={control}
                  name="monthly"
                  render={({ field }) => (
                    <Input inputMode="numeric" placeholder="18.000.000" value={groupVnd(field.value)}
                      onChange={(e) => field.onChange(onlyDigits(e.target.value))} />
                  )}
                />
              </Field>
            </div>

            {/* Ghi chú giá: cho xe tính giá theo cách khác (chỉ nhận có tài, trọn gói…) */}
            <div className="bg-secondary/40 border-border mt-4 rounded-xl border p-4">
              <div className="mb-3 inline-flex items-center gap-2 text-sm font-semibold">
                <Wallet className="text-primary size-4" /> Ghi chú giá
                <span className="text-muted-foreground font-normal">(tùy chọn)</span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Controller
                  control={control}
                  name="priceNote"
                  render={({ field }) => (
                    <Input
                      className="sm:max-w-md"
                      placeholder="VD: 7.000.000đ / 100km / 10 tiếng"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                    />
                  )}
                />
                <p className="text-muted-foreground text-xs leading-relaxed">
                  Có ghi chú thì website hiện dòng này <b>thay cho giá ngày</b>.
                </p>
              </div>
            </div>

            {/* Giảm giá - nhập % hoặc số tiền, giá sau giảm hiện ngay bên cạnh */}
            <div className="bg-secondary/40 border-border mt-4 rounded-xl border p-4">
              <div className="mb-3 inline-flex items-center gap-2 text-sm font-semibold">
                <Percent className="text-primary size-4" /> Giảm giá
                <span className="text-muted-foreground font-normal">(tùy chọn)</span>
              </div>
              <div className="grid gap-x-4 gap-y-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label="Kiểu giảm giá">
                  <Controller
                    control={control}
                    name="discountType"
                    render={({ field }) => (
                      <Combobox
                        options={DISCOUNT_TYPE_OPTIONS}
                        value={field.value}
                        onChange={(v) => {
                          field.onChange(v as CarFormValues['discountType'])
                          if (!v) setValue('discount', '', { shouldDirty: true, shouldValidate: true })
                        }}
                        searchable={false}
                      />
                    )}
                  />
                </Field>
                <Field label={discountType === 'PERCENT' ? 'Phần trăm giảm (%)' : 'Số tiền giảm (đ)'} error={errors.discount?.message}>
                  <Controller
                    control={control}
                    name="discount"
                    render={({ field }) => (
                      discountType === 'PERCENT' ? (
                        <Input inputMode="numeric" placeholder="10" value={field.value}
                          onChange={(e) => field.onChange(clampPercent(e.target.value))} disabled={!discountType} />
                      ) : (
                        <Input inputMode="numeric" placeholder="100.000" value={groupVnd(field.value)}
                          onChange={(e) => field.onChange(onlyDigits(e.target.value))} disabled={!discountType} />
                      )
                    )}
                  />
                </Field>
                {(() => {
                  const base = Number(daily) || 0
                  const dv = Number(discount) || 0
                  const final = discountType && dv ? discountedPrice(base, dv, discountType) : base
                  const pct = base > 0 && final != null && final < base ? Math.round((1 - final / base) * 100) : 0
                  return (
                    <div className="bg-card border-border rounded-lg border px-4 py-2.5 sm:min-w-[11rem]">
                      <p className="text-muted-foreground text-xs">Giá sau giảm / ngày</p>
                      {base ? (
                        <p className="mt-0.5 flex items-baseline gap-2">
                          <span className="text-primary text-lg font-extrabold">{formatMoney(final)}đ</span>
                          {pct > 0 && (
                            <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[11px] font-bold text-white">-{pct}%</span>
                          )}
                        </p>
                      ) : (
                        <p className="text-muted-foreground mt-0.5 text-sm">Nhập giá ngày trước</p>
                      )}
                    </div>
                  )
                })()}
              </div>
            </div>
          </FormCard>

          {/* ---------- Mô tả ---------- */}
          <FormCard icon={FileText} title="Mô tả">
            <Textarea className="min-h-28" placeholder="Mô tả tình trạng xe, điểm nổi bật…" {...register('description')} />
          </FormCard>
        </div>

        {/* ══════════ Cột phải ══════════ */}
        <div className="space-y-4 xl:sticky xl:top-0">
          {/* ---------- Ảnh ---------- */}
          <FormCard icon={Images} title="Ảnh xe" note={images.length ? `${images.length} ảnh` : undefined}>
            {images.length === 0 ? (
              <div className="border-border rounded-xl border border-dashed px-4 py-6 text-center">
                {uploading ? <Loader2 className="text-primary mx-auto size-6 animate-spin" /> : <Images className="text-muted-foreground mx-auto size-6" />}
                <p className="mt-1.5 text-sm font-medium">{uploading ? 'Đang tải…' : 'Chưa có ảnh nào'}</p>
                <p className="text-muted-foreground text-xs">Ảnh đầu tiên sẽ là ảnh bìa</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <Button type="button" variant="brand" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                    <Upload className="size-4" /> Tải ảnh lên
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                    <Images className="size-4" /> Chọn từ thư viện
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {images.map((img, i) => (
                    <div
                      key={i}
                      draggable
                      onDragStart={() => setDragIdx(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => { if (dragIdx !== null) moveImage(dragIdx, i); setDragIdx(null) }}
                      onDragEnd={() => setDragIdx(null)}
                      className={cn(
                        'group border-border relative aspect-square cursor-move overflow-hidden rounded-lg border transition',
                        dragIdx === i && 'ring-primary opacity-40 ring-2',
                      )}
                    >
                      <img src={img.url} alt="" className="size-full object-cover" draggable={false} />
                      {img.isCover ? (
                        <span className="bg-primary text-primary-foreground absolute left-1 top-1 rounded px-1.5 py-0.5 text-[10px] font-semibold">Bìa</span>
                      ) : (
                        <span className="absolute left-1 top-1 grid size-5 place-items-center rounded bg-black/55 text-[10px] font-semibold text-white">{i + 1}</span>
                      )}
                      <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 px-1 py-0.5 opacity-0 transition group-hover:opacity-100">
                        <button type="button" onClick={() => setCover(i)} title="Đặt làm ảnh bìa">
                          <Star className={cn('size-4', img.isCover ? 'fill-amber-400 text-amber-400' : 'text-white')} />
                        </button>
                        <button type="button" onClick={() => removeImage(i)} title="Xoá ảnh"><X className="size-4 text-white" /></button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className={cn(
                      'border-border text-muted-foreground hover:border-primary/50 hover:text-primary',
                      'flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed',
                      uploading && 'opacity-60',
                    )}
                  >
                    {uploading ? <Loader2 className="size-5 animate-spin" /> : <Upload className="size-5" />}
                    <span className="text-[11px]">{uploading ? 'Đang tải…' : 'Tải lên'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="border-border text-muted-foreground hover:border-primary/50 hover:text-primary flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed"
                  >
                    <Images className="size-5" />
                    <span className="text-[11px]">Thư viện</span>
                  </button>
                </div>
                <p className="text-muted-foreground mt-2.5 text-xs">⭐ ảnh bìa · kéo thả để đổi thứ tự</p>
              </>
            )}

            {/* Ô nhập chung cho cả hai cách thêm ảnh ở trên */}
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" disabled={uploading} onChange={onPickFiles} />

          </FormCard>

          {/* ---------- Hiển thị (chỉ khi sửa xe đã có) ---------- */}
          {mode === 'edit' && (
            <FormCard icon={Eye} title="Hiển thị">
              <Controller
                control={control}
                name="status"
                render={({ field }) => <Combobox options={CAR_STATUS_OPTIONS} value={field.value} onChange={field.onChange} searchable={false} />}
              />
            </FormCard>
          )}

          {/* ---------- Tiện ích ---------- */}
          <FormCard
            icon={Sparkles}
            title="Tiện ích"
            note={features.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => { setListTouched(true); setFeatures([]) }}
                    className="hover:text-foreground underline-offset-2 hover:underline"
          >
                Bỏ chọn ({features.length})
              </button>
            ) : 'Chưa chọn mục nào'}
          >
            {featureOpts.length === 0 ? (
              <p className="text-muted-foreground text-sm">Chưa có tiện ích nào - thêm ở trang Danh mục › Tiện ích.</p>
            ) : (
              /* Cột phải hẹp nên tối đa 2 cột, chữ dài thì xuống dòng. */
              <div className="grid grid-cols-2 gap-2">
                {featureOpts.map((f) => {
                  const active = features.includes(f.value)
                  const Icon = catalogIcon(f.icon)
                  return (
                    <button type="button" key={f.id} onClick={() => toggleFeature(f.value)}
                      className={cn('flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[13px] leading-snug transition-colors',
                        active ? 'border-primary bg-primary/5 text-primary font-semibold' : 'border-border hover:border-primary/50 hover:bg-accent/40')}>
                      <Icon className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground')} />
                      <span className="min-w-0 break-words">{f.label}</span>
                    </button>
                  )
                })}
              </div>
            )}
          </FormCard>
        </div>
      </div>

      <MediaPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        taken={images.map((i) => i.url)}
        onPick={(urls) => {
          addImages(urls)
          toast.success(`Đã thêm ${urls.length} ảnh từ thư viện`)
        }}
      />
    </form>
  )
}

/** Liên kết nhỏ dẫn sang trang danh mục tương ứng, đặt ở góc phải nhãn trường. */
function CatalogLink({ to }: { to: string }) {
  return (
    <Link to={to} className="text-muted-foreground hover:text-primary inline-flex items-center gap-0.5 text-xs transition-colors">
      Quản lý <ExternalLink className="size-3" />
    </Link>
  )
}

/**
 * Một khối của form: thẻ trắng có thanh tiêu đề gạch chân.
 * Tiêu đề tách khỏi phần nhập giúp mắt bám nhóm nhanh hơn là kẻ ngang giữa thẻ.
 */
function FormCard({
  title,
  note,
  icon: Icon,
  children,
}: {
  title: string
  note?: ReactNode
  icon?: LucideIcon
  children: ReactNode
}) {
  return (
    <Card className="overflow-hidden">
      <div className="border-border bg-secondary/30 flex items-center gap-2.5 border-b px-5 py-3">
        {Icon && (
          <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-lg">
            <Icon className="size-4" />
          </span>
        )}
        <h3 className="text-sm font-bold">{title}</h3>
        {note && <span className="text-muted-foreground ml-auto text-xs">{note}</span>}
      </div>
      <CardContent className="p-5">{children}</CardContent>
    </Card>
  )
}
