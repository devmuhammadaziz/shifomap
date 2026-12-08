import { Outlet } from 'react-router-dom'
import { Atmosphere } from '@/components/ui'
import { useTelegramTheme } from './useTelegramTheme'

/** Detail / booking flows: atmosphere + content, no bottom nav. */
export function InnerShell() {
  useTelegramTheme()

  return (
    <div className="relative min-h-dvh bg-[color:var(--canvas)] text-text-1">
      <Atmosphere />
      <main
        className="mx-auto w-full max-w-lg"
        style={{ paddingBottom: 'calc(24px + var(--safe-bottom))' }}
      >
        <Outlet />
      </main>
    </div>
  )
}
