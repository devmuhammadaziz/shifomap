'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useLanguage } from '@/contexts/language-context'
import { useCallback, useEffect, useMemo, useState } from 'react'
import BranchesPage from '../branches/page'
import ServicesPage from '../services/page'
import { ClinicInfoTab } from './clinic-info-tab'
import { PlanInfoTab } from './plan-info-tab'
import { useShell } from '@/components/shell-context'
import { Reveal } from '@/components/motion/page-motion'
import { cn } from '@/lib/utils'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'

const SECTIONS = ['branches', 'services', 'info', 'plan'] as const
type SectionId = (typeof SECTIONS)[number]

function isValidSection(tab: string | null): tab is SectionId {
  return tab === 'branches' || tab === 'services' || tab === 'info' || tab === 'plan'
}

type ClinicSummary = {
  clinicDisplayName: string
  branding?: { logoUrl: string | null; coverUrl: string | null }
  plan?: { type: string; billingMode?: string }
  description?: { short: string | null }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export default function ClinicPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { t } = useLanguage()
  const { setMeta } = useShell()
  const [clinic, setClinic] = useState<ClinicSummary | null>(null)

  const active = useMemo(() => {
    const tab = searchParams.get('tab')
    if (tab === 'categories') return 'services' as SectionId
    return isValidSection(tab) ? tab : 'branches'
  }, [searchParams])

  const go = useCallback(
    (id: SectionId) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', id)
      router.push(`/dashboard/clinic?${params.toString()}`)
    },
    [router, searchParams]
  )

  const labels: Record<SectionId, string> = useMemo(
    () => ({
      branches: t.sidebar.branches,
      services: t.sidebar.services,
      info: t.sidebar.clinicInformations,
      plan: t.sidebar.planInformation,
    }),
    [t.sidebar]
  )

  const subtitles: Record<SectionId, string> = useMemo(
    () => ({
      branches: t.branches.subtitle,
      services: t.services.subtitle,
      info: t.clinicInfo.subtitle,
      plan: t.clinicPlan.subtitle,
    }),
    [t]
  )

  useEffect(() => {
    setMeta({ title: t.sidebar.clinic, subtitle: '' })
  }, [setMeta, t.sidebar.clinic])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
          headers: getAuthHeaders(),
        })
        const json = await res.json()
        if (!cancelled && json?.success && json.data) setClinic(json.data)
      } catch {
        /* ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const planLabel =
    clinic?.plan?.billingMode === 'trial' || clinic?.plan?.type === 'starter'
      ? 'Trial'
      : '350k / oy'

  return (
    <div className="w-full space-y-6">
      <Reveal variant="hero">
        <header className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white">
              {clinic?.branding?.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={clinic.branding.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-sm font-semibold text-zinc-400">
                  {(clinic?.clinicDisplayName ?? 'K').charAt(0)}
                </span>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                  {clinic?.clinicDisplayName ?? t.sidebar.clinic}
                </h1>
                <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600">
                  {planLabel}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-zinc-500">
                {clinic?.description?.short || subtitles[active]}
              </p>
            </div>
          </div>
        </header>
      </Reveal>

      <Reveal delay={60} variant="soft">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-zinc-200">
          {SECTIONS.map((id) => {
            const isActive = active === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => go(id)}
                className={cn(
                  '-mb-px border-b-2 px-3 pb-2.5 pt-1 text-sm transition-colors',
                  isActive
                    ? 'border-zinc-900 font-medium text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-800'
                )}
              >
                {labels[id]}
              </button>
            )
          })}
        </div>
      </Reveal>

      <Reveal delay={120} key={active}>
        <div>
          <div className="mb-5">
            <h2 className="text-base font-semibold text-zinc-900">{labels[active]}</h2>
            <p className="mt-0.5 text-sm text-zinc-500">{subtitles[active]}</p>
          </div>

          {active === 'branches' && <BranchesPage embedded />}
          {active === 'services' && <ServicesPage embedded />}
          {active === 'info' && <ClinicInfoTab />}
          {active === 'plan' && <PlanInfoTab />}
        </div>
      </Reveal>
    </div>
  )
}
