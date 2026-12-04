import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { DocumentText1, SecuritySafe } from 'iconsax-react'
import { HeroSymbol, ArrowButton, Pagination } from '@/components/onboarding'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function AgreementsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const mark = useAuthStore((s) => s.markAgreements)
  const navigate = useNavigate()

  const accept = () => {
    mark()
    try {
      window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
    } catch {
      /* ignore */
    }
    navigate('/app/home', { replace: true })
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[color:var(--canvas)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]">
      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col overflow-hidden rounded-[36px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
        <div className="relative flex min-h-0 flex-[1.15] items-center justify-center overflow-visible px-3 pt-6">
          <HeroSymbol variant="shield" />
        </div>

        <div className="flex flex-1 flex-col px-6 pb-28">
          <motion.h1
            className="max-w-[280px] text-left text-display text-[color:var(--ink)]"
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.35 }}
          >
            {lang === 'ru' ? 'Конфиденциальность и условия' : 'Maxfiylik va shartlar'}
          </motion.h1>

          <p className="mt-3 max-w-[300px] text-body">
            {t(lang, 'agreeBody')}
          </p>

          <div className="mt-5 space-y-2">
            <a
              href="https://shifoyol.uz/privacy"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-3 rounded-[20px] border-[1.5px] border-[color:var(--line)] px-4 py-3 transition active:scale-[0.98] sy-ring"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <SecuritySafe size={18} color="var(--ink)" variant="Linear" />
              </span>
              <span className="flex-1 text-[15px] font-semibold text-[color:var(--ink)]">
                {t(lang, 'privacy')}
              </span>
              <span className="h-2 w-2 rounded-full bg-[color:var(--amber)]" aria-hidden />
            </a>
            <a
              href="https://shifoyol.uz/terms"
              target="_blank"
              rel="noreferrer"
              className="flex min-h-11 items-center gap-3 rounded-[20px] border-[1.5px] border-[color:var(--line)] px-4 py-3 transition active:scale-[0.98] sy-ring"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <DocumentText1 size={18} color="var(--ink)" variant="Linear" />
              </span>
              <span className="flex-1 text-[15px] font-semibold text-[color:var(--ink)]">
                {t(lang, 'terms')}
              </span>
            </a>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-6 pb-6">
          <Pagination count={4} index={3} />
          <ArrowButton
            finish
            finishLabel={t(lang, 'agreeCta')}
            onClick={accept}
            aria-label={t(lang, 'agreeCta')}
          />
        </div>
      </div>
    </div>
  )
}
