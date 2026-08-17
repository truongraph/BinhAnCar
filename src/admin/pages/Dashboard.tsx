import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  ArrowUpRight, Car, ExternalLink, FileText, Images, Layers,
  Newspaper, Plus, RefreshCw, Tags, Wrench, type LucideIcon,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/empty-state'
import { fetchCounts } from '@/lib/backend'
import { fetchGallery, fetchPostsAdmin, type Post } from '@/features/content/api'
import { loadAllCars, mapListItem } from '@/features/cars/data'
import type { CarListItem } from '@/features/cars/types'
import { useAuth } from '@/store/auth'
import { formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/* ---------- Tông màu KPI ---------- */
const TINTS = {
  navy: { bar: 'bg-primary', card: 'from-card via-card to-primary/5', value: 'text-primary' },
  gold: { bar: 'bg-gold', card: 'from-card via-card to-gold/10', value: 'text-gold' },
  emerald: { bar: 'bg-emerald-600', card: 'from-card via-card to-emerald-50 dark:to-emerald-500/10', value: 'text-emerald-600' },
} as const
type TintKey = keyof typeof TINTS

const pad = (n: number) => String(n).padStart(2, '0')

const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const fullDate = (d: Date) => `${WEEKDAYS[d.getDay()]}, ${pad(d.getDate())} tháng ${pad(d.getMonth() + 1)}, ${d.getFullYear()}`

/** "3 giờ trước" / "2 ngày trước" */
function relative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60_000)
  if (m < 1) return 'vừa xong'
  if (m < 60) return `${m} phút trước`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} giờ trước`
  return `${Math.round(h / 24)} ngày trước`
}

/** Bảng màu biểu đồ - navy, vàng đồng rồi các sắc phụ. */
const CHART_COLORS = ['#011F52', '#C49D47', '#0A3A82', '#8B6F2E', '#2D5FA8', '#D8BC7C']

const POST_META = {
  service: { label: 'Dịch vụ', icon: Wrench, to: '/admin/services' },
  news: { label: 'Tin tức', icon: Newspaper, to: '/admin/news' },
  page: { label: 'Trang', icon: FileText, to: '/admin/pages' },
} as const

export function Dashboard() {
  const navigate = useNavigate()
  const email = useAuth((s) => s.email)
  const name = (email ?? 'bạn').split('@')[0]

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(false)
  const [counts, setCounts] = useState({ cars: 0, brands: 0, models: 0, newInquiries: 0, inquiries: 0, customers: 0 })
  const [cars, setCars] = useState<CarListItem[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [galleryCount, setGalleryCount] = useState(0)

  const load = async (soft = false) => {
    soft ? setRefreshing(true) : setLoading(true)
    setError(false)
    try {
      // Bài viết / thư viện / liên hệ hỏng riêng lẻ thì vẫn hiện phần còn lại
      // (vd chưa chạy migrate-content.sql thì bảng posts chưa tồn tại).
      const [allCars, c, services, news, pages, gallery] = await Promise.all([
        loadAllCars(false, false),
        fetchCounts(),
        fetchPostsAdmin('service').catch(() => [] as Post[]),
        fetchPostsAdmin('news').catch(() => [] as Post[]),
        fetchPostsAdmin('page').catch(() => [] as Post[]),
        fetchGallery().catch(() => []),
      ])
      setCars(allCars.map(mapListItem))
      setCounts(c)
      setPosts([...services, ...news, ...pages])
      setGalleryCount(gallery.length)
    } catch {
      setError(true)
    } finally {
      setLoading(false); setRefreshing(false)
    }
  }

  useEffect(() => { void load() }, [])

  /* ---------- Kho xe ---------- */
  const fleet = useMemo(() => {
    let shown = 0, hidden = 0, priced = 0, priceSum = 0
    for (const c of cars) {
      c.status === 'AVAILABLE' ? shown++ : hidden++
      if (c.dailyPrice) { priced++; priceSum += c.dailyPrice }
    }
    return { total: cars.length, shown, hidden, avgPrice: priced ? Math.round(priceSum / priced) : 0 }
  }, [cars])

  /* ---------- Nội dung ---------- */
  const content = useMemo(() => {
    const published = posts.filter((p) => p.published).length
    const byType = (t: Post['type']) => posts.filter((p) => p.type === t).length
    return {
      total: posts.length,
      published,
      draft: posts.length - published,
      service: byType('service'),
      news: byType('news'),
      page: byType('page'),
    }
  }, [posts])

  /* ---------- Xe theo hãng (10 hãng nhiều xe nhất) ---------- */
  const byBrand = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of cars) m.set(c.brand || 'Chưa rõ', (m.get(c.brand || 'Chưa rõ') ?? 0) + 1)
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([label, value]) => ({ label, value }))
  }, [cars])

  /* ---------- Xe theo loại ---------- */
  const byType = useMemo(() => {
    const m = new Map<string, number>()
    for (const c of cars) {
      const k = c.vehicleType || 'Chưa phân loại'
      m.set(k, (m.get(k) ?? 0) + 1)
    }
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], i) => ({ name, value, color: CHART_COLORS[i % CHART_COLORS.length]! }))
  }, [cars])

  /* ---------- Nội dung cập nhật gần đây ---------- */
  const latestPosts = useMemo(
    () => [...posts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6),
    [posts],
  )

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1800px] shrink-0 space-y-4 overflow-x-hidden py-3 sm:space-y-5">
      {/* Header trang */}
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold sm:text-2xl">Chào mừng trở lại, {name}</h1>
          <p className="text-muted-foreground mt-0.5 truncate text-xs sm:text-sm">{fullDate(new Date())}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void load(true)} disabled={refreshing}>
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} /> Làm mới
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href="/" target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /> Xem website</a>
          </Button>
          <Button variant="brand" size="sm" onClick={() => navigate('/admin/cars/new')}>
            <Plus className="h-4 w-4" /> Thêm xe
          </Button>
        </div>
      </div>

      {error && (
        <Card>
          <CardContent className="pt-5">
            <EmptyState title="Không tải được dữ liệu" description="Kiểm tra kết nối Supabase và quyền truy cập." />
          </CardContent>
        </Card>
      )}

      {/* ---------- Hàng 1: 3 KPI ---------- */}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
        <KpiCard
          tint="navy"
          label="Kho xe"
          value={String(fleet.total)}
          sub="xe trong danh sách"
          loading={loading}
          rows={[
            { label: 'Đang hiển thị trên web', value: String(fleet.shown) },
            { label: 'Đang ẩn', value: String(fleet.hidden) },
          ]}
        />
        <KpiCard
          tint="emerald"
          label="Bài đã đăng"
          value={String(content.published)}
          sub={`trên tổng ${content.total} bài viết & trang`}
          loading={loading}
          rows={[
            { label: 'Bản nháp chưa đăng', value: String(content.draft) },
            { label: 'Ảnh hoạt động', value: String(galleryCount) },
          ]}
        />
        <KpiCard
          tint="gold"
          label="Liên hệ chờ xử lý"
          value={String(counts.newInquiries)}
          sub={`trên tổng ${counts.inquiries} liên hệ từ khách`}
          loading={loading}
          rows={[
            { label: 'Đã xử lý', value: String(Math.max(0, counts.inquiries - counts.newInquiries)) },
            { label: 'Giá thuê trung bình / ngày', value: fleet.avgPrice ? formatMoney(fleet.avgPrice) : '-' },
          ]}
        />
      </div>

      {/* ---------- Hàng 2: xe theo hãng ---------- */}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4">
        <Panel
          className="min-w-0"
          title="Xe theo hãng"
          subtitle={loading ? undefined : `${counts.brands} hãng · ${counts.models} dòng xe trong danh mục`}
        >
          {loading ? (
            <Skeleton className="h-[250px] w-full" />
          ) : byBrand.length === 0 ? (
            <EmptyState
              icon={Car}
              title="Chưa có xe nào"
              description="Thêm xe đầu tiên để website có nội dung hiển thị."
              action={<Button variant="brand" onClick={() => navigate('/admin/cars/new')}><Plus className="h-4 w-4" /> Thêm xe</Button>}
            />
          ) : (
            <div className="w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={byBrand} margin={{ left: -24, right: 4, top: 8 }} barCategoryGap="28%">
                  <defs>
                    <linearGradient id="gBrand" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#011F52" />
                      <stop offset="100%" stopColor="#011F52" stopOpacity={0.7} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={4} interval={0} />
                  <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} width={44} />
                  <Tooltip
                    cursor={{ fill: 'rgba(1,31,82,.06)' }}
                    formatter={((v: unknown) => [`${Number(v)} xe`, 'Số xe']) as never}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12, boxShadow: '0 4px 12px rgba(0,0,0,.06)' }}
                  />
                  <Bar dataKey="value" fill="url(#gBrand)" radius={[6, 6, 0, 0]} name="Số xe" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      {/* ---------- Hàng 3: xe theo loại + nội dung mới ---------- */}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-2">
        <Panel className="min-w-0" title="Xe theo loại" subtitle="Cơ cấu kho xe hiện tại">
          {loading ? (
            <Skeleton className="h-[230px] w-full" />
          ) : byType.length === 0 ? (
            <p className="text-muted-foreground py-12 text-center text-sm">Chưa có xe để thống kê</p>
          ) : (
            <div className="w-full min-w-0 overflow-hidden">
              <ResponsiveContainer width="100%" height={230}>
                <PieChart>
                  <Pie data={byType} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} cornerRadius={6} stroke="none">
                    {byType.map((s, i) => <Cell key={i} fill={s.color} />)}
                  </Pie>
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={((v: unknown, n: unknown) => [`${Number(v)} xe`, n]) as never}
                    contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12, boxShadow: '0 4px 12px rgba(0,0,0,.06)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel className="min-w-0" title="Nội dung cập nhật gần đây" subtitle="Bài viết, dịch vụ và trang phụ">
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
          ) : latestPosts.length === 0 ? (
            <EmptyState
              icon={Newspaper}
              title="Chưa có nội dung"
              description="Viết bài dịch vụ hoặc tin tức để website phong phú hơn."
              action={<Button variant="brand" onClick={() => navigate('/admin/news/new')}><Plus className="h-4 w-4" /> Viết bài</Button>}
            />
          ) : (
            <ul className="space-y-1">
              {latestPosts.map((p) => {
                const meta = POST_META[p.type]
                const Icon = meta.icon
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => navigate(`${meta.to}/${p.id}`)}
                      className="hover:bg-secondary/60 flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors"
                    >
                      <span className="bg-secondary text-muted-foreground grid h-8 w-8 shrink-0 place-items-center rounded-lg">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.title}</p>
                        <p className="text-muted-foreground truncate text-[11px]">
                          {meta.label} · {relative(p.updatedAt)}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          p.published
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                            : 'bg-secondary text-muted-foreground',
                        )}
                      >
                        {p.published ? 'Đã đăng' : 'Nháp'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* ---------- Lối tắt ---------- */}
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Tile icon={Car} tint="bg-primary/10 text-primary" label="Danh sách xe"
          value={String(fleet.total)} unit={`${fleet.shown} xe đang hiển thị`}
          loading={loading} onClick={() => navigate('/admin/cars')} />
        <Tile icon={Tags} tint="bg-gold/15 text-gold" label="Danh mục xe"
          value={String(counts.brands)} unit={`hãng xe · ${counts.models} dòng xe`}
          loading={loading} onClick={() => navigate('/admin/catalog/brands')} />
        <Tile icon={Layers} tint="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15" label="Bài viết & trang"
          value={String(content.total)} unit={`${content.service} dịch vụ · ${content.news} tin · ${content.page} trang`}
          loading={loading} onClick={() => navigate('/admin/news')} />
        <Tile icon={Images} tint="bg-secondary text-foreground" label="Hình ảnh hoạt động"
          value={String(galleryCount)} unit="ảnh giao xe, hoạt động"
          loading={loading} onClick={() => navigate('/admin/gallery')} />
      </div>
    </div>
  )
}

/* ---------- Thành phần con ---------- */
function Panel({ title, subtitle, right, className, children }: {
  title: string; subtitle?: string; right?: ReactNode; className?: string; children: ReactNode
}) {
  return (
    <Card className={cn('min-w-0 overflow-hidden rounded-2xl shadow-sm', className)}>
      <CardContent className="p-3.5 sm:p-5">
        <div className="mb-3 flex min-w-0 items-start justify-between gap-2 sm:mb-4">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold sm:text-base">{title}</h2>
            {subtitle && <p className="text-muted-foreground mt-0.5 truncate text-xs">{subtitle}</p>}
          </div>
          {right}
        </div>
        {children}
      </CardContent>
    </Card>
  )
}

function KpiCard({ tint, label, value, sub, rows, loading }: {
  tint: TintKey
  label: string
  value: string
  sub?: string
  rows: { label: string; value: string }[]
  loading?: boolean
}) {
  const t = TINTS[tint]
  return (
    <Card className={cn('relative min-w-0 overflow-hidden rounded-xl bg-gradient-to-r shadow-sm', t.card)}>
      <span className={cn('absolute left-0 top-3.5 h-8 w-[4px] rounded-r-full sm:w-[5px]', t.bar)} />
      <CardContent className="p-3.5 pl-4 sm:p-4 sm:pl-5">
        <p className="truncate text-sm font-bold leading-tight sm:text-[15px]">{label}</p>

        {loading ? (
          <Skeleton className="mt-2 h-8 w-32" />
        ) : (
          <p className={cn('mt-1 truncate text-xl font-bold leading-tight sm:text-[24px] lg:text-[26px]', t.value)}>{value}</p>
        )}

        {!loading && <p className="text-muted-foreground mt-0.5 flex min-h-[18px] items-center gap-1 truncate text-xs sm:text-[13px]">{sub}</p>}

        <div className="mt-3 space-y-1.5">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-2 text-xs sm:text-[13px]">
              <span className="text-muted-foreground truncate">{r.label}</span>
              {loading ? <Skeleton className="h-4 w-20" /> : <span className="shrink-0 font-medium">{r.value}</span>}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function Tile({ icon: Icon, tint, label, value, unit, loading, onClick }: {
  icon: LucideIcon; tint: string; label: string; value: string; unit: string; loading?: boolean; onClick?: () => void
}) {
  return (
    <Card className="min-w-0 cursor-pointer rounded-2xl shadow-sm transition-shadow hover:shadow-md" onClick={onClick}>
      <CardContent className="flex items-center gap-3 p-3.5 sm:p-4">
        <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl sm:h-12 sm:w-12', tint)}><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-muted-foreground truncate text-xs">{label}</p>
          {loading ? <Skeleton className="mt-1 h-6 w-16" /> : <p className="truncate text-lg font-bold sm:text-xl">{value}</p>}
          <p className="text-muted-foreground truncate text-[11px]">{unit}</p>
        </div>
        <ArrowUpRight className="text-muted-foreground h-4 w-4 shrink-0" />
      </CardContent>
    </Card>
  )
}
