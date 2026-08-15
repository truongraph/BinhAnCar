// Kiểu dữ liệu dùng chung cho toàn bộ app (khớp với các bảng Supabase).

export type FuelType = 'GASOLINE' | 'DIESEL' | 'ELECTRIC' | 'HYBRID'
export type TransmissionType = 'MANUAL' | 'AUTOMATIC'
export type CarStatus = 'AVAILABLE' | 'HIDDEN'
export type DiscountType = 'PERCENT' | 'AMOUNT'
export type CatalogGroup = 'SEATS' | 'YEAR' | 'TRANSMISSION' | 'FUEL' | 'FEATURE' | 'VERSION' | 'COLOR'

export interface Brand {
  id: string
  name: string
  logo: string | null
  sort_order: number
  created_at?: string
  // đếm (khi join)
  modelCount?: number
  carCount?: number
}

export interface VehicleType {
  id: string
  name: string
  slug: string
  seats: number | null
  description: string | null
  sort_order: number
  carCount?: number
}

export interface CarModel {
  id: string
  brand_id: string
  name: string
  segment: string | null
  brandName?: string
  carCount?: number
}

export interface CatalogOption {
  id: string
  group: CatalogGroup
  value: string
  label: string
  icon: string | null
  sort_order: number
}

export interface CarImage {
  id?: string
  car_id?: string
  url: string
  is_cover: boolean
  sort_no: number
}

export interface Car {
  id: string
  brand_id: string
  model_id: string
  vehicle_type_id: string | null
  name: string | null
  license_plate: string | null
  year: number
  color: string | null
  seats: number
  fuel: FuelType
  transmission: TransmissionType
  features: string[]
  description: string | null
  fuel_consumption: number | null
  daily_price: number | null
  /** Ghi chú giá hiện thay giá ngày, VD: "7.000.000đ / 100km / 10 tiếng". */
  price_note?: string | null
  weekend_price: number | null
  /** Giá thuê ngày lễ / tết. */
  holiday_price?: number | null
  monthly_price: number | null
  discount: number
  discount_type: DiscountType | null
  status: CarStatus
  sort_order: number
  /** Điểm trung bình + số đánh giá đã duyệt - do trigger trong CSDL tự cập nhật. */
  rating_avg?: number
  rating_count?: number
  created_at?: string
  updated_at?: string
  // join
  brand?: Brand
  model?: CarModel
  vehicleType?: VehicleType | null
  images?: CarImage[]
  coverImage?: string | null
}

export interface Inquiry {
  id: string
  name: string
  phone: string
  email: string | null
  avatar_url: string | null
  user_id: string | null
  car_id: string | null
  message: string | null
  status: 'new' | 'contacted' | 'deposit' | 'renting' | 'done' | 'cancelled' | 'failed'
  cancel_reason?: string | null
  deposit_amount?: number | null
  start_at: string | null
  end_at: string | null
  pickup: string | null
  delivery_address: string | null
  created_at: string
  car?: { name: string | null; brand?: string; model?: string } | null
}

/** Tài khoản khách hàng đã đăng ký (bảng profiles, is_admin = false). */
export interface Customer {
  id: string
  full_name: string
  phone: string
  email: string
  province_code: string
  province_name: string
  ward_code: string
  ward_name: string
  address_detail: string
  avatar_url: string
  locked: boolean
  delete_requested: boolean
  created_at: string
}

/** Một mục điều khoản thuê xe (hiển thị dạng thẻ có số + icon). */
export interface RentalTerm {
  icon: string        // key icon (xem term-icons)
  title: string
  lines: string[]     // các gạch đầu dòng
}

/** Một dòng trong bảng Chính sách huỷ chuyến / Sự cố. */
export interface CancelRule {
  when: string        // thời điểm huỷ / tình huống
  sub: string         // ghi chú nhỏ
  fee: string         // phí huỷ / cách xử lý
  ok: boolean         // true = ✓ xanh, false = ✗ đỏ
}

/** Một khoản phụ phí có thể phát sinh. */
export interface Surcharge {
  title: string
  amount: number | null  // số tiền (đ). Bỏ qua nếu có `note`.
  unit: string           // đơn vị sau "đ": "/km", "/giờ"… (để trống nếu không có)
  desc: string
  note?: string          // ghi chú thay cho giá tiền: "Miễn phí", "Không giới hạn km"…
}


export interface SiteSettings {
  companyName: string
  tagline: string
  logo: string
  faviconUrl: string    // favicon tab trình duyệt - tự upload (Storage), trống thì dùng /favicon.ico mặc định
  hotline: string
  zalo: string          // số điện thoại Zalo (chỉ chữ số) hoặc link zalo.me
  zaloIcon: string      // ảnh icon Zalo tự upload (data URL) - trống thì dùng logo mặc định
  email: string
  address: string
  facebook: string
  facebookIcon: string  // ảnh icon Facebook tự upload (data URL) - trống thì dùng icon mặc định
  workingHours: string
  heroTitle: string
  heroSubtitle: string
  heroImage: string
  heroSlides: string[]  // banner trang chủ dạng carousel - nhiều ảnh, trống thì dùng heroImage/banner mặc định
  footerNote: string
  // Các section trang chủ - nội dung + ảnh đều cấu hình được ở Admin → Cấu hình website → Trang chủ
  homeValues: HomeValueItem[]     // dải "cam kết dịch vụ" (4 ô, nổi đè hero)
  homeAbout: HomeAbout            // khối giới thiệu (ảnh + chữ)
  homeCategories: HomeCategoryItem[] // khối giới thiệu theo dòng xe (VD: xe 4 chỗ, 5 chỗ, MPV 7 chỗ) - kèm xe thật lấy theo bộ lọc
  homeWhyUs: HomeWhyUs             // "Vì sao chọn chúng tôi" (chữ + ảnh + 4 mục)
  testimonials: Testimonial[]      // phản hồi khách hàng
  // Điều khoản thuê xe (quản lý ở Admin → Thiết lập điều khoản)
  rentalTerms: RentalTerm[]
  rentalDocs: string[]         // "Giấy tờ thuê xe" - chọn 1 trong N
  collateralNote: string       // (cũ) mô tả ngắn tài sản thế chấp
  collateralLines: string[]    // "Tài sản thế chấp / Thế chân" - nhiều dòng
  cancelPolicy: CancelRule[]   // (cũ) chính sách huỷ chuyến
  cancelNotes: string[]
  incidentPolicy: CancelRule[] // "Sự cố / va quẹt" (bảng)
  surcharges: Surcharge[]      // "Phụ phí có thể phát sinh"
  menu: SiteMenuItem[]         // Menu điều hướng header + chân trang
  aboutPage: AboutPageConfig   // Nội dung trang /gioi-thieu
  contactPage: ContactPageConfig // Nội dung trang /lien-he
}


/** Một mục trong menu điều hướng website. */
export interface SiteMenuItem {
  id: string
  label: string
  /** page = trang phụ tự tạo · post = bài viết · builtin = trang cố định · url = liên kết tự nhập */
  kind: 'builtin' | 'page' | 'post' | 'url'
  /** builtin/url: đường dẫn. page/post: slug của bài. */
  ref: string
  /** id mục cha - có thì thành menu con 1 cấp. */
  parent?: string
  /** Mở ở tab mới. */
  newTab?: boolean
}

/** Menu mặc định khi chưa cấu hình gì. */
export const DEFAULT_MENU: SiteMenuItem[] = [
  { id: 'm-home', label: 'Trang chủ', kind: 'builtin', ref: '/' },
  { id: 'm-about', label: 'Giới thiệu', kind: 'builtin', ref: '/gioi-thieu' },
  { id: 'm-cars', label: 'Kho xe', kind: 'builtin', ref: '/search' },
  { id: 'm-service', label: 'Dịch vụ', kind: 'builtin', ref: '/dich-vu' },
  { id: 'm-news', label: 'Tin tức', kind: 'builtin', ref: '/tin-tuc' },
  { id: 'm-gallery', label: 'Thư viện ảnh', kind: 'builtin', ref: '/thu-vien-anh' },
  { id: 'm-contact', label: 'Liên hệ', kind: 'builtin', ref: '/lien-he' },
]

/**
 * Cấu hình trang GIỚI THIỆU - quản lý ở Admin → Trang giới thiệu.
 * Chỉ còn phần soạn nội dung + SEO: trang /gioi-thieu hiển thị đúng những gì
 * soạn trong trình soạn thảo, không còn khối tiêu đề/ảnh/con số riêng.
 */
export interface AboutPageConfig {
  content: string      // thân bài dạng HTML (trình soạn thảo)
  seoTitle: string
  seoDescription: string
}

export const DEFAULT_ABOUT_PAGE: AboutPageConfig = {
  content: '',
  seoTitle: '',
  seoDescription: '',
}

/** Một chi nhánh / điểm giao xe ở trang liên hệ. */
export interface ContactBranch {
  name: string
  address: string
  phone: string
  mapUrl: string
}

/** Cấu hình trang LIÊN HỆ - quản lý ở Admin → Trang liên hệ. */
export interface ContactPageConfig {
  title: string
  subtitle: string
  note: string          // ghi chú hiện dưới các kênh liên hệ
  mapEmbedUrl: string   // link nhúng Google Maps (iframe src)
  branches: ContactBranch[]
  seoTitle: string
  seoDescription: string
}

export const DEFAULT_CONTACT_PAGE: ContactPageConfig = {
  title: '',
  subtitle: '',
  note: '',
  mapEmbedUrl: '',
  branches: [],
  seoTitle: '',
  seoDescription: '',
}

/** 1 ô trong dải "cam kết dịch vụ" - icon cố định theo vị trí, chỉ đổi chữ. */
export interface HomeValueItem {
  title: string
  desc: string
}

/** Khối giới thiệu trang chủ (ảnh + đoạn văn). */
export interface HomeAbout {
  eyebrow: string
  title: string
  body: string   // nhiều đoạn - ngăn cách bằng dòng trống
  image: string
}

/** 1 khối "giới thiệu theo dòng xe" (VD: Xe 4 chỗ) - có bộ lọc để tự kéo xe thật hiển thị bên dưới. */
export interface HomeCategoryItem {
  id: string
  label: string          // nhãn nhỏ phía trên tiêu đề
  title: string          // VD: "Xe 4 chỗ"
  desc: string
  image: string
  seats: number | null       // lọc theo số ghế - để trống = không lọc theo số ghế
  vehicleTypeId: string       // lọc theo loại xe (id) - để trống = không lọc theo loại xe
}

export interface HomeWhyUsItem {
  title: string
  desc: string
}

/** Khối "Vì sao chọn chúng tôi" - đoạn giới thiệu + ảnh + 4 mục nổi bật. */
export interface HomeWhyUs {
  eyebrow: string
  title: string
  body: string
  image: string
  items: HomeWhyUsItem[]
}

/** 1 phản hồi khách hàng. */
export interface Testimonial {
  id: string
  name: string
  role: string
  content: string
  rating: number   // 1..5
  avatar: string
}

export const DEFAULT_RENTAL_TERMS: RentalTerm[] = [
  { icon: 'shield', title: 'Cọc giữ xe', lines: ['Đặt cọc giữ xe: 500.000đ', 'Chuyển khoản hoặc cọc trực tiếp tại công ty'] },
  { icon: 'wallet', title: 'Thanh toán', lines: ['Thanh toán tiền thuê xe trước chuyến đi và trước khi bàn giao xe'] },
  { icon: 'clock', title: 'Thời gian thuê', lines: [
    '01 ngày thuê = tối đa 24 giờ',
    'Giao xe sau 22:00 → trả trước 21:00 hôm sau',
    'Nhận xe buổi sáng, thuê trong ngày → trả trước 21:00 cùng ngày (trừ khi có thoả thuận khác)',
  ] },
]

/** Sự cố / va quẹt - trình bày dạng bảng (giống Chính sách huỷ chuyến). */
export const DEFAULT_INCIDENT_POLICY: CancelRule[] = [
  { when: 'Khi xảy ra sự cố / va quẹt', sub: '', fee: 'Giữ nguyên hiện trường; gọi ngay công ty/chủ xe để được hướng dẫn', ok: true },
  { when: 'Tự ý thoả thuận, sửa chữa hoặc di chuyển xe', sub: '', fee: 'Không được phép', ok: false },
  { when: 'Chi phí & bảo hiểm', sub: '', fee: 'Công ty hỗ trợ bảo hiểm; khách thuê chịu các phí liên quan, chi phí phát sinh và thời gian xe sửa chữa', ok: true },
]

export const DEFAULT_RENTAL_DOCS = [
  'CCCD',
  'GPLX ô tô còn hiệu lực',
  'VNeID định danh mức 2',
  'Thông tin đúng để lập hợp đồng trước khi bàn giao',
]

export const DEFAULT_COLLATERAL_NOTE = 'Không yêu cầu khách thuê thế chấp Tiền mặt hoặc Xe máy.'

/** Tài sản thế chấp (thế chân) - nhiều dòng. */
export const DEFAULT_COLLATERAL_LINES = [
  '01 xe máy hoặc ô tô có cà vẹt',
  'Hoặc cọc tiền từ 15.000.000đ trở lên, tuỳ dòng xe',
  'Ưu tiên tài sản chính chủ hoặc có giá trị phù hợp',
  'Nếu thế chân bằng tiền và giao xe tận nơi: cộng phí giao xe + chi phí di chuyển cho tài xế quay về',
]

/** Phụ phí có thể phát sinh (tên · số tiền + đơn vị · mô tả). */
export const DEFAULT_SURCHARGES: Surcharge[] = [
  { title: 'Phí vượt giới hạn', amount: 3000, unit: '/km', desc: 'Phụ phí phát sinh nếu lộ trình di chuyển vượt quá 400km khi thuê xe 1 ngày.' },
  { title: 'Phí quá giờ', amount: 60000, unit: '/giờ', desc: 'Phụ phí phát sinh nếu hoàn trả xe trễ giờ. Trường hợp trễ quá 5 giờ, phụ phí thêm 1 ngày thuê.' },
  { title: 'Phí vệ sinh', amount: 80000, unit: '', desc: 'Phụ phí phát sinh khi xe hoàn trả không đảm bảo vệ sinh (nhiều vết bẩn, bùn cát, sình lấy…).' },
  { title: 'Phí khử mùi', amount: 300000, unit: '', desc: 'Phụ phí phát sinh khi xe hoàn trả bị ám mùi khó chịu (mùi thuốc lá, thực phẩm nặng mùi…).' },
]

export const DEFAULT_CANCEL_POLICY: CancelRule[] = [
  { when: 'Trong vòng 1h sau khi giữ chỗ', sub: '', fee: 'Miễn phí', ok: true },
  { when: 'Trước chuyến đi hơn 7 ngày', sub: '(sau 1h giữ chỗ)', fee: '10% giá trị chuyến đi', ok: true },
  { when: 'Trong vòng 7 ngày trước chuyến đi', sub: '(sau 1h giữ chỗ)', fee: '40% giá trị chuyến đi', ok: false },
]

export const DEFAULT_CANCEL_NOTES = [
  'Chính sách huỷ chuyến áp dụng chung cho cả khách thuê và chủ xe.',
  'Khách thuê không nhận xe sẽ mất phí huỷ chuyến (40% giá trị chuyến đi).',
  'Chủ xe không giao xe sẽ hoàn tiền giữ chỗ và bồi thường phí huỷ chuyến cho khách thuê.',
]

export const DEFAULT_HOME_VALUES: HomeValueItem[] = [
  { title: 'Xe đời mới', desc: 'Bảo dưỡng định kỳ, sạch sẽ, vận hành êm ái' },
  { title: 'Giá minh bạch', desc: 'Không phụ phí ẩn, báo giá rõ ràng ngay từ đầu' },
  { title: 'Hỗ trợ 24/7', desc: 'Luôn sẵn sàng khi bạn cần trên mọi hành trình' },
  { title: 'Giao xe tận nơi', desc: 'Tại nhà, sân bay, khách sạn theo yêu cầu' },
]

export const DEFAULT_HOME_ABOUT: HomeAbout = {
  eyebrow: 'Dịch vụ cho thuê xe tự lái',
  title: 'Đối tác đáng tin cậy cho mọi chuyến đi',
  body: 'Bạn đang tìm dịch vụ cho thuê xe tự lái với giá tốt và chất lượng đảm bảo? Chúng tôi mang đến sự linh hoạt và thoải mái cho mọi hành trình của bạn.\n\nVới đội xe đa dạng từ 4 đến 7 chỗ, đời mới, bảo dưỡng định kỳ, mỗi chuyến đi không chỉ là một hành trình mà còn là trải nghiệm bạn hoàn toàn chủ động lựa chọn.',
  image: '',
}

export const DEFAULT_HOME_CATEGORIES: HomeCategoryItem[] = [
  {
    id: 'seed-4-cho', label: 'Dịch vụ cho thuê xe tự lái', title: 'Xe 4 chỗ',
    desc: 'Dòng xe 4 chỗ nhỏ gọn, dễ di chuyển, tiết kiệm nhiên liệu - phù hợp cá nhân và gia đình nhỏ trong phố hoặc đi công tác.',
    image: '', seats: 4, vehicleTypeId: '',
  },
  {
    id: 'seed-5-cho', label: 'Dịch vụ cho thuê xe tự lái', title: 'Xe 5 chỗ',
    desc: 'Xe 5 chỗ đa dạng mẫu mã, tiện nghi đầy đủ - lựa chọn linh hoạt cho công tác, du lịch hay đưa đón gia đình.',
    image: '', seats: 5, vehicleTypeId: '',
  },
  {
    id: 'seed-mpv-7-cho', label: 'Dịch vụ cho thuê xe tự lái', title: 'MPV 7 chỗ',
    desc: 'MPV 7 chỗ rộng rãi, phù hợp gia đình đông người hoặc nhóm bạn đi xa - thoải mái suốt hành trình dài.',
    image: '', seats: 7, vehicleTypeId: '',
  },
]

export const DEFAULT_HOME_WHY_US: HomeWhyUs = {
  eyebrow: 'Vì sao chọn chúng tôi',
  title: 'Chọn chúng tôi là chọn sự an tâm',
  body: 'Chúng tôi tự hào về đội xe đa dạng, từ các dòng xe tiện nghi cho chuyến công tác đến những chiếc xe rộng rãi cho gia đình. Điều này giúp bạn linh hoạt chọn lựa phù hợp với mọi nhu cầu.',
  image: '',
  items: [
    { title: 'Hỗ trợ 24/7', desc: 'Đội ngũ luôn sẵn sàng hỗ trợ bạn bất kỳ lúc nào trong suốt chuyến đi.' },
    { title: 'Xe đời mới', desc: 'Cập nhật liên tục các mẫu xe mới nhất trên thị trường.' },
    { title: 'Giao xe tận nơi', desc: 'Giao xe tận nơi theo yêu cầu, tiết kiệm thời gian cho bạn.' },
    { title: 'Thủ tục dễ dàng', desc: 'Chỉ cần bằng lái xe cùng vài thông tin cơ bản là có thể thuê xe.' },
  ],
}

export const DEFAULT_TESTIMONIALS: Testimonial[] = [
  { id: 'seed-1', name: 'Anh Minh', role: 'Khách thuê xe SUV', content: 'Xe sạch sẽ, thủ tục nhanh gọn, nhân viên tư vấn nhiệt tình. Chắc chắn sẽ quay lại lần sau!', rating: 5, avatar: '' },
  { id: 'seed-2', name: 'Chị Lan', role: 'Khách thuê xe gia đình', content: 'Giao xe đúng giờ, giá cả hợp lý, không phát sinh chi phí ẩn. Rất hài lòng với dịch vụ.', rating: 5, avatar: '' },
  { id: 'seed-3', name: 'Anh Tuấn', role: 'Khách thuê xe công tác', content: 'Đặt xe qua Zalo cực nhanh, được tư vấn kỹ trước khi thuê. Sẽ giới thiệu cho bạn bè.', rating: 5, avatar: '' },
]

export const DEFAULT_SETTINGS: SiteSettings = {
  companyName: 'Bình An Car',
  tagline: 'Cho thuê xe tự lái uy tín',
  logo: '',
  faviconUrl: '',
  hotline: '0900 000 000',
  zalo: '0900000000',
  zaloIcon: '',
  email: 'lienhe@binhancar.vn',
  address: 'TP. Hồ Chí Minh, Việt Nam',
  facebook: '',
  facebookIcon: '',
  workingHours: '8:00 – 21:00 (T2 – CN)',
  heroTitle: 'Tìm chiếc xe phù hợp cho mọi hành trình',
  heroSubtitle: 'Kho xe đa dạng từ Sedan, SUV, MPV đến bán tải, đời mới, sạch sẽ, bảo dưỡng định kỳ. Thủ tục đơn giản, giao xe tận nơi, hỗ trợ 24/7 suốt hành trình. Xem xe ưng ý ngay bên dưới và liên hệ để được tư vấn, báo giá nhanh nhất.',
  heroImage: '',
  heroSlides: [],
  footerNote: 'Nền tảng giới thiệu xe minh bạch, rõ ràng.',
  homeValues: DEFAULT_HOME_VALUES,
  homeAbout: DEFAULT_HOME_ABOUT,
  homeCategories: DEFAULT_HOME_CATEGORIES,
  homeWhyUs: DEFAULT_HOME_WHY_US,
  testimonials: DEFAULT_TESTIMONIALS,
  rentalTerms: DEFAULT_RENTAL_TERMS,
  rentalDocs: DEFAULT_RENTAL_DOCS,
  collateralNote: DEFAULT_COLLATERAL_NOTE,
  collateralLines: DEFAULT_COLLATERAL_LINES,
  cancelPolicy: DEFAULT_CANCEL_POLICY,
  cancelNotes: DEFAULT_CANCEL_NOTES,
  incidentPolicy: DEFAULT_INCIDENT_POLICY,
  surcharges: DEFAULT_SURCHARGES,
  menu: DEFAULT_MENU,
  aboutPage: DEFAULT_ABOUT_PAGE,
  contactPage: DEFAULT_CONTACT_PAGE,
}
