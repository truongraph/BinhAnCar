import { create } from 'zustand'

const KEY = 'bac.admin.sidebar'

interface AdminUiState {
  sidebarCollapsed: boolean
  mobileNavOpen: boolean
  toggleSidebar: () => void
  setMobileNavOpen: (open: boolean) => void
}

/** Trạng thái khung quản trị: thu gọn sidebar (nhớ giữa các lần mở) + drawer mobile. */
export const useAdminUi = create<AdminUiState>((set) => ({
  sidebarCollapsed: localStorage.getItem(KEY) === 'collapsed',
  mobileNavOpen: false,
  toggleSidebar: () =>
    set((s) => {
      const next = !s.sidebarCollapsed
      localStorage.setItem(KEY, next ? 'collapsed' : 'expanded')
      return { sidebarCollapsed: next }
    }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
}))
