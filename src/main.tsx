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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Dọn sạch PWA: huỷ đăng ký toàn bộ Service Worker + xoá cache cũ.
// Người dùng sẽ luôn nhận file mới nhất mà không cần Ctrl+Shift+R.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((reg) => reg.unregister())
  })
}
if ('caches' in window) {
  caches.keys().then((keys) => {
    keys.forEach((key) => caches.delete(key))
  })
}
