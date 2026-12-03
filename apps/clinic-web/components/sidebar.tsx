'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import {
  BarChart3,
  Briefcase,
  Building2,
  Calendar,
  Activity,
  ChevronLeft,
  ChevronRight,
  Home,
  House,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  Star,
  Tags,
  Users,
  X,
} from '@/components/icons'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { useShell } from '@/components/shell-context'
import { UserAvatar } from '@/components/user-avatar'
import { RoleBadge } from '@/components/role-badge'
import { cn } from '@/lib/utils'

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, language } = useLanguage()
  const { logout, user } = useAuthStore()
  const { collapsed, mobileOpen, toggleSidebar, closeMobile } = useShell()
  const [doctorUnreadChats, setDoctorUnreadChats] = useState(0)
  const apiUrl = getApiUrl()

  const isDoctor = (user as { role?: string })?.role === 'doctor'
  const iconOnly = collapsed && !mobileOpen

  useEffect(() => {
    if (!isDoctor) return
    const token = Cookies.get('clinic_auth_token')
    if (!token) return

    const loadUnread = async () => {
      try {
        const res = await fetch(`${apiUrl}/v1/chat/doctor/conversations`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()
        if (res.ok && json?.success) {
          const list = Array.isArray(json.data) ? json.data : []
          const total = list.reduce((acc: number, c: { unread?: number }) => acc + (c.unread ?? 0), 0)
          setDoctorUnreadChats(total)
        }
      } catch {
        /* ignore */
      }
    }

    loadUnread()
    const timer = setInterval(loadUnread, 7000)
    return () => clearInterval(timer)
  }, [isDoctor, apiUrl])

  const ownerMainNav = useMemo(
    () => [
      { name: t.sidebar.dashboard, href: '/dashboard', icon: LayoutDashboard },
      { name: t.sidebar.bookings, href: '/dashboard/bookings', icon: Calendar },
      { name: t.sidebar.clinic, href: '/dashboard/clinic', icon: Building2 },
      { name: t.sidebar.accounts, href: '/dashboard/accounts', icon: Users },
      { name: t.sidebar.analytics, href: '/dashboard/analytics', icon: BarChart3 },
      { name: t.sidebar.ratingsAndReviews, href: '/dashboard/ratings', icon: Star },
      { name: t.sidebar.discounts, href: '/dashboard/discounts', icon: Tags },
      { name: t.sidebar.invitations, href: '/dashboard/invitations', icon: House },
    ],
    [t.sidebar]
  )

  const doctorMainNav = useMemo(
    () => [
      { name: t.sidebar.doctorToday, href: '/dashboard', icon: Home },
      { name: t.sidebar.doctorAppointments, href: '/dashboard/my-appointments', icon: Calendar },
      { name: t.sidebar.doctorHomeCalls, href: '/dashboard/invitations', icon: House },
      { name: t.sidebar.doctorPatients, href: '/dashboard/my-clients', icon: Users },
      {
        name: t.sidebar.doctorMessages,
        href: '/dashboard/messages',
        icon: MessageSquare,
        badge: doctorUnreadChats,
      },
      { name: t.sidebar.doctorServices, href: '/dashboard/my-services', icon: Briefcase },
    ],
    [t.sidebar, doctorUnreadChats]
  )

  const mainNav = isDoctor ? doctorMainNav : ownerMainNav

  const displayName =
    (user as { displayName?: string; fullName?: string })?.displayName ||
    (user as { fullName?: string })?.fullName ||
    user?.userName ||
    t.common.adminUser
  const shortName = displayName.split(/\s+/).slice(0, 2).join(' ')

  const handleLogout = () => {
    logout()
    router.push('/auth/sign-in')
    router.refresh()
  }

  return (
    <>
      <aside
        className={cn(
          'sy-sidebar-in z-40 flex h-screen shrink-0 flex-col border-r border-zinc-200 bg-white transition-all duration-200',
          'fixed inset-y-0 left-0 lg:relative',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
          iconOnly ? 'w-14' : 'w-56'
        )}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b border-zinc-200 px-4">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white">
            <Activity size={16} color="currentColor" variant="Bold" />
          </div>
          {!iconOnly ? (
            <>
              <span className="ml-2 truncate text-sm font-semibold text-zinc-900">ShifoYo&apos;l</span>
              <RoleBadge
                role={(user as { role?: string })?.role}
                language={language}
                className="ml-4"
              />
            </>
          ) : null}
          <button
            type="button"
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 lg:hidden"
            onClick={closeMobile}
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Collapse toggle — desktop */}
        <button
          type="button"
          onClick={toggleSidebar}
          className="absolute right-0 top-24 z-50 hidden h-6 w-6 translate-x-1/2 items-center justify-center rounded-full border border-zinc-200 bg-white shadow-sm hover:bg-zinc-50 lg:flex"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronRight className="h-3 w-3 text-zinc-600" variant="Linear" />
          ) : (
            <ChevronLeft className="h-3 w-3 text-zinc-600" variant="Linear" />
          )}
        </button>

        {/* Main nav */}
        <nav className={cn('flex-1 overflow-y-auto py-3', iconOnly ? 'px-2' : 'px-3')}>
          <div className="space-y-0.5">
            {mainNav.map((item) => {
              const isActive =
                pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
              const badge = (item as { badge?: number }).badge
              const tourId = !isDoctor
                ? item.href === '/dashboard'
                  ? 'dashboard'
                  : item.href === '/dashboard/bookings'
                    ? 'bookings'
                    : item.href === '/dashboard/clinic'
                      ? 'clinic'
                      : item.href === '/dashboard/accounts'
                        ? 'accounts'
                        : undefined
                : undefined
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.name}
                  data-tour={tourId}
                  onClick={closeMobile}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors',
                    iconOnly && 'justify-center px-0',
                    isActive
                      ? 'bg-zinc-100 font-medium text-zinc-900'
                      : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
                  )}
                >
                  <item.icon
                    className="h-5 w-5 shrink-0"
                    size={20}
                    variant="Linear"
                  />
                  {!iconOnly ? <span className="truncate">{item.name}</span> : null}
                  {!iconOnly && typeof badge === 'number' && badge > 0 ? (
                    <span className="ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                      {badge}
                    </span>
                  ) : null}
                  {iconOnly && typeof badge === 'number' && badge > 0 ? (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
                  ) : null}
                </Link>
              )
            })}
          </div>
        </nav>

        {/* Bottom: settings + user */}
        <div className={cn('mt-auto border-t border-zinc-200 py-3', iconOnly ? 'px-2' : 'px-3')}>
          <Link
            href="/dashboard/settings"
            title={t.dashboard.settingsTitle}
            data-tour={isDoctor ? undefined : 'settings'}
            onClick={closeMobile}
            className={cn(
              'flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm transition-colors',
              iconOnly && 'justify-center px-0',
              pathname.startsWith('/dashboard/settings')
                ? 'bg-zinc-100 font-medium text-zinc-900'
                : 'text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900'
            )}
          >
            <Settings className="h-5 w-5 shrink-0" size={20} variant="Linear" />
            {!iconOnly ? <span className="truncate">{t.dashboard.settingsTitle}</span> : null}
          </Link>

          {!iconOnly ? (
            <div className="mt-2 flex items-center gap-2 px-1">
              <UserAvatar
                src={(user as { avatarUrl?: string | null })?.avatarUrl}
                name={displayName}
                className="h-7 w-7 text-xs"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-zinc-700">{shortName}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                title={t.common.logout}
              >
                <LogOut className="h-4 w-4" size={16} variant="Linear" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleLogout}
              className="mx-auto mt-2 flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"
              title={t.common.logout}
            >
              <LogOut className="h-5 w-5" size={20} variant="Linear" />
            </button>
          )}
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-30 bg-zinc-900/40 lg:hidden" onClick={closeMobile} />
      ) : null}
    </>
  )
}
