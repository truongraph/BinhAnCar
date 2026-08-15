import {
  ArrowUpDown, Check, ChevronDown, SearchX, SlidersHorizontal, X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Sheet, SheetContent } from '@/components/ui/bottom-sheet'
import { CarCard } from '@/features/cars/components/car-card'
import { CarGridSkeleton } from '@/features/cars/components/car-card-skeleton'
import { FilterDrawer } from '@/features/cars/components/filter-drawer'
import { FilterSidebar } from '@/features/cars/components/filter-sidebar'
import { SORT_OPTIONS } from '@/features/cars/constants'
import { useCarFacets, useInfiniteSearchCars } from '@/features/cars/hooks/use-cars'
import { useBrands, useCatalogOptions, useModels, useVehicleTypes } from '@/features/catalog/hooks/use-brands'
import { useHideOnScroll } from '@/hooks/use-hide-on-scroll'
import { usePageMeta } from '@/hooks/use-page-meta'
import { cn } from '@/lib/utils'

export function SearchPage() {
  usePageMeta({ title: 'Danh sách cho thuê tự lái', description: 'Duyệt danh sách cho thuê tự lái: lọc theo hãng, dòng, loại xe, nhiên liệu, tiện ích. Giá minh bạch, giao tận nơi.' })
  const [searchParams, setSearchParams] = useSearchParams()
  const [sortOpen, setSortOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const hidden = useHideOnScroll()

  const get = (key: string) => searchParams.get(key) ?? ''
  const setMany = (patch: Record<string, string>) => {
    const next = new URLSearchParams(searchParams)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setSearchParams(next)
  }
  const set = (key: string, value: string) => setMany({ [key]: value })
  const clearAll = () => { setDraft(null); setSearchParams(new URLSearchParams()) }

  /*
    BỘ LỌC KIỂU "CHỌN XONG BẤM LỌC"
    Mọi lựa chọn được giữ ở bản nháp; chỉ khi bấm "Lọc xe" mới ghi vào địa chỉ
    trang và chạy lọc. Nhờ vậy không bị nhảy kết quả sau mỗi lần bấm.
  */
  const [draft, setDraft] = useState<Record<string, string> | null>(null)
  const dget = (k: string) => (draft && k in draft ? draft[k] : get(k))
  const dsetMany = (patch: Record<string, string>) => setDraft((d) => ({ ...(d ?? {}), ...patch }))
  const dset = (k: string, v: string) => dsetMany({ [k]: v })
  const draftDirty = !!draft && Object.entries(draft).some(([k, v]) => v !== get(k))
  const applyDraft = () => {
    if (draft) setMany(draft)
    setDraft(null)
  }

  const featureList = get('features') ? get('features').split(',').filter(Boolean) : []
  const hasFeature = (name: string) => featureList.includes(name)
  const toggleFeature = (name: string) =>
    set('features', (hasFeature(name) ? featureList.filter((f) => f !== name) : [...featureList, name]).join(','))

  const query = useMemo(() => {
    const o = Object.fromEntries(searchParams.entries())
    delete o.page
    return o
  }, [searchParams])

  const { data, isLoading, isError, isFetching, hasNextPage, isFetchingNextPage, fetchNextPage, total } =
    useInfiniteSearchCars(query)
  const refetching = isFetching && !isFetchingNextPage

  const paramString = searchParams.toString()
  const [minLoading, setMinLoading] = useState(false)
  useEffect(() => {
    setMinLoading(true)
    const t = setTimeout(() => setMinLoading(false), 450)
    return () => clearTimeout(t)
  }, [paramString])
  const showLoader = isLoading || refetching || minLoading
  const { data: brands = [] } = useBrands()
  const { data: vehicleTypes = [] } = useVehicleTypes()
  const { data: models = [], isLoading: modelsLoading } = useModels(get('brandId'))
  const { data: fuelOpts = [] } = useCatalogOptions('FUEL')
  const { data: transOpts = [] } = useCatalogOptions('TRANSMISSION')
  const { data: seatOpts = [] } = useCatalogOptions('SEATS')
  const { data: featureOpts = [] } = useCatalogOptions('FEATURE')

  /* Chỉ giữ lại lựa chọn THẬT SỰ có xe - tránh chọn xong ra 0 kết quả. */
  const facets = useCarFacets()
  const brandsAvail = facets ? brands.filter((b) => facets.brandIds.has(b.id)) : brands
  const modelsAvail = facets ? models.filter((m) => facets.modelIds.has(m.id)) : models
  const typesAvail = facets ? vehicleTypes.filter((t) => facets.typeIds.has(t.id)) : vehicleTypes
  const fuelAvail = facets ? fuelOpts.filter((o) => facets.fuels.has(o.value)) : fuelOpts
  const transAvail = facets ? transOpts.filter((o) => facets.transmissions.has(o.value)) : transOpts
  const seatAvail = facets ? seatOpts.filter((o) => facets.seats.has(Number(o.value))) : seatOpts
  const featureAvail = facets ? featureOpts.filter((o) => facets.features.has(o.label) || facets.features.has(o.value)) : featureOpts
  const modelIds = get('modelIds') ? get('modelIds').split(',').filter(Boolean) : []

  const cars = data?.pages.flatMap((p) => p.data) ?? []

  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage()
      },
      { rootMargin: '400px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [hasNextPage, isFetchingNextPage, fetchNextPage])

  const fuelOptions = [{ value: '', label: 'Tất cả' }, ...fuelOpts.map((o) => ({ value: o.value, label: o.label }))]
  const transmissionOptions = [
    { value: '', label: 'Tất cả' },
    ...transOpts.map((o) => ({ value: o.value, label: o.label })),
  ]
  const activeSort = get('sort') || 'newest'
  const activeSortLabel = SORT_OPTIONS.find((o) => o.value === activeSort)?.label ?? 'Mới nhất'

  const hasAnyFilter = Array.from(searchParams.keys()).some((k) => k !== 'page')

  // Chip bộ lọc đang áp dụng (xoá từng cái)
  type Chip = { key: string; label: string; onRemove: () => void }
  const activeChips: Chip[] = []
  if (get('brandId')) {
    const b = brands.find((x) => x.id === get('brandId'))
    activeChips.push({ key: 'brand', label: b?.name ?? 'Hãng xe', onRemove: () => setMany({ brandId: '', modelIds: '' }) })
  }
  modelIds.forEach((id) => {
    const m = models.find((x) => x.id === id)
    activeChips.push({ key: `model-${id}`, label: m?.name ?? 'Mẫu xe', onRemove: () => set('modelIds', modelIds.filter((x) => x !== id).join(',')) })
  })
  if (get('vehicleTypeId')) {
    const t = vehicleTypes.find((x) => x.id === get('vehicleTypeId'))
    activeChips.push({ key: 'type', label: t?.name ?? 'Loại xe', onRemove: () => set('vehicleTypeId', '') })
  }
  if (get('fuel')) {
    const f = fuelOpts.find((o) => o.value === get('fuel'))
    activeChips.push({ key: 'fuel', label: f?.label ?? get('fuel'), onRemove: () => set('fuel', '') })
  }
  if (get('transmission')) {
    const tr = transOpts.find((o) => o.value === get('transmission'))
    activeChips.push({ key: 'trans', label: tr?.label ?? get('transmission'), onRemove: () => set('transmission', '') })
  }
  featureList.forEach((fn) => activeChips.push({ key: `feat-${fn}`, label: fn, onRemove: () => toggleFeature(fn) }))

  return (
    <div>
      {/* ===== Thanh lọc ĐIỆN THOẠI: gọn một hàng, bộ lọc mở dạng ngăn kéo ===== */}
      <div
        className={cn(
          'border-border sticky top-[4.25rem] z-30 transform-gpu border-b bg-white/95 shadow-[0_6px_20px_-10px_rgba(2,13,29,0.18)] backdrop-blur-md transition-transform duration-300 will-change-transform lg:hidden [backface-visibility:hidden]',
          hidden && '-translate-y-[4.25rem]',
        )}
      >
        <div className="container flex flex-col gap-2 py-2.5">
          {/* Một hàng: tên trang bên trái, hai nút gọn bên phải */}
          <div className="flex items-center gap-2">
            <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold">Danh sách xe</h1>
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-bold transition',
                hasAnyFilter
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-foreground bg-white',
              )}
            >
              <SlidersHorizontal className="size-4" />
              Bộ lọc
              {activeChips.length > 0 && (
                <span className="bg-primary-foreground text-primary grid size-4 place-items-center rounded-full text-[10px] font-extrabold">
                  {activeChips.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setSortOpen(true)}
              className="border-border text-foreground inline-flex h-9 max-w-[9.5rem] shrink-0 items-center gap-1.5 rounded-full border bg-white px-3 text-[13px] font-bold"
            >
              <ArrowUpDown className="text-primary size-4 shrink-0" />
              <span className="truncate">{activeSortLabel}</span>
              <ChevronDown className="text-muted-foreground size-3.5 shrink-0 opacity-70" />
            </button>
          </div>

          {/* Hàng 3: chip đang lọc, cuộn ngang */}
          {activeChips.length > 0 && (
            <div className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-0.5">
              {activeChips.map((c) => (
                <span
                  key={c.key}
                  className="bg-primary/10 text-primary inline-flex shrink-0 items-center gap-1 rounded-full py-1 pl-3 pr-1.5 text-xs font-semibold"
                >
                  {c.label}
                  <button
                    type="button"
                    onClick={c.onRemove}
                    aria-label={`Bỏ lọc ${c.label}`}
                    className="hover:bg-primary/20 grid size-4 place-items-center rounded-full transition"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={clearAll}
                className="text-muted-foreground hover:text-primary shrink-0 text-xs font-medium underline underline-offset-2"
              >
                Xoá tất cả
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Ngăn kéo bộ lọc - dùng đúng bộ lọc của bản máy tính */}
      <FilterDrawer
        open={filterOpen}
        onOpenChange={(o) => { setFilterOpen(o); if (!o) setDraft(null) }}
        total={total}
        onClear={clearAll}
        onApply={applyDraft}
        hasAnyFilter={hasAnyFilter}
      >
        <FilterSidebar
          bare
          get={dget}
          set={dset}
          setMany={dsetMany}
          clearAll={clearAll}
          hasAnyFilter={hasAnyFilter}
          onApply={applyDraft}
          dirty={draftDirty}
          priceRange={facets ? { min: facets.minPrice, max: facets.maxPrice } : undefined}
          brands={brandsAvail}
          models={modelsAvail}
          vehicleTypes={typesAvail}
          fuelOpts={fuelAvail}
          transOpts={transAvail}
          seatOpts={seatAvail}
          featureOpts={featureAvail}
        />
      </FilterDrawer>

      <div className="container grid items-start gap-6 py-7 md:py-8 lg:grid-cols-[17.5rem_minmax(0,1fr)]">
        {/* Cột lọc - chỉ hiện từ khổ lg; mobile dùng thanh chip dính phía trên */}
        <FilterSidebar
          get={dget}
          set={dset}
          setMany={dsetMany}
          clearAll={clearAll}
          hasAnyFilter={hasAnyFilter}
          onApply={applyDraft}
          dirty={draftDirty}
          priceRange={facets ? { min: facets.minPrice, max: facets.maxPrice } : undefined}
          brands={brandsAvail}
          models={modelsAvail}
          vehicleTypes={typesAvail}
          fuelOpts={fuelAvail}
          transOpts={transAvail}
          seatOpts={seatAvail}
          featureOpts={featureAvail}
        />

        <div className="min-w-0">
        {/* Đầu cột danh sách: tên trang + số xe bên trái, sắp xếp bên phải */}
        <div className="mb-4 hidden flex-wrap items-center gap-3 lg:flex">
          <h1 className="min-w-0 truncate text-lg font-extrabold">Danh sách cho thuê tự lái</h1>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div className="w-44">
              <Combobox
                options={SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
                value={activeSort}
                onChange={(v) => set('sort', v === 'newest' ? '' : v)}
                searchable={false}
              />
            </div>
          </div>
        </div>

        {showLoader && !isError && <CarGridSkeleton count={6} />}

        {isError && (
          <div className="rounded-2xl border border-border p-10 text-center text-muted-foreground">
            Chưa kết nối được máy chủ. Hãy kiểm tra cấu hình Supabase rồi thử lại.
          </div>
        )}

        {!showLoader && !isError && (
          <>
            {cars.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border py-16 text-center">
                <SearchX className="mx-auto size-10 text-muted-foreground" />
                <p className="mt-3 font-medium">Không tìm thấy xe phù hợp</p>
                <p className="mt-1 text-sm text-muted-foreground">Thử nới lỏng bộ lọc hoặc xoá bớt điều kiện.</p>
                {hasAnyFilter && (
                  <Button variant="outline" size="sm" className="mt-4" onClick={clearAll}>
                    Xoá bộ lọc
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {cars.map((car) => (
                  <CarCard key={car.id} car={car} modal />
                ))}
              </div>
            )}

            <div ref={sentinel} className="h-1" />
            {isFetchingNextPage && (
              <div className="flex flex-col items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <span className="flex gap-1.5">
                  <span className="size-2.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                  <span className="size-2.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                  <span className="size-2.5 animate-bounce rounded-full bg-primary" />
                </span>
                Đang tải thêm xe…
              </div>
            )}
          </>
        )}
        </div>
      </div>

      {/* Sắp xếp - bottom sheet kiểu app (mobile) */}
      <Sheet open={sortOpen} onOpenChange={setSortOpen}>
        <SheetContent title="Sắp xếp theo">
          <div className="space-y-1 pb-1">
            {SORT_OPTIONS.map((o) => {
              const on = activeSort === o.value
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => { set('sort', o.value); setSortOpen(false) }}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-[15px] transition',
                    on ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-secondary',
                  )}
                >
                  {o.label}
                  {on && <Check className="text-primary size-5" />}
                </button>
              )
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}


