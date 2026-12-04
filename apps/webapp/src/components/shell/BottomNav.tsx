import { NavLink, useNavigate } from 'react-router-dom'
import { Calendar, Home2, Magicpen, Profile, DocumentText1 } from 'iconsax-react'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/cn'

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

export function BottomNav() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-4"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      aria-label="Asosiy navigatsiya"
    >
      <div className="pointer-events-auto mx-auto flex max-w-lg items-center gap-1 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] p-1.5 shadow-[var(--shadow-card)]">
        <Tab to="/app/home" label={t(lang, 'home')} Icon={Home2} />
        <Tab to="/app/feed" label={t(lang, 'feed')} Icon={DocumentText1} />

        <button
          type="button"
          aria-label="AI Doktor"
          onClick={() => {
            haptic()
            navigate('/ai-chat')
          }}
          className="mx-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] text-white transition active:scale-95 sy-ring"
        >
          <Magicpen size={22} color="#fff" variant="Linear" />
        </button>

        <Tab to="/app/appointments" label={t(lang, 'appointments')} Icon={Calendar} />
        <Tab to="/app/profile" label={t(lang, 'profile')} Icon={Profile} />
      </div>
    </nav>
  )
}

function Tab({
  to,
  label,
  Icon,
}: {
  to: string
  label: string
  Icon: typeof Home2
}) {
  return (
    <NavLink
      to={to}
      onClick={() => haptic()}
      className="flex min-h-11 min-w-0 flex-1 items-center justify-center sy-ring"
    >
      {({ isActive }) => (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition',
            isActive ? 'bg-[color:var(--ink)] text-white' : 'text-[color:var(--ink-3)]'
          )}
        >
          <Icon
            size={18}
            color="currentColor"
            variant="Linear"
          />
          {isActive ? (
            <span className="max-w-[4.5rem] truncate text-[11px] font-semibold">{label}</span>
          ) : null}
        </span>
      )}
    </NavLink>
  )
}
