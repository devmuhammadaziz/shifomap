'use client'

import { useEffect, useRef, useState } from 'react'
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
  const { t } = useLanguage()
  const { user, logout } = useAuthStore()
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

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
  const initial = displayName.charAt(0).toUpperCase()
  const badge = badgeLabel(unreadCount)
  const role = String((user as { role?: string } | null)?.role ?? '')

  useEffect(() => {
    if (!user) return
    const userId = user._id || user.userName
    fetchNotifications({ role, userId })
    const timer = setInterval(() => fetchNotifications({ role, userId }), 45000)
    return () => clearInterval(timer)
  }, [user, role, fetchNotifications])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false)
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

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
    <header className="sy-shell-in flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <button
          type="button"
          onClick={toggleSidebar}
          className="mr-1 flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 lg:hidden"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
        >
          <Menu className="h-5 w-5" variant="Linear" />
        </button>
        <span className="hidden text-zinc-400 sm:inline">ShifoYo&apos;l</span>
        <span className="hidden text-zinc-300 sm:inline">/</span>
        <div className="flex min-w-0 items-center gap-1.5 font-medium text-zinc-900">
          <LayoutDashboard className="h-4 w-4 shrink-0" size={16} variant="Linear" />
          <span className="truncate">{meta.title || "Boshqaruv paneli"}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div id="topbar-actions" className="hidden items-center gap-2 md:flex" />

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v)
              setProfileOpen(false)
              if (!notifOpen) fetchNotifications({ role, userId: user?._id || user?.userName })
            }}
            className="relative flex h-8 w-8 items-center justify-center rounded-full hover:bg-zinc-100"
            aria-label="Notifications"
            aria-expanded={notifOpen}
          >
            <Bell className="h-4 w-4 text-zinc-500" size={16} variant="Linear" />
            {badge ? (
              <span className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
                {badge}
              </span>
            ) : null}
          </button>

          {notifOpen ? (
            <div className="absolute right-0 z-50 mt-2 w-[380px] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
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
            </div>
          ) : null}
        </div>

        {/* Profile */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v)
              setNotifOpen(false)
            }}
            className="flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1 hover:bg-zinc-100"
            aria-expanded={profileOpen}
            aria-label="Profile menu"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100">
              <span className="text-xs font-semibold text-blue-700">{initial}</span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
          </button>

          {profileOpen ? (
            <div className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg">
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
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}
