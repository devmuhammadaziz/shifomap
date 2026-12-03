'use client'

import { useState, useEffect } from 'react'
import { useLanguage } from '@/contexts/language-context'
import { CreditCard, BarChart2, MessageCircle } from '@/components/icons'
import Link from 'next/link'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatsTab } from './stats-tab'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'

const TELEGRAM_USERNAME = 'shifoyol_admin'

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export default function AnalyticsPage() {
  const { t } = useLanguage()
  const [planType, setPlanType] = useState<string | null>(null)
  const [planLoading, setPlanLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
          headers: getAuthHeaders(),
        })
        if (!res.ok) {
          if (!cancelled) setPlanType(null)
          return
        }
        const json = await res.json()
        if (!cancelled && json.success && json.data?.plan) {
          setPlanType(json.data.plan.type)
        } else if (!cancelled) {
          setPlanType(null)
        }
      } catch {
        if (!cancelled) setPlanType(null)
      } finally {
        if (!cancelled) setPlanLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  if (planLoading) {
    return (
      <div className="space-y-4">
        <div className="sy-skeleton h-10 w-48 rounded-lg" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
        </div>
        <div className="sy-skeleton h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (planType === 'starter') {
    return (
      <div className="w-full space-y-6">
        <PageHeader title={t.analytics.title} subtitle={t.analytics.subtitle} />
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100">
                <BarChart2 className="h-5 w-5 text-blue-700" size={20} variant="Bold" />
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {t.analytics.upgradeGateTitle}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">{t.analytics.subtitle}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button asChild size="sm" className="h-9 bg-blue-700 hover:bg-blue-800">
                    <Link href="/dashboard/clinic?tab=plan">
                      <CreditCard className="mr-2 h-4 w-4" />
                      {t.analytics.upgradeGateChangePlan}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild size="sm" className="h-9 border-slate-200">
                    <a
                      href={`https://t.me/${TELEGRAM_USERNAME}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="mr-2 h-4 w-4" />
                      {t.analytics.upgradeGateContactAdmin}
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="w-full space-y-5">
      <PageHeader title={t.analytics.title} subtitle={t.analytics.subtitle} />
      <Reveal variant="soft">
        <StatsTab />
      </Reveal>
    </div>
  )
}
