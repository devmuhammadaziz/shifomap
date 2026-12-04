import { create } from 'zustand'
import type { AppTheme } from '@/lib/theme'

type ThemeState = {
  theme: AppTheme
  setTheme: (t: AppTheme) => void
  syncFromTelegram: () => void
}

/** Bold Editorial: light is the product default. Dark only when user explicitly saved it. */
export const useThemeStore = create<ThemeState>((set) => ({
  theme: 'light',
  setTheme(t) {
    localStorage.setItem('sy_wa_theme', t)
    document.documentElement.dataset.theme = t
    document.documentElement.classList.toggle('dark', t === 'dark')
    set({ theme: t })
  },
  syncFromTelegram() {
    const saved = localStorage.getItem('sy_wa_theme') as AppTheme | null
    // Ignore Telegram system dark — default all users to light unless they chose dark in Settings
    const theme: AppTheme = saved === 'dark' ? 'dark' : 'light'
    document.documentElement.dataset.theme = theme
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.classList.remove('dark')
    if (theme === 'dark') document.documentElement.classList.add('dark')
    set({ theme })
  },
}))
