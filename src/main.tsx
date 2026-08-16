import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

/* Bắt tay sớm với máy chủ ảnh (Supabase Storage): mở sẵn kết nối DNS/TLS ngay
   khi trang bắt đầu chạy, để lúc thẻ <img> yêu cầu ảnh là tải được luôn thay vì
   mất thêm một nhịp thiết lập kết nối. */
const SUPABASE_ORIGIN = import.meta.env.VITE_SUPABASE_URL as string | undefined
if (SUPABASE_ORIGIN) {
  for (const rel of ['preconnect', 'dns-prefetch']) {
    const link = document.createElement('link')
    link.rel = rel
    link.href = SUPABASE_ORIGIN
    if (rel === 'preconnect') link.crossOrigin = ''
    document.head.appendChild(link)
  }
}

/* Tự lo việc nhớ chỗ đang xem (xem useScrollMemory trong site-layout).
   Để trình duyệt tự khôi phục thì hai bên tranh nhau: nó nhảy về một chỗ, mã của
   mình nhảy về chỗ khác, kết quả là trang giật rồi dừng sai vị trí. */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

/* =====================================================================
   CÀI NHƯ ỨNG DỤNG (PWA) + TỰ CẬP NHẬT
   Service Worker ở /sw.js lấy trang theo kiểu "mạng trước", nên bản đã cài trên
   máy luôn ăn theo website. Ở đây lo phần đăng ký và nạp lại khi có bản mới:
   • Mỗi lần mở app và mỗi giờ một lần → hỏi xem có bản mới không.
   • Quay lại app (chuyển từ nền lên) cũng hỏi lại ngay.
   • Bản mới tiếp quản → tải lại trang MỘT lần cho chắc chắn dùng mã mới.
   Chỉ chạy ở bản đã phát hành; lúc lập trình (dev) không đăng ký để khỏi vướng.
   ===================================================================== */
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    // Đã có SW điều khiển sẵn từ trước → lần đổi ca sau này mới cần nạp lại.
    const hadController = !!navigator.serviceWorker.controller
    let reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return
      reloading = true
      window.location.reload()
    })

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').then((reg) => {
        const check = () => { void reg.update() }
        check()
        setInterval(check, 60 * 60 * 1000)
        document.addEventListener('visibilitychange', () => { if (!document.hidden) check() })
      }).catch(() => { /* trình duyệt chặn thì thôi, web vẫn chạy bình thường */ })
    })
  } else {
    // Bản đang lập trình: gỡ sạch cho khỏi phục vụ mã cũ.
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()))
    if ('caches' in window) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)))
  }
}
