'use client'

import { useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Phone, Users } from '@/components/icons'

type Booking = {
  userId?: string
  patientName?: string | null
  patientPhone?: string | null
  scheduledAt?: string | null
  scheduledDate: string
  serviceTitle?: string
  status: string
}

type Patient = {
  id: string
  name: string
  phone: string | null
  visits: number
  last: string
  lastService: string
}

export default function MyClientsPage() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const user = useAuthStore((s) => s.user)
  const isDoctor = (user as { role?: string })?.role === 'doctor'
  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Booking[]>([])
  const [q, setQ] = useState('')

  useEffect(() => {
    const token = Cookies.get('clinic_auth_token')
    if (!token || !isDoctor) {
      setLoading(false)
      return
    }
    fetch(`${getApiUrl()}/v1/bookings-manage/doctor`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => setRows(json?.success ? json.data ?? [] : []))
      .finally(() => setLoading(false))
  }, [isDoctor])

  const patients = useMemo(() => {
    const map = new Map<string, Patient>()
    for (const b of rows) {
      const id = b.userId || b.patientPhone || b.patientName || ''
      if (!id) continue
      const when = b.scheduledAt || b.scheduledDate
      const prev = map.get(id)
      if (!prev) {
        map.set(id, {
          id,
          name: b.patientName || (uz ? 'Bemor' : 'Пациент'),
          phone: b.patientPhone ?? null,
          visits: 1,
          last: when,
          lastService: b.serviceTitle || '—',
        })
      } else {
        prev.visits += 1
        if (when > prev.last) {
          prev.last = when
          prev.lastService = b.serviceTitle || prev.lastService
        }
        if (!prev.phone && b.patientPhone) prev.phone = b.patientPhone
        if (b.patientName) prev.name = b.patientName
      }
    }
    return [...map.values()].sort((a, b) => b.last.localeCompare(a.last))
  }, [rows, uz])

  const filtered = patients.filter((p) => {
    const s = q.trim().toLowerCase()
    if (!s) return true
    return p.name.toLowerCase().includes(s) || (p.phone || '').includes(s)
  })

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={uz ? 'Bemorlar' : 'Пациенты'}
        subtitle={uz ? 'Siz qabul qilgan bemorlar' : 'Пациенты, которых вы принимали'}
      />

      <Reveal variant="soft">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900">
            {filtered.length}{' '}
            <span className="font-normal text-slate-500">{uz ? 'bemor' : 'пациентов'}</span>
          </p>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={uz ? 'Ism yoki telefon' : 'Имя или телефон'}
            className="h-9 w-56 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-700"
          />
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="sy-skeleton h-28 rounded-xl" />
            <div className="sy-skeleton h-28 rounded-xl" />
            <div className="sy-skeleton h-28 rounded-xl" />
          </div>
        ) : filtered.length === 0 ? (
          <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center px-4 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
                <Users className="h-6 w-6 text-slate-400" size={24} variant="Linear" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {uz ? 'Hali bemor yo‘q' : 'Пациентов пока нет'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((p) => (
              <Card key={p.id} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                      {p.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                      {p.phone ? (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500">
                          <Phone className="h-3 w-3" size={12} variant="Linear" />
                          {p.phone}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        {uz ? 'Qabullar' : 'Приёмы'}
                      </p>
                      <p className="text-sm font-semibold text-slate-900">{p.visits}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        {uz ? 'Oxirgi' : 'Последний'}
                      </p>
                      <p className="truncate text-xs font-medium text-slate-800">{p.lastService}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  )
}
