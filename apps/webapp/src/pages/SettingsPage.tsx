import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  Notification,
  Moon,
  Star1,
  Share,
  Lock1,
  DocumentText,
  DocumentCode,
  Sms,
  MessageText1,
  LogoutCurve,
  Global,
  ArrowRight2,
} from 'iconsax-react'
import { Sheet } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { useThemeStore } from '@/store/theme-store'
import type { Lang } from '@/lib/i18n'
import { cn } from '@/lib/cn'

const SUPPORT_TG = 'https://t.me/shifoyol_admin'
const PRIVACY_URL = 'https://shifoyol.uz/privacy'
const TERMS_URL = 'https://shifoyol.uz/terms'
const COOKIES_URL = 'https://shifoyol.uz/cookies'
const BOT_URL = 'https://t.me/shifoyol_bot'

/** Telegram mini-app ichida havolani to‘g‘ri ochadi (t.me — Telegram ichida, qolgani brauzerda). */
function openLink(url: string) {
  const tg = window.Telegram?.WebApp
  if (tg && url.startsWith('https://t.me/') && tg.openTelegramLink) return tg.openTelegramLink(url)
  if (tg?.openLink) return tg.openLink(url)
  window.open(url, '_blank', 'noopener')
}

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        haptic()
        onChange(!on)
      }}
      className={cn(
        'relative inline-flex h-8 w-[52px] shrink-0 items-center rounded-full p-1 transition-colors duration-200 sy-ring',
        on ? 'bg-[color:var(--blue)] justify-end' : 'bg-[color:var(--surface-muted)] justify-start'
      )}
    >
      <span className="pointer-events-none block h-6 w-6 shrink-0 rounded-full bg-white shadow-[0_1px_3px_rgba(11,15,26,0.2)]" />
    </button>
  )
}

function SettingsRow({
  icon: Icon,
  title,
  onClick,
  right,
  danger,
}: {
  icon: typeof Notification
  title: string
  onClick?: () => void
  right?: React.ReactNode
  danger?: boolean
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={
        onClick
          ? () => {
              haptic()
              onClick()
            }
          : undefined
      }
      className={cn(
        'flex min-h-[56px] w-full items-center gap-4 rounded-[20px] px-3 py-2.5 text-left transition',
        onClick && 'active:bg-[color:var(--canvas)] sy-ring'
      )}
    >
      <Icon
        size={22}
        color={danger ? 'var(--err)' : 'var(--ink)'}
        variant="Linear"
      />
      <span
        className={cn(
          'min-w-0 flex-1 text-[16px] font-semibold tracking-tight',
          danger ? 'text-[color:var(--err)]' : 'text-[color:var(--ink)]'
        )}
      >
        {title}
      </span>
      {right ??
        (onClick ? (
          <ArrowRight2 size={16} color="var(--ink-3)" variant="Linear" />
        ) : null)}
    </Comp>
  )
}

export function SettingsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const setLanguage = useAuthStore((s) => s.setLanguage)
  const logout = useAuthStore((s) => s.logout)
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const navigate = useNavigate()

  const [notificationsOn, setNotificationsOn] = useState(true)
  const [langOpen, setLangOpen] = useState(false)

  const copy = lang === 'ru'
    ? {
        title: 'Настройки',
        notification: 'Уведомления',
        darkMode: 'Тёмная тема',
        language: 'Язык',
        rate: 'Оценить приложение',
        share: 'Поделиться',
        privacy: 'Политика конфиденциальности',
        terms: 'Условия использования',
        cookies: 'Политика cookies',
        contact: 'Связаться',
        feedback: 'Обратная связь',
        logout: 'Выйти',
        pickLang: 'Выберите язык',
      }
    : {
        title: 'Sozlamalar',
        notification: 'Bildirishnomalar',
        darkMode: 'Qorong‘u rejim',
        language: 'Til',
        rate: 'Ilovani baholash',
        share: 'Ulashish',
        privacy: 'Maxfiylik siyosati',
        terms: 'Foydalanish shartlari',
        cookies: 'Cookie siyosati',
        contact: 'Aloqa',
        feedback: 'Fikr-mulohaza',
        logout: 'Chiqish',
        pickLang: 'Tilni tanlang',
      }

  const shareApp = async () => {
    const url = BOT_URL
    const text = lang === 'ru' ? 'ShifoYoʻl — клиники и врачи' : 'ShifoYoʻl — klinikalar va shifokorlar'
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ShifoYoʻl', text, url })
        return
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    openLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
  }

  return (
    <div
      className="mx-auto min-h-dvh w-full max-w-lg bg-[color:var(--canvas)] px-5"
      style={{
        paddingTop: 'max(28px, calc(16px + env(safe-area-inset-top)))',
        paddingBottom: 'max(32px, env(safe-area-inset-bottom))',
      }}
    >
      <header className="mb-8 flex items-center gap-3">
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="text-h1 text-[color:var(--ink)]">{copy.title}</h1>
      </header>

      <div className="space-y-1 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-3 shadow-[var(--shadow-card)]">
        <SettingsRow
          icon={Notification}
          title={copy.notification}
          right={
            <Toggle
              on={notificationsOn}
              onChange={setNotificationsOn}
              label={copy.notification}
            />
          }
        />
        <SettingsRow
          icon={Moon}
          title={copy.darkMode}
          right={
            <Toggle
              on={theme === 'dark'}
              onChange={(v) => setTheme(v ? 'dark' : 'light')}
              label={copy.darkMode}
            />
          }
        />
        <SettingsRow
          icon={Global}
          title={copy.language}
          onClick={() => setLangOpen(true)}
          right={
            <span className="flex items-center gap-1 text-[13px] font-medium text-[color:var(--ink-3)]">
              {lang === 'uz' ? "O'ZB" : 'RUS'}
              <ArrowRight2 size={16} color="currentColor" variant="Linear" />
            </span>
          }
        />
      </div>

      <div className="mt-4 space-y-1 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-3 shadow-[var(--shadow-card)]">
        <SettingsRow
          icon={Star1}
          title={copy.rate}
          onClick={() => openLink(BOT_URL)}
        />
        <SettingsRow icon={Share} title={copy.share} onClick={() => void shareApp()} />
        <SettingsRow
          icon={Lock1}
          title={copy.privacy}
          onClick={() => openLink(PRIVACY_URL)}
        />
        <SettingsRow
          icon={DocumentText}
          title={copy.terms}
          onClick={() => openLink(TERMS_URL)}
        />
        <SettingsRow
          icon={DocumentCode}
          title={copy.cookies}
          onClick={() => openLink(COOKIES_URL)}
        />
        <SettingsRow
          icon={Sms}
          title={copy.contact}
          onClick={() => openLink(SUPPORT_TG)}
        />
        <SettingsRow
          icon={MessageText1}
          title={copy.feedback}
          onClick={() => openLink(SUPPORT_TG)}
        />
      </div>

      <div className="mt-4 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-3 shadow-[var(--shadow-card)]">
        <SettingsRow
          icon={LogoutCurve}
          title={copy.logout}
          danger
          onClick={() => {
            logout()
            navigate('/language', { replace: true })
          }}
          right={null}
        />
      </div>

      <Sheet open={langOpen} onClose={() => setLangOpen(false)} title={copy.pickLang}>
        <div className="space-y-2 pb-4">
          {(['uz', 'ru'] as Lang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => {
                setLanguage(l)
                setLangOpen(false)
                haptic()
              }}
              className={cn(
                'flex h-12 w-full items-center justify-between rounded-[16px] px-4 text-[15px] font-semibold transition sy-ring',
                lang === l
                  ? 'bg-[color:var(--blue)] text-white'
                  : 'bg-[color:var(--canvas)] text-[color:var(--ink)]'
              )}
            >
              {l === 'uz' ? "O'zbekcha" : 'Русский'}
              {lang === l ? <span className="text-[12px] opacity-80">✓</span> : null}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}
