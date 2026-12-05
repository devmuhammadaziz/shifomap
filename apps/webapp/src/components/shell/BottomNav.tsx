import { NavLink } from 'react-router-dom'
import { Calendar, Home2, Profile, DocumentText1 } from 'iconsax-react'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

const NAV_LABEL = {
  uz: { home: 'Asosiy', feed: 'Lenta', appointments: 'Bronlar', profile: 'Profil' },
  ru: { home: 'Главная', feed: 'Лента', appointments: 'Записи', profile: 'Профиль' },
} as const

export function BottomNav() {
  const lang = useAuthStore((s) => s.language) === 'ru' ? 'ru' : 'uz'
  const labels = NAV_LABEL[lang]

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      aria-label="Asosiy navigatsiya"
    >
      <div
        className={cn(
          'pointer-events-auto mx-auto flex max-w-lg items-center justify-between gap-1',
          'rounded-full border border-[color:var(--line)]',
          'bg-[color-mix(in_srgb,var(--card)_82%,var(--canvas))] p-2',
          'shadow-[var(--shadow-card)] backdrop-blur-xl'
        )}
      >
        <Tab to="/app/home" label={labels.home} Icon={Home2} />
        <Tab to="/app/feed" label={labels.feed} Icon={DocumentText1} />
        <Tab to="/app/appointments" label={labels.appointments} Icon={Calendar} />
        <Tab to="/app/profile" label={labels.profile} Icon={Profile} />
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
      className="flex min-h-12 min-w-0 flex-1 items-center justify-center sy-ring"
    >
      {({ isActive }) => (
        <span
          className={cn(
            'inline-flex h-11 min-w-[2.75rem] items-center justify-center gap-1.5 rounded-full px-3.5 transition',
            isActive
              ? 'bg-[color:var(--card)] text-[color:var(--ink)] shadow-[0_1px_0_rgba(11,15,26,0.04),0_8px_20px_-10px_rgba(11,15,26,0.2)]'
              : 'text-[color:var(--ink-3)]'
          )}
        >
          <Icon size={22} color="currentColor" variant="Linear" />
          {isActive ? (
            <span className="text-[12px] font-semibold tracking-tight">{label}</span>
          ) : null}
        </span>
      )}
    </NavLink>
  )
}
