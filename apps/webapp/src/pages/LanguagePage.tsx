import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight2 } from 'iconsax-react'
import { HeroSymbol } from '@/components/onboarding'
import { useAuthStore } from '@/store/auth-store'
import { type Lang } from '@/lib/i18n'

export function LanguagePage() {
  const setLanguage = useAuthStore((s) => s.setLanguage)
  const navigate = useNavigate()

  const pick = (l: Lang) => {
    setLanguage(l)
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
    } catch {
      /* ignore */
    }
    navigate('/onboarding', { replace: true })
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[color:var(--canvas)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col overflow-hidden rounded-[36px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
        <div className="relative flex min-h-0 flex-[1.2] items-center justify-center overflow-visible px-3 pt-6">
          <HeroSymbol variant="cross" />
        </div>

        <div className="flex flex-1 flex-col px-6 pb-8">
          <motion.h1
            className="max-w-[260px] text-left text-display text-[color:var(--ink)]"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
          >
            Tilni tanlang
          </motion.h1>
          <p className="mt-3 text-body">Выберите язык / Choose language</p>

          <div className="mt-8 space-y-3">
            <button
              type="button"
              onClick={() => pick('uz')}
              className="flex w-full min-h-[52px] items-center justify-between rounded-full bg-[color:var(--blue)] px-6 text-[15px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] transition active:translate-y-0.5 active:shadow-none sy-ring"
            >
              Oʻzbekcha
              <ArrowRight2 size={18} color="#fff" variant="Linear" />
            </button>
            <button
              type="button"
              onClick={() => pick('ru')}
              className="flex w-full min-h-[52px] items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent px-6 text-[15px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
            >
              Русский
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
