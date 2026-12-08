import { Outlet, useLocation } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { ShellHeader } from './ShellHeader'
import { useTelegramTheme } from './useTelegramTheme'

/** Tab routes shell: Bold Editorial cream canvas + floating pill nav. */
export function PatientShell() {
  useTelegramTheme()
  const { pathname } = useLocation()
  const showHomeHeader = pathname === '/app/home' || pathname.endsWith('/app/home')

  return (
    <div className="relative min-h-dvh bg-[color:var(--canvas)] text-[color:var(--ink)]">
      {showHomeHeader ? <ShellHeader /> : null}
      <main
        className="mx-auto w-full max-w-lg px-5 pt-1"
        style={{
          paddingBottom: 'calc(88px + var(--safe-bottom))',
          paddingTop: showHomeHeader ? undefined : 'max(12px, env(safe-area-inset-top))',
        }}
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
