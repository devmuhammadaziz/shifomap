'use client'

import { useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import Link from 'next/link'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Calendar, Clock, House, MessageSquare, Users } from '@/components/icons'
import { cn } from '@/lib/utils'

type Booking = {
  _id: string
  serviceTitle?: string
  scheduledDate: string
  scheduledTime: string
  scheduledAt?: string | null
  status: string
  patientName?: string | null
  userId?: string
}

type Visit = { _id: string; status: string; patientName?: string }
type Chat = { unread?: number }

const STATUS: Record<string, { uz: string; ru: string; cls: string }> = {
  pending: { uz: 'Kutilmoqda', ru: 'Ожидает', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { uz: 'Tasdiqlangan', ru: 'Подтверждён', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  patient_arrived: { uz: 'Keldi', ru: 'Пришёл', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
  in_progress: { uz: 'Jarayonda', ru: 'Идёт', cls: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  completed: { uz: 'Yakunlangan', ru: 'Завершён', cls: 'bg-green-50 text-green-700 border-green-200' },
  cancelled: { uz: 'Bekor', ru: 'Отменён', cls: 'bg-red-50 text-red-700 border-red-200' },
}

function isToday(b: Booking) {
  const d = b.scheduledAt ? new Date(b.scheduledAt) : new Date(`${b.scheduledDate}T${b.scheduledTime || '00:00'}:00`)
  const n = new Date()
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate()
}

export function DoctorHome() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const user = useAuthStore((s) => s.user)
  const name =
    (user as { fullName?: string; displayName?: string })?.fullName ||
    (user as { displayName?: string })?.displayName ||
    user?.userName ||
    ''
  const clinic = (user as { clinicDisplayName?: string; clinicName?: string })?.clinicDisplayName ||
    (user as { clinicName?: string })?.clinicName ||
    ''

  const [bookings, setBookings] = useState<Booking[]>([])
  const [visits, setVisits] = useState<Visit[]>([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    const headers = { Authorization: `Bearer ${token}` }
    const api = getApiUrl()
    let cancelled = false
    ;(async () => {
      try {
        const [bRes, vRes, cRes] = await Promise.all([
          fetch(`${api}/v1/bookings-manage/doctor`, { headers }),
          fetch(`${api}/v1/home-visits-manage/doctor`, { headers }),
          fetch(`${api}/v1/chat/doctor/conversations`, { headers }),
        ])
        const [bJson, vJson, cJson] = await Promise.all([
          bRes.json().catch(() => null),
          vRes.json().catch(() => null),
          cRes.json().catch(() => null),
        ])
        if (cancelled) return
        setBookings(bRes.ok && bJson?.success ? bJson.data ?? [] : [])
        setVisits(vRes.ok && vJson?.success ? vJson.data ?? [] : [])
        const chats: Chat[] = cRes.ok && cJson?.success ? cJson.data ?? [] : []
        setUnread(chats.reduce((a, c) => a + (c.unread ?? 0), 0))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const today = useMemo(
    () =>
      bookings
        .filter((b) => isToday(b) && b.status !== 'cancelled')
        .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || '')),
    [bookings]
  )
  const pending = bookings.filter((b) => b.status === 'pending').length
  const homePending = visits.filter((v) => v.status === 'pending').length
  const patients = new Set(bookings.map((b) => b.userId).filter(Boolean)).size

  const kpis = [
    { label: uz ? 'Bugungi qabullar' : 'Приёмы сегодня', hint: uz ? 'Navbat' : 'Очередь', value: today.length, icon: Calendar, tone: 'bg-blue-100 text-blue-700', href: '/dashboard/my-appointments' },
    { label: uz ? 'Tasdiq kutilmoqda' : 'Ждут подтверждения', hint: uz ? 'Javob bering' : 'Нужен ответ', value: pending, icon: Clock, tone: 'bg-amber-100 text-amber-700', href: '/dashboard/my-appointments' },
    { label: uz ? 'Uyga chaqirish' : 'Вызов на дом', hint: uz ? 'Ochiq' : 'Открытые', value: homePending, icon: House, tone: 'bg-slate-100 text-slate-700', href: '/dashboard/invitations' },
    { label: uz ? "O'qilmagan xabar" : 'Непрочитанные', hint: uz ? 'Chat' : 'Чат', value: unread, icon: MessageSquare, tone: 'bg-blue-100 text-blue-700', href: '/dashboard/messages' },
  ]

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={uz ? `Salom, ${name.split(' ')[0] || ''}` : `Здравствуйте, ${name.split(' ')[0] || ''}`}
        subtitle={clinic || (uz ? 'Bugungi ish' : 'Работа на сегодня')}
      />

      <Reveal variant="soft">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {kpis.map((k) => (
            <Link key={k.label} href={k.href}>
              <Card className="rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
                <CardContent className="p-4">
                  <div className={cn('inline-flex rounded-lg p-2', k.tone)}>
                    <k.icon className="h-5 w-5" size={20} variant="Bold" />
                  </div>
                  <p className="mt-3 text-2xl font-bold text-slate-900">{loading ? '—' : k.value}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{k.label}</p>
                  <p className="mt-1 text-xs font-medium text-slate-400">{k.hint}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </Reveal>

      <Reveal delay={70}>
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900">
            {uz ? 'Bugungi navbat' : 'Очередь на сегодня'}{' '}
            <span className="font-normal text-slate-500">{today.length}</span>
          </p>
          <Link href="/dashboard/my-appointments" className="text-xs font-medium text-blue-700 hover:underline">
            {uz ? 'Barcha qabullar' : 'Все приёмы'}
          </Link>
        </div>

        {loading ? (
          <div className="mt-3 space-y-3">
            <div className="sy-skeleton h-16 rounded-xl" />
            <div className="sy-skeleton h-16 rounded-xl" />
          </div>
        ) : today.length === 0 ? (
          <Card className="mt-3 rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="px-4 py-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                {uz ? 'Bugun qabul yo‘q' : 'Сегодня приёмов нет'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {uz ? `${patients} bemor sizning tarixingizda` : `${patients} пациентов в истории`}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="mt-3 space-y-2">
            {today.map((b) => {
              const st = STATUS[b.status]
              return (
                <Link key={b._id} href={`/dashboard/my-appointments/${b._id}`}>
                  <Card className="rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex h-10 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-blue-50">
                        <span className="text-sm font-bold text-blue-700">{b.scheduledTime}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {b.patientName || (uz ? 'Bemor' : 'Пациент')}
                        </p>
                        <p className="truncate text-xs text-slate-500">{b.serviceTitle || '—'}</p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          st?.cls ?? 'border-slate-200 bg-slate-50 text-slate-600'
                        )}
                      >
                        {st ? (uz ? st.uz : st.ru) : b.status}
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </Reveal>

      <Reveal delay={120}>
        <Link
          href="/dashboard/my-clients"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:shadow-md"
        >
          <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
            <Users className="h-5 w-5" size={20} variant="Bold" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">{uz ? 'Bemorlar' : 'Пациенты'}</p>
            <p className="text-xs text-slate-500">
              {uz ? `${patients} ta noyob bemor` : `${patients} уникальных пациентов`}
            </p>
          </div>
        </Link>
      </Reveal>
    </div>
  )
}
