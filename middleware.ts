/* =====================================================================
   THẺ CHIA SẺ (Open Graph) CHO XE & BÀI VIẾT
   ---------------------------------------------------------------------
   Website này là ứng dụng chạy hoàn toàn ở trình duyệt: mọi trang đều trả về
   cùng một index.html rồi mã JavaScript mới dựng nội dung. Con bot của
   Facebook/Zalo KHÔNG chạy JavaScript, nên nó chỉ đọc được mấy thẻ mô tả mặc
   định trong index.html - dán link xe nào cũng ra đúng một khung xem trước.

   Middleware này chạy ở phía máy chủ Vercel, TRƯỚC khi trả file: gặp đường dẫn
   chi tiết xe / bài viết / dịch vụ thì đọc dữ liệu từ Supabase rồi chèn thẳng
   thẻ og:title, og:description, og:image vào HTML. Người dùng thật vẫn nhận
   đúng trang như cũ (chỉ khác phần thẻ ở <head>), địa chỉ không đổi, không phải
   chuyển hướng qua link trung gian.
   ===================================================================== */

export const config = {
  matcher: [
    // Trang chi tiết - nội dung lấy từ cơ sở dữ liệu.
    '/cars/:id', '/tin-tuc/:slug', '/dich-vu/:slug',
    /* Trang cố định - trước đây mọi đường dẫn đều nhận chung thẻ của trang chủ,
       nghĩa là Google thấy 9 trang TRÙNG TÊN và tệ hơn nữa là thẻ canonical đều
       trỏ về "/" - tức là tự khai báo "mấy trang này là bản sao của trang chủ,
       đừng lập chỉ mục". Đây là lỗi nặng nhất về SEO của bản cũ. */
    '/', '/search', '/gioi-thieu', '/dich-vu', '/tin-tuc',
    '/lien-he', '/thu-vien-anh', '/khach-hang', '/chinh-sach-bao-mat',
  ],
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? ''
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
const SITE_NAME = 'Bình An Car'

const esc = (s: string) =>
  (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const money = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`

/* =====================================================================
   ẢNH CHO KHUNG XEM TRƯỚC KHI CHIA SẺ
   ---------------------------------------------------------------------
   Ảnh trên web là WebP cho nhẹ, nhưng Zalo chỉ nhận JPG/JPEG/PNG còn Facebook
   thì lúc được lúc không - nên dán link xe vào Zalo hay ra khung trắng trơn.

   Mỗi ảnh xe/bài viết có sẵn một bản song sinh JPEG 1200×630 nằm ở thư mục og/,
   CÙNG TÊN với ảnh gốc (xem uploadToR2 và scripts/make-og-images.mjs). Ở đây chỉ
   việc đổi đường dẫn theo quy tắc tên, không phải hỏi thêm cơ sở dữ liệu.

       https://img.binhancar.vn/cars/5d28…b7.webp
    →  https://img.binhancar.vn/og/5d28…b7.jpg
   ===================================================================== */
const OG_W = 1200
const OG_H = 630

function shareImage(url: string): string {
  if (!url) return ''
  const m = url.match(/^(https?:\/\/[^/]+)\/(?:cars|posts)\/([^/.]+)\.\w+$/)
  return m ? `${m[1]}/og/${m[2]}.jpg` : url
}

/** Gộp xuống dòng, cắt bớt cho vừa khung xem trước của Facebook/Zalo. */
const trim = (s: string, max = 200) => {
  const one = (s ?? '').replace(/\s+/g, ' ').trim()
  return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one
}

/** Gọi PostgREST của Supabase bằng khoá công khai (chỉ đọc). */
async function sbAll(path: string): Promise<unknown[]> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return []
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` },
    })
    if (!res.ok) return []
    const rows = (await res.json()) as unknown[]
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

async function sb(path: string) {
  return (await sbAll(path))[0] ?? null
}

type Meta = {
  title: string
  /** Tiêu đề riêng cho thẻ chia sẻ (Facebook/Zalo). Bỏ trống thì dùng `title`.
   *  Hai nơi cần hai cách viết khác nhau: Google cần từ khoá ("Thuê xe … tự lái"),
   *  còn khung chia sẻ thì gọn và bắt mắt hơn ("Tên xe · Giá"). */
  ogTitle?: string
  desc: string
  image: string
  type: string
  /** Dữ liệu có cấu trúc (schema.org) để Google hiểu trang này nói về cái gì. */
  jsonLd?: unknown
  /** Ghi đè thẻ robots (dùng cho trang lọc phức tạp - xem searchMeta). */
  robots?: string
  /** Ghi đè canonical (gộp mấy biến thể lọc về một trang chuẩn). */
  canonical?: string
  /** Dữ liệu xe nhúng sẵn vào HTML để trình duyệt vẽ ngay (trang chi tiết xe). */
  bootCar?: unknown
}

/**
 * ĐƯỜNG DẪN PHÂN CẤP (breadcrumb).
 * Google hay thay dòng địa chỉ dài loằng ngoằng trong kết quả tìm kiếm bằng
 * "binhancar.vn › Kho xe › Toyota Vios 2023" - nhìn gọn, rõ trang này nằm ở đâu
 * và người ta bấm vào nhiều hơn. Muốn vậy phải khai báo đúng khối này.
 */
const crumbs = (origin: string, items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((it, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: it.name,
    item: `${origin}${it.path}`,
  })),
})

/** Thông tin liên hệ lấy từ Admin → Cấu hình website (không chép cứng ở đây). */
interface Biz {
  hotline?: string
  email?: string
  address?: string
  workingHours?: string
  facebook?: string
}

/**
 * Khối nhận diện doanh nghiệp, khai báo giống hệt nhau ở MỌI trang và cùng một
 * `@id`. Nhờ vậy Google gom hết về một pháp nhân duy nhất thay vì tưởng mỗi
 * trang là một công ty khác nhau - đây là thứ quyết định việc hiện đúng TÊN
 * THƯƠNG HIỆU (thay vì tên miền) và logo cạnh kết quả tìm kiếm.
 *
 * Kiểu `AutoRental` (một dạng LocalBusiness) chứ không phải `Organization`
 * chung chung: có địa chỉ + số điện thoại + giờ mở cửa thì Google mới đưa được
 * vào phần BẢN ĐỒ khi người ta tìm "thuê xe tự lái gần đây" - với dịch vụ theo
 * địa bàn thì đó là nguồn khách lớn hơn hẳn kết quả tìm kiếm thường.
 */
/**
 * Giờ mở cửa trong cấu hình viết cho NGƯỜI đọc ("8:00 – 22:00 (T2 – CN)"),
 * còn schema.org đòi đúng khuôn "Mo-Su 08:00-22:00". Khai sai khuôn thì Google
 * bỏ qua cả trường - thà không khai còn hơn khai bậy, nên đọc không ra thì thôi.
 */
function openingHours(text?: string): string | null {
  if (!text) return null
  const t = text.replace(/[–—]/g, '-')
  const times = t.match(/(\d{1,2})[:h](\d{2})?\s*-\s*(\d{1,2})[:h](\d{2})?/)
  if (!times) return null
  const hh = (h: string, m?: string) => `${h.padStart(2, '0')}:${m ?? '00'}`
  const DAY: Record<string, string> = { 't2': 'Mo', 't3': 'Tu', 't4': 'We', 't5': 'Th', 't6': 'Fr', 't7': 'Sa', 'cn': 'Su' }
  const days = t.toLowerCase().match(/(t[2-7]|cn)\s*-\s*(t[2-7]|cn)/)
  const range = days && DAY[days[1]] && DAY[days[2]] ? `${DAY[days[1]]}-${DAY[days[2]]}` : 'Mo-Su'
  return `${range} ${hh(times[1], times[2])}-${hh(times[3], times[4])}`
}

const orgNode = (origin: string, biz: Biz = {}) => {
  const phone = (biz.hotline ?? '').replace(/\s+/g, '')
  const hours = openingHours(biz.workingHours)
  return {
    '@type': ['Organization', 'AutoRental'],
    '@id': `${origin}/#organization`,
    name: SITE_NAME,
    url: `${origin}/`,
    logo: { '@type': 'ImageObject', url: `${origin}/logongang.png` },
    image: `${origin}/og-default.jpg`,
    ...(phone ? { telephone: phone } : {}),
    ...(biz.email ? { email: biz.email } : {}),
    ...(biz.address
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: biz.address,
            addressLocality: 'Thành phố Hồ Chí Minh',
            addressCountry: 'VN',
          },
        }
      : {}),
    ...(hours ? { openingHours: hours } : {}),
    ...(biz.facebook ? { sameAs: [biz.facebook] } : {}),
    areaServed: { '@type': 'City', name: 'Thành phố Hồ Chí Minh' },
    priceRange: '₫₫',
    currenciesAccepted: 'VND',
  }
}

/* =====================================================================
   ĐỊA CHỈ TRANG XE CÓ TÊN XE
   ---------------------------------------------------------------------
   /cars/toyota-camry-2020-c00cbfe1-0332-45df-b577-333b87128c50
         └────── phần tên ──────┘└──────────── mã xe ────────────┘
   Mã xe luôn ở CUỐI nên link cũ (chỉ có mã) vẫn tra ra đúng xe. Bản dựng phía
   máy chủ phải khớp y hệt bản chạy trong trình duyệt (src/features/cars/url.ts),
   nếu không thẻ canonical sẽ trỏ sang một địa chỉ khác với địa chỉ đang mở.
   ===================================================================== */
const UUID_AT_END = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const carIdFromParam = (p: string) => UUID_AT_END.exec(p)?.[1] ?? p
const slugify = (s: string) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
const carPath = (id: string, nameParts: (string | number | null | undefined)[]) => {
  const name = slugify(nameParts.filter(Boolean).join(' '))
  return name ? `/cars/${name}-${id}` : `/cars/${id}`
}

const TRANS_LABEL: Record<string, string> = { AUTOMATIC: 'Số Tự Động', MANUAL: 'Số Sàn' }
const FUEL_LABEL: Record<string, string> = { GASOLINE: 'Xăng', DIESEL: 'Dầu', ELECTRIC: 'Điện', HYBRID: 'Hybrid' }

/**
 * Tiêu đề & mô tả riêng cho từng trang cố định.
 * Nguyên tắc: tiêu đề ≤ ~60 ký tự, đặt từ khoá chính lên đầu rồi mới tới tên
 * thương hiệu; mô tả 150-160 ký tự, có địa bàn (TP.HCM) và lời mời hành động.
 */
const PAGES: Record<string, { title: string; desc: string }> = {
  '/': {
    title: 'Cho Thuê Xe Tự Lái TP.HCM Giá Rẻ | Bình An Car',
    desc: 'Cho thuê xe tự lái tại TP.HCM: xe đời mới 4-7 chỗ, xe sang, MPV. Thủ tục nhanh gọn, giá minh bạch, giao xe tận nơi, hỗ trợ 24/7. Gọi ngay để nhận báo giá.',
  },
  '/search': {
    title: 'Thuê Ô Tô Tự Lái TP.HCM - Bảng Giá Kho Xe | Bình An Car',
    desc: 'Bảng giá thuê ô tô tự lái tại TP.HCM, cập nhật theo ngày. Lọc theo hãng xe, số chỗ, truyền động, nhiên liệu để chọn xe hợp nhu cầu. Giao xe tận nơi.',
  },
  '/gioi-thieu': {
    title: 'Giới Thiệu Bình An Car - Cho Thuê Xe Tự Lái Uy Tín',
    desc: 'Bình An Car cho thuê xe tự lái, xe có tài, xe hoa - xe cưới và nhận ký gửi ô tô tại TP.HCM. Xe đời mới, hợp đồng rõ ràng, phụ phí công khai.',
  },
  '/dich-vu': {
    title: 'Cho Thuê Xe Có Tài TP.HCM, Xe Tự Lái, Xe Cưới | Bình An Car',
    desc: 'Cho thuê xe có tài xế tại TP.HCM, thuê xe tự lái, thuê xe đi tỉnh, xe hoa - xe cưới và ký gửi ô tô. Báo giá rõ ràng, tài xế kinh nghiệm, giao xe tận nơi.',
  },
  '/tin-tuc': {
    title: 'Tin Tức & Kinh Nghiệm Thuê Xe Tự Lái | Bình An Car',
    desc: 'Kinh nghiệm thuê xe tự lái, mẹo lái xe đường dài, gợi ý điểm đến và các chương trình ưu đãi mới nhất của Bình An Car.',
  },
  '/lien-he': {
    // Có địa chỉ trong tiêu đề để bắt các tìm kiếm theo khu vực ("thuê xe tự lái quận 10").
    title: 'Liên Hệ Thuê Xe Tự Lái Quận 10 - Bình An Car TP.HCM',
    desc: 'Bình An Car - 114 Tam Đảo, phường Diên Hồng (Quận 10 cũ), TP.HCM. Hotline 09 11111 612, hỗ trợ 8:00-22:00 cả tuần. Tư vấn và báo giá thuê xe nhanh.',
  },
  '/thu-vien-anh': {
    title: 'Thư Viện Ảnh Xe Cho Thuê | Bình An Car',
    desc: 'Hình ảnh thực tế các dòng xe đang cho thuê tại Bình An Car - xe tự lái, xe cưới, xe sang tại TP.HCM.',
  },
  '/khach-hang': {
    title: 'Khách Hàng Nói Gì Về Bình An Car',
    desc: 'Cảm nhận của khách hàng đã thuê xe tự lái tại Bình An Car TP.HCM: chất lượng xe, thủ tục và cách phục vụ.',
  },
  '/chinh-sach-bao-mat': {
    title: 'Chính Sách Bảo Mật | Bình An Car',
    desc: 'Chính sách bảo mật thông tin khách hàng của Bình An Car: dữ liệu thu thập, mục đích sử dụng và cách bảo vệ.',
  },
}

/** Thẻ cho một chiếc xe: tên đầy đủ + thông số chính + giá thuê. */
async function carMeta(param: string, origin: string): Promise<Meta | null> {
  const id = carIdFromParam(param)
  /* Lấy ĐỦ cột (giống hệt truy vấn của website) chứ không chỉ mấy cột cần cho
     thẻ mô tả: cùng một lượt hỏi này còn được nhúng thẳng vào HTML để trình
     duyệt vẽ trang ngay, khỏi phải chạy mã rồi mới đi hỏi lại lần nữa. */
  const [row, reviews] = (await Promise.all([
    sb(
      `cars?id=eq.${encodeURIComponent(id)}` +
      `&select=*,brand:brands(*),model:car_models(*),vehicleType:vehicle_types(*),images:car_images(*)`,
    ),
    /* Đánh giá ĐÃ DUYỆT của chính chiếc xe này - đúng những đánh giá đang hiện
       trên trang. Google yêu cầu dữ liệu có cấu trúc phải khớp nội dung nhìn
       thấy được, nên chỉ lấy status=approved và lấy tối đa 5 cái mới nhất. */
    sbAll(
      `car_reviews?car_id=eq.${encodeURIComponent(id)}&status=eq.approved` +
      `&select=name,rating,content,created_at&order=created_at.desc&limit=5`,
    ),
  ])) as [any, any[]]
  if (!row) return null

  const name = [row.brand?.name, row.model?.name, row.name, row.year].filter(Boolean).join(' ')
  const TRANS: Record<string, string> = { AUTOMATIC: 'Số tự động', MANUAL: 'Số sàn' }
  const FUEL: Record<string, string> = { GASOLINE: 'Xăng', DIESEL: 'Dầu', ELECTRIC: 'Điện', HYBRID: 'Hybrid' }

  /* GIÁ - thứ người xem tìm đầu tiên khi thấy link chia sẻ, nên đưa lên TIÊU ĐỀ
     chứ không giấu trong phần mô tả. Xe đang giảm giá thì lấy giá sau giảm,
     đúng con số hiện trên website. */
  const base = row.daily_price != null ? Number(row.daily_price) : null
  const disc = Number(row.discount) || 0
  const final = base == null || !disc || !row.discount_type
    ? base
    : row.discount_type === 'PERCENT'
      ? Math.max(0, Math.round(base * (1 - disc / 100)))
      : Math.max(0, base - disc)

  const price = row.price_note
    ? String(row.price_note).trim()
    : final != null && final > 0
      ? `${money(final)}/ngày`
      : 'Giá liên hệ'

  const typeName = String(row.vehicleType?.name ?? '')
  const specs = [
    typeName,
    // Tên loại xe thường đã kèm số chỗ ("4 chỗ (Sedan)") - đừng nhắc lại lần nữa.
    row.seats && !/chỗ/i.test(typeName) ? `${row.seats} chỗ` : '',
    TRANS[row.transmission] ?? '',
    FUEL[row.fuel] ?? '',
  ].filter(Boolean).join(' · ')

  // Ảnh bìa; không đánh dấu bìa thì lấy ảnh đầu tiên theo thứ tự.
  const imgs = ((row.images ?? []) as { url: string; is_cover: boolean; sort_no: number }[])
    .slice()
    .sort((a, b) => (b.is_cover ? 1 : 0) - (a.is_cover ? 1 : 0) || (a.sort_no ?? 0) - (b.sort_no ?? 0))

  /* Bố cục thẻ chia sẻ:
       Tiêu đề : Toyota Alphard 2025 · 1.400.000đ/ngày
       Mô tả   : Thuê xe tự lái tại TP.HCM · MPV 7 chỗ · Số tự động · Xăng.
                 Giao xe tận nơi, thủ tục 15 phút, hợp đồng minh bạch.
     Tên xe và giá đứng riêng ở tiêu đề nên đọc lướt là nắm ngay; câu cũ nhét cả
     "Thuê … Giá liên hệ." vào một dòng, đọc lủng củng và giá bị chìm. */
  const title = trim(`Thuê xe ${name} tự lái - ${price} | ${SITE_NAME}`, 95)
  const ogTitle = trim(`${name} · ${price}`, 90)
  const desc = trim(
    `Thuê xe tự lái tại TP.HCM${specs ? ` · ${specs}` : ''}. ` +
    `Giao xe tận nơi, thủ tục nhanh gọn, hợp đồng minh bạch. Đặt xe ngay tại ${SITE_NAME}.`,
  )
  /* Địa chỉ CHUẨN của trang xe là bản có tên. Vào bằng link cũ (chỉ có mã) thì
     thẻ này chỉ cho Google biết nên gộp về bản nào - khỏi bị tính thành hai
     trang trùng nội dung. */
  const path = carPath(id, [row.brand?.name, row.model?.name, row.name, row.year])

  return {
    title,
    ogTitle,
    desc,
    image: imgs[0]?.url ?? '',
    type: 'product',
    canonical: `${origin}${path}`,
    bootCar: row,
    // Product + giá thuê: Google có thể hiện thẳng giá ngay trên kết quả tìm kiếm.
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': ['Product', 'Car'],
          name,
          description: desc,
          /* Khai báo HẾT ảnh của xe (tối đa 6): tấm ảnh nhỏ cạnh kết quả tìm kiếm
             được Google chọn từ đây, càng nhiều lựa chọn càng dễ có ảnh đẹp. */
          ...(imgs.length ? { image: imgs.slice(0, 6).map((i) => i.url) } : {}),
          ...(row.brand?.name ? { brand: { '@type': 'Brand', name: row.brand.name } } : {}),
          ...(row.daily_price
            ? {
                offers: {
                  '@type': 'Offer',
                  price: String(Math.round(Number(row.daily_price))),
                  priceCurrency: 'VND',
                  availability: 'https://schema.org/InStock',
                  url: `${origin}${path}`,
                  seller: { '@id': `${origin}/#organization` },
                },
              }
            : {}),
          /* ĐIỂM SAO trong kết quả tìm kiếm - chỉ khai khi xe có đánh giá THẬT
             của khách (đúng những đánh giá đang hiện trên trang). Khai khống
             hoặc khai khi chưa có lượt nào là vi phạm chính sách của Google,
             nhẹ thì bị bỏ qua, nặng thì mất luôn quyền hiện kết quả nổi bật. */
          ...(Number(row.rating_count) > 0 && Number(row.rating_avg) > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: String(Number(row.rating_avg).toFixed(1)),
                  reviewCount: String(Math.round(Number(row.rating_count))),
                  bestRating: '5',
                  worstRating: '1',
                },
              }
            : {}),
          /* Từng đánh giá một. Google báo thiếu trường "review" ở đoạn trích sản
             phẩm - đây là chỗ bù, nhưng CHỈ khi có đánh giá thật của khách. */
          ...(reviews.length
            ? {
                review: reviews.map((r) => ({
                  '@type': 'Review',
                  author: { '@type': 'Person', name: String(r.name || 'Khách hàng') },
                  reviewRating: {
                    '@type': 'Rating',
                    ratingValue: String(Number(r.rating) || 5),
                    bestRating: '5',
                    worstRating: '1',
                  },
                  ...(r.content ? { reviewBody: trim(String(r.content), 300) } : {}),
                  ...(r.created_at ? { datePublished: String(r.created_at).slice(0, 10) } : {}),
                })),
              }
            : {}),
          /* Thông số xe - đều là những dòng đang hiện ở bảng "Thông số" trên
             trang. Khai thêm để Google hiểu đây là XE chứ không phải món hàng
             chung chung, và khớp được với các câu tìm kiếm kiểu "thuê xe 7 chỗ". */
          ...(row.seats ? { seatingCapacity: String(row.seats) } : {}),
          ...(TRANS[row.transmission] ? { vehicleTransmission: TRANS[row.transmission] } : {}),
          ...(FUEL[row.fuel] ? { fuelType: FUEL[row.fuel] } : {}),
          ...(row.year ? { modelDate: String(row.year) } : {}),
        },
        crumbs(origin, [
          { name: 'Trang chủ', path: '/' },
          { name: 'Kho xe', path: '/search' },
          { name, path },
        ]),
      ],
    },
  }
}

/** Thẻ cho bài viết / dịch vụ: ưu tiên tiêu đề & mô tả SEO nếu admin đã nhập. */
async function postMeta(type: 'news' | 'service', slug: string, origin: string): Promise<Meta | null> {
  const row = (await sb(
    `posts?type=eq.${type}&slug=eq.${encodeURIComponent(slug)}&published=eq.true` +
    `&select=title,excerpt,cover_url,seo_title,seo_description,published_at,updated_at`,
  )) as any
  if (!row) return null
  const title = trim(row.seo_title || `${row.title} - ${SITE_NAME}`, 95)
  /* 160 ký tự: Google cắt đoạn mô tả quanh mốc này, dài hơn thì phần đuôi chỉ
     hiện ra dấu "…" chứ không ai đọc được. Mô tả ngắn của bài thường dài hơn
     nên cắt lại cho gọn. */
  const desc = trim(row.seo_description || row.excerpt || `${row.title} - ${SITE_NAME}`, 160)
  return {
    title,
    desc,
    image: row.cover_url ?? '',
    type: 'article',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': type === 'news' ? 'NewsArticle' : 'Service',
          headline: trim(row.title, 110),
          name: row.title,
          description: desc,
          mainEntityOfPage: `${origin}/${type === 'news' ? 'tin-tuc' : 'dich-vu'}/${slug}`,
          ...(row.cover_url ? { image: row.cover_url } : {}),
          ...(row.published_at ? { datePublished: row.published_at } : {}),
          ...(row.updated_at ? { dateModified: row.updated_at } : {}),
          ...(type === 'news'
            ? { author: { '@id': `${origin}/#organization` } }
            : { provider: { '@id': `${origin}/#organization` }, areaServed: 'Thành phố Hồ Chí Minh' }),
          publisher: { '@id': `${origin}/#organization` },
        },
        crumbs(origin, [
          { name: 'Trang chủ', path: '/' },
          { name: type === 'news' ? 'Tin tức' : 'Dịch vụ', path: type === 'news' ? '/tin-tuc' : '/dich-vu' },
          { name: row.title, path: `/${type === 'news' ? 'tin-tuc' : 'dich-vu'}/${slug}` },
        ]),
      ],
    },
  }
}

/**
 * TRANG KHO XE CÓ LỌC (/search?...)
 *
 * Mỗi bộ lọc là một từ khoá dài người ta hay gõ: "thuê xe Kia tự lái",
 * "thuê xe 7 chỗ tự lái tphcm"… Thay vì để tất cả dùng chung một tiêu đề, ở đây
 * sinh tiêu đề & mô tả riêng cho từng bộ lọc ĐƠN (một tiêu chí).
 *
 * Lọc từ HAI tiêu chí trở lên thì gắn `noindex`: mấy tổ hợp đó nhiều vô kể mà
 * nội dung gần như trùng nhau - để Google lập chỉ mục hết chỉ tổ loãng, còn bị
 * đánh giá là trang mỏng. Vẫn để `follow` cho bot đi tiếp vào từng xe.
 */
async function searchMeta(sp: URLSearchParams, origin: string): Promise<Meta | null> {
  const base = PAGES['/search']
  const fallback: Meta = {
    title: base.title,
    desc: base.desc,
    image: `${origin}/og-default.jpg`,
    type: 'website',
    canonical: `${origin}/search`,
  }

  // Chỉ mấy tiêu chí này mới đáng có trang riêng; sắp xếp/từ khoá/giá thì không.
  const FACETS = ['brandId', 'modelIds', 'seats', 'vehicleTypeId', 'transmission', 'fuel', 'color'] as const
  const used = FACETS.filter((k) => sp.get(k))
  const extra = ['q', 'minPrice', 'maxPrice', 'maxConsumption', 'yearFrom', 'yearTo', 'features'].some((k) => sp.get(k))

  if (used.length === 0 && !extra) return null // không lọc gì → dùng thẻ chuẩn của /search
  if (used.length !== 1 || extra) return { ...fallback, robots: 'noindex, follow' }

  const facet = used[0]
  const value = sp.get(facet)!
  let label = ''
  let filter = ''

  if (facet === 'brandId') {
    label = String(((await sb(`brands?id=eq.${encodeURIComponent(value)}&select=name`)) as any)?.name ?? '')
    filter = `brand_id=eq.${encodeURIComponent(value)}`
  } else if (facet === 'modelIds') {
    const one = value.split(',')[0]
    label = String(((await sb(`car_models?id=eq.${encodeURIComponent(one)}&select=name`)) as any)?.name ?? '')
    filter = `model_id=eq.${encodeURIComponent(one)}`
  } else if (facet === 'vehicleTypeId') {
    label = String(((await sb(`vehicle_types?id=eq.${encodeURIComponent(value)}&select=name`)) as any)?.name ?? '')
    filter = `vehicle_type_id=eq.${encodeURIComponent(value)}`
  } else if (facet === 'seats') {
    // "4,5" là gộp nhiều mức chỗ ngồi - không phải một từ khoá gọn, bỏ qua.
    if (value.includes(',')) return { ...fallback, robots: 'noindex, follow' }
    label = `${value} Chỗ`
    filter = `seats=eq.${encodeURIComponent(value)}`
  } else if (facet === 'transmission') {
    label = TRANS_LABEL[value] ?? ''
    filter = `transmission=eq.${encodeURIComponent(value)}`
  } else if (facet === 'fuel') {
    label = FUEL_LABEL[value] ?? ''
    filter = `fuel=eq.${encodeURIComponent(value)}`
  } else if (facet === 'color') {
    label = `Màu ${value}`
    filter = `color=eq.${encodeURIComponent(value)}`
  }

  if (!label) return { ...fallback, robots: 'noindex, follow' }

  // Đếm xe đang có để đưa số thật vào mô tả - đoạn mô tả có số liệu dễ được bấm hơn.
  let count = 0
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/cars?select=id&status=eq.AVAILABLE&${filter}&limit=500`,
      { headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}` } },
    )
    if (res.ok) count = ((await res.json()) as unknown[]).length
  } catch { /* không đếm được thì thôi */ }

  // Hết xe cho tiêu chí này → đừng để Google lập chỉ mục một trang trống.
  if (count === 0) return { ...fallback, robots: 'noindex, follow' }

  // Tên loại xe hay có ngoặc ("7 chỗ (SUV Gầm cao)") - bỏ ngoặc cho tiêu đề gọn.
  const name = label.replace(/[()]/g, '').replace(/\s+/g, ' ').trim()
  const title = trim(`Thuê Xe ${name} Tự Lái TP.HCM - Bảng Giá Mới Nhất | ${SITE_NAME}`, 95)
  const desc = trim(
    `${SITE_NAME} hiện có ${count} xe ${name} cho thuê tự lái tại TP.HCM. ` +
    `Xe đời mới, giá minh bạch, thủ tục nhanh gọn, giao xe tận nơi. Xem bảng giá và đặt xe ngay.`,
  )
  return {
    title,
    desc,
    image: `${origin}/og-default.jpg`,
    type: 'website',
    // Tự trỏ về chính nó (kèm bộ lọc) để Google hiểu đây là trang riêng, đáng xếp hạng.
    canonical: `${origin}/search?${facet}=${encodeURIComponent(value)}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description: desc,
      url: `${origin}/search?${facet}=${encodeURIComponent(value)}`,
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: `${origin}/` },
    },
  }
}

/* =====================================================================
   NHÚNG SẴN CẤU HÌNH WEBSITE VÀO HTML
   ---------------------------------------------------------------------
   Trước đây trình duyệt phải đi đường vòng mới vẽ được phần đầu trang:
       tải HTML → tải mã JS → gọi Supabase lấy cấu hình → mới biết link banner
       → mới tải ảnh banner
   Bốn chặng nối đuôi nhau, trên 4G mất hơn 2 giây mới thấy banner.

   Máy chủ vốn đã nằm sát Supabase nên lấy cấu hình rất nhanh. Nhúng thẳng vào
   HTML thì trình duyệt có ngay từ khung hình đầu, bỏ được hai chặng giữa; đồng
   thời khai báo nạp trước ảnh banner để nó tải song song với mã JS.
   ===================================================================== */
interface Boot { json: string; hero: string; services?: string; biz: Biz }

async function bootData(isHome: boolean): Promise<Boot | null> {
  /* Dải 3 ảnh dịch vụ nằm ngay dưới banner, tức là NGAY TRONG màn hình đầu.
     Không nhúng sẵn thì trình duyệt phải chờ: mã JS chạy → hỏi Supabase danh
     sách dịch vụ → mới biết link ảnh → mới tải ảnh; đo trên 4G là 6 giây mới
     thấy ảnh, và chính nó là "nội dung lớn nhất" mà Google chấm điểm. */
  const [row, services] = await Promise.all([
    sb('site_settings?id=eq.1&select=data') as Promise<any>,
    isHome
      ? sbAll('posts?type=eq.service&published=is.true&select=id,type,title,slug,excerpt,cover_url,published,published_at,sort_order,created_at,updated_at&order=sort_order.asc&order=published_at.desc&limit=3')
      : Promise.resolve([]),
  ])
  const data = row?.data
  if (!data) return null
  /* Chỉ TRANG CHỦ mới có khung banner. Trang khác mà vẫn khai báo nạp trước là
     bắt máy khách tải một tấm ảnh to chẳng dùng tới, cướp băng thông của ảnh thật. */
  const hero: string = isHome ? (data.heroSlides?.[0] || data.heroImage || '') : ''
  // </script> nằm trong dữ liệu sẽ cắt ngang thẻ script → phải vô hiệu hoá.
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  const list = Array.isArray(services) ? services : []
  return {
    json,
    hero,
    services: list.length ? JSON.stringify(list).replace(/</g, '\\u003c') : undefined,
    // Địa chỉ / hotline / giờ mở cửa cho khối nhận diện doanh nghiệp - lấy thẳng
    // từ Admin → Cấu hình website, sửa ở đó là dữ liệu SEO đổi theo.
    biz: {
      hotline: data.hotline,
      email: data.email,
      address: data.address,
      workingHours: data.workingHours,
      facebook: data.facebook,
    },
  }
}

/** Thay các thẻ mô tả sẵn có trong index.html bằng thẻ của trang này. */
function inject(html: string, meta: Meta, url: string, origin: string, boot?: Boot | null) {
  const cleaned = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    // Bỏ khối nhận diện doanh nghiệp dự phòng khi trang này đã có khối riêng.
    .replace(meta.jsonLd ? /<script type="application\/ld\+json" data-ssr="1">[\s\S]*?<\/script>/gi : /(?!)/g, '')
    // Trang lọc phức tạp cần thẻ robots riêng → thay luôn thẻ mặc định.
    .replace(meta.robots ? /<meta\s+name="robots"[^>]*>/gi : /(?!)/g, '')

  /* Ảnh chia sẻ: đổi sang bản JPEG. Khai luôn KÍCH THƯỚC - thiếu hai thẻ này thì
     Facebook/Zalo phải tự tải ảnh về đo, gặp mạng chậm là nó bỏ qua luôn và khung
     xem trước trống trơn. Bản og/ nào cũng đúng 1200×630 nên khai cứng được. */
  const img = shareImage(meta.image)

  /* Khối nhận diện doanh nghiệp gắn Ở ĐÂY, một lần cho mọi trang: nó cần địa chỉ
     và hotline lấy từ cấu hình website, mà cấu hình chỉ về tới lúc này. Mọi trang
     dùng chung một `@id` nên Google gom về đúng một pháp nhân. */
  const jsonLd = (() => {
    const g = meta.jsonLd as { '@graph'?: unknown[] } | undefined
    if (!g?.['@graph']) return meta.jsonLd
    return { ...g, '@graph': [...g['@graph'], orgNode(origin, boot?.biz)] }
  })()

  const tags = `
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.desc)}" />
${meta.robots ? `<meta name="robots" content="${esc(meta.robots)}" />` : ''}
<link rel="canonical" href="${esc(meta.canonical ?? url)}" />
<meta property="og:site_name" content="${SITE_NAME}" />
<meta property="og:locale" content="vi_VN" />
<meta property="og:type" content="${meta.type}" />
<meta property="og:url" content="${esc(url)}" />
<meta property="og:title" content="${esc(meta.ogTitle ?? meta.title)}" />
<meta property="og:description" content="${esc(meta.desc)}" />
${img ? `<meta property="og:image" content="${esc(img)}" />
<meta property="og:image:secure_url" content="${esc(img)}" />
<meta property="og:image:type" content="image/jpeg" />
<meta property="og:image:width" content="${OG_W}" />
<meta property="og:image:height" content="${OG_H}" />
<meta property="og:image:alt" content="${esc(meta.ogTitle ?? meta.title)}" />` : ''}
<meta name="twitter:card" content="${img ? 'summary_large_image' : 'summary'}" />
<meta name="twitter:title" content="${esc(meta.ogTitle ?? meta.title)}" />
<meta name="twitter:description" content="${esc(meta.desc)}" />
${img ? `<meta name="twitter:image" content="${esc(img)}" />` : ''}
${jsonLd ? `<script type="application/ld+json" data-ssr="1">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
${boot?.hero ? `<link rel="preload" as="image" href="${esc(boot.hero)}" fetchpriority="high" />` : ''}
`
  /* Dữ liệu chiếc xe đang xem: nhúng thẳng vào HTML nên trình duyệt vẽ được
     trang ngay, không phải chạy mã rồi mới đi hỏi máy chủ lần nữa. Máy chủ vốn
     đã lấy hàng này để dựng thẻ mô tả, nên KHÔNG tốn thêm lượt hỏi nào. */
  const carTag = meta.bootCar
    ? `<script id="__boot_car" type="application/json">${JSON.stringify(meta.bootCar).replace(/</g, '\\u003c')}</script>`
    : ''

  const withHead = cleaned.replace(/<head>/i, `<head>${tags}`)
  if (!boot) return carTag ? withHead.replace(/<\/body>/i, `${carTag}</body>`) : withHead
  /* Đặt CUỐI body: dữ liệu này không cần cho việc vẽ khung hình đầu, để trên
     <head> chỉ tổ làm trình duyệt phải đọc hết mới xuống được phần thân. */
  return withHead.replace(
    /<\/body>/i,
    `<script id="__boot" type="application/json">${boot.json}</script>` +
      (boot.services ? `<script id="__boot_services" type="application/json">${boot.services}</script>` : '') +
      carTag +
      '</body>',
  )
}

export default async function middleware(req: Request) {
  const url = new URL(req.url)
  const path = url.pathname

  let meta: Meta | null = null
  let m: RegExpMatchArray | null
  if ((m = path.match(/^\/cars\/([^/]+)$/))) meta = await carMeta(decodeURIComponent(m[1]), url.origin)
  else if ((m = path.match(/^\/tin-tuc\/([^/]+)$/))) meta = await postMeta('news', decodeURIComponent(m[1]), url.origin)
  else if ((m = path.match(/^\/dich-vu\/([^/]+)$/))) meta = await postMeta('service', decodeURIComponent(m[1]), url.origin)
  else if (path === '/search') meta = await searchMeta(url.searchParams, url.origin)

  if (!meta && PAGES[path]) {
    const p = PAGES[path]
    meta = {
      title: p.title,
      desc: p.desc,
      image: `${url.origin}/og-default.jpg`,
      type: 'website',
      /* Trang chủ: khai báo TÊN WEBSITE (để kết quả tìm kiếm hiện "Bình An Car"
         chứ không phải "binhancar.vn"), ô tìm kiếm, và pháp nhân + logo.
         Trang cố định khác: pháp nhân + đường dẫn phân cấp. */
      jsonLd: path === '/'
        ? {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebSite',
                '@id': `${url.origin}/#website`,
                name: SITE_NAME,
                alternateName: 'Bình An Car - Cho thuê xe tự lái TP.HCM',
                url: `${url.origin}/`,
                inLanguage: 'vi-VN',
                publisher: { '@id': `${url.origin}/#organization` },
                potentialAction: {
                  '@type': 'SearchAction',
                  target: { '@type': 'EntryPoint', urlTemplate: `${url.origin}/search?q={search_term_string}` },
                  'query-input': 'required name=search_term_string',
                },
              },
            ],
          }
        : {
            '@context': 'https://schema.org',
            '@graph': [
              crumbs(url.origin, [
                { name: 'Trang chủ', path: '/' },
                { name: p.title.split(/[-|]/)[0].trim(), path },
              ]),
            ],
          },
    }
  }

  // Không lấy được dữ liệu → để nguyên luồng cũ, trang vẫn chạy bình thường.
  if (!meta) return undefined
  // Lấy cấu hình song song với việc đọc khung HTML - không nối đuôi nhau.
  const [shell, boot] = await Promise.all([
    fetch(new URL('/index.html', url.origin)),
    bootData(path === '/').catch(() => null),
  ])
  if (!shell.ok) return undefined

  const html = inject(await shell.text(), meta, `${url.origin}${path}`, url.origin, boot)
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      // Cho phép lưu đệm ngắn ở CDN, sửa nội dung là 5 phút sau có bản mới.
      'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=600',
    },
  })
}
