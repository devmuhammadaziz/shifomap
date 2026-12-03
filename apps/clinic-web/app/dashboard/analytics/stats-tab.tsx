'use client'

import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback, useMemo } from 'react'
import Cookies from 'js-cookie'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  Banknote,
  Briefcase,
  Calendar,
  Clock,
  MapPin,
  TrendingDown,
  TrendingUp,
  Users,
  Minus,
  CheckCircle2,
  Star,
} from '@/components/icons'
import { cn } from '@/lib/utils'

const AnalyticsAreaChart = dynamic(() => import('./analytics-area-chart'), {
  ssr: false,
  loading: () => <div className="sy-skeleton h-[200px] w-full rounded-lg" />,
})

type RangeKey = '7d' | '30d' | '90d'
type ChartMode = 'revenue' | 'bookings'

type StatusKey =
  | 'pending'
  | 'confirmed'
  | 'patient_arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled'

type StatsPayload = {
  periodActiveCount?: number
  periodActiveTrendPct?: number
  periodPendingCount?: number
  periodPendingTrendPct?: number
  periodRevenue?: number
  periodAvgRevenue?: number
  periodRevenueTrendPct?: number
  completedCount?: number
  cancelledCount?: number
  totalBookings?: number
  revenueSeries?: Array<{ key: string; label: string; full: string; daromad: number }>
  weeklySeries?: Array<{ date: string; count: number }>
  statusBreakdown?: Array<{ status: StatusKey; count: number }>
  periodStatusBreakdown?: Array<{ status: StatusKey; count: number }>
  topServices?: Array<{ serviceId: string; title: string; count: number }>
  topDoctors?: Array<{ doctorId: string; name: string; count: number }>
  rating?: { avg: number; count: number }
  servicesCount?: number
  doctorsCount?: number
  branchesCount?: number
  monthRevenue?: number
}

type ClinicExtras = {
  owners?: unknown[]
  plan?: {
    type?: string
    limits?: { maxBranches?: number; maxServices?: number; maxAdmins?: number }
  }
  doctors?: unknown[]
  services?: unknown[]
  branches?: unknown[]
}

const RANGES: { key: RangeKey; uz: string; ru: string }[] = [
  { key: '7d', uz: '7 kun', ru: '7 дней' },
  { key: '30d', uz: '30 kun', ru: '30 дней' },
  { key: '90d', uz: '90 kun', ru: '90 дней' },
]

const STATUS_META: Record<
  StatusKey,
  { uz: string; ru: string; dot: string; bar: string }
> = {
  pending: { uz: 'Kutilmoqda', ru: 'Ожидание', dot: 'bg-amber-500', bar: 'bg-amber-500' },
  confirmed: { uz: 'Tasdiqlangan', ru: 'Подтверждено', dot: 'bg-blue-500', bar: 'bg-blue-500' },
  patient_arrived: {
    uz: 'Bemor kelgan',
    ru: 'Пациент пришёл',
    dot: 'bg-slate-500',
    bar: 'bg-slate-500',
  },
  in_progress: { uz: 'Davomida', ru: 'В процессе', dot: 'bg-cyan-500', bar: 'bg-cyan-500' },
  completed: { uz: 'Tugatildi', ru: 'Завершено', dot: 'bg-green-500', bar: 'bg-green-500' },
  cancelled: { uz: 'Bekor', ru: 'Отменено', dot: 'bg-red-500', bar: 'bg-red-500' },
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function formatUzs(n: number) {
  return `${Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')}`
}

function Trend({ value }: { value: number }) {
  if (value > 0) {
    return (
      <span className="flex items-center gap-0.5 text-xs font-medium text-green-600">
        <TrendingUp className="h-3 w-3" size={12} variant="Bold" />+{value}%
      </span>
    )
  }
  if (value < 0) {
    return (
      <span className="flex items-center gap-0.5 text-xs font-medium text-red-600">
        <TrendingDown className="h-3 w-3" size={12} variant="Bold" />
        {value}%
      </span>
    )
  }
  return (
    <span className="flex items-center gap-0.5 text-xs font-medium text-slate-500">
      <Minus className="h-3 w-3" size={12} />
      0%
    </span>
  )
}

function Ring({
  pct,
  label,
  sub,
  color = '#1D4ED8',
}: {
  pct: number
  label: string
  sub: string
  color?: string
}) {
  const clamped = Math.max(0, Math.min(100, pct))
  const r = 34
  const c = 2 * Math.PI * r
  const offset = c - (clamped / 100) * c
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-[88px] w-[88px]">
        <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
          <circle cx="44" cy="44" r={r} fill="none" stroke="#F1F5F9" strokeWidth="8" />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-900">
          {clamped}%
        </span>
      </div>
      <div className="text-center">
        <p className="text-xs font-semibold text-slate-900">{label}</p>
        <p className="text-[11px] text-slate-500">{sub}</p>
      </div>
    </div>
  )
}

export function StatsTab() {
  const { t, language } = useLanguage()
  const ru = language === 'ru'
  const [range, setRange] = useState<RangeKey>('30d')
  const [chartMode, setChartMode] = useState<ChartMode>('revenue')
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<StatsPayload | null>(null)
  const [clinic, setClinic] = useState<ClinicExtras | null>(null)

  const load = useCallback(async () => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    setLoading(true)
    try {
      const [statsRes, clinicRes] = await Promise.all([
        fetch(`${getApiUrl()}/v1/bookings-manage/clinic/dashboard-stats?range=${range}`, {
          headers: getAuthHeaders(),
        }),
        fetch(`${getApiUrl()}/v1/clinics/my-clinic`, { headers: getAuthHeaders() }),
      ])
      const statsJson = await statsRes.json().catch(() => ({}))
      const clinicJson = await clinicRes.json().catch(() => ({}))
      setStats(statsRes.ok && statsJson?.success ? statsJson.data : null)
      setClinic(clinicRes.ok && clinicJson?.success ? clinicJson.data : null)
    } catch {
      setStats(null)
      setClinic(null)
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => {
    load()
  }, [load])

  const branchesCount =
    stats?.branchesCount ?? clinic?.branches?.length ?? 0
  const servicesCount =
    stats?.servicesCount ?? clinic?.services?.length ?? 0
  const doctorsCount = stats?.doctorsCount ?? clinic?.doctors?.length ?? 0
  const adminsCount = clinic?.owners?.length ?? 0

  const activeCount = stats?.periodActiveCount ?? 0
  const pendingCount = stats?.periodPendingCount ?? 0
  const revenue = stats?.periodRevenue ?? stats?.monthRevenue ?? 0
  const completed = stats?.completedCount ?? 0
  const cancelled = stats?.cancelledCount ?? 0
  const total = stats?.totalBookings ?? Math.max(1, completed + cancelled + pendingCount)
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0
  const cancelPct = total > 0 ? Math.round((cancelled / total) * 100) : 0
  const ratingAvg = stats?.rating?.avg ?? 0
  const ratingCount = stats?.rating?.count ?? 0

  const limits = clinic?.plan?.limits
  const branchPct =
    limits?.maxBranches && limits.maxBranches > 0
      ? Math.round((branchesCount / limits.maxBranches) * 100)
      : 0
  const servicePct =
    limits?.maxServices && limits.maxServices > 0
      ? Math.round((servicesCount / limits.maxServices) * 100)
      : 0

  const statusRows = useMemo(() => {
    const raw = stats?.periodStatusBreakdown?.length
      ? stats.periodStatusBreakdown
      : stats?.statusBreakdown ?? []
    const sum = raw.reduce((a, r) => a + (r.count || 0), 0) || 1
    return (Object.keys(STATUS_META) as StatusKey[]).map((key) => {
      const found = raw.find((r) => r.status === key)
      const count = found?.count ?? 0
      const meta = STATUS_META[key]
      return {
        key,
        label: ru ? meta.ru : meta.uz,
        count,
        pct: Math.round((count / sum) * 100),
        dot: meta.dot,
        bar: meta.bar,
      }
    })
  }, [stats, ru])

  const chartData = useMemo(() => {
    if (chartMode === 'revenue') {
      return (stats?.revenueSeries ?? []).map((p) => ({
        key: p.key,
        label: p.label,
        full: p.full,
        value: p.daromad,
      }))
    }
    return (stats?.weeklySeries ?? []).map((p) => ({
      key: p.date,
      label: p.date.slice(5),
      full: p.date,
      value: p.count,
    }))
  }, [stats, chartMode])

  const topDoctors = stats?.topDoctors ?? []
  const topServices = stats?.topServices ?? []
  const maxDoctor = Math.max(1, ...topDoctors.map((d) => d.count))
  const maxService = Math.max(1, ...topServices.map((s) => s.count))

  const resources = [
    {
      label: t.analytics.branchesLabel,
      count: branchesCount,
      max: limits?.maxBranches,
      icon: MapPin,
      tone: 'bg-green-100 text-green-700',
      bar: 'bg-green-600',
    },
    {
      label: t.analytics.servicesLabel,
      count: servicesCount,
      max: limits?.maxServices,
      icon: Briefcase,
      tone: 'bg-slate-100 text-slate-700',
      bar: 'bg-slate-600',
    },
    {
      label: t.analytics.doctorsLabel,
      count: doctorsCount,
      max: undefined,
      icon: Users,
      tone: 'bg-blue-100 text-blue-700',
      bar: 'bg-blue-700',
    },
    {
      label: t.analytics.adminsLabel,
      count: adminsCount,
      max: limits?.maxAdmins,
      icon: Users,
      tone: 'bg-amber-100 text-amber-700',
      bar: 'bg-amber-600',
    },
  ]

  if (loading && !stats) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
          <div className="sy-skeleton h-28 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="sy-skeleton h-72 rounded-xl lg:col-span-3" />
          <div className="sy-skeleton h-72 rounded-xl lg:col-span-2" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Range filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {t.analytics.overview}
        </p>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={cn(
                'rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors',
                range === r.key
                  ? 'bg-blue-700 text-white'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              )}
            >
              {ru ? r.ru : r.uz}
            </button>
          ))}
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="rounded-lg bg-blue-100 p-2">
                <Calendar className="h-5 w-5 text-blue-700" size={20} variant="Bold" />
              </div>
              <Trend value={stats?.periodActiveTrendPct ?? 0} />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold text-slate-900">{activeCount}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.analytics.kpiBookings}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="rounded-lg bg-amber-100 p-2">
                <Clock className="h-5 w-5 text-amber-700" size={20} variant="Bold" />
              </div>
              <Trend value={stats?.periodPendingTrendPct ?? 0} />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold text-slate-900">{pendingCount}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.analytics.kpiPending}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="rounded-lg bg-blue-100 p-2">
                <Banknote className="h-5 w-5 text-blue-700" size={20} variant="Bold" />
              </div>
              <Trend value={stats?.periodRevenueTrendPct ?? 0} />
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold text-slate-900">{formatUzs(revenue)}</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.analytics.kpiRevenue}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="rounded-lg bg-green-100 p-2">
                <CheckCircle2 className="h-5 w-5 text-green-700" size={20} variant="Bold" />
              </div>
              <span className="text-xs font-medium text-slate-500">
                {completed}/{total}
              </span>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-bold text-slate-900">{completionPct}%</p>
              <p className="mt-0.5 text-xs text-slate-500">{t.analytics.kpiCompletion}</p>
            </div>
            <div className="mt-3 h-1.5 rounded-full bg-slate-100">
              <div
                className="h-1.5 rounded-full bg-green-600"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart + status */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-3">
          <CardHeader className="p-4 pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-semibold text-slate-900">
                  {chartMode === 'revenue'
                    ? t.analytics.chartRevenue
                    : t.analytics.chartBookings}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  {t.analytics.chartHint}
                </CardDescription>
              </div>
              <div className="flex gap-1">
                {(
                  [
                    { key: 'revenue' as const, label: t.analytics.modeRevenue },
                    { key: 'bookings' as const, label: t.analytics.modeBookings },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setChartMode(m.key)}
                    className={cn(
                      'rounded-md px-2 py-1 text-xs transition-colors',
                      chartMode === m.key
                        ? 'bg-blue-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-blue-700 hover:text-white'
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-4 pt-2">
            {chartData.length > 0 ? (
              <AnalyticsAreaChart
                data={chartData}
                valueLabel={
                  chartMode === 'revenue'
                    ? t.analytics.chartRevenue
                    : t.analytics.chartBookings
                }
                money={chartMode === 'revenue'}
              />
            ) : (
              <div className="flex h-[200px] items-center justify-center text-sm text-slate-400">
                {t.analytics.noChartData}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {t.analytics.statusBreakdown}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              {t.analytics.statusHint}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            {statusRows.map((s) => (
              <div key={s.key}>
                <div className="mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={cn('h-2 w-2 rounded-full', s.dot)} />
                    <span className="text-xs text-slate-700">{s.label}</span>
                  </div>
                  <span className="text-xs font-medium text-slate-900">
                    {s.count} ({s.pct}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100">
                  <div
                    className={cn('h-1.5 rounded-full', s.bar)}
                    style={{ width: `${s.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Rings + resources */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {t.analytics.healthTitle}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              {t.analytics.healthHint}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-start justify-around gap-4 p-4 pt-2">
            <Ring
              pct={completionPct}
              label={t.analytics.kpiCompletion}
              sub={`${completed} ${ru ? 'завершено' : 'tugatildi'}`}
              color="#16A34A"
            />
            <Ring
              pct={100 - cancelPct}
              label={t.analytics.retainRate}
              sub={`${cancelPct}% ${ru ? 'отмена' : 'bekor'}`}
              color="#1D4ED8"
            />
            <Ring
              pct={Math.min(100, Math.round((ratingAvg / 5) * 100))}
              label={t.analytics.ratingTitle}
              sub={`${ratingAvg.toFixed(1)} · ${ratingCount}`}
              color="#D97706"
            />
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-3">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {t.analytics.resourcesCount}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              {t.analytics.overviewDesc}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 sm:grid-cols-2">
            {resources.map((r) => {
              const pct = r.max && r.max > 0 ? Math.min(100, Math.round((r.count / r.max) * 100)) : 0
              return (
                <div
                  key={r.label}
                  className="rounded-lg border border-slate-100 bg-slate-50/60 p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={cn('rounded-lg p-2', r.tone)}>
                      <r.icon className="h-4 w-4" size={16} variant="Bold" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-xs text-slate-500">{r.label}</p>
                        <p className="text-sm font-bold text-slate-900">
                          {r.count}
                          {r.max != null ? (
                            <span className="text-xs font-medium text-slate-400">
                              {' '}
                              / {r.max}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      {r.max != null ? (
                        <div className="mt-2 h-1.5 rounded-full bg-slate-200">
                          <div
                            className={cn('h-1.5 rounded-full', r.bar)}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </div>

      {/* Top doctors + services */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {t.analytics.topDoctors}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              {t.analytics.topHint}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            {topDoctors.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">{t.analytics.noListData}</p>
            ) : (
              topDoctors.map((d, i) => (
                <div key={d.doctorId} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{d.name}</p>
                      <span className="text-xs font-semibold text-slate-700">{d.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div
                        className="h-1.5 rounded-full bg-blue-700"
                        style={{ width: `${Math.round((d.count / maxDoctor) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900">
              {t.analytics.topServices}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              {t.analytics.topHint}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            {topServices.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">{t.analytics.noListData}</p>
            ) : (
              topServices.map((s, i) => (
                <div key={s.serviceId} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                    {i + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-slate-900">{s.title}</p>
                      <span className="text-xs font-semibold text-slate-700">{s.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100">
                      <div
                        className="h-1.5 rounded-full bg-slate-600"
                        style={{ width: `${Math.round((s.count / maxService) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Facts strip */}
      <Card className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <CardContent className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.analytics.avgCheck}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {formatUzs(stats?.periodAvgRevenue ?? 0)} UZS
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.analytics.planUsage}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">
              {Math.max(branchPct, servicePct)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.analytics.ratingTitle}
            </p>
            <p className="mt-1 flex items-center gap-1 text-sm font-bold text-slate-900">
              <Star className="h-3.5 w-3.5 text-amber-500" size={14} variant="Bold" />
              {ratingAvg.toFixed(1)}
              <span className="font-normal text-slate-400">({ratingCount})</span>
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.analytics.totalBookings}
            </p>
            <p className="mt-1 text-sm font-bold text-slate-900">{total}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
