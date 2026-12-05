import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Notification, Setting2 } from 'iconsax-react'
import { getNotificationsUnreadCount } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

export function ShellHeader() {
  const navigate = useNavigate()
  const patient = useAuthStore((s) => s.patient)
  const [scrolled, setScrolled] = useState(false)
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    let alive = true
    getNotificationsUnreadCount()
      .then((n) => {
        if (alive) setUnread(n)
      })
      .catch(() => {
        if (alive) setUnread(0)
      })
    return () => {
      alive = false
    }
  }, [patient?._id])

  const raw = patient?.fullName?.trim()
  const firstName = raw ? raw.split(/\s+/)[0] : 'aziz'

  return (
    <header
      className={cn(
        'sticky top-0 z-40 flex items-end justify-between gap-3 px-5 pb-3 pt-[calc(12px+var(--safe-top))] transition-colors',
        scrolled ? 'bg-[color:var(--canvas)]/90 backdrop-blur-md' : 'bg-transparent'
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-overline mb-1">Salom</p>
        <h1 className="truncate text-h1 text-[color:var(--ink)]">{firstName}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label="Sozlamalar"
          onClick={() => navigate('/settings')}
          className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <Setting2 size={18} color="currentColor" variant="Linear" />
        </button>
        <button
          type="button"
          aria-label="Bildirishnomalar"
          onClick={() => navigate('/notifications')}
          className="relative flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <Notification size={18} color="currentColor" variant="Linear" />
          {unread > 0 ? (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[color:var(--amber)]" />
          ) : null}
        </button>
      </div>
    </header>
  )
}
