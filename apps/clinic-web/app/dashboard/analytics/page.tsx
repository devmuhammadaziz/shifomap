'use client'

import { useSearchParams } from 'next/navigation'
import { useLanguage } from '@/contexts/language-context'
import { useCallback, useMemo, useState, useEffect } from 'react'
import {
  Star,
  CreditCard,
  BarChart3,
  BarChart2,
  MessageCircle
} from '@/components/icons'
import Link from 'next/link'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { StatsTab } from './stats-tab'
import { RankingTab } from './ranking-tab'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'

const TABS = [
  { id: 'stats', icon: BarChart3 },
  { id: 'ranking', icon: Star },
] as const

const TELEGRAM_USERNAME = 'shifoyol_admin'

type TabId = (typeof TABS)[number]['id']

function isValidTab(tab: string | null): tab is TabId {
  return tab === 'stats' || tab === 'ranking'
}

interface PlanData {
  type: string
}

interface ClinicResponse {
  success: boolean
  data?: { plan?: PlanData }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export default function AnalyticsPage() {
  const searchParams = useSearchParams()
  const { t } = useLanguage()
  const [planType, setPlanType] = useState<string | null>(null)
  const [planLoading, setPlanLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function fetchPlan() {
      try {
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, { headers: getAuthHeaders() })
        if (!res.ok) {
          if (!cancelled) setPlanType(null)
          return
        }
        const json: ClinicResponse = await res.json()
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
    }
    fetchPlan()
    return () => {
      cancelled = true
    }
  }, [])

  const activeTab = useMemo(() => {
    const tab = searchParams.get('tab')
    return isValidTab(tab) ? tab : 'stats'
  }, [searchParams])

  const setTab = useCallback(
    (tab: TabId) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', tab)
      return `?${params.toString()}`
    },
    [searchParams]
  )

  const tabLabels: Record<TabId, string> = useMemo(
    () => ({
      stats: t.analytics.stats,
      ranking: t.analytics.ranking,
    }),
    [t.analytics]
  )

  const isStarter = planType === 'starter'

  const pageContent = (
    <div className="space-y-6">
      <PageHeader title={t.analytics.title} subtitle={t.analytics.subtitle} />

      <div className="border-b border-slate-200">
        <nav className="flex gap-1" aria-label="Analytics sections">
          {TABS.map(({ id, icon: Icon }) => {
            const isActive = activeTab === id
            const href = setTab(id)
            return (
              <Link
                key={id}
                href={href}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-t-lg transition-colors -mb-px border ${
                  isActive
                    ? 'bg-white text-blue-600 border-slate-200 border-b-2 border-b-blue-600'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {tabLabels[id]}
              </Link>
            )
          })}
        </nav>
      </div>

      <div className="min-h-[400px]">
        {activeTab === 'stats' && <StatsTab />}
        {activeTab === 'ranking' && <RankingTab />}
      </div>
    </div>
  )

  if (planLoading) {
    return (
      <div className="flex items-center justify-center min-h-[320px]">
        <div className="animate-pulse text-slate-500">Loading…</div>
      </div>
    )
  }

  if (isStarter) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.analytics.title} subtitle={t.analytics.subtitle} />
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4">
            <div
              role="region"
              aria-labelledby="analytics-upgrade-title"
              className="flex flex-col gap-4 sm:flex-row sm:items-start"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50">
                <BarChart2 className="h-5 w-5 text-blue-600" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div>
                  <h2 id="analytics-upgrade-title" className="text-sm font-semibold text-slate-900">
                    {t.analytics.upgradeGateTitle}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">{t.analytics.subtitle}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <Button asChild className="gap-2">
                    <Link href="/dashboard/clinic?tab=plan">
                      <CreditCard className="h-4 w-4" />
                      {t.analytics.upgradeGateChangePlan}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild className="gap-2">
                    <a
                      href={`https://t.me/${TELEGRAM_USERNAME}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-4 w-4" />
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

  return pageContent
}
