import { create } from 'zustand'
import type { SiteSettings } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'
import { fetchSettings } from '@/lib/backend'

interface SettingsState {
  settings: SiteSettings
  loaded: boolean
  load: () => Promise<void>
  set: (s: SiteSettings) => void
}

export const useSettings = create<SettingsState>((set) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    try {
      const s = await fetchSettings()
      set({ settings: s, loaded: true })
    } catch {
      set({ loaded: true })
    }
  },
  set: (s) => set({ settings: s }),
}))
