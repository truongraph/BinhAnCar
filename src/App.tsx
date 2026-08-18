import { lazy, Suspense, useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { queryClient } from '@/lib/query-client'
import { ToastProvider } from '@/components/ui/toast'
import { CarModalProvider } from '@/features/cars/car-modal'
import { useSettings } from '@/store/settings'
import { useAuth } from '@/store/auth'
import { useCustomer } from '@/store/customer'
import { useFavorites } from '@/store/favorites'
import { initSmoothScroll, destroySmoothScroll } from '@/lib/smooth-scroll'
import { initDragScroll } from '@/lib/drag-scroll'
import { Analytics } from "@vercel/analytics/react"
import { ErrorBoundary } from '@/components/error-boundary'

import { SiteLayout } from '@/site/site-layout'
import { HomePage } from '@/site/home-page'
import { NotFoundPage } from '@/site/not-found-page'
import { AuthModalProvider } from '@/features/auth/auth-modal'

// Các trang công khai còn lại tách bundle (lazy) → trang chủ (SEO landing) tải nhẹ hơn.
const SearchPage = lazy(() => import('@/site/search-page').then((m) => ({ default: m.SearchPage })))
const AboutPage = lazy(() => import('@/site/about-page').then((m) => ({ default: m.AboutPage })))
const CustomersPage = lazy(() => import('@/site/customers-page').then((m) => ({ default: m.CustomersPage })))
const CarDetailPage = lazy(() => import('@/site/car-detail-page').then((m) => ({ default: m.CarDetailPage })))
const ContactPage = lazy(() => import('@/site/contact-page').then((m) => ({ default: m.ContactPage })))
const PrivacyPage = lazy(() => import('@/site/privacy-page').then((m) => ({ default: m.PrivacyPage })))
const PostListPage = lazy(() => import('@/site/posts-page').then((m) => ({ default: m.PostListPage })))
const PostDetailPage = lazy(() => import('@/site/posts-page').then((m) => ({ default: m.PostDetailPage })))
const GalleryPage = lazy(() => import('@/site/gallery-page').then((m) => ({ default: m.GalleryPage })))
const CustomPage = lazy(() => import('@/site/custom-page').then((m) => ({ default: m.CustomPage })))
const AccountLayout = lazy(() => import('@/site/account/account-layout').then((m) => ({ default: m.AccountLayout })))
const AccountHomePage = lazy(() => import('@/site/account/account-home-page').then((m) => ({ default: m.AccountHomePage })))
const ProfilePage = lazy(() => import('@/site/account/profile-page').then((m) => ({ default: m.ProfilePage })))
const BookingsPage = lazy(() => import('@/site/account/bookings-page').then((m) => ({ default: m.BookingsPage })))
const FavoritesPage = lazy(() => import('@/site/account/favorites-page').then((m) => ({ default: m.FavoritesPage })))
const DeleteAccountPage = lazy(() => import('@/site/account/delete-account-page').then((m) => ({ default: m.DeleteAccountPage })))

// Admin tách bundle (lazy) → web công khai tải nhẹ hơn.
import { RequireAuth, AdminLayout } from '@/admin/AdminLayout'
const Login = lazy(() => import('@/admin/Login').then((m) => ({ default: m.Login })))
const Dashboard = lazy(() => import('@/admin/pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const CarsAdmin = lazy(() => import('@/admin/pages/CarsAdmin').then((m) => ({ default: m.CarsAdmin })))
const Schedule = lazy(() => import('@/admin/pages/Schedule').then((m) => ({ default: m.Schedule })))
const Blocks = lazy(() => import('@/admin/pages/Blocks').then((m) => ({ default: m.Blocks })))
const BrandsPage = lazy(() => import('@/admin/pages/CatalogPages').then((m) => ({ default: m.BrandsPage })))
const ModelsPage = lazy(() => import('@/admin/pages/CatalogPages').then((m) => ({ default: m.ModelsPage })))
const VehicleTypesPage = lazy(() => import('@/admin/pages/CatalogPages').then((m) => ({ default: m.VehicleTypesPage })))
const CatalogOptionsPage = lazy(() => import('@/admin/pages/CatalogPages').then((m) => ({ default: m.CatalogOptionsPage })))
const Inquiries = lazy(() => import('@/admin/pages/Inquiries').then((m) => ({ default: m.Inquiries })))
const Customers = lazy(() => import('@/admin/pages/Customers').then((m) => ({ default: m.Customers })))
const Terms = lazy(() => import('@/admin/pages/Terms').then((m) => ({ default: m.Terms })))
const SettingsPage = lazy(() => import('@/admin/pages/Settings').then((m) => ({ default: m.SettingsPage })))
const DatabasePage = lazy(() => import('@/admin/pages/Database').then((m) => ({ default: m.DatabasePage })))
const Account = lazy(() => import('@/admin/pages/Account').then((m) => ({ default: m.Account })))
const PostsAdmin = lazy(() => import('@/admin/pages/PostsAdmin').then((m) => ({ default: m.PostsAdmin })))
const GalleryAdmin = lazy(() => import('@/admin/pages/GalleryAdmin').then((m) => ({ default: m.GalleryAdmin })))
const AboutPageAdmin = lazy(() => import('@/admin/pages/AboutPageAdmin').then((m) => ({ default: m.AboutPageAdmin })))
const ContactPageAdmin = lazy(() => import('@/admin/pages/ContactPageAdmin').then((m) => ({ default: m.ContactPageAdmin })))
const CarEditorPage = lazy(() => import('@/admin/pages/CarEditorPage').then((m) => ({ default: m.CarEditorPage })))
const PostEditorPage = lazy(() => import('@/admin/pages/PostEditorPage').then((m) => ({ default: m.PostEditorPage })))
const GalleryImagePage = lazy(() => import('@/admin/pages/GalleryImagePage').then((m) => ({ default: m.GalleryImagePage })))
const MediaLibrary = lazy(() => import('@/admin/pages/MediaLibrary').then((m) => ({ default: m.MediaLibrary })))
const FeedbackAdmin = lazy(() => import('@/admin/pages/Feedback').then((m) => ({ default: m.FeedbackAdmin })))
const MenuBuilder = lazy(() => import('@/admin/pages/MenuBuilder').then((m) => ({ default: m.MenuBuilder })))

function PageLoader() {
  return (
    <div className="text-muted-foreground grid min-h-[60vh] place-items-center">
      <Loader2 className="size-6 animate-spin" />
    </div>
  )
}

export default function App() {
  const loadSettings = useSettings((s) => s.load)
  const initAuth = useAuth((s) => s.initAuth)
  const initCustomer = useCustomer((s) => s.init)
  const customerId = useCustomer((s) => s.userId)
  const faviconUrl = useSettings((s) => s.settings.faviconUrl)
  const settingsLoaded = useSettings((s) => s.loaded)

  useEffect(() => {
    loadSettings()
    initAuth()
    initCustomer()
  }, [loadSettings, initAuth, initCustomer])

  // Favicon tự cấu hình (admin) - CHÈN THÊM bên cạnh các thẻ tĩnh, không thay thế.
  useEffect(() => {
    if (!faviconUrl) return
    /* CHỈ THÊM, không xoá thẻ nào của website.
       Ảnh admin tải lên nằm trên img.binhancar.vn - khác tên miền với website.
       Google đọc biểu tượng ở khác tên miền rất kém, mà trước đây đoạn này lại
       xoá sạch mấy thẻ cùng tên miền rồi thay bằng đúng một thẻ khác tên miền:
       Googlebot chạy JS xong chỉ còn thấy ảnh "của nhà người ta".
       Nay giữ nguyên toàn bộ thẻ tĩnh (favicon.ico 48px, PNG 192px… đều cùng tên
       miền, đúng thứ Google cần) và chèn thêm ảnh admin vào CUỐI - trình duyệt
       lấy thẻ hợp nhất nên tab vẫn hiện đúng ảnh bạn chọn. */
    const OLD = 'bac-custom-favicon'
    document.getElementById(OLD)?.remove()
    const link = document.createElement('link')
    link.id = OLD
    link.rel = 'icon'
    link.type = 'image/png'
    link.setAttribute('sizes', '192x192')
    // Ảnh tải lên có tên băm ngẫu nhiên nên đổi ảnh là đổi đường dẫn - không cần ?v=
    link.href = faviconUrl
    document.head.appendChild(link)
  }, [faviconUrl])

  // Cuộn mượt "trượt từ từ" toàn site (Lenis)
  useEffect(() => {
    initSmoothScroll()
    return () => destroySmoothScroll()
  }, [])

  // Cho phép KÉO CHUỘT để trượt các dải ngang khi xem trên máy tính.
  useEffect(() => initDragScroll(), [])
  // Lượt vẽ đầu tiên: dùng để biết cấu hình có sẵn ngay hay phải chờ mạng.
  const firstPaint = useRef(true)


  /* Gỡ màn hình chờ (logo giữa nền trắng, khai báo sẵn trong index.html) khi
     cấu hình website đã nạp xong. Có chốt an toàn 4 giây: mạng lỗi cũng không
     để người dùng kẹt lại ở màn hình chờ. */
  useEffect(() => {
    const el = document.getElementById('splash')
    if (!el) return
    const hide = () => {
      el.classList.add('is-hidden')
      window.setTimeout(() => el.remove(), 400)
    }
    if (settingsLoaded) {
      /* Cấu hình đã có sẵn ngay từ HTML (máy chủ nhúng vào) → nội dung vẽ được
         luôn, gỡ thẳng màn hình chờ. Để nó mờ dần 400ms nữa thì tấm banner nằm
         sau lớp phủ đó, mốc "nội dung lớn nhất hiện ra" bị tính trễ đúng bấy
         nhiêu. Chỉ khi phải chờ mạng mới cần mờ dần cho êm. */
      if (firstPaint.current) el.remove()
      else hide()
      return
    }
    firstPaint.current = false
    const t = window.setTimeout(hide, 4000)
    return () => window.clearTimeout(t)
  }, [settingsLoaded])

  // Nạp danh sách xe yêu thích theo tài khoản khách đang đăng nhập.
  useEffect(() => {
    if (customerId) void useFavorites.getState().load()
    else useFavorites.getState().clear()
  }, [customerId])

  return (
    <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <BrowserRouter>
      <Analytics/>
        <Toaster position="top-center" richColors />
        <AuthModalProvider>
        <CarModalProvider>
          <ErrorBoundary>
          <Routes>
            {/* WEBSITE - giao diện giống chothuexetulai */}
            <Route element={<SiteLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/gioi-thieu" element={<AboutPage />} />
              <Route path="/khach-hang" element={<CustomersPage />} />
              <Route path="/cars/:id" element={<CarDetailPage />} />
              <Route path="/lien-he" element={<ContactPage />} />
              <Route path="/chinh-sach-bao-mat" element={<PrivacyPage />} />
              <Route path="/dich-vu" element={<PostListPage type="service" />} />
              <Route path="/dich-vu/:slug" element={<PostDetailPage type="service" />} />
              <Route path="/tin-tuc" element={<PostListPage type="news" />} />
              <Route path="/tin-tuc/:slug" element={<PostDetailPage type="news" />} />
              <Route path="/thu-vien-anh" element={<GalleryPage />} />
              <Route path="/404" element={<NotFoundPage />} />
              {/* Khu vực tài khoản khách hàng */}
              <Route path="/account" element={<AccountLayout />}>
                <Route index element={<AccountHomePage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="bookings" element={<BookingsPage />} />
                <Route path="favorites" element={<FavoritesPage />} />
                <Route path="delete" element={<DeleteAccountPage />} />
              </Route>
              {/* Trang phụ tự tạo - luôn đứng CUỐI để không chiếm chỗ trang cố định */}
              <Route path="/:slug" element={<CustomPage />} />
              {/* Đường dẫn không tồn tại → 404 (vẫn có header/footer) */}
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* ADMIN - bọc Suspense cho các trang lazy */}
            <Route path="/admin/login" element={<Suspense fallback={<PageLoader />}><Login /></Suspense>} />
            <Route path="/admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
              <Route index element={<Suspense fallback={<PageLoader />}><Dashboard /></Suspense>} />
              <Route path="cars" element={<Suspense fallback={<PageLoader />}><CarsAdmin /></Suspense>} />
              <Route path="cars/new" element={<Suspense fallback={<PageLoader />}><CarEditorPage /></Suspense>} />
              <Route path="cars/:id" element={<Suspense fallback={<PageLoader />}><CarEditorPage /></Suspense>} />
              <Route path="schedule" element={<Suspense fallback={<PageLoader />}><Schedule /></Suspense>} />
              <Route path="blocks" element={<Suspense fallback={<PageLoader />}><Blocks /></Suspense>} />
              <Route path="catalog" element={<Navigate to="/admin/catalog/brands" replace />} />
              <Route path="catalog/brands" element={<Suspense fallback={<PageLoader />}><BrandsPage /></Suspense>} />
              <Route path="catalog/models" element={<Suspense fallback={<PageLoader />}><ModelsPage /></Suspense>} />
              <Route path="catalog/types" element={<Suspense fallback={<PageLoader />}><VehicleTypesPage /></Suspense>} />
              <Route path="catalog/seats" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="SEATS" /></Suspense>} />
              <Route path="catalog/transmission" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="TRANSMISSION" /></Suspense>} />
              <Route path="catalog/fuel" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="FUEL" /></Suspense>} />
              <Route path="catalog/colors" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="COLOR" /></Suspense>} />
              <Route path="catalog/features" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="FEATURE" /></Suspense>} />
              <Route path="catalog/versions" element={<Suspense fallback={<PageLoader />}><CatalogOptionsPage group="VERSION" /></Suspense>} />
              <Route path="pages" element={<Suspense fallback={<PageLoader />}><PostsAdmin type="page" /></Suspense>} />
              <Route path="pages/new" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="page" /></Suspense>} />
              <Route path="pages/:id" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="page" /></Suspense>} />
              <Route path="menu" element={<Suspense fallback={<PageLoader />}><MenuBuilder /></Suspense>} />
              <Route path="media" element={<Suspense fallback={<PageLoader />}><MediaLibrary /></Suspense>} />
              <Route path="feedback" element={<Suspense fallback={<PageLoader />}><FeedbackAdmin /></Suspense>} />
              <Route path="services" element={<Suspense fallback={<PageLoader />}><PostsAdmin type="service" /></Suspense>} />
              <Route path="services/new" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="service" /></Suspense>} />
              <Route path="services/:id" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="service" /></Suspense>} />
              <Route path="news" element={<Suspense fallback={<PageLoader />}><PostsAdmin type="news" /></Suspense>} />
              <Route path="news/new" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="news" /></Suspense>} />
              <Route path="news/:id" element={<Suspense fallback={<PageLoader />}><PostEditorPage type="news" /></Suspense>} />
              <Route path="gallery" element={<Suspense fallback={<PageLoader />}><GalleryAdmin /></Suspense>} />
              <Route path="gallery/:id" element={<Suspense fallback={<PageLoader />}><GalleryImagePage /></Suspense>} />


              <Route path="about" element={<Suspense fallback={<PageLoader />}><AboutPageAdmin /></Suspense>} />
              <Route path="contact" element={<Suspense fallback={<PageLoader />}><ContactPageAdmin /></Suspense>} />
              <Route path="inquiries" element={<Suspense fallback={<PageLoader />}><Inquiries /></Suspense>} />
              <Route path="customers" element={<Suspense fallback={<PageLoader />}><Customers /></Suspense>} />
              <Route path="terms" element={<Suspense fallback={<PageLoader />}><Terms /></Suspense>} />
              <Route path="settings" element={<Suspense fallback={<PageLoader />}><SettingsPage /></Suspense>} />
              <Route path="database" element={<Suspense fallback={<PageLoader />}><DatabasePage /></Suspense>} />
              <Route path="account" element={<Suspense fallback={<PageLoader />}><Account /></Suspense>} />
              {/* /admin/* không tồn tại → về Dashboard (tránh render layout trống) */}
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Route>
          </Routes>
          </ErrorBoundary>
        </CarModalProvider>
        </AuthModalProvider>
      </BrowserRouter>
    </ToastProvider>
    </QueryClientProvider>
  )
}
