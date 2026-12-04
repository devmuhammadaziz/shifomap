import { Outlet } from 'react-router-dom'
import { BottomNav } from './BottomNav'
import { ShellHeader } from './ShellHeader'
import { useTelegramTheme } from './useTelegramTheme'

/** Tab routes shell: Bold Editorial cream canvas + floating pill nav. */
export function PatientShell() {
  useTelegramTheme()

  return (
    <div className="relative min-h-dvh bg-[color:var(--canvas)] text-[color:var(--ink)]">
      <ShellHeader />
      <main
        className="mx-auto w-full max-w-lg px-4 pt-2"
        style={{ paddingBottom: 'calc(96px + var(--safe-bottom))' }}
      >
        <Outlet />
      </main>
      <BottomNav />
    </div>
  )
}
