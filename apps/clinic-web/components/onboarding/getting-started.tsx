'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Cookies from 'js-cookie'
import { Briefcase, Building2, Check, ChevronDown, MapPin, Send, Users } from '@/components/icons'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { cn } from '@/lib/utils'

type ClinicSetup = {
  phone: string
  short: string
  logo: string
  branches: number
  doctors: number
  services: number
  telegram: boolean
}

export function GettingStarted() {
  const { t } = useLanguage()
  const o = t.onboarding
  const [setup, setSetup] = useState<ClinicSetup | null>(null)
  const [open, setOpen] = useState(true)

  const load = useCallback(async () => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    const headers = { Authorization: `Bearer ${token}` }
    try {
      const [clinicRes, telegramRes] = await Promise.all([
        fetch(`${getApiUrl()}/v1/clinics/my-clinic`, { headers }),
        fetch(`${getApiUrl()}/v1/clinics/my-clinic/telegram`, { headers }),
      ])
      const clinicJson = await clinicRes.json().catch(() => null)
      const telegramJson = await telegramRes.json().catch(() => null)
      if (!clinicRes.ok || !clinicJson?.success || !clinicJson.data) return
      const clinic = clinicJson.data
      setSetup({
        phone: String(clinic.contacts?.phone ?? '').trim(),
        short: String(clinic.description?.short ?? '').trim(),
        logo: String(clinic.branding?.logoUrl ?? '').trim(),
        branches: Array.isArray(clinic.branches) ? clinic.branches.length : 0,
        doctors: Array.isArray(clinic.doctors) ? clinic.doctors.length : 0,
        services: Array.isArray(clinic.services) ? clinic.services.length : 0,
        telegram: Boolean(telegramRes.ok && telegramJson?.success && telegramJson.data?.linked),
      })
    } catch {
      /* leave the checklist hidden if the clinic cannot be read */
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (!setup) return null

  const steps = [
    {
      key: 'info',
      icon: Building2,
      title: o.start1Title,
      body: o.start1Body,
      cta: o.start1Cta,
      href: '/dashboard/clinic?tab=info',
      done: Boolean(setup.phone && setup.short && setup.logo),
    },
    {
      key: 'branch',
      icon: MapPin,
      title: o.start2Title,
      body: o.start2Body,
      cta: o.start2Cta,
      href: '/dashboard/clinic?tab=branches',
      done: setup.branches > 0,
    },
    {
      key: 'doctor',
      icon: Users,
      title: o.start3Title,
      body: o.start3Body,
      cta: o.start3Cta,
      href: '/dashboard/accounts?tab=doctors',
      done: setup.doctors > 0,
    },
    {
      key: 'service',
      icon: Briefcase,
      title: o.start4Title,
      body: o.start4Body,
      cta: o.start4Cta,
      href: '/dashboard/clinic?tab=services',
      done: setup.services > 0,
    },
    {
      key: 'telegram',
      icon: Send,
      title: o.start5Title,
      body: o.start5Body,
      cta: o.start5Cta,
      href: '/dashboard/settings',
      done: setup.telegram,
    },
  ]

  const doneCount = steps.filter((step) => step.done).length
  if (doneCount === steps.length) return null
  const left = steps.length - doneCount

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-4 px-4 py-3.5 text-left"
      >
        <span className="text-sm font-semibold text-slate-900">{o.startTitle}</span>
        <span className="ml-auto text-xs text-slate-500">{o.startLeft.replace('{{n}}', String(left))}</span>
        <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} size={16} />
      </button>
      <div className="mx-4 h-1 overflow-hidden rounded-full bg-slate-100">
        <div className="h-1 rounded-full bg-blue-700" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      {open ? (
        <ul className="divide-y divide-slate-100 px-2 py-1">
          {steps.map((step) => (
            <li key={step.key} className="flex items-center gap-3 px-2 py-3">
              <div
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                  step.done ? 'bg-green-100 text-green-600' : 'bg-slate-100 text-slate-500'
                )}
              >
                {step.done ? <Check className="h-4 w-4" size={16} variant="Bold" /> : <step.icon className="h-4 w-4" size={16} />}
              </div>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-medium', step.done ? 'text-slate-400 line-through' : 'text-slate-900')}>
                  {step.title}
                </p>
                <p className="text-xs leading-relaxed text-slate-500">{step.body}</p>
              </div>
              {step.done ? (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-green-600 text-white">
                  <Check className="h-3.5 w-3.5" size={14} variant="Bold" />
                </span>
              ) : (
                <Link
                  href={step.href}
                  className="inline-flex h-8 shrink-0 items-center rounded-lg bg-blue-700 px-3 text-xs font-medium text-white hover:bg-blue-800"
                >
                  {step.cta}
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="h-3" />
      )}
    </section>
  )
}
