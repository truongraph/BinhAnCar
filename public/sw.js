// Service Worker tự huỷ: xoá toàn bộ cache cũ rồi unregister.
// File này được giữ lại để dọn sạch SW cũ trên máy người dùng.
self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
      .then(() => self.registration.unregister())
  )
})
