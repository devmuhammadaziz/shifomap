'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Briefcase, Calendar, CreditCard, MapPin, MessageCircle, Users } from '@/components/icons'
import { cn } from '@/lib/utils'

const TELEGRAM_USERNAME = 'shifoyol_admin'
const PRICE_LABEL = '350 000 UZS'

interface PlanData {
  type: string
  billingMode?: 'trial' | 'paid' | string
  priceMonthly?: number
  currency?: string
  periodDays?: number | null
  startedAt: string
  expiresAt: string | null
  limits: {
    maxBranches: number
    maxServices: number
    maxAdmins: number
  }
}

interface ClinicData {
  plan?: PlanData
  stats?: {
    branchesCount?: number
    servicesCount?: number
  }
  owners?: unknown[]
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function usagePct(used: number, max: number) {
  if (max <= 0) return 0
  return Math.min(100, Math.round((used / max) * 100))
}

function usageTone(pct: number) {
  if (pct >= 90) return { bar: 'bg-red-600', text: 'text-red-600' }
  if (pct >= 70) return { bar: 'bg-amber-600', text: 'text-amber-600' }
  return { bar: 'bg-blue-700', text: 'text-green-600' }
}

function daysLeft(expiresAt: string | null | undefined): number | null {
  if (!expiresAt) return null
  const ends = new Date(expiresAt).getTime()
  if (Number.isNaN(ends)) return null
  return Math.ceil((ends - Date.now()) / 86400000)
}

export function PlanInfoTab() {
  const { t } = useLanguage()
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchMyClinic = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, { headers: getAuthHeaders() })
      if (!res.ok) {
        setClinic(null)
        return
      }
      const json = await res.json()
      if (json.success && json.data) setClinic(json.data)
      else setClinic(null)
    } catch {
      setClinic(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMyClinic()
  }, [fetchMyClinic])

  const plan = clinic?.plan
  const left = useMemo(() => daysLeft(plan?.expiresAt), [plan?.expiresAt])
  const isTrial =
    plan?.billingMode === 'trial' || (!plan?.billingMode && plan?.type === 'starter')

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="sy-skeleton h-36 w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sy-skeleton h-32 rounded-xl" />
          <div className="sy-skeleton h-32 rounded-xl" />
          <div className="sy-skeleton h-32 rounded-xl" />
        </div>
        <div className="sy-skeleton h-28 w-full rounded-xl" />
      </div>
    )
  }

  if (!plan) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-16">
        <p className="text-sm text-slate-600">
          {t.clinicPlan.title} — no plan data.
        </p>
      </div>
    )
  }

  const limits = plan.limits
  const stats = clinic?.stats
  const branchesCount = stats?.branchesCount ?? 0
  const servicesCount = stats?.servicesCount ?? 0
  const adminsCount = clinic?.owners?.length ?? 0

  const limitCards = [
    {
      label: t.clinicPlan.maxBranches,
      used: branchesCount,
      max: limits.maxBranches,
      icon: MapPin,
      iconWrap: 'bg-blue-100 text-blue-700',
    },
    {
      label: t.clinicPlan.maxServices,
      used: servicesCount,
      max: limits.maxServices,
      icon: Briefcase,
      iconWrap: 'bg-slate-100 text-slate-700',
    },
    {
      label: t.clinicPlan.maxAdmins,
      used: adminsCount,
      max: limits.maxAdmins,
      icon: Users,
      iconWrap: 'bg-amber-100 text-amber-700',
    },
  ]

  const startedLabel = plan.startedAt
    ? new Date(plan.startedAt).toLocaleDateString()
    : '—'
  const expiryLabel = plan.expiresAt
    ? new Date(plan.expiresAt).toLocaleDateString()
    : t.clinicPlan.noExpiry

  const statusLabel = isTrial
    ? t.clinicPlan.trialLabel || 'Free trial'
    : t.clinicPlan.paidLabel || 'Paid'

  return (
    <div className="w-full space-y-6">
      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm font-semibold text-slate-900">
            {t.clinicPlan.currentPlan}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {t.clinicPlan.planType}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100">
                <CreditCard className="h-4 w-4 text-blue-700" size={16} variant="Bold" />
              </div>
              <div>
                <p className="text-sm font-semibold text-blue-700">
                  {PRICE_LABEL}
                  <span className="font-medium text-slate-500"> / 30 {t.clinicPlan.daysShort || 'kun'}</span>
                </p>
                <p className="text-[11px] text-slate-500">{statusLabel}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400" size={14} variant="Linear" />
                {t.clinicPlan.startedAt}:{' '}
                <span className="font-medium text-slate-700">{startedLabel}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-1 rounded-full bg-slate-300" />
                {t.clinicPlan.expiresAt}:{' '}
                <span className="font-medium text-slate-700">{expiryLabel}</span>
              </span>
              {left != null ? (
                <span
                  className={cn(
                    'inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold',
                    left <= 3
                      ? 'bg-red-50 text-red-700'
                      : left <= 10
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {left < 0
                    ? t.clinicPlan.expired || 'Muddati tugagan'
                    : `${left} ${t.clinicPlan.daysLeft || 'kun qoldi'}`}
                </span>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t.clinicPlan.limits}
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {limitCards.map((card) => {
            const pct = usagePct(card.used, card.max)
            const tone = usageTone(pct)
            const remaining = Math.max(0, card.max - card.used)
            return (
              <Card
                key={card.label}
                className="rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className={cn('rounded-lg p-2', card.iconWrap)}>
                      <card.icon className="h-5 w-5" size={20} variant="Bold" />
                    </div>
                    <span className={cn('text-xs font-medium', tone.text)}>
                      {pct}%
                    </span>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold text-slate-900">
                      {card.used}
                      <span className="text-base font-medium text-slate-400">
                        {' '}
                        / {card.max}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{card.label}</p>
                  </div>
                  <div className="mt-3 h-1.5 rounded-full bg-slate-100">
                    <div
                      className={cn('h-1.5 rounded-full transition-all', tone.bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {remaining} {t.clinicPlan.remaining}
                  </p>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">{t.clinicPlan.upgradeCta}</p>
            <p className="mt-0.5 text-xs text-slate-500">{t.clinicPlan.contactUs}</p>
          </div>
          <Button
            asChild
            size="sm"
            className="h-9 bg-blue-700 hover:bg-blue-800"
          >
            <a
              href={`https://t.me/${TELEGRAM_USERNAME}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="mr-2 h-4 w-4" size={16} variant="Linear" />
              {t.clinicPlan.telegramLabel}: @{TELEGRAM_USERNAME}
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
