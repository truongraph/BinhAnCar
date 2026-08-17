import { create } from 'zustand'
import type { SiteSettings } from '@/types'
import { DEFAULT_SETTINGS, DEFAULT_MENU } from '@/types'
import { fetchSettings } from '@/lib/backend'

interface SettingsState {
  settings: SiteSettings
  loaded: boolean
  load: () => Promise<void>
  set: (s: SiteSettings) => void
}

/**
 * Cấu hình do MÁY CHỦ nhúng sẵn vào HTML (thẻ #__boot, xem middleware.ts).
 *
 * Không có nó thì trình duyệt phải: tải mã JS → gọi Supabase → mới biết link
 * logo/banner → mới tải ảnh. Bốn chặng nối đuôi, trên 4G hơn 2 giây mới thấy
 * banner. Có sẵn trong HTML thì phần đầu trang vẽ được ngay từ khung hình đầu.
 */
function bootSettings(): SiteSettings | null {
  if (typeof document === 'undefined') return null
  const el = document.getElementById('__boot')
  if (!el?.textContent) return null
  try {
    const d = JSON.parse(el.textContent) as Partial<SiteSettings>
    return { ...DEFAULT_SETTINGS, ...d, heroSlides: d.heroSlides ?? [], menu: d.menu?.length ? d.menu : DEFAULT_MENU }
  } catch {
    return null
  }
}

const preloaded = bootSettings()

export const useSettings = create<SettingsState>((set) => ({
  settings: preloaded ?? DEFAULT_SETTINGS,
  loaded: !!preloaded,
  load: async () => {
    /* Đã có bản nhúng sẵn thì trang hiện ngay, vẫn gọi lại phía sau để bắt kịp
       thay đổi vừa lưu trong admin (HTML được lưu đệm ở CDN tới 5 phút). */
    try {
      const s = await fetchSettings()
      set({ settings: s, loaded: true })
    } catch {
      set({ loaded: true })
    }
  },
  set: (s) => set({ settings: s }),
}))
