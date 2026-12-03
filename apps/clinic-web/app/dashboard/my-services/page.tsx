'use client'

import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Briefcase, Clock } from '@/components/icons'

type Price = { amount?: number; minAmount?: number; maxAmount?: number; currency?: string }
type Service = {
  _id: string
  title: string
  description?: string
  durationMin?: number
  price?: Price
}

function money(n: number) {
  return Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')
}

function priceText(p?: Price) {
  if (!p) return '—'
  const c = p.currency || 'UZS'
  if (p.amount != null) return `${money(p.amount)} ${c}`
  if (p.minAmount != null && p.maxAmount != null) return `${money(p.minAmount)} – ${money(p.maxAmount)} ${c}`
  if (p.minAmount != null) return `${money(p.minAmount)}+ ${c}`
  return c
}

export default function MyServicesPage() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const user = useAuthStore((s) => s.user)
  const isDoctor = (user as { role?: string })?.role === 'doctor'
  const [loading, setLoading] = useState(true)
  const [services, setServices] = useState<Service[]>([])
  const [specialty, setSpecialty] = useState('')

  useEffect(() => {
    const token = Cookies.get('clinic_auth_token')
    if (!token || !isDoctor) {
      setLoading(false)
      return
    }
    fetch(`${getApiUrl()}/v1/clinics/doctors/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success) {
          setServices(json.data?.services ?? [])
          setSpecialty(json.data?.doctor?.specialty ?? '')
        }
      })
      .finally(() => setLoading(false))
  }, [isDoctor])

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={uz ? 'Xizmatlarim' : 'Мои услуги'}
        subtitle={specialty || (uz ? 'Siz qabul qiladigan xizmatlar' : 'Услуги, которые вы оказываете')}
      />

      <Reveal variant="soft">
        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="sy-skeleton h-32 rounded-xl" />
            <div className="sy-skeleton h-32 rounded-xl" />
            <div className="sy-skeleton h-32 rounded-xl" />
          </div>
        ) : services.length === 0 ? (
          <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center px-4 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                <Briefcase className="h-6 w-6 text-blue-700" size={24} variant="Bold" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {uz ? 'Xizmat biriktirilmagan' : 'Услуги не назначены'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                {uz
                  ? 'Klinika admini sizni xizmatga qo‘shganda shu yerda chiqadi'
                  : 'Появятся, когда администратор назначит вам услуги'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((s) => (
              <Card key={s._id} className="rounded-xl border border-slate-200 bg-white shadow-sm">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
                      <Briefcase className="h-4 w-4" size={16} variant="Bold" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{s.title}</p>
                      {s.description ? (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{s.description}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" size={14} variant="Linear" />
                      {s.durationMin ? `${s.durationMin} ${uz ? 'daq' : 'мин'}` : '—'}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">{priceText(s.price)}</span>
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
