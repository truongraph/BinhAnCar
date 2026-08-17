import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, CalendarDays, Car, Facebook, FileText, Link as LinkIcon,
  MessageCircle, Newspaper, Share2, Wrench, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { fetchPostBySlug, fetchPublishedPosts, type Post, type PostType } from '@/features/content/api'
import { useSearchCars } from '@/features/cars/hooks/use-cars'
import type { CarListItem } from '@/features/cars/types'
import { carPath } from '@/features/cars/url'
import { TRANSMISSION_LABELS } from '@/features/cars/constants'
import { formatPrice } from '@/lib/format'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useMobileBar } from '@/site/mobile-bar'
import { useSettings } from '@/store/settings'
import { Button } from '@/components/ui/button'
import { NotFoundPage } from '@/site/not-found-page'
import { Breadcrumb, PageBg, PageTitle } from '@/site/parts'
import { ZoomableImages } from '@/components/image-lightbox'
import { PostBlocks } from '@/site/post-blocks'
import { LogoLoader } from '@/components/logo-loader'
import { PostCommentsSection } from '@/features/feedback/post-comments-section'
import { facebookShareUrl, zaloShareUrl } from '@/site/share'
import { zaloLink } from '@/site/zalo'
import { cn } from '@/lib/utils'

/* h1: tiêu đề chính dành cho Google - viết đủ từ khoá và địa bàn. Khác với
   title là tên ngắn hiện trên breadcrumb và thanh tiêu đề. */
const META: Record<PostType, { path: string; title: string; h1?: string; lead: string; empty: string }> = {
  service: {
    path: '/dich-vu',
    title: 'Dịch vụ',
    h1: 'Dịch vụ cho thuê xe có tài, xe tự lái và xe cưới tại TP.HCM',
    lead: 'Các gói dịch vụ cho thuê xe tự lái - chọn gói phù hợp với hành trình của bạn.',
    empty: 'Nội dung dịch vụ đang được cập nhật.',
  },
  news: {
    path: '/tin-tuc',
    title: 'Tin tức',
    h1: 'Tin tức và kinh nghiệm thuê xe tự lái tại TP.HCM',
    lead: 'Tin tức, ưu đãi và kinh nghiệm thuê xe tự lái.',
    empty: 'Chưa có bài viết nào.',
  },
  // Trang phụ hiển thị bằng route riêng /:slug, không có trang danh sách.
  page: { path: '', title: 'Trang', lead: '', empty: 'Chưa có trang nào.' },
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

/** Khung trắng dùng chung cho các khối của trang bài viết. */
const CARD = 'border-border bg-card shadow-card rounded-2xl border p-4 sm:p-8'

/** Ảnh bìa - không có thì vẽ biểu tượng mờ cho đỡ trống. */
function Cover({ post, isService, className }: { post: Post; isService?: boolean; className?: string }) {
  return (
    <div className={cn('bg-muted relative overflow-hidden', className)}>
      {post.coverUrl ? (
        <img
          src={post.coverUrl}
          alt={post.title}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="from-secondary to-card text-primary/25 grid h-full place-items-center bg-gradient-to-br">
          {isService ? <Wrench className="size-9" /> : <FileText className="size-8" />}
        </div>
      )}
    </div>
  )
}

/**
 * Dòng bài viết nằm ngang cho các cột bên: ảnh nhỏ bên trái - bên phải là
 * tiêu đề GỌN MỘT DÒNG (dài thì cắt bằng dấu ...), mô tả ngắn 2 dòng và ngày.
 */
function PostRow({ post, to, showDate }: { post: Post; to: string; showDate?: boolean }) {
  return (
    <Link to={to} className="group hover:bg-secondary/40 flex gap-3 py-2.5 transition-colors first:pt-0 last:pb-0">
      <Cover post={post} className="aspect-[4/3] w-[4.5rem] shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <h3 className="group-hover:text-primary truncate text-sm font-bold leading-snug transition-colors">{post.title}</h3>
        {post.excerpt && (
          <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">{post.excerpt}</p>
        )}
        {showDate && post.publishedAt && (
          <span className="text-muted-foreground mt-1 inline-flex items-center gap-1 text-xs">
            <CalendarDays className="size-3" /> {fmtDate(post.publishedAt)}
          </span>
        )}
      </div>
    </Link>
  )
}

/**
 * Một mục trong danh sách chính.
 * - Tin tức: ảnh vừa phải, có ngày đăng, mô tả ngắn.
 * - Dịch vụ: ảnh RỘNG hơn (ảnh dịch vụ vốn là banner ngang), không ngày đăng,
 *   mô tả dài hơn và có dòng gọi hành động - dịch vụ là thứ để bán, không
 *   phải tin đọc rồi thôi.
 */
function PostListItem({ post, to, isService }: { post: Post; to: string; isService: boolean }) {
  /* ĐIỆN THOẠI: luôn là dòng danh sách - ảnh bên trái, chữ bên phải, đọc lướt
     nhanh và không tốn nguyên màn hình cho mỗi mục.
     MÁY TÍNH: dịch vụ xếp 2 cột nên ảnh nằm trên; tin tức vẫn ảnh trái. */
  return (
    <article className="border-border bg-card group overflow-hidden rounded-2xl border transition hover:shadow-md">
      <Link to={to} className={cn('flex', isService ? 'sm:flex-col' : 'sm:flex-row')}>
        <Cover
          post={post}
          isService={isService}
          className={cn(
            'aspect-[4/3] w-[38%] shrink-0 sm:w-auto',
            isService ? 'sm:aspect-[16/9] sm:w-full' : 'sm:w-[15rem] sm:shrink-0',
          )}
        />
        <div className="min-w-0 flex-1 p-3 sm:p-5">
          {!isService && post.publishedAt && (
            <span className="text-muted-foreground inline-flex items-center gap-1.5 text-[11px] sm:text-xs">
              <CalendarDays className="size-3.5" /> {fmtDate(post.publishedAt)}
            </span>
          )}
          <h2
            className={cn(
              'group-hover:text-primary line-clamp-2 font-extrabold leading-snug transition-colors',
              isService ? 'text-[15px] sm:text-[1.125rem] md:text-[1.25rem]' : 'mt-1 text-[15px] sm:mt-1.5 sm:text-[17px] md:text-[1.125rem]',
            )}
          >
            {post.title}
          </h2>
          {post.excerpt && (
            <p className="text-muted-foreground mt-1.5 line-clamp-2 text-[13px] leading-relaxed sm:mt-2 sm:text-sm">
              {post.excerpt}
            </p>
          )}
        </div>
      </Link>
    </article>
  )
}

/** Cụm nút chia sẻ - viên thuốc có nhãn cho dễ hiểu, màu đúng từng mạng. */
function ShareRow({ title }: { title: string }) {
  const url = typeof window === 'undefined' ? '' : window.location.href
  const pill = 'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Đã sao chép liên kết bài viết')
    } catch {
      toast.error('Không sao chép được liên kết')
    }
  }

  const native = async () => {
    try { await navigator.share({ title, url }) } catch { /* người dùng huỷ */ }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground text-xs font-semibold">Chia sẻ:</span>
      <a
        href={facebookShareUrl(url)}
        target="_blank"
        rel="noreferrer"
        className={cn(pill, 'bg-[#1877F2] text-white hover:brightness-110')}
      >
        <Facebook className="size-3.5 fill-current" /> Facebook
      </a>
      <a
        href={zaloShareUrl(url)}
        target="_blank"
        rel="noreferrer"
        className={cn(pill, 'bg-[#0068FF] text-white hover:brightness-110')}
      >
        <MessageCircle className="size-3.5 fill-current" /> Zalo
      </a>
      <button
        type="button"
        onClick={() => void copy()}
        className={cn(pill, 'border-border text-foreground/75 hover:border-primary/50 hover:text-primary border bg-white')}
      >
        <LinkIcon className="size-3.5" /> Sao chép
      </button>
      {typeof navigator !== 'undefined' && !!navigator.share && (
        <button
          type="button"
          onClick={() => void native()}
          className={cn(pill, 'border-border text-foreground/75 border bg-white sm:hidden')}
        >
          <Share2 className="size-3.5" /> Khác
        </button>
      )}
    </div>
  )
}

/** Khung cho các khối ở cột phải. */
function SideBox({ title, icon: Icon = Newspaper, children }: { title: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <div className="border-border bg-card rounded-2xl border p-4">
      <h2 className="text-primary flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-wide">
        <Icon className="size-4" /> {title}
      </h2>
      {children}
    </div>
  )
}

/** Một dòng xe ở cột phải: ảnh nhỏ - tên xe - giá thuê mỗi ngày. */
function CarRow({ car }: { car: CarListItem }) {
  const name = [car.brand, car.model, car.year].filter(Boolean).join(' ')
  return (
    <Link to={carPath(car)} className="group hover:bg-secondary/40 flex gap-3 py-2.5 transition-colors first:pt-0 last:pb-0">
      <div className="bg-muted aspect-[4/3] w-[4.5rem] shrink-0 overflow-hidden rounded-lg">
        {car.coverImage
          ? <img src={car.coverImage} alt={`Thuê xe ${name} tự lái`} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
          : <div className="text-muted-foreground/40 grid h-full place-items-center"><Car className="size-4" /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="group-hover:text-primary truncate text-sm font-bold leading-snug transition-colors">{name}</h3>
        {/* Hộp số lưu dạng mã (AUTOMATIC/MANUAL) nên phải đổi sang tiếng Việt khi hiện ra */}
        <span className="text-muted-foreground mt-0.5 block text-xs">
          {car.seats} chỗ · {TRANSMISSION_LABELS[car.transmission] ?? car.transmission}
        </span>
        {/* Ghi chú giá (xe chỉ nhận có tài…) hiện thay giá ngày; không có giá thì "Liên hệ" */}
        <span className="text-primary mt-0.5 block truncate text-[13px] font-extrabold">
          {car.priceNote || (car.dailyPrice != null ? `${formatPrice(car.dailyPrice)}/ngày` : 'Liên hệ')}
        </span>
      </div>
    </Link>
  )
}

/**
 * Khối "Kho xe" ở cột phải - mỗi lần vào trang lại bốc NGẪU NHIÊN vài xe
 * để khách thấy nhiều xe khác nhau chứ không chỉ vài xe mới nhất.
 */
export function CarStoreBox({ limit }: { limit: number }) {
  // Lấy dư một nhúm rồi bốc ngẫu nhiên - không cần thêm truy vấn riêng.
  const { data } = useSearchCars({ limit: 40, sort: 'newest' })
  const pool = data?.data ?? []
  const poolKey = pool.map((c) => c.id).join(',')
  const cars = useMemo(() => {
    const arr = [...pool]
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr.slice(0, limit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolKey, limit])

  if (!cars.length) return null
  return (
    <SideBox title="Kho xe tự lái" icon={Car}>
      <div className="divide-border mt-3 divide-y">
        {cars.map((c) => <CarRow key={c.id} car={c} />)}
      </div>
      {/* <Link to="/search" className="text-primary mt-3 inline-flex items-center gap-1.5 text-[13px] font-bold hover:underline">
        Xem toàn bộ kho xe <ArrowRight className="size-3.5" />
      </Link> */}
    </SideBox>
  )
}

/** Khối bài viết/dịch vụ mới nhất ở cột phải. */
export function LatestPostsBox({ type, limit, title }: { type: PostType; limit: number; title: string }) {
  const [list, setList] = useState<Post[]>([])
  useEffect(() => {
    let alive = true
    fetchPublishedPosts(type).then((all) => { if (alive) setList(all.slice(0, limit)) }).catch(() => {})
    return () => { alive = false }
  }, [type, limit])
  if (!list.length) return null
  return (
    <SideBox title={title} icon={type === 'service' ? Wrench : Newspaper}>
      <div className="divide-border mt-3 divide-y">
        {list.map((p) => (
          <PostRow key={p.id} post={p} to={`${META[type].path}/${p.slug}`} />
        ))}
      </div>
    </SideBox>
  )
}

/**
 * Cột phải "cuộn theo": khi cột cao hơn màn hình thì dính vào ĐÁY màn hình
 * (top âm) nên cuộn xuống sẽ thấy hết cột, hết cột rồi mới đứng lại đợi
 * nội dung bên trái - giống form soạn bài trong Admin.
 */
export function StickyAside({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(88)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const calc = () => setTop(Math.min(88, window.innerHeight - el.offsetHeight - 16))
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    window.addEventListener('resize', calc)
    return () => { ro.disconnect(); window.removeEventListener('resize', calc) }
  }, [])

  return (
    <div className="min-w-0">
      <div ref={ref} className="space-y-5 lg:sticky" style={{ top }}>
        {children}
      </div>
    </div>
  )
}

/**
 * Thanh phân trang gọn: lùi/tiến + số trang.
 * Nhiều trang thì rút gọn kiểu 1 … 4 5 6 … 12 để không tràn hàng.
 */
function Pager({ page, total, onChange }: { page: number; total: number; onChange: (n: number) => void }) {
  if (total <= 1) return null

  // Luôn giữ trang đầu, trang cuối và vùng quanh trang hiện tại.
  const nums: (number | '…')[] = []
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - page) <= 1) nums.push(i)
    else if (nums[nums.length - 1] !== '…') nums.push('…')
  }

  const btn = 'grid h-9 min-w-9 place-items-center rounded-lg border px-2.5 text-sm font-bold transition'

  return (
    <nav aria-label="Phân trang" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Trang trước"
        className={cn(btn, 'border-border bg-white disabled:pointer-events-none disabled:opacity-40 hover:border-primary/50')}
      >
        <ArrowLeft className="size-4" />
      </button>

      {nums.map((n, i) =>
        n === '…' ? (
          <span key={`gap-${i}`} className="text-muted-foreground px-1 text-sm">…</span>
        ) : (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            aria-current={n === page ? 'page' : undefined}
            className={cn(btn, n === page
              ? 'border-primary bg-primary text-white'
              : 'border-border hover:border-primary/50 bg-white')}
          >
            {n}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= total}
        aria-label="Trang sau"
        className={cn(btn, 'border-border bg-white disabled:pointer-events-none disabled:opacity-40 hover:border-primary/50')}
      >
        <ArrowRight className="size-4" />
      </button>
    </nav>
  )
}

/* ==================== DANH SÁCH BÀI ==================== */
export function PostListPage({ type }: { type: PostType }) {
  const meta = META[type]
  // Dịch vụ KHÔNG phải bài viết: không có ngày đăng, giữ lưới thẻ đơn giản.
  const isService = type === 'service'
  const s = useSettings((x) => x.settings)
  const [list, setList] = useState<Post[] | null>(null)
  const [page, setPage] = useState(1)
  const listTopRef = useRef<HTMLDivElement>(null)

  usePageMeta({
    title: `${meta.title} - ${s.companyName}`,
    description: meta.lead,
  })

  useEffect(() => {
    setList(null)
    setPage(1)
    fetchPublishedPosts(type).then(setList).catch(() => setList([]))
  }, [type])

  // Dịch vụ xếp 2 cột nên mỗi trang 8 mục cho chẵn; tin tức 1 cột thì 6.
  const perPage = isService ? 8 : 6
  const totalPages = Math.max(1, Math.ceil((list?.length ?? 0) / perPage))
  const current = Math.min(page, totalPages)
  const pageItems = (list ?? []).slice((current - 1) * perPage, current * perPage)

  const goPage = (n: number) => {
    setPage(n)
    // Nhảy về đầu danh sách chứ không phải đầu trang - đỡ mất phương hướng.
    listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <PageBg>
      <Breadcrumb items={[{ label: meta.title }]} />

      {/* Danh sách dạng dòng bên trái - cột gợi ý bên phải, giống trang báo. */}
      <div className="container py-4 md:py-8">
        <PageTitle title={meta.title} h1={meta.h1} lead={meta.lead} />

        <div ref={listTopRef} className="grid scroll-mt-24 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <div className="min-w-0">
            {list === null ? (
              <LogoLoader className="min-h-[40vh]" />
            ) : list.length === 0 ? (
              <div className="border-border text-muted-foreground rounded-2xl border border-dashed py-16 text-center">
                <FileText className="mx-auto mb-3 size-8 opacity-40" />
                {meta.empty}
              </div>
            ) : (
              <>
                <div className={cn(isService ? 'grid gap-4 sm:grid-cols-2' : 'space-y-4')}>
                  {pageItems.map((p) => (
                    <PostListItem key={p.id} post={p} to={`${meta.path}/${p.slug}`} isService={isService} />
                  ))}
                </div>
                <Pager page={current} total={totalPages} onChange={goPage} />
              </>
            )}
          </div>

          <StickyAside>
            {/* Trang Dịch vụ không cần nhắc lại danh sách dịch vụ ở cột phải */}
            <LatestPostsBox type="news" limit={5} title="Bài viết mới nhất" />
            {!isService && <LatestPostsBox type="service" limit={3} title="Dịch vụ" />}
            <CarStoreBox limit={5} />
          </StickyAside>
        </div>
      </div>
    </PageBg>
  )
}

/* ==================== CHI TIẾT BÀI ==================== */
export function PostDetailPage({ type }: { type: PostType }) {
  const meta = META[type]
  const isService = type === 'service'
  const { slug = '' } = useParams()
  const s = useSettings((x) => x.settings)
  const [post, setPost] = useState<Post | null | 'loading'>('loading')
  // Giữ CẢ danh sách để vừa gợi ý cột phải, vừa tính bài trước/bài sau.
  const [all, setAll] = useState<Post[]>([])

  usePageMeta({
    title: post && post !== 'loading' ? (post.seoTitle || `${post.title} - ${s.companyName}`) : undefined,
    description: post && post !== 'loading' ? (post.seoDescription || post.excerpt) : undefined,
    image: post && post !== 'loading' ? post.coverUrl : undefined,
  })

  /* Điện thoại: thanh trên cùng hiện đúng tên bài / tên dịch vụ thay vì chữ
     "Chi tiết…"; riêng bài viết có thêm nút chia sẻ bên phải. */
  useMobileBar(post && post !== 'loading' ? { title: post.title, share: !isService } : null)

  useEffect(() => {
    setPost('loading')
    window.scrollTo({ top: 0 })
    fetchPostBySlug(type, slug).then(setPost).catch(() => setPost(null))
    fetchPublishedPosts(type).then(setAll).catch(() => {})
  }, [type, slug])

  // Cột phải gợi ý tối đa 6 bài khác.
  const more = all.filter((p) => p.slug !== slug).slice(0, 6)

  /* Bài trước / bài tiếp theo: LUÔN có đủ hai nút.
     Đang ở bài đầu thì "bài trước" vòng về bài cuối và ngược lại - nhờ vậy
     không còn cảnh một bên trống trơn. Chỉ 1 bài trong mục thì bỏ cả hai. */
  const idx = all.findIndex((p) => p.slug === slug)
  const enough = all.length > 1 && idx >= 0
  const prev = enough ? all[(idx - 1 + all.length) % all.length] : null
  const next = enough ? all[(idx + 1) % all.length] : null

  if (post === 'loading') {
    return <LogoLoader />
  }
  // Bài nháp bị RLS chặn → cũng rơi vào nhánh này.
  if (!post || !post.published) return <NotFoundPage />

  return (
    <PageBg>
      <Breadcrumb items={[{ label: meta.title, to: meta.path }, { label: post.title }]} />

      {/* Bố cục báo: nội dung bên trái, cột gợi ý dính bên phải (máy tính). */}
      <div className="container py-4 md:py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <div className="min-w-0 space-y-6 md:space-y-8">
            <article className={CARD}>
              {/* Nút quay lại nằm TRÊN tiêu đề - dễ thấy, giống trang báo */}
              {/* <Link
                to={meta.path}
                className="border-border text-muted-foreground hover:border-primary/50 hover:text-primary mb-4 inline-flex items-center gap-2 rounded-full border bg-white px-3.5 py-1.5 text-sm font-semibold transition"
              >
                <ArrowLeft className="size-4" /> Tất cả {meta.title.toLowerCase()}
              </Link> */}
              <h1 className="text-[1.375rem] font-extrabold leading-[1.25] sm:text-[1.75rem] sm:leading-[1.2] md:text-[2.125rem]">
                {post.title}
              </h1>
              {/* Ngày đăng bên trái - cụm chia sẻ dồn sang phải cùng một hàng.
                  Điện thoại: thanh trên cùng đã có nút chia sẻ nên bỏ cụm này đi
                  cho đỡ rối. Trang dịch vụ không có ngày đăng lẫn nút chia sẻ. */}
              {!isService && (
                <div className="text-muted-foreground mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 text-[13px] sm:mt-3 sm:text-sm">
                  {post.publishedAt ? (
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-4" /> {fmtDate(post.publishedAt)}
                    </span>
                  ) : <span />}
                  <div className="max-sm:hidden">
                    <ShareRow title={post.title} />
                  </div>
                </div>
              )}
              {/* Không lặp lại mô tả ngắn ở trang chi tiết - nó chỉ dùng cho
                  danh sách và thẻ chia sẻ, đọc lại ngay trên thân bài là thừa. */}
              <span className="bg-border mt-4 block h-px w-full sm:mt-6" />

              {/* Bọc cả ảnh bìa lẫn thân bài: bấm vào ảnh nào cũng mở khung xem
                  toàn màn hình, vuốt qua lại được giữa tất cả ảnh của bài. */}
              <ZoomableImages>
                {post.coverUrl && (
                  <div className="bg-muted mt-4 overflow-hidden rounded-xl sm:mt-7">
                    <img src={post.coverUrl} alt={post.title} className="max-h-[26rem] w-full object-cover" />
                  </div>
                )}

                {/* Thân bài: có khối thì hiển thị theo khối, bài cũ vẫn dùng HTML */}
                {post.blocks?.length ? (
                  <PostBlocks blocks={post.blocks} className="mt-5 sm:mt-7" />
                ) : (
                  <div className="prose-bac mt-5 sm:mt-7" dangerouslySetInnerHTML={{ __html: post.content }} />
                )}
              </ZoomableImages>

              {/* Chia sẻ lần nữa ở cuối bài - đọc xong mới là lúc muốn gửi cho người khác */}
              {!isService && (
                <div className="border-border mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6 sm:mt-10">
                  <span className="text-muted-foreground text-sm">Thấy bài viết hữu ích? Gửi cho bạn bè nhé.</span>
                  <ShareRow title={post.title} />
                </div>
              )}

              {/* Chuyển nhanh sang bài liền kề, đúng thứ tự ở trang danh sách */}
              {/* Luôn chia đôi hai bên, kể cả trên điện thoại. min-w-0 để tiêu đề
                  dài bị cắt bằng ... chứ không đẩy rộng ô ra ngoài màn hình. */}
              {prev && next && (
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Link
                    to={`${meta.path}/${prev.slug}`}
                    className="border-border hover:border-primary/50 hover:bg-secondary/40 group min-w-0 rounded-xl border px-3 py-2.5 transition"
                  >
                    <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide">
                      <ArrowLeft className="size-3" /> {isService ? 'Dịch vụ trước' : 'Bài trước'}
                    </span>
                    <span className="group-hover:text-primary mt-0.5 block truncate text-[13px] font-bold transition-colors">{prev.title}</span>
                  </Link>
                  <Link
                    to={`${meta.path}/${next.slug}`}
                    className="border-border hover:border-primary/50 hover:bg-secondary/40 group col-start-2 min-w-0 rounded-xl border px-3 py-2.5 text-right transition"
                  >
                    <span className="text-muted-foreground inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide">
                      {isService ? 'Dịch vụ tiếp theo' : 'Bài tiếp theo'} <ArrowRight className="size-3" />
                    </span>
                    <span className="group-hover:text-primary mt-0.5 block truncate text-[13px] font-bold transition-colors">{next.title}</span>
                  </Link>
                </div>
              )}

              <div className="border-border mt-8 border-t pt-7 text-center">
                <p className="text-muted-foreground text-sm">Cần tư vấn thêm về dịch vụ thuê xe?</p>
                {/* Bấm là mở thẳng Zalo cho nhanh; chưa cấu hình Zalo thì về trang liên hệ. */}
                <Button asChild variant="brand" size="lg" className="mt-3">
                  {s.zalo
                    ? <a href={zaloLink(s.zalo)} target="_blank" rel="noreferrer">Liên hệ {s.companyName}</a>
                    : <Link to="/lien-he">Liên hệ {s.companyName}</Link>}
                </Button>
              </div>
            </article>

            {/* Bình luận chỉ dành cho tin tức - trang dịch vụ không phải bài viết */}
            {!isService && (
              <div className={CARD}>
                <PostCommentsSection postId={post.id} />
              </div>
            )}
          </div>

          {/* Cột phải: bài liên quan + xe mới nhất. Cuộn theo nội dung bên trái. */}
          <StickyAside>
            {/* Trang dịch vụ: hai nút trước/sau đã dẫn qua các dịch vụ khác rồi,
                nên cột phải dành chỗ cho tin tức thay vì lặp lại danh sách dịch vụ. */}
            {isService ? (
              <LatestPostsBox type="news" limit={6} title="Bài viết mới nhất" />
            ) : (
              <SideBox title="Bài viết liên quan" icon={Newspaper}>
                {more.length > 0 ? (
                  <div className="divide-border mt-3 divide-y">
                    {more.map((p) => (
                      <PostRow key={p.id} post={p} to={`${meta.path}/${p.slug}`} />
                    ))}
                  </div>
                ) : (
                  <div className="border-border text-muted-foreground mt-3 rounded-xl border border-dashed px-4 py-8 text-center text-sm">
                    <FileText className="mx-auto mb-2 size-6 opacity-40" />
                    Không tìm thấy bài viết nào khác.
                  </div>
                )}
              </SideBox>
            )}

            <CarStoreBox limit={5} />
          </StickyAside>
        </div>
      </div>
    </PageBg>
  )
}
