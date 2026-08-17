import {
  ArrowUpDown, CarFront, CarTaxiFront, Check, Cog, Factory, Fuel, Lock, Palette, RotateCw, SearchX,
  SlidersHorizontal, Sparkles, Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { RangeSlider } from '@/components/ui/range-slider'
import { Sheet, SheetContent } from '@/components/ui/bottom-sheet'
import { CarCard } from '@/features/cars/components/car-card'
import { CarGridSkeleton } from '@/features/cars/components/car-card-skeleton'
import { FilterSidebar } from '@/features/cars/components/filter-sidebar'
import { money } from '@/features/cars/components/filter-controls'
import {
  CAR_FEATURES_WITH_ICONS, CONSUMPTION_RANGE, PRICE_RANGE, SORT_OPTIONS, YEAR_RANGE,
} from '@/features/cars/constants'
import { useCarFacets, useInfiniteSearchCars } from '@/features/cars/hooks/use-cars'
import { useBrands, useCatalogOptions, useModels, useVehicleTypes } from '@/features/catalog/hooks/use-brands'
import { usePageMeta } from '@/hooks/use-page-meta'
import { cn } from '@/lib/utils'

type SheetKey = 'brand' | 'model' | 'seats' | 'transmission' | 'color' | 'type' | 'fuel' | 'feature' | 'more'

/* Bảng màu xấp xỉ cho mấy màu xe thường gặp - chỉ để chấm màu cho dễ nhìn. */
const COLOR_HEX: Record<string, string> = {
  'trắng': '#ffffff', 'trắng ngọc trai': '#f3efe6', 'đen': '#15171a', 'xám': '#8b8f94',
  'ghi xám': '#6f7479', 'bạc': '#c9ced3', 'đỏ': '#d22f2f', 'đỏ đô': '#7b1f2b',
  'cam': '#e8760f', 'vàng': '#e9c118', 'vàng cát': '#d8c08a', 'be': '#e6dcc6',
  'nâu': '#6b4a2f', 'xanh dương': '#1f63c4', 'xanh navy': '#122f61', 'xanh ngọc': '#1aa89a',
  'xanh lá': '#2e8b46', 'xanh rêu': '#4d5b3a', 'tím': '#7a4bbd', 'hồng': '#e58aa8',
  'đồng': '#b3763b', 'xám titan': '#7e848a',
}
const colorHex = (name: string) => COLOR_HEX[name.trim().toLowerCase()] ?? '#c9ced3'

/* Icon cho từng tiện ích - dùng chung bảng với trang chi tiết xe. */
const FEATURE_ICON: Record<string, LucideIcon> = Object.fromEntries(
  CAR_FEATURES_WITH_ICONS.map((f) => [f.name, f.icon]),
)

type QuickFilter = {
  key: SheetKey
  icon: LucideIcon
  value: string
  label: string
  title: string
  options: { value: string; label: string; image?: string | null; count?: number; swatch?: string; icon?: LucideIcon }[]
  pick: (v: string) => void
  /** Chấm màu thay cho icon khi đang chọn một màu xe. */
  dot?: string
  /** Chưa đủ điều kiện để chọn (vd: chưa chọn hãng thì chưa chọn được dòng xe). */
  disabled?: boolean
  /** Chọn được nhiều giá trị - bảng chọn không tự đóng sau mỗi lần bấm. */
  multi?: boolean
}

export function SearchPage() {
  usePageMeta({ title: 'Danh sách cho thuê tự lái', description: 'Duyệt danh sách cho thuê tự lái: lọc theo hãng, dòng, loại xe, nhiên liệu, tiện ích. Giá minh bạch, giao tận nơi.' })
  const [searchParams, setSearchParams] = useSearchParams()
  const [sortOpen, setSortOpen] = useState(false)
  // Bảng chọn đang mở trên điện thoại: hãng xe / dòng xe / số chỗ / truyền động /
  // loại xe / nhiên liệu / tiện ích, hoặc 'more' cho bộ lọc nâng cao. null = không mở gì.
  const [sheet, setSheet] = useState<null | SheetKey>(null)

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
  const { data: models = [] } = useModels(get('brandId'))
  const { data: fuelOpts = [] } = useCatalogOptions('FUEL')
  const { data: transOpts = [] } = useCatalogOptions('TRANSMISSION')
  const { data: seatOpts = [] } = useCatalogOptions('SEATS')
  const { data: featureOpts = [] } = useCatalogOptions('FEATURE')
  const { data: colorOpts = [] } = useCatalogOptions('COLOR')

  /* Chỉ giữ lại lựa chọn THẬT SỰ có xe - tránh chọn xong ra 0 kết quả. */
  const facets = useCarFacets()
  const brandsAvail = facets ? brands.filter((b) => facets.brandIds.has(b.id)) : brands
  const modelsAvail = facets ? models.filter((m) => facets.modelIds.has(m.id)) : models
  const typesAvail = facets ? vehicleTypes.filter((t) => facets.typeIds.has(t.id)) : vehicleTypes
  const fuelAvail = facets ? fuelOpts.filter((o) => facets.fuels.has(o.value)) : fuelOpts
  const transAvail = facets ? transOpts.filter((o) => facets.transmissions.has(o.value)) : transOpts
  const seatAvail = facets ? seatOpts.filter((o) => facets.seats.has(Number(o.value))) : seatOpts
  const featureAvail = facets ? featureOpts.filter((o) => facets.features.has(o.label) || facets.features.has(o.value)) : featureOpts
  const colorAvail = facets ? colorOpts.filter((o) => facets.colors.has(o.value)) : colorOpts
  // Tổng số xe của tất cả các hãng - dùng cho dòng "Tất cả hãng xe".
  const allBrandTotal = facets ? Object.values(facets.brandCounts).reduce((a, b) => a + b, 0) : 0
  const modelIds = get('modelIds') ? get('modelIds').split(',').filter(Boolean) : []

  const cars = data?.pages.flatMap((p) => p.data) ?? []

  /* THANH LỌC ĐIỆN THOẠI
     Hai hàng bộ lọc dính CỐ ĐỊNH ngay dưới thanh tiêu đề - không trượt, không
     hiệu ứng. Chỉ đổi thứ tự lớp so với danh sách xe:
       • cuộn XUỐNG → nằm dưới, thẻ xe trượt qua che nó đi;
       • cuộn LÊN   → nằm trên, thấy lại ngay dù đang ở đoạn nào. */
  const [scrolled, setScrolled] = useState(false)
  const [filtersOnTop, setFiltersOnTop] = useState(true)
  const lastY = useRef(0)
  // Quãng cuộn cộng dồn, dùng để lọc rung tay (xem bên dưới).
  const moved = useRef(0)
  // Chiều cao thật của thanh tiêu đề - để đặt đúng chỗ dính của hàng bộ lọc.
  const topBar = useRef<HTMLDivElement>(null)
  const [topBarH, setTopBarH] = useState(66)
  useEffect(() => {
    const measure = () => setTopBarH(topBar.current?.offsetHeight ?? 66)
    measure()
    const onScroll = () => {
      const y = window.scrollY
      setScrolled(y > 60)
      const dy = y - lastY.current
      lastY.current = y
      if (y < 60) { moved.current = 0; setFiltersOnTop(true); return }
      /* Cộng dồn quãng cuộn, chặn trong khoảng [-40, 40]: rung tay vài pixel
         ngược chiều không xoá được đà đang đi, muốn đổi trạng thái phải cuộn
         dứt khoát ~70px - nhờ vậy bộ lọc không chớp qua chớp lại. */
      moved.current = Math.max(-40, Math.min(40, moved.current + dy))
      if (moved.current > 30) setFiltersOnTop(false)
      else if (moved.current < -30) setFiltersOnTop(true)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
    }
  }, [])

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

  const activeSort = get('sort') || 'newest'

  const hasAnyFilter = Array.from(searchParams.keys()).some((k) => k !== 'page')

  /* ĐIỆN THOẠI: mấy tiêu chí hay dùng nhất đưa hẳn ra ngoài thanh lọc, mỗi cái
     mở một bảng chọn trượt lên từ đáy - thao tác giống hệt nút "Sắp xếp". */
  const opt = (
    value: string,
    label: string,
    extra?: { image?: string | null; count?: number; swatch?: string; icon?: LucideIcon },
  ) => ({ value, label, ...extra })
  const quickFilters: QuickFilter[] = [
    {
      key: 'brand',
      icon: Factory,
      value: get('brandId'),
      label: brands.find((b) => b.id === get('brandId'))?.name ?? 'Hãng xe',
      title: 'Chọn hãng xe',
      // Kèm logo cho dễ nhận ra hãng và số xe đang có của hãng đó.
      options: [
        opt('', 'Tất cả hãng xe', { count: allBrandTotal || undefined }),
        ...brandsAvail.map((b) => opt(b.id, b.name, { image: b.logo, count: facets?.brandCounts[b.id] })),
      ],
      // Đổi hãng thì bỏ dòng xe đang chọn cho khỏi lệch.
      pick: (v: string) => setMany({ brandId: v, modelIds: '' }),
    },
    {
      key: 'model',
      icon: CarFront,
      value: modelIds[0] ?? '',
      label: models.find((m) => m.id === modelIds[0])?.name ?? 'Dòng xe',
      title: 'Chọn dòng xe',
      // Chưa chọn hãng thì khoá lại - dòng xe luôn thuộc về một hãng.
      disabled: !get('brandId'),
      options: [opt('', 'Tất cả dòng xe'), ...modelsAvail.map((m) => opt(m.id, m.name))],
      pick: (v: string) => set('modelIds', v),
    },
    {
      key: 'seats',
      icon: Users,
      value: get('seats'),
      label: get('seats') ? `${get('seats')} chỗ` : 'Số chỗ',
      title: 'Chọn số chỗ',
      options: [opt('', 'Tất cả số chỗ'), ...seatAvail.map((o) => opt(o.value, `${o.label} chỗ`.replace(' chỗ chỗ', ' chỗ')))],
      pick: (v: string) => set('seats', v),
    },
    /* --- từ đây là hàng thứ hai --- */
    {
      key: 'transmission',
      icon: Cog,
      value: get('transmission'),
      label: transOpts.find((o) => o.value === get('transmission'))?.label ?? 'Truyền động',
      title: 'Chọn truyền động',
      // Truyền động & nhiên liệu ít lựa chọn nên hiện hết, không lọc theo kho.
      options: [opt('', 'Tất cả'), ...transOpts.map((o) => opt(o.value, o.label))],
      pick: (v: string) => set('transmission', v),
    },
    {
      key: 'color',
      icon: Palette,
      value: get('color'),
      label: get('color') || 'Màu sắc',
      // Đang chọn màu thì thay icon bằng chấm màu đó.
      dot: get('color') ? colorHex(get('color')) : undefined,
      title: 'Chọn màu xe',
      options: [
        opt('', 'Tất cả màu'),
        ...colorAvail.map((o) => opt(o.value, o.label, { swatch: colorHex(o.value) })),
      ],
      pick: (v: string) => set('color', v),
    },
    {
      key: 'type',
      icon: CarTaxiFront,
      value: get('vehicleTypeId'),
      label: vehicleTypes.find((t) => t.id === get('vehicleTypeId'))?.name ?? 'Loại xe',
      title: 'Chọn loại xe',
      options: [opt('', 'Tất cả loại xe'), ...typesAvail.map((t) => opt(t.id, t.name ?? ''))],
      pick: (v: string) => set('vehicleTypeId', v),
    },
    {
      key: 'fuel',
      icon: Fuel,
      value: get('fuel'),
      label: fuelOpts.find((o) => o.value === get('fuel'))?.label ?? 'Nhiên liệu',
      title: 'Chọn nhiên liệu',
      options: [opt('', 'Mọi nhiên liệu'), ...fuelOpts.map((o) => opt(o.value, o.label))],
      pick: (v: string) => set('fuel', v),
    },
    {
      key: 'feature',
      icon: Sparkles,
      // Tiện ích chọn được NHIỀU cái nên nhãn ghi luôn số lượng đang chọn.
      multi: true,
      value: featureList[0] ?? '',
      label: featureList.length ? `Tiện ích (${featureList.length})` : 'Tiện ích',
      title: 'Chọn tiện ích',
      options: featureAvail.map((o) => opt(o.label, o.label, { icon: FEATURE_ICON[o.label] ?? Sparkles })),
      pick: (v: string) => toggleFeature(v),
    },
  ]
  const openSheet = quickFilters.find((q) => q.key === sheet)
  // Chia làm 2 hàng cho đỡ phải kéo quá xa mới thấy hết bộ lọc.
  const filterRows = [quickFilters.slice(0, 3), quickFilters.slice(3)]

  /* Dải kéo ngang chìm dần hai mép - dùng chung cho cả hai hàng bộ lọc. */
  const rowMask = {
    maskImage: 'linear-gradient(to right, transparent, #000 3%, #000 97%, transparent)',
    WebkitMaskImage: 'linear-gradient(to right, transparent, #000 3%, #000 97%, transparent)',
  }

  return (
    // Điện thoại: nền trắng cho thoáng (nền chung của site là xám nhạt).
    <div className="max-lg:bg-white">
      {/* ===== ĐIỆN THOẠI - thanh tiêu đề: làm mới · tên trang · sắp xếp ===== */}
      <div
        ref={topBar}
        className={cn(
          /* pt cộng vùng an toàn: chạy dạng ứng dụng đã cài thì trang tràn lên
             tận mép trên màn hình, không chừa chỗ là thanh này chui xuống dưới
             đồng hồ/pin của máy. */
          'sticky top-0 z-30 transform-gpu bg-white px-3 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))] transition-shadow duration-200 lg:hidden [backface-visibility:hidden]',
          /* Cả cụm chỉ có ĐÚNG MỘT vệt bóng ở mép dưới cùng, nếu không sẽ thấy
             hai vệt cắt ngang nhau trông như bị đứt khúc. Bộ lọc đang hiện thì
             vệt bóng thuộc về nó, bộ lọc thu lại thì mới tới lượt thanh này. */
          scrolled && !filtersOnTop && 'shadow-[0_4px_14px_-12px_rgba(2,13,29,0.12)]',
        )}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            // Làm mới = bỏ hết bộ lọc và về đầu trang.
            onClick={() => { clearAll(); window.scrollTo({ top: 0 }) }}
            aria-label="Làm mới"
            className="border-border text-foreground grid size-10 shrink-0 place-items-center rounded-full border bg-white"
          >
            <RotateCw className="size-[18px]" />
          </button>
          <div className="bg-secondary/70 min-w-0 flex-1 rounded-2xl px-3 py-1.5 text-center">
            <p className="truncate text-[16px] font-extrabold leading-tight">Kho xe tự lái</p>
            <p className="text-muted-foreground truncate text-[12px] leading-tight">
              {total > 0 ? `${total} xe đang cho thuê` : 'Giao xe tận nơi · thủ tục nhanh'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSortOpen(true)}
            aria-label="Sắp xếp"
            className="border-border text-foreground grid size-10 shrink-0 place-items-center rounded-full border bg-white"
          >
            <ArrowUpDown className="size-[18px]" />
          </button>
        </div>
      </div>

      {/* Hai dải bộ lọc kéo ngang (chìm dần hai mép cho biết còn nữa). Dính đứng
          yên ngay dưới thanh tiêu đề; chỉ thứ tự lớp đổi theo hướng cuộn. */}
      <div
        /* Nhịp trượt đặt thẳng bằng style: lớp tiện ích `transition-*` của
           Tailwind đã kèm sẵn 150ms nên `duration-[...]` hay bị nó đè mất. */
        style={{ top: topBarH, transitionDuration: '560ms', transitionTimingFunction: 'cubic-bezier(0.65,0,0.35,1)' }}
        className={cn(
          /* Luôn giữ lớp 25 (trên danh sách xe, dưới thanh tiêu đề) để nhìn thấy
             trọn cả lượt trượt ra lẫn trượt vào - trước đây vừa bấm ẩn là nó rơi
             xuống lớp dưới, thẻ xe che mất nên chỉ thấy lúc hiện ra. */
          'sticky z-[25] flex transform-gpu flex-col gap-2 bg-white pb-2.5 transition-[transform,opacity] lg:hidden',
          filtersOnTop ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-[110%] opacity-0',
          /* Vệt bóng duy nhất của cả cụm, nằm ở mép dưới hàng bộ lọc - và CHỈ khi
             hàng bộ lọc đang hiện. Nếu để luôn thì lúc nó trượt đi sẽ có hai vệt
             (một của nó, một của thanh tiêu đề) tạo thành đường kẻ giữa hai phần. */
          scrolled && filtersOnTop && 'shadow-[0_4px_14px_-12px_rgba(2,13,29,0.12)]',
        )}
      >
        {filterRows.map((row, i) => (
          <div key={i} className="no-scrollbar flex items-center gap-2 overflow-x-auto px-3 pt-0.5" style={rowMask}>
            {/* Nút bộ lọc nâng cao chỉ nằm ở hàng đầu, luôn giữ màu trung tính. */}
            {i === 0 && (
              <button
                type="button"
                onClick={() => setSheet('more')}
                className="border-border text-foreground inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-white px-3.5 text-[14px] font-bold"
              >
                <SlidersHorizontal className="size-4 shrink-0 opacity-80" />
                Nâng cao
              </button>
            )}
            {row.map((q) => (
              <button
                key={q.key}
                type="button"
                disabled={q.disabled}
                onClick={() => setSheet(q.key)}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-bold transition',
                  q.value
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-foreground bg-white',
                  q.disabled && 'text-muted-foreground bg-secondary/60 opacity-70',
                )}
              >
                {q.disabled ? (
                  <Lock className="size-3.5 shrink-0" />
                ) : q.dot ? (
                  <span
                    className="border-border size-3.5 shrink-0 rounded-full border"
                    style={{ background: q.dot }}
                  />
                ) : (
                  <q.icon className="size-4 shrink-0 opacity-80" />
                )}
                <span className="max-w-[9rem] truncate">{q.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Bảng chọn nhanh (hãng xe / dòng xe / số chỗ / truyền động) - trượt lên
          từ đáy đúng kiểu bảng "Sắp xếp". */}
      <Sheet open={!!openSheet} onOpenChange={(o) => !o && setSheet(null)}>
        {/* Cao tối đa 62% màn hình: bảng chọn cao gần kín màn nhìn nặng nề, lại
            che hết danh sách xe phía sau nên mất cảm giác "đang lọc trên trang
            này". Thấp xuống thì vẫn thấy trang bên dưới, danh sách dài thì cuộn
            trong bảng. */}
        <SheetContent title={openSheet?.title} className="max-h-[62vh]">
          {/* Dòng để GỌN: kho có hơn chục hãng, dòng cao 60px thì bảng dài gần
              gấp rưỡi màn hình, cuộn mỏi tay mới hết. Rút còn 44px - vẫn đủ mức
              44px tối thiểu cho một chỗ chạm, mà nhìn được thêm mấy hãng. */}
          <div className="no-scrollbar space-y-0.5 overflow-y-auto pb-1">
            {(openSheet?.options ?? []).map((o) => {
              // Tiện ích chọn nhiều nên đánh dấu theo danh sách đang chọn.
              const on = openSheet?.multi ? hasFeature(o.value) : (openSheet?.value ?? '') === o.value
              return (
                <button
                  key={o.value || 'all'}
                  type="button"
                  onClick={() => { openSheet?.pick(o.value); if (!openSheet?.multi) setSheet(null) }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition',
                    on ? 'bg-primary/10 text-primary font-semibold' : 'hover:bg-secondary',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    {o.image && (
                      <img
                        src={o.image}
                        alt=""
                        loading="lazy"
                        className="border-border size-7 shrink-0 rounded-md border bg-white object-contain p-0.5"
                      />
                    )}
                    {o.swatch && (
                      <span
                        className="border-border size-5 shrink-0 rounded-full border shadow-inner"
                        style={{ background: o.swatch }}
                      />
                    )}
                    {o.icon && (
                      <span
                        className={cn(
                          'grid size-7 shrink-0 place-items-center rounded-md',
                          on ? 'bg-primary/15 text-primary' : 'bg-secondary text-foreground/70',
                        )}
                      >
                        <o.icon className="size-4" />
                      </span>
                    )}
                    <span className="truncate">{o.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {o.count != null && (
                      <span className={cn('text-[11px] font-semibold', on ? 'text-primary' : 'text-muted-foreground')}>
                        {o.count} xe
                      </span>
                    )}
                    {on && <Check className="text-primary size-4" />}
                  </span>
                </button>
              )
            })}
          </div>
        </SheetContent>
      </Sheet>

      {/* Bộ lọc nâng cao - chỉ còn 3 thanh kéo; mấy tiêu chí còn lại đã đưa hẳn
          ra hai hàng chip bên trên nên ở đây không lặp lại nữa. */}
      <Sheet open={sheet === 'more'} onOpenChange={(o) => { if (!o) { setSheet(null); setDraft(null) } }}>
        <SheetContent title="Bộ lọc nâng cao">
          <RangeFilters
            get={dget}
            setMany={dsetMany}
            priceRange={facets ? { min: facets.minPrice, max: facets.maxPrice } : undefined}
            onApply={() => { applyDraft(); setSheet(null) }}
            dirty={draftDirty}
          />
        </SheetContent>
      </Sheet>

      {/* relative z-20 + nền trắng: danh sách xe nằm đè lên hàng bộ lọc dính ở
          trên, nên cuộn tới đâu là các thẻ xe che khuất bộ lọc tới đó. */}
      <div className="container relative z-20 grid items-start gap-6 py-4 md:py-8 max-lg:bg-white lg:grid-cols-[17.5rem_minmax(0,1fr)]">
        {/* Tiêu đề chính của trang, dạng chỉ-đọc-cho-máy: giao diện đã có thanh
            tiêu đề riêng, nhưng Google cần một thẻ H1 nói rõ trang bán cái gì. */}
        <h1 className="sr-only">Thuê ô tô tự lái tại TP.HCM - bảng giá kho xe Bình An Car</h1>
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
          {/* H1 thật của trang là dòng sr-only phía dưới (thanh này bị ẩn ở điện
              thoại, để làm H1 thì bản mobile mất tiêu đề chính) → chỗ này là H2. */}
          <h2 className="min-w-0 truncate text-lg font-extrabold">Danh sách cho thuê tự lái</h2>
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

/* ============================================================
   BỘ LỌC NÂNG CAO (điện thoại): khoảng giá · mức tiêu thụ · năm sản xuất.
   Ba tiêu chí này là dạng "khoảng" nên không đưa ra chip được, giữ lại đây.
   ============================================================ */
function RangeFilters({
  get,
  setMany,
  priceRange,
  onApply,
  dirty,
}: {
  get: (k: string) => string
  setMany: (patch: Record<string, string>) => void
  priceRange?: { min: number; max: number }
  onApply: () => void
  dirty: boolean
}) {
  const pMin = priceRange?.min ?? PRICE_RANGE.min
  const pMax = priceRange?.max ?? PRICE_RANGE.max
  const minP = Number(get('minPrice')) || pMin
  const maxP = Number(get('maxPrice')) || pMax
  const cons = Number(get('maxConsumption')) || CONSUMPTION_RANGE.max
  const yFrom = Number(get('yearFrom')) || YEAR_RANGE.min
  const yTo = Number(get('yearTo')) || YEAR_RANGE.max

  const [price, setPrice] = useState<[number, number]>([minP, maxP])
  const [consumption, setConsumption] = useState<[number, number]>([CONSUMPTION_RANGE.min, cons])
  const [year, setYear] = useState<[number, number]>([yFrom, yTo])
  useEffect(() => setPrice([minP, maxP]), [minP, maxP])
  useEffect(() => setConsumption([CONSUMPTION_RANGE.min, cons]), [cons])
  useEffect(() => setYear([yFrom, yTo]), [yFrom, yTo])

  return (
    <div className="space-y-6 pb-1">
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold">Khoảng giá (đ/ngày)</h3>
        <RangeSlider
          min={pMin}
          max={pMax}
          step={PRICE_RANGE.step}
          value={price}
          onChange={setPrice}
          format={money}
          onCommit={([lo, hi]) =>
            setMany({ minPrice: lo > pMin ? String(lo) : '', maxPrice: hi < pMax ? String(hi) : '' })
          }
        />
      </section>

      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold">Mức tiêu thụ nhiên liệu (L/100km)</h3>
        <RangeSlider
          min={CONSUMPTION_RANGE.min}
          max={CONSUMPTION_RANGE.max}
          step={CONSUMPTION_RANGE.step}
          value={consumption}
          onChange={([, hi]) => setConsumption([CONSUMPTION_RANGE.min, hi])}
          onCommit={([, hi]) => setMany({ maxConsumption: hi < CONSUMPTION_RANGE.max ? String(hi) : '' })}
          format={(n) => `${n} L`}
        />
      </section>

      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold">Năm sản xuất</h3>
        <RangeSlider
          min={YEAR_RANGE.min}
          max={YEAR_RANGE.max}
          step={YEAR_RANGE.step}
          value={year}
          onChange={setYear}
          onCommit={([lo, hi]) =>
            setMany({
              yearFrom: lo > YEAR_RANGE.min ? String(lo) : '',
              yearTo: hi < YEAR_RANGE.max ? String(hi) : '',
            })
          }
        />
      </section>

      <div className="flex items-center gap-3">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => setMany({ minPrice: '', maxPrice: '', maxConsumption: '', yearFrom: '', yearTo: '' })}
        >
          Xoá lọc
        </Button>
        <Button variant="brand" className="flex-1" onClick={onApply} disabled={!dirty}>
          Áp dụng
        </Button>
      </div>
    </div>
  )
}
