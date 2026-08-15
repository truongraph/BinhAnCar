import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { toast } from 'sonner'
import { registerSW } from 'virtual:pwa-register'

/**
 * Đăng ký service worker + theo dõi cập nhật và trạng thái mạng.
 * - Có bản mới → thông báo kèm nút "Tải lại" (không tự tải lại làm gián đoạn).
 * - Precache xong lần đầu → báo đã dùng được offline.
 * - Mất mạng → hiện thanh "Đang ngoại tuyến" ở dưới.
 */
export function PwaUpdatePrompt() {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)

  useEffect(() => {
    const updateSW = registerSW({
      onNeedRefresh() {
        toast('Đã có bản cập nhật mới', {
          description: 'Tải lại để dùng phiên bản mới nhất của website.',
          duration: Infinity,
          action: { label: 'Tải lại', onClick: () => void updateSW(true) },
        })
      },
      onOfflineReady() {
        toast.success('Đã sẵn sàng dùng offline', {
          description: 'Website có thể mở lại kể cả khi mất mạng.',
        })
      },
    })
  }, [])

  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  if (!offline) return null
  return (
    <div className="fixed inset-x-0 top-0 z-[70] flex items-center justify-center gap-2 bg-slate-800 px-4 py-1.5 text-center text-xs font-medium text-white">
      <WifiOff className="size-3.5" /> Đang ngoại tuyến - một số nội dung có thể chưa cập nhật
    </div>
  )
}
