import { useEffect } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth-store'
import { useThemeStore } from '@/store/theme-store'
import { Screen, Button } from '@/components/ui'
import { t } from '@/lib/i18n'

export function BootGate({ children }: { children: React.ReactNode }) {
  const boot = useAuthStore((s) => s.boot)
  const status = useAuthStore((s) => s.bootStatus)
  const error = useAuthStore((s) => s.bootError)
  const token = useAuthStore((s) => s.token)
  const language = useAuthStore((s) => s.language)
  const onboardingSeen = useAuthStore((s) => s.onboardingSeen)
  const agreementsAccepted = useAuthStore((s) => s.agreementsAccepted)
  const syncFromTelegram = useThemeStore((s) => s.syncFromTelegram)
  const lang = language || 'uz'

  useEffect(() => {
    syncFromTelegram()
    void boot()
  }, [boot, syncFromTelegram])

  if (status === 'idle' || status === 'loading') {
    return (
      <Screen>
        <p className="text-sm text-slate-500">{t(lang, 'loading')}</p>
      </Screen>
    )
  }

  if (status === 'error' || !token) {
    const hint =
      error === 'open_in_telegram'
        ? t(lang, 'openInTelegram')
        : error === 'open_via_webapp_button'
          ? t(lang, 'openViaWebAppButton')
          : t(lang, 'authError')
    const showRaw =
      error && error !== 'open_in_telegram' && error !== 'open_via_webapp_button'
    return (
      <Screen>
        <h1 className="mb-2 text-2xl font-bold tracking-tight text-slate-900">{t(lang, 'appName')}</h1>
        <p className="mb-4 text-sm leading-relaxed text-slate-500">{hint}</p>
        {showRaw ? <p className="mb-4 text-xs text-slate-400">{error}</p> : null}
        <Button type="button" onClick={() => void boot()}>
          {t(lang, 'continue')}
        </Button>
      </Screen>
    )
  }

  if (!language) return <Navigate to="/language" replace />
  if (!onboardingSeen) return <Navigate to="/onboarding" replace />
  if (!agreementsAccepted) return <Navigate to="/agreements" replace />

  return <>{children}</>
}
