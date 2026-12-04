import { useEffect } from 'react'
import { useThemeStore } from '@/store/theme-store'

/** Expand Mini App + keep Bold Editorial light default unless user toggled dark. */
export function useTelegramTheme() {
  const theme = useThemeStore((s) => s.theme)

  useEffect(() => {
    const tg = window.Telegram?.WebApp
    if (!tg) return

    try {
      tg.expand?.()
      tg.ready?.()
    } catch {
      /* ignore */
    }

    const apply = () => {
      const dark = theme === 'dark'
      document.documentElement.classList.toggle('dark', dark)
      try {
        const bg = getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()
        if (bg) {
          tg.setHeaderColor?.(bg)
          tg.setBackgroundColor?.(bg)
        }
      } catch {
        /* ignore */
      }
    }

    apply()
  }, [theme])
}
