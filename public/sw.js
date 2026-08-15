/* =====================================================================
   SERVICE WORKER - BÌNH AN CAR
   Mục tiêu: cài được như một ứng dụng, mà website cập nhật gì thì bản đã cài
   cũng nhận theo NGAY, không bao giờ kẹt ở bản cũ.

   Nguyên tắc:
   • Trang (điều hướng) → LUÔN hỏi mạng trước. Có mạng thì luôn là bản mới nhất;
     mất mạng mới lấy bản đã lưu để còn mở được.
   • Tệp trong /assets/ → tên có mã băm, mỗi lần build là đổi tên, nên lấy từ bộ
     nhớ đệm cho nhanh; bản mới có tên mới nên không thể lấy nhầm bản cũ.
   • Mọi thứ khác (ảnh Supabase, phông chữ ngoài…) → để trình duyệt tự lo.
   ===================================================================== */

const CACHE = 'binhancar-v1'
const ASSET_RE = /\/assets\/[^/]+\.(js|css|woff2?|png|jpe?g|webp|svg)$/i

// Cài xong là thay ca luôn, không nằm chờ tab cũ đóng hết.
self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Dọn các bộ nhớ đệm đời trước.
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  let url
  try { url = new URL(req.url) } catch { return }
  if (url.origin !== self.location.origin) return

  /* Trang: mạng trước - bản mới nhất luôn thắng. */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req)
        const cache = await caches.open(CACHE)
        cache.put('/index.html', fresh.clone())
        return fresh
      } catch {
        const cached = await caches.match('/index.html')
        return cached ?? Response.error()
      }
    })())
    return
  }

  /* Tệp build có mã băm trong tên: đệm trước cho nhanh. */
  if (ASSET_RE.test(url.pathname)) {
    event.respondWith((async () => {
      const hit = await caches.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone())
      return res
    })())
  }
})

/* Trang chủ động bảo "cập nhật ngay đi" (khi mở lại app) thì bỏ chờ. */
self.addEventListener('message', (e) => {
  if (e.data === 'skip-waiting') self.skipWaiting()
})
