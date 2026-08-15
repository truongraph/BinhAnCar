import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowUpDown, Car as CarIcon, ChevronLeft, ChevronRight, Download, Eye, EyeOff,
  MoreHorizontal, Pencil, Plus, Search, SlidersHorizontal, Trash2, X,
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
import { CarInfoModal } from '@/admin/components/car-info-modal'
import { ImageHoverPreview } from '@/admin/components/image-hover-preview'
import {
  CAR_STATUS_OPTIONS, FUEL_OPTIONS, TRANSMISSION_OPTIONS, carDisplayStatus, carStatusKey,
} from '@/features/cars/admin-constants'
import { useAdminCars, useDeleteCar, useSetCarHidden } from '@/features/cars/hooks/use-admin-cars'
import { useBrands, useVehicleTypes } from '@/features/catalog/hooks/use-catalog'
import type { CarListItem } from '@/features/cars/types'
import { formatVnd, normalizeVN } from '@/lib/format'
import { cn } from '@/lib/utils'

const label = (opts: { value: string; label: string }[], v: string) => opts.find((o) => o.value === v)?.label ?? v

/** Tab lọc theo trạng thái hiển thị của xe. */
const TABS = [
  { k: 'all', label: 'Tất cả' },
  { k: 'available', label: 'Đang hiển thị' },
  { k: 'hidden', label: 'Tạm ẩn' },
] as const

const SORTS = [
  { value: 'newest', label: 'Mới thêm trước' },
  { value: 'price-desc', label: 'Giá cao → thấp' },
  { value: 'price-asc', label: 'Giá thấp → cao' },
  { value: 'name', label: 'Tên A → Z' },
  { value: 'year-desc', label: 'Xe đời mới trước' },
]

const carName = (c: CarListItem) => [c.brand, c.model, c.version].filter(Boolean).join(' ')

export function CarsAdmin() {
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [brand, setBrand] = useState('all')
  const [vtype, setVtype] = useState('all')
  const [fuel, setFuel] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [removing, setRemoving] = useState<CarListItem | null>(null)
  const [hiding, setHiding] = useState<CarListItem | null>(null)
  const [viewCarId, setViewCarId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState<string[] | null>(null)

  const { data, isLoading, isError } = useAdminCars()
  const del = useDeleteCar()
  const setHidden = useSetCarHidden()
  const { data: brands = [] } = useBrands()
  const { data: vehicleTypes = [] } = useVehicleTypes()

  /* ---------- Lọc ----------
     Tách hai bước: lọc theo bộ lọc trước (base) để đếm số xe cho từng tab,
     rồi mới lọc theo tab. Nhờ vậy con số trên tab luôn khớp bộ lọc đang bật. */
  const base = useMemo(() => {
    const all = data?.data ?? []
    const q = normalizeVN(search)
    return all.filter((c) => {
      if (brand !== 'all' && c.brand !== brand) return false
      if (vtype !== 'all' && c.vehicleType !== vtype) return false
      if (fuel !== 'all' && c.fuel !== fuel) return false
      // Một ô tìm cho tất cả: tên xe, phiên bản, biển số, năm.
      if (q && !normalizeVN([c.brand, c.model, c.version, c.licensePlate, c.year].filter(Boolean).join(' ')).includes(q)) return false
      return true
    })
  }, [data, brand, vtype, fuel, search])

  const counts = useMemo(() => ({
    all: base.length,
    available: base.filter((c) => carStatusKey(c) === 'AVAILABLE').length,
    hidden: base.filter((c) => carStatusKey(c) === 'HIDDEN').length,
  }), [base])

  const filtered = useMemo(() => {
    const byTab = base.filter((c) => {
      if (tab === 'available') return carStatusKey(c) === 'AVAILABLE'
      if (tab === 'hidden') return carStatusKey(c) === 'HIDDEN'
      return true
    })
    const price = (c: CarListItem) => c.dailyPrice ?? -1
    const sorted = [...byTab]
    if (sort === 'price-desc') sorted.sort((a, b) => price(b) - price(a))
    else if (sort === 'price-asc') sorted.sort((a, b) => price(a) - price(b))
    else if (sort === 'name') sorted.sort((a, b) => carName(a).localeCompare(carName(b), 'vi'))
    else if (sort === 'year-desc') sorted.sort((a, b) => b.year - a.year)
    return sorted
  }, [base, tab, sort])

  /** Các bộ lọc đang bật - hiện thành thẻ gỡ nhanh dưới thanh lọc. */
  const activeChips = [
    brand !== 'all' && { label: brand, clear: () => setBrand('all') },
    vtype !== 'all' && { label: vtype, clear: () => setVtype('all') },
    fuel !== 'all' && { label: label(FUEL_OPTIONS, fuel), clear: () => setFuel('all') },
    search.trim() && { label: `"${search.trim()}"`, clear: () => setSearch('') },
  ].filter(Boolean) as { label: string; clear: () => void }[]

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)

  const allChecked = rows.length > 0 && rows.every((c) => selected.has(c.id))
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s)
    if (allChecked) rows.forEach((c) => n.delete(c.id))
    else rows.forEach((c) => n.add(c.id))
    return n
  })
  const toggleOne = (id: string) => setSelected((s) => {
    const n = new Set(s)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })

  const resetFilters = () => {
    setBrand('all'); setVtype('all'); setFuel('all'); setSearch(''); setPage(1)
  }

  const exportExcel = async () => {
    const XLSX = await import('xlsx')
    const sheetData = filtered.map((c) => ({
      'Biển số': c.licensePlate, Hãng: c.brand, Dòng: c.model, 'Loại xe': c.vehicleType ?? '',
      Năm: c.year, 'Số chỗ': c.seats, 'Nhiên liệu': label(FUEL_OPTIONS, c.fuel),
      'Truyền động': label(TRANSMISSION_OPTIONS, c.transmission), 'Giá ngày': c.dailyPrice ?? '',
      'Trạng thái': label(CAR_STATUS_OPTIONS, carStatusKey(c)),
    }))
    const ws = XLSX.utils.json_to_sheet(sheetData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Danh sách xe')
    XLSX.writeFile(wb, 'danh-sach-xe.xlsx')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Kho xe' }, { label: 'Danh sách xe' }]}
        subtitle="Quản lý toàn bộ xe đang cho thuê."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void exportExcel()}><Download className="h-4 w-4" /> Excel</Button>
            <Button variant="brand" size="sm" onClick={() => navigate('/admin/cars/new')}><Plus className="h-4 w-4" /> Thêm xe</Button>
          </>
        }
      />

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Tabs - kèm số lượng khớp bộ lọc đang bật */}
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

          {/* Bộ lọc - một ô tìm cho mọi thứ, ba bộ lọc và một kiểu sắp xếp */}
          <div className="border-border shrink-0 space-y-2 border-b p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:min-w-[240px] sm:flex-1">
                <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
                <Input
                  placeholder="Tìm theo hãng, dòng xe, phiên bản, biển số, năm…"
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
              <Select value={brand} onValueChange={(v) => { setBrand(v); setPage(1) }}>
                <SelectTrigger className={cn('w-full sm:w-40', brand !== 'all' && 'border-primary text-primary font-medium')}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả hãng xe</SelectItem>
                  {brands.map((b) => <SelectItem key={b.id} value={b.name}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={vtype} onValueChange={(v) => { setVtype(v); setPage(1) }}>
                <SelectTrigger className={cn('w-full sm:w-40', vtype !== 'all' && 'border-primary text-primary font-medium')}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả loại xe</SelectItem>
                  {vehicleTypes.map((t) => <SelectItem key={t.id} value={t.name}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={fuel} onValueChange={(v) => { setFuel(v); setPage(1) }}>
                <SelectTrigger className={cn('w-full sm:w-40', fuel !== 'all' && 'border-primary text-primary font-medium')}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả nhiên liệu</SelectItem>
                  {FUEL_OPTIONS.map((f) => <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={sort} onValueChange={setSort}>
                <SelectTrigger className="w-full sm:w-44">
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

            {/* Thẻ bộ lọc đang bật - bấm X để gỡ từng cái */}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-muted-foreground text-xs">Đang lọc:</span>
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => { chip.clear(); setPage(1) }}
                    className="bg-primary/10 text-primary hover:bg-primary/20 inline-flex items-center gap-1 rounded-full py-1 pl-2.5 pr-1.5 text-xs font-medium transition-colors"
                  >
                    {chip.label}
                    <X className="size-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-muted-foreground hover:text-foreground ml-1 inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
                >
                  <SlidersHorizontal className="size-3" /> Xoá tất cả
                </button>
              </div>
            )}
          </div>

          {/* Bảng */}
          {isLoading ? (
            <div className="flex-1 space-y-2 p-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : isError ? (
            <EmptyState full title="Không tải được danh sách" description="Kiểm tra kết nối máy chủ rồi thử lại." />
          ) : rows.length === 0 ? (
            <EmptyState
              full
              icon={CarIcon}
              title="Không có xe nào"
              description="Chưa có xe nào khớp bộ lọc hiện tại. Thử đổi bộ lọc hoặc thêm xe mới."
              action={<Button variant="brand" onClick={() => navigate('/admin/cars/new')}><Plus className="h-4 w-4" /> Thêm xe</Button>}
            />
          ) : (
            <>
              {selected.size > 0 && (
                <div className="border-border bg-primary/5 flex shrink-0 items-center gap-3 border-b px-3 py-2 text-sm">
                  <span className="text-primary font-medium">Đã chọn {selected.size} xe</span>
                  <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:underline">Bỏ chọn</button>
                  <Button variant="destructive" size="sm" className="ml-auto" onClick={() => setDeleting([...selected])}>
                    <Trash2 className="h-4 w-4" /> Xoá đã chọn
                  </Button>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-[1040px] text-sm">
                  <thead className="border-border text-muted-foreground sticky top-0 z-10 border-b bg-slate-50 text-left text-xs uppercase shadow-[0_1px_0_0_hsl(var(--border))] [&_th]:bg-slate-50 dark:[&_th]:bg-secondary">
                    <tr>
                      <th className="w-10 p-3"><Checkbox checked={allChecked} onCheckedChange={toggleAll} aria-label="Chọn tất cả" /></th>
                      {['Xe', 'Biển số', 'Loại xe', 'Thông số', 'Giá ngày', 'Trạng thái', 'Thao tác'].map((h) => (
                        <th key={h} className="p-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {rows.map((c) => {
                      const st = carDisplayStatus(c)
                      const checked = selected.has(c.id)
                      const hidden = carStatusKey(c) === 'HIDDEN'
                      return (
                        <tr
                          key={c.id}
                          className={cn('hover:bg-accent/40 cursor-pointer', checked && 'bg-primary/5')}
                          onClick={() => setViewCarId(c.id)}
                        >
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <Checkbox checked={checked} onCheckedChange={() => toggleOne(c.id)} aria-label={`Chọn ${c.brand} ${c.model}`} />
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <ImageHoverPreview src={c.coverImage} alt={carName(c)} />
                              <div className="min-w-0">
                                <p className="truncate font-medium">{[c.brand, c.model, c.version].filter(Boolean).join(' ')}</p>
                                <p className="text-muted-foreground text-xs">{c.year} · {c.seats} chỗ</p>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 font-medium">{c.licensePlate || '-'}</td>
                          <td className="p-3 text-muted-foreground">{c.vehicleType ?? '-'}</td>
                          <td className="p-3">
                            <p>{label(TRANSMISSION_OPTIONS, c.transmission)}</p>
                            <p className="text-muted-foreground text-xs">{label(FUEL_OPTIONS, c.fuel)}</p>
                          </td>
                          <td className="p-3">
                            {/* Có ghi chú giá thì hiện ghi chú - đúng như ngoài website */}
                            <p className="text-primary font-semibold">{c.priceNote || formatVnd(c.dailyPrice)}</p>
                            {!c.priceNote && c.discount > 0 && <p className="text-muted-foreground text-xs">Giảm {c.discount}{c.discountType === 'PERCENT' ? '%' : 'đ'}</p>}
                          </td>
                          <td className="p-3">
                            <span className={cn(
                              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                              hidden ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
                            )}>
                              <span className={cn('h-1.5 w-1.5 rounded-full', hidden ? 'bg-slate-400' : 'bg-emerald-500')} />
                              {st?.label}
                            </span>
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setViewCarId(c.id)}
                                title="Xem chi tiết"
                                className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                  <DropdownMenuItem onClick={() => setViewCarId(c.id)}><Eye className="h-4 w-4" /> Xem chi tiết</DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => navigate(`/admin/cars/${c.id}`)}><Pencil className="h-4 w-4" /> Sửa thông tin</DropdownMenuItem>
                                  {hidden ? (
                                    <DropdownMenuItem onClick={() => setHidden.mutate({ id: c.id, hidden: false }, { onSuccess: () => toast.success('Đã hiện lại xe') })}>
                                      <Eye className="h-4 w-4" /> Hiện lại trên web
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem onClick={() => setHiding(c)} className="text-amber-600">
                                      <EyeOff className="h-4 w-4" /> Tạm ẩn khỏi web
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => setRemoving(c)} className="text-rose-600">
                                    <Trash2 className="h-4 w-4" /> Xoá xe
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

          {/* Phân trang */}
          {!isLoading && total > 0 && (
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

      <CarInfoModal carId={viewCarId} onOpenChange={(o) => !o && setViewCarId(null)} />

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Xoá xe khỏi hệ thống?"
        description={<>Xoá <b>{removing?.brand} {removing?.model}</b>{removing?.licensePlate ? ` · ${removing.licensePlate}` : ''}. Hành động này không thể hoàn tác.</>}
        loading={del.isPending}
        onConfirm={() => removing && del.mutate(removing.id, { onSuccess: () => { toast.success('Đã xoá xe'); setRemoving(null) } })}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Xoá ${deleting?.length ?? 0} xe đã chọn?`}
        description="Toàn bộ xe đã chọn sẽ bị xoá khỏi hệ thống. Hành động này không thể hoàn tác."
        loading={del.isPending}
        onConfirm={() => {
          deleting?.forEach((id) => del.mutate(id))
          toast.success(`Đã xoá ${deleting?.length ?? 0} xe`)
          setSelected(new Set())
          setDeleting(null)
        }}
      />

      <ConfirmDialog
        open={!!hiding}
        onOpenChange={(o) => !o && setHiding(null)}
        title="Tạm ẩn xe này?"
        description={<><b>{hiding?.brand} {hiding?.model}</b> sẽ được <b>ẩn khỏi website</b> cho đến khi bạn hiện lại.</>}
        confirmText="Tạm ẩn"
        destructive={false}
        loading={setHidden.isPending}
        onConfirm={() => hiding && setHidden.mutate({ id: hiding.id, hidden: true }, { onSuccess: () => { toast.success('Đã tạm ẩn xe'); setHiding(null) } })}
      />
    </div>
  )
}
