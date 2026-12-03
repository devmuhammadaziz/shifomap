'use client'

import { create } from 'zustand'
import Cookies from 'js-cookie'
import { getApiUrl } from '@/lib/api'

export type ClinicNotification = {
  id: string
  title: string
  body: string
  href: string
  createdAt: string
  type: 'booking_new' | 'booking_cancel' | 'home_visit' | 'booking_other'
}

type PersistedState = {
  readIds: string[]
  markedAllAt: string | null
}

type NotificationState = {
  items: ClinicNotification[]
  loading: boolean
  lastFetchedAt: number | null
  readIds: Set<string>
  markedAllAt: string | null
  userKey: string | null
  fetchNotifications: (opts?: { role?: string; userId?: string }) => Promise<void>
  markRead: (id: string) => void
  markAllRead: () => void
  isUnread: (item: ClinicNotification) => boolean
  unreadCount: () => number
}

function storageKey(userKey: string) {
  return `shifoyol_clinic_notif_v1_${userKey}`
}

function loadPersisted(userKey: string): PersistedState {
  if (typeof window === 'undefined') return { readIds: [], markedAllAt: null }
  try {
    const raw = localStorage.getItem(storageKey(userKey))
    if (!raw) return { readIds: [], markedAllAt: null }
    const parsed = JSON.parse(raw) as PersistedState
    return {
      readIds: Array.isArray(parsed.readIds) ? parsed.readIds : [],
      markedAllAt: typeof parsed.markedAllAt === 'string' ? parsed.markedAllAt : null,
    }
  } catch {
    return { readIds: [], markedAllAt: null }
  }
}

function savePersisted(userKey: string, state: PersistedState) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(storageKey(userKey), JSON.stringify(state))
  } catch {
    /* ignore quota */
  }
}

function relativeTime(iso: string) {
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Date.now() - t
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'hozir'
  if (mins < 60) return `${mins} daqiqa oldin`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} soat oldin`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'kecha'
  if (days < 7) return `${days} kun oldin`
  return new Date(iso).toLocaleDateString('uz-UZ')
}

export function formatNotificationTime(iso: string) {
  return relativeTime(iso)
}

function resolveUserKey(userId?: string) {
  if (userId) return userId
  return Cookies.get('clinic_auth_token')?.slice(-16) || 'anon'
}

function mapBookings(list: any[]): ClinicNotification[] {
  const out: ClinicNotification[] = []
  for (const b of list) {
    const id = String(b._id || '')
    if (!id) continue
    const createdAt =
      (typeof b.createdAt === 'string' && b.createdAt) ||
      (typeof b.scheduledAt === 'string' && b.scheduledAt) ||
      new Date().toISOString()
    const doctor = b.doctorName || 'shifokor'
    const service = b.serviceTitle || 'xizmat'
    const patient = b.patientName || 'Bemor'
    const time = b.scheduledTime || ''
    const date = b.scheduledDate || ''

    if (b.status === 'pending') {
      out.push({
        id: `booking-pending-${id}`,
        title: 'Yangi bron',
        body: `${patient} · ${service} · ${date} ${time}`.trim(),
        href: `/dashboard/bookings/${id}`,
        createdAt,
        type: 'booking_new',
      })
    } else if (b.status === 'cancelled') {
      out.push({
        id: `booking-cancel-${id}`,
        title: 'Bron bekor qilindi',
        body: `${patient || doctor} · ${service} · ${date} ${time}`.trim(),
        href: `/dashboard/bookings/${id}`,
        createdAt: b.cancel?.cancelledAt || createdAt,
        type: 'booking_cancel',
      })
    } else if (b.status === 'confirmed') {
      out.push({
        id: `booking-confirmed-${id}`,
        title: 'Bron tasdiqlandi',
        body: `${doctor} · ${service} · ${date} ${time}`.trim(),
        href: `/dashboard/bookings/${id}`,
        createdAt,
        type: 'booking_other',
      })
    }
  }
  return out
}

function mapHomeVisits(list: any[]): ClinicNotification[] {
  const out: ClinicNotification[] = []
  for (const v of list) {
    const id = String(v._id || '')
    if (!id) continue
    if (v.status !== 'pending' && v.status !== 'confirmed') continue
    const createdAt =
      (typeof v.createdAt === 'string' && v.createdAt) || new Date().toISOString()
    const name = v.patientName || 'Bemor'
    out.push({
      id: `home-${v.status}-${id}`,
      title: v.status === 'pending' ? 'Uyga chaqirish' : 'Uyga chaqirish tasdiqlandi',
      body:
        v.status === 'pending'
          ? `${name} uyga shifokor chaqirdi — tasdiqlash kerak`
          : `${name} · ${v.doctorName || 'shifokor'}`,
      href: '/dashboard/invitations',
      createdAt,
      type: 'home_visit',
    })
  }
  return out
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  items: [],
  loading: false,
  lastFetchedAt: null,
  readIds: new Set(),
  markedAllAt: null,
  userKey: null,

  isUnread: (item) => {
    const { readIds, markedAllAt } = get()
    if (readIds.has(item.id)) return false
    if (markedAllAt) {
      const marked = new Date(markedAllAt).getTime()
      const created = new Date(item.createdAt).getTime()
      if (!Number.isNaN(marked) && !Number.isNaN(created) && created <= marked) return false
    }
    return true
  },

  unreadCount: () => {
    const { items, isUnread } = get()
    return items.filter((i) => isUnread(i)).length
  },

  markRead: (id) => {
    const userKey = get().userKey || resolveUserKey()
    const next = new Set(get().readIds)
    next.add(id)
    set({ readIds: next, userKey })
    savePersisted(userKey, {
      readIds: Array.from(next),
      markedAllAt: get().markedAllAt,
    })
  },

  markAllRead: () => {
    const userKey = get().userKey || resolveUserKey()
    const markedAllAt = new Date().toISOString()
    const next = new Set(get().readIds)
    for (const item of get().items) next.add(item.id)
    set({ readIds: next, markedAllAt, userKey })
    savePersisted(userKey, {
      readIds: Array.from(next),
      markedAllAt,
    })
  },

  fetchNotifications: async (opts) => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return

    const userKey = resolveUserKey(opts?.userId)
    const persisted = loadPersisted(userKey)
    set({
      userKey,
      readIds: new Set(persisted.readIds),
      markedAllAt: persisted.markedAllAt,
      loading: true,
    })

    const apiUrl = getApiUrl()
    const role = opts?.role || ''
    const isDoctor = role === 'doctor'
    const headers = { Authorization: `Bearer ${token}` }

    try {
      const bookingUrl = isDoctor
        ? `${apiUrl}/v1/bookings-manage/doctor`
        : `${apiUrl}/v1/bookings-manage/clinic`
      const visitUrl = isDoctor
        ? `${apiUrl}/v1/home-visits-manage/doctor`
        : `${apiUrl}/v1/home-visits-manage/clinic`

      const [bookingsRes, visitsRes] = await Promise.all([
        fetch(bookingUrl, { headers }).catch(() => null),
        fetch(visitUrl, { headers }).catch(() => null),
      ])

      let bookings: any[] = []
      let visits: any[] = []

      if (bookingsRes) {
        const json = await bookingsRes.json().catch(() => null)
        if (bookingsRes.ok && json?.success && Array.isArray(json.data)) bookings = json.data
      }
      if (visitsRes) {
        const json = await visitsRes.json().catch(() => null)
        if (visitsRes.ok && json?.success && Array.isArray(json.data)) visits = json.data
      }

      const cutoff = Date.now() - 14 * 24 * 60 * 60 * 1000
      const merged = [...mapBookings(bookings), ...mapHomeVisits(visits)]
        .filter((n) => {
          const t = new Date(n.createdAt).getTime()
          return Number.isNaN(t) || t >= cutoff
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 30)

      set({ items: merged, loading: false, lastFetchedAt: Date.now() })
    } catch {
      set({ loading: false })
    }
  },
}))
