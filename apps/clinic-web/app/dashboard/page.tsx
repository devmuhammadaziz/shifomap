'use client'

import dynamic from 'next/dynamic'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Cookies from 'js-cookie'
import { Calendar, Check, ChevronDown, Download, Search } from '@/components/icons'
import { useAuthStore } from '@/store/auth-store'
import { getApiUrl } from '@/lib/api'
import { useShell } from '@/components/shell-context'
import { Reveal, Stagger } from '@/components/motion/page-motion'
import { DoctorHome } from './doctor-home'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const RevenueChart = dynamic(() => import('./revenue-chart'), {
  ssr: false,
  loading: () => <div className="sy-skeleton h-[200px] w-full rounded-lg" />,
})

type RangeKey = '7d' | '30d' | '60d' | '90d' | '365d' | 'all'

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: '7d', label: "So'nggi 7 kun" },
  { key: '30d', label: "So'nggi 30 kun" },
  { key: '60d', label: "So'nggi 60 kun" },
  { key: '90d', label: "So'nggi 90 kun" },
  { key: '365d', label: "O'tgan yil" },
  { key: 'all', label: 'Barcha vaqt' },
]

type ApiStatus = 'pending' | 'confirmed' | 'patient_arrived' | 'in_progress' | 'completed' | 'cancelled'

type TableStatus =
  | 'Yangi'
  | 'Tasdiqlangan'
  | 'Bemor keldi'
  | 'Davomida'
  | 'Tugatildi'
  | 'Bekor qilingan'

const STATUS_LABEL: Record<ApiStatus, TableStatus> = {
  pending: 'Yangi',
  confirmed: 'Tasdiqlangan',
  patient_arrived: 'Bemor keldi',
  in_progress: 'Davomida',
  completed: 'Tugatildi',
  cancelled: 'Bekor qilingan',
}

const STATUS_DOT: Record<TableStatus, string> = {
  Yangi: 'bg-blue-500',
  Tasdiqlangan: 'bg-cyan-500',
  'Bemor keldi': 'bg-violet-500',
  Davomida: 'bg-amber-500',
  Tugatildi: 'bg-green-500',
  'Bekor qilingan': 'bg-red-500',
}

const TABLE_TABS = ['Barchasi', 'Yangi', 'Tasdiqlangan', 'Bemor keldi', 'Amal talab etiladi'] as const

const STAGE_COLORS = [
  { color: 'bg-blue-500', border: 'border-blue-500' },
  { color: 'bg-cyan-400', border: 'border-cyan-400' },
  { color: 'bg-violet-400', border: 'border-violet-400' },
  { color: 'bg-teal-400', border: 'border-teal-400' },
]

type RevenuePoint = { key: string; label: string; full: string; daromad: number }
type StageItem = { label: string; count: number; amount: number; pct: number }
type BookingRow = {
  id: string
  name: string
  initials: string
  status: TableStatus
  price: string
  doctor: string
  branch: string
  updated: string
}

type DashboardPayload = {
  periodActiveCount?: number
  periodActiveTrendPct?: number
  periodPendingCount?: number
  periodPendingTrendPct?: number
  periodAvgRevenue?: number
  periodRevenue?: number
  periodRevenueTrendPct?: number
  revenueSeries?: RevenuePoint[]
  stages?: StageItem[]
  periodBookings?: Array<{
    _id: string
    status: ApiStatus
    patientName?: string | null
    doctorName?: string | null
    branchName?: string | null
    consultationPrice?: { amount?: number; minAmount?: number; maxAmount?: number } | number | null
    scheduledAt?: string
    createdAt?: string | null
  }>
  // legacy fallbacks
  todayBookings?: number
  todayCount?: number
  pending?: number
  pendingCount?: number
  monthlyRevenue?: number
  monthRevenue?: number
}

function formatUzs(n: number) {
  return `${Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')} UZS`
}

function formatTrend(n: number) {
  const sign = n > 0 ? '+' : ''
  return `${sign}${n}%`
}

function priceFrom(
  p?: { amount?: number; minAmount?: number; maxAmount?: number } | number | null
): number {
  if (p == null) return 0
  if (typeof p === 'number') return p
  if (typeof p.amount === 'number') return p.amount
  if (typeof p.minAmount === 'number' && typeof p.maxAmount === 'number') {
    return Math.round((p.minAmount + p.maxAmount) / 2)
  }
  if (typeof p.minAmount === 'number') return p.minAmount
  if (typeof p.maxAmount === 'number') return p.maxAmount
  return 0
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase()
}

function relativeTime(iso?: string | null) {
  if (!iso) return '—'
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return '—'
  const diff = Date.now() - t
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'hozir'
  if (mins < 60) return `${mins} daq. oldin`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} soat oldin`
  const days = Math.floor(hours / 24)
  return `${days} kun oldin`
}

/** Deterministic mock data scaled by selected range (used when API has no data). */
function mockForRange(range: RangeKey) {
  const factor: Record<RangeKey, number> = {
    '7d': 0.25,
    '30d': 1,
    '60d': 1.8,
    '90d': 2.6,
    '365d': 9,
    all: 12,
  }
  const f = factor[range]
  const active = Math.max(3, Math.round(47 * f))
  const pending = Math.max(1, Math.round(12 * f))
  const avg = Math.round(245000 * (0.85 + f * 0.05))
  const revenue = Math.round(active * avg * 0.55)

  const seriesLen = range === '7d' ? 7 : range === '30d' ? 10 : range === '60d' || range === '90d' ? 8 : 12
  const revenueSeries: RevenuePoint[] = Array.from({ length: seriesLen }, (_, i) => {
    const base = Math.round((revenue / seriesLen) * (0.7 + ((i * 17) % 10) / 12))
    return {
      key: `m${i}`,
      label: range === '7d' || range === '30d' ? `${i + 1}` : ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'][i % 12],
      full: `Nuqta ${i + 1}`,
      daromad: base,
    }
  })

  const stages: StageItem[] = [
    { label: 'Yangi', count: Math.round(active * 0.35), amount: Math.round(revenue * 0.3), pct: 35 },
    { label: 'Tasdiqlangan', count: Math.round(active * 0.28), amount: Math.round(revenue * 0.28), pct: 28 },
    { label: 'Bemor keldi', count: Math.round(active * 0.22), amount: Math.round(revenue * 0.25), pct: 22 },
    { label: 'Amal talab etiladi', count: Math.round(active * 0.15), amount: Math.round(revenue * 0.17), pct: 15 },
  ]

  const names = [
    'Dilnoza Karimova',
    'Jasur Abdullayev',
    'Malika Toshmatova',
    'Bekzod Rahimov',
    'Sevara Yusupova',
    'Otabek Ismoilov',
  ]
  const statuses: TableStatus[] = ['Yangi', 'Tasdiqlangan', 'Bemor keldi', 'Davomida', 'Tugatildi', 'Bekor qilingan']
  const rows: BookingRow[] = names.slice(0, range === '7d' ? 3 : 6).map((name, idx) => ({
    id: String(idx + 1),
    name,
    initials: initialsOf(name),
    status: statuses[idx % statuses.length],
    price: formatUzs(120000 + idx * 80000).replace(' UZS', ''),
    doctor: ['Dr. Aziza', 'Dr. Nodira', 'Dr. Sardor', 'Dr. Jasur'][idx % 4],
    branch: ['Chilonzor', 'Yunusobod', 'Mirzo Ulug‘bek', 'Sergeli'][idx % 4],
    updated: `${idx + 1} soat oldin`,
  }))

  return {
    active,
    pending,
    avg,
    revenue,
    activeTrend: range === '7d' ? 2 : 3,
    pendingTrend: range === '7d' ? 1 : 8,
    revenueTrend: range === '365d' || range === 'all' ? 12 : 5,
    revenueSeries,
    stages,
    rows,
  }
}

function DateRangeDropdown({
  value,
  onChange,
}: {
  value: RangeKey
  onChange: (next: RangeKey) => void
}) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; right: number } | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const current = RANGE_OPTIONS.find((o) => o.key === value) ?? RANGE_OPTIONS[1]

  const updateCoords = () => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    setCoords({
      top: rect.bottom + 8,
      right: window.innerWidth - rect.right,
    })
  }

  useLayoutEffect(() => {
    if (!open) return
    updateCoords()
    const onScrollOrResize = () => updateCoords()
    window.addEventListener('resize', onScrollOrResize)
    // capture scroll from any scrollable ancestor (dashboard main)
    window.addEventListener('scroll', onScrollOrResize, true)
    return () => {
      window.removeEventListener('resize', onScrollOrResize)
      window.removeEventListener('scroll', onScrollOrResize, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-zinc-700 shadow-sm hover:bg-zinc-50"
        aria-expanded={open}
      >
        <Calendar className="h-4 w-4 text-zinc-400" size={16} variant="Linear" />
        <span>{current.label}</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 text-zinc-400 transition-transform', open && 'rotate-180')}
          size={14}
          variant="Linear"
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-[1400] w-56 overflow-hidden rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
            style={{ top: coords.top, right: coords.right }}
          >
            <p className="px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-zinc-400">
              Davrni tanlang
            </p>
            {RANGE_OPTIONS.map((opt) => {
              const selected = opt.key === value
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    onChange(opt.key)
                    setOpen(false)
                  }}
                  className={cn(
                    'flex w-full items-center justify-between px-3 py-2 text-left text-sm transition-colors',
                    selected
                      ? 'bg-blue-50 font-medium text-blue-700'
                      : 'text-zinc-700 hover:bg-zinc-50'
                  )}
                >
                  <span>{opt.label}</span>
                  {selected ? (
                    <Check className="h-4 w-4 text-blue-700" size={16} variant="Bold" />
                  ) : null}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </>
  )
}

function ClinicDashboard() {
  const user = useAuthStore((s) => s.user)
  const { setMeta } = useShell()
  const apiUrl = getApiUrl()
  const [range, setRange] = useState<RangeKey>('30d')
  const [activeTab, setActiveTab] = useState<(typeof TABLE_TABS)[number]>('Barchasi')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<DashboardPayload | null>(null)

  const clinicName =
    (user as { clinicName?: string })?.clinicName ||
    (user as { organizationName?: string })?.organizationName ||
    'AKFA Medline klinikasi'
  const username = user?.userName || 'nigora_akfa_owner'

  useEffect(() => {
    setMeta({ title: "Boshqaruv paneli", subtitle: '' })
  }, [setMeta])

  useEffect(() => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    const role = (user as { role?: string })?.role
    const endpoint =
      role === 'doctor'
        ? `${apiUrl}/v1/bookings-manage/doctor/dashboard-stats?range=${range}`
        : `${apiUrl}/v1/bookings-manage/clinic/dashboard-stats?range=${range}`

    let cancelled = false
    ;(async () => {
      setLoading(true)
      try {
        const res = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()
        if (!cancelled && res.ok && json?.success && json.data) {
          setData(json.data as DashboardPayload)
        }
      } catch {
        /* keep previous / mock */
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [apiUrl, user, range])

  const mock = useMemo(() => mockForRange(range), [range])

  const activeCount = data?.periodActiveCount ?? data?.todayCount ?? data?.todayBookings ?? mock.active
  const pendingCount = data?.periodPendingCount ?? data?.pendingCount ?? data?.pending ?? mock.pending
  const avgRevenue = data?.periodAvgRevenue ?? mock.avg
  const periodRevenue = data?.periodRevenue ?? data?.monthRevenue ?? data?.monthlyRevenue ?? mock.revenue
  const activeTrend = data?.periodActiveTrendPct ?? mock.activeTrend
  const pendingTrend = data?.periodPendingTrendPct ?? mock.pendingTrend
  const revenueTrend = data?.periodRevenueTrendPct ?? mock.revenueTrend

  const revenueSeries =
    data?.revenueSeries && data.revenueSeries.length > 0 ? data.revenueSeries : mock.revenueSeries

  const stages =
    data?.stages && data.stages.length > 0
      ? data.stages.map((s, i) => ({
          ...s,
          ...STAGE_COLORS[i % STAGE_COLORS.length],
          pctLabel: `${s.pct}%`,
          amountLabel: formatUzs(s.amount).replace(' UZS', ''),
        }))
      : mock.stages.map((s, i) => ({
          ...s,
          ...STAGE_COLORS[i % STAGE_COLORS.length],
          pctLabel: `${s.pct}%`,
          amountLabel: formatUzs(s.amount).replace(' UZS', ''),
        }))

  const apiRows: BookingRow[] = (data?.periodBookings ?? []).map((b) => {
    const name = b.patientName || 'Noma’lum bemor'
    return {
      id: b._id,
      name,
      initials: initialsOf(name),
      status: STATUS_LABEL[b.status] ?? 'Yangi',
      price: formatUzs(priceFrom(b.consultationPrice)).replace(' UZS', ''),
      doctor: b.doctorName || '—',
      branch: b.branchName || '—',
      updated: relativeTime(b.createdAt || b.scheduledAt),
    }
  })

  const sourceRows = apiRows.length > 0 ? apiRows : mock.rows

  const rows = useMemo(() => {
    return sourceRows.filter((row) => {
      const matchesTab =
        activeTab === 'Barchasi' ||
        (activeTab === 'Amal talab etiladi'
          ? row.status === 'Davomida' || row.status === 'Yangi'
          : row.status === activeTab)
      const q = search.trim().toLowerCase()
      const matchesSearch =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.doctor.toLowerCase().includes(q) ||
        row.branch.toLowerCase().includes(q)
      return matchesTab && matchesSearch
    })
  }, [activeTab, search, sourceRows])

  const kpis = [
    {
      label: 'Faol bronlar',
      value: String(activeCount),
      trend: formatTrend(activeTrend),
      trendNum: activeTrend,
    },
    {
      label: 'Kutilayotgan',
      value: String(pendingCount),
      trend: formatTrend(pendingTrend),
      trendNum: pendingTrend,
    },
    {
      label: "O'rtacha daromad",
      value: formatUzs(avgRevenue),
      trend: formatTrend(revenueTrend),
      trendNum: revenueTrend,
    },
  ]

  const rangeLabel = RANGE_OPTIONS.find((o) => o.key === range)?.label ?? "So'nggi 30 kun"

  return (
    <div className="space-y-6">
      <Reveal variant="hero" delay={0}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Bronlar ko&apos;rinishi</h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              {username} · {clinicName}
              {loading ? <span className="ml-2 text-zinc-400">yangilanmoqda…</span> : null}
            </p>
          </div>
          <DateRangeDropdown value={range} onChange={setRange} />
        </div>
      </Reveal>

      <Reveal delay={70}>
        <div className="rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="grid grid-cols-1 divide-y divide-zinc-200 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {kpis.map((stat) => (
              <div key={stat.label} className="p-4">
                <p className="text-sm text-zinc-500">{stat.label}</p>
                <p className="mt-1 text-2xl font-semibold text-zinc-900">{stat.value}</p>
                <p
                  className={cn(
                    'mt-0.5 text-xs font-medium',
                    stat.trendNum >= 0 ? 'text-green-600' : 'text-red-600'
                  )}
                >
                  {stat.trend}{' '}
                  <span className="font-normal text-zinc-400">oldingi davrga nisbatan</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal delay={130} variant="hero">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            <div className="w-full shrink-0 lg:w-52">
              <p className="text-sm font-medium text-zinc-900">Davr daromadi</p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                Tanlangan davr ({rangeLabel.toLowerCase()}) bo&apos;yicha tushgan to&apos;lovlar
              </p>
              <p className="mt-5 text-2xl font-semibold tracking-tight text-zinc-900">
                {formatUzs(periodRevenue).replace(' UZS', '')}
                <span className="ml-1 text-base font-normal text-zinc-400">UZS</span>
              </p>
              <p className="mt-1 text-xs text-zinc-500">Jami tushum</p>
              <p
                className={cn(
                  'mt-3 text-xs font-medium',
                  revenueTrend >= 0 ? 'text-green-600' : 'text-red-600'
                )}
              >
                {formatTrend(revenueTrend)}{' '}
                <span className="font-normal text-zinc-400">oldingi davrga nisbatan</span>
              </p>
            </div>

            <div className="min-w-0 w-full flex-1">
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-xs text-zinc-500">Ustun balandroq = ko&apos;proq pul tushgan</p>
                <span className="flex items-center gap-1.5 text-xs text-zinc-500">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#1D4ED8]" />
                  Tushgan daromad
                </span>
              </div>
              <div className="h-[200px] w-full min-w-0">
                <RevenueChart data={revenueSeries} />
              </div>
            </div>
          </div>
        </div>
      </Reveal>

      <Reveal delay={190}>
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <p className="mb-4 text-sm font-medium text-zinc-700">Holat bosqichi</p>
          <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" step={45} baseDelay={0}>
            {stages.map((stage) => (
              <div key={stage.label}>
                <div className={`mb-2 border-l-2 pl-2 ${stage.border}`}>
                  <p className="text-sm font-medium text-zinc-900">{stage.label}</p>
                  <p className="text-sm text-zinc-500">
                    {stage.amountLabel} UZS{' '}
                    <span className="text-xs text-zinc-400">{stage.pctLabel}</span>
                  </p>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-100">
                  <div
                    className={`h-1.5 rounded-full ${stage.color}`}
                    style={{ width: `${Math.min(100, Math.max(0, stage.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </Stagger>
        </div>
      </Reveal>

      <Reveal delay={250}>
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-0 overflow-x-auto">
            {TABLE_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 border-b-2 px-3 py-1.5 text-sm transition-colors ${
                  activeTab === tab
                    ? 'border-zinc-900 font-medium text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex w-48 items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-500">
              <Search className="h-3.5 w-3.5" size={14} variant="Linear" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Qidirish..."
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-50"
            >
              <Download className="h-3.5 w-3.5" size={14} variant="Linear" />
              Eksport
            </button>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="border-b border-zinc-100 hover:bg-transparent">
              <TableHead className="h-9 w-10 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                <span className="sr-only">Select</span>
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Bemor ismi
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Holat
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Narx (UZS)
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Shifokor
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Filial
              </TableHead>
              <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                Yangilangan
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                className="border-b border-zinc-100 transition-colors last:border-0 hover:bg-zinc-50"
              >
                <TableCell className="px-4 py-3">
                  <input type="checkbox" className="h-3.5 w-3.5 rounded border-zinc-300" readOnly />
                </TableCell>
                <TableCell className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-200 text-xs font-medium text-zinc-600">
                      {row.initials}
                    </div>
                    <span className="text-sm text-zinc-900">{row.name}</span>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[row.status]}`} />
                    <span className="text-sm text-zinc-700">{row.status}</span>
                  </div>
                </TableCell>
                <TableCell className="px-4 py-3 text-sm text-zinc-700">{row.price}</TableCell>
                <TableCell className="px-4 py-3 text-sm text-zinc-700">{row.doctor}</TableCell>
                <TableCell className="px-4 py-3 text-sm text-zinc-700">{row.branch}</TableCell>
                <TableCell className="px-4 py-3 text-sm text-zinc-700">{row.updated}</TableCell>
              </TableRow>
            ))}
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="px-4 py-8 text-center text-sm text-zinc-500">
                  Bu davr uchun bronlar topilmadi
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
      </Reveal>
    </div>
  )
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  if ((user as { role?: string } | null)?.role === 'doctor') return <DoctorHome />
  return <ClinicDashboard />
}
