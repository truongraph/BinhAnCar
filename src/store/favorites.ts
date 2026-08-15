import { create } from 'zustand'
import { fetchFavorites, addFavorite, removeFavorite } from '@/lib/backend'

interface FavState {
  ids: string[]
  loaded: boolean
  load: () => Promise<void>
  clear: () => void
  toggle: (carId: string) => Promise<void>
}

/** Danh sách xe yêu thích của khách đang đăng nhập (lưu trên Supabase). */
export const useFavorites = create<FavState>((set, get) => ({
  ids: [],
  loaded: false,
  load: async () => {
    const ids = await fetchFavorites()
    set({ ids, loaded: true })
  },
  clear: () => set({ ids: [], loaded: false }),
  toggle: async (carId) => {
    const has = get().ids.includes(carId)
    // Cập nhật lạc quan trước, rồi đồng bộ server.
    set({ ids: has ? get().ids.filter((x) => x !== carId) : [...get().ids, carId] })
    try {
      if (has) await removeFavorite(carId)
      else await addFavorite(carId)
    } catch {
      // Lỗi → nạp lại từ server cho đúng.
      await get().load()
    }
  },
}))
