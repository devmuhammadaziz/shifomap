import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Notification } from 'iconsax-react'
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
        'sticky top-0 z-40 flex items-center justify-between gap-3 px-5 pb-3 pt-[calc(12px+var(--safe-top))] transition-colors',
        scrolled ? 'bg-[color:var(--canvas)]/90 backdrop-blur-md' : 'bg-transparent'
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
          Salom
        </p>
        <h1 className="truncate text-[26px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
          {firstName}
        </h1>
      </div>

      <button
        type="button"
        aria-label="Bildirishnomalar"
        onClick={() => navigate('/notifications')}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-95 sy-ring"
      >
        <Notification size={20} color="#0F172A" variant="Linear" />
        {unread > 0 ? (
          <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#EF4444]" />
        ) : null}
      </button>
    </header>
  )
}
