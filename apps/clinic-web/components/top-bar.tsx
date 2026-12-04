'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  Bell,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageQuestion,
  Settings,
} from '@/components/icons'
import { useShell } from '@/components/shell-context'
import { useAuthStore } from '@/store/auth-store'
import { UserAvatar } from '@/components/user-avatar'
import { useLanguage } from '@/contexts/language-context'
import {
  formatNotificationTime,
  useNotificationStore,
} from '@/store/notification-store'
import { cn } from '@/lib/utils'

function badgeLabel(count: number) {
  if (count <= 0) return null
  if (count > 9) return '9+'
  return String(count)
}

export function TopBar() {
  const router = useRouter()
  const { meta, toggleSidebar, mobileOpen } = useShell()
  const { t, language, setLanguage } = useLanguage()
  const { user, logout } = useAuthStore()
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [notifCoords, setNotifCoords] = useState<{ top: number; right: number } | null>(null)
  const [profileCoords, setProfileCoords] = useState<{ top: number; right: number } | null>(null)

  const notifBtnRef = useRef<HTMLButtonElement>(null)
  const profileBtnRef = useRef<HTMLButtonElement>(null)
  const notifPanelRef = useRef<HTMLDivElement>(null)
  const profilePanelRef = useRef<HTMLDivElement>(null)

  const items = useNotificationStore((s) => s.items)
  const loading = useNotificationStore((s) => s.loading)
  const fetchNotifications = useNotificationStore((s) => s.fetchNotifications)
  const markRead = useNotificationStore((s) => s.markRead)
  const markAllRead = useNotificationStore((s) => s.markAllRead)
  const isUnread = useNotificationStore((s) => s.isUnread)
  const unreadCount = useNotificationStore((s) => s.unreadCount())

  const displayName =
    (user as { displayName?: string; fullName?: string })?.displayName ||
    (user as { fullName?: string })?.fullName ||
    user?.userName ||
    'A'
  const badge = badgeLabel(unreadCount)
  const role = String((user as { role?: string } | null)?.role ?? '')

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!user) return
    const userId = user._id || user.userName
    fetchNotifications({ role, userId })
    const timer = setInterval(() => fetchNotifications({ role, userId }), 45000)
    return () => clearInterval(timer)
  }, [user, role, fetchNotifications])

  const updateNotifCoords = () => {
    const el = notifBtnRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setNotifCoords({ top: rect.bottom + 8, right: window.innerWidth - rect.right })
  }

  const updateProfileCoords = () => {
    const el = profileBtnRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setProfileCoords({ top: rect.bottom + 8, right: window.innerWidth - rect.right })
  }

  useLayoutEffect(() => {
    if (!notifOpen) return
    updateNotifCoords()
    const onMove = () => updateNotifCoords()
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [notifOpen])

  useLayoutEffect(() => {
    if (!profileOpen) return
    updateProfileCoords()
    const onMove = () => updateProfileCoords()
    window.addEventListener('resize', onMove)
    window.addEventListener('scroll', onMove, true)
    return () => {
      window.removeEventListener('resize', onMove)
      window.removeEventListener('scroll', onMove, true)
    }
  }, [profileOpen])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        notifOpen &&
        !notifBtnRef.current?.contains(target) &&
        !notifPanelRef.current?.contains(target)
      ) {
        setNotifOpen(false)
      }
      if (
        profileOpen &&
        !profileBtnRef.current?.contains(target) &&
        !profilePanelRef.current?.contains(target)
      ) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [notifOpen, profileOpen])

  const handleLogout = () => {
    logout()
    router.push('/auth/sign-in')
    router.refresh()
  }

  const openNotification = (id: string, href: string) => {
    markRead(id)
    setNotifOpen(false)
    router.push(href)
  }

  return (
    <header
      className="sy-shell-in relative z-50 flex h-16 shrink-0 items-center justify-between border-b bg-[color:var(--surface)] px-8"
      style={{ borderColor: 'var(--sy-border)' }}
    >
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <button
          type="button"
          onClick={toggleSidebar}
          className="mr-1 flex h-10 w-10 items-center justify-center rounded-[14px] hover:bg-[color:var(--surface-muted)] lg:hidden"
          style={{ color: 'var(--text-3)' }}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          <Menu className="h-5 w-5" variant="Linear" />
        </button>
        <span className="hidden text-[color:var(--text-3)] sm:inline">ShifoYo&apos;l</span>
        <span className="hidden text-[color:var(--text-3)] sm:inline">/</span>
        <div className="flex min-w-0 items-center gap-1.5 font-semibold text-[color:var(--text-1)]">
          <LayoutDashboard className="h-4 w-4 shrink-0" size={16} color="var(--brand-600)" variant="Bulk" />
          <span className="truncate">{meta.title || "Boshqaruv paneli"}</span>
        </div>
        {meta.subtitle ? (
          <span className="ml-2 hidden truncate text-[13px] text-[color:var(--text-3)] lg:inline">
            {meta.subtitle}
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <div id="topbar-actions" className="hidden items-center gap-2 md:flex" />

        {/* Language switch O'ZB / RUS */}
        <div
          className="hidden items-center rounded-full bg-[color:var(--surface-muted)] p-1 sm:flex"
          role="group"
          aria-label="Language"
        >
          {(['uz', 'ru'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={cn(
                'h-8 rounded-full px-3 text-[11px] font-bold tracking-wide transition',
                language === lang
                  ? 'bg-[color:var(--surface)] text-[color:var(--brand-700)] shadow-[var(--shadow-card)]'
                  : 'text-[color:var(--text-3)]'
              )}
            >
              {lang === 'uz' ? "O'ZB" : 'RUS'}
            </button>
          ))}
        </div>

        <div className="relative">
          <button
            ref={notifBtnRef}
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v)
              setProfileOpen(false)
              if (!notifOpen) fetchNotifications({ role, userId: user?._id || user?.userName })
            }}
            className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-[color:var(--surface-muted)]"
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell className="h-5 w-5" size={20} color="var(--text-2)" variant="Linear" />
            {badge ? (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />
            ) : null}
          </button>

          {mounted &&
            notifOpen &&
            notifCoords &&
            createPortal(
              <div
                ref={notifPanelRef}
                className="fixed z-[1500] w-[380px] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl"
                style={{ top: notifCoords.top, right: notifCoords.right }}
              >
                <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">Bildirishnomalar</p>
                    <p className="text-[11px] text-zinc-400">
                      {unreadCount > 0
                        ? `${badge} yangi`
                        : loading
                          ? 'Yuklanmoqda…'
                          : 'Yangi yo‘q'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={unreadCount === 0}
                    onClick={() => markAllRead()}
                    className="rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-transparent"
                  >
                    Barchasini o‘qilgan
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {items.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
                        <Bell className="h-5 w-5" size={20} variant="Linear" />
                      </div>
                      <p className="text-sm font-medium text-zinc-900">Bildirishnoma yo‘q</p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Yangi bronlar va uyga chaqirishlar shu yerda chiqadi
                      </p>
                    </div>
                  ) : (
                    items.map((item) => {
                      const unread = isUnread(item)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openNotification(item.id, item.href)}
                          className={cn(
                            'flex w-full border-b border-zinc-50 px-4 py-3 text-left transition-colors last:border-0 hover:bg-zinc-50',
                            unread && 'bg-blue-50/50'
                          )}
                        >
                          <span
                            className={cn(
                              'mt-1.5 mr-2 h-1.5 w-1.5 shrink-0 rounded-full',
                              unread ? 'bg-blue-700' : 'bg-transparent'
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className={cn(
                                  'text-sm text-zinc-900',
                                  unread ? 'font-semibold' : 'font-medium'
                                )}
                              >
                                {item.title}
                              </p>
                              <span className="shrink-0 text-[10px] text-zinc-400">
                                {formatNotificationTime(item.createdAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                              {item.body}
                            </p>
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>,
              document.body
            )}
        </div>

        <div className="relative">
          <button
            ref={profileBtnRef}
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v)
              setNotifOpen(false)
            }}
            className="flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1 hover:bg-zinc-100"
            aria-expanded={profileOpen}
            aria-label="Profile menu"
          >
            <UserAvatar
              src={(user as { avatarUrl?: string | null } | null)?.avatarUrl}
              name={displayName}
              className="h-7 w-7 text-xs"
            />
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
          </button>

          {mounted &&
            profileOpen &&
            profileCoords &&
            createPortal(
              <div
                ref={profilePanelRef}
                className="fixed z-[1500] w-56 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-xl"
                style={{ top: profileCoords.top, right: profileCoords.right }}
              >
                <div className="border-b border-zinc-100 px-3 py-2.5">
                  <p className="truncate text-sm font-medium text-zinc-900">{displayName}</p>
                  <p className="truncate text-xs text-zinc-500">{user?.userName ?? ''}</p>
                </div>
                <Link
                  href="/dashboard/clinic?tab=info"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
                >
                  <Building2 className="h-4 w-4 text-zinc-400" size={16} variant="Linear" />
                  Mening klinikam
                </Link>
                <Link
                  href="/dashboard/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
                >
                  <Settings className="h-4 w-4 text-zinc-400" size={16} variant="Linear" />
                  {t.dashboard.settingsTitle}
                </Link>
                <Link
                  href="/dashboard/support"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
                >
                  <MessageQuestion className="h-4 w-4 text-zinc-400" size={16} variant="Linear" />
                  Yordam / Support
                </Link>
                <div className="my-1 border-t border-zinc-100" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" size={16} variant="Linear" />
                  {t.common.logout}
                </button>
              </div>,
              document.body
            )}
        </div>
      </div>
    </header>
  )
}
