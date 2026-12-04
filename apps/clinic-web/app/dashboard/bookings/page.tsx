'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Cookies from 'js-cookie'
import Link from 'next/link'
import { getApiUrl } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { useShell } from '@/components/shell-context'
import { AdminPageHeader } from '@/components/admin-page-header'
import { ArrowRight, Calendar, Check, ChevronDown, Clock, RefreshCw, Search } from '@/components/icons'
import { cn } from '@/lib/utils'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

type BookingItem = {
  _id: string
  scheduledAt?: string
  scheduledDate: string
  scheduledTime: string
  status: string
  doctorName?: string
  serviceTitle?: string
  branchName?: string
  patientName?: string | null
  price?: number | null
  consultationPrice?: number | { amount?: number; minAmount?: number; maxAmount?: number } | null
  durationMin?: number | null
}

type NormalizedBooking = BookingItem & { _dt: Date }
type TabKey = 'today' | 'upcoming' | 'past' | 'cancelled' | 'all'

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function initials(name?: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
}

const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  pending: { label: 'Kutilmoqda', dot: 'bg-amber-500', text: 'text-amber-700' },
  confirmed: { label: 'Tasdiqlangan', dot: 'bg-blue-500', text: 'text-blue-700' },
  patient_arrived: { label: 'Bemor keldi', dot: 'bg-violet-500', text: 'text-violet-700' },
  in_progress: { label: 'Davomida', dot: 'bg-cyan-500', text: 'text-cyan-700' },
  completed: { label: 'Yakunlangan', dot: 'bg-green-500', text: 'text-green-700' },
  cancelled: { label: 'Bekor qilingan', dot: 'bg-red-500', text: 'text-red-700' },
}

function DoctorFilter({
  value,
  options,
  allLabel,
  onChange,
}: {
  value: string
  options: string[]
  allLabel: string
  onChange: (v: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const label = value === 'all' ? allLabel : value

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 min-w-[180px] items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-700 hover:bg-zinc-50"
      >
        <span className="truncate">{label}</span>
        <ChevronDown
          className={cn('h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform', open && 'rotate-180')}
          size={14}
          variant="Linear"
        />
      </button>
      {open ? (
        <div className="absolute right-0 z-40 mt-1.5 max-h-64 w-56 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg">
          <button
            type="button"
            onClick={() => {
              onChange('all')
              setOpen(false)
            }}
            className={cn(
              'flex w-full items-center justify-between px-3 py-2 text-left text-sm',
              value === 'all' ? 'bg-blue-50 font-medium text-blue-700' : 'text-zinc-700 hover:bg-zinc-50'
            )}
          >
            {allLabel}
            {value === 'all' ? <Check className="h-4 w-4" size={16} variant="Bold" /> : null}
          </button>
          {options.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                onChange(d)
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center justify-between px-3 py-2 text-left text-sm',
                value === d ? 'bg-blue-50 font-medium text-blue-700' : 'text-zinc-700 hover:bg-zinc-50'
              )}
            >
              <span className="truncate">{d}</span>
              {value === d ? <Check className="h-4 w-4" size={16} variant="Bold" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default function OwnerBookingsPage() {
  const { t } = useLanguage()
  const { setMeta } = useShell()
  const user = useAuthStore((s) => s.user)
  const token = useMemo(() => Cookies.get('clinic_auth_token') || null, [])
  const apiUrl = getApiUrl()

  const [loading, setLoading] = useState(true)
  const [list, setList] = useState<BookingItem[]>([])
  const [tab, setTab] = useState<TabKey>('all')
  const [search, setSearch] = useState('')
  const [doctorFilter, setDoctorFilter] = useState<string>('all')
  const bk = ((t as { bookings?: Record<string, string> }).bookings ?? {}) as Record<string, string>

  useEffect(() => {
    setMeta({
      title: t.sidebar.bookings,
      subtitle: '',
    })
  }, [setMeta, t.sidebar.bookings])

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/v1/bookings-manage/clinic`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      setList(res.ok && json?.success ? (json.data ?? []) : [])
    } catch {
      setList([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, token])

  useEffect(() => {
    load()
  }, [load])

  const normalized = useMemo<NormalizedBooking[]>(() => {
    return (list ?? [])
      .map((b) => {
        const dt = b.scheduledAt
          ? new Date(b.scheduledAt)
          : new Date(`${b.scheduledDate}T${b.scheduledTime}:00`)
        return { ...b, _dt: dt }
      })
      .sort((a, b) => b._dt.getTime() - a._dt.getTime())
  }, [list])

  const doctorNames = useMemo(() => {
    const set = new Set<string>()
    normalized.forEach((b) => b.doctorName && set.add(b.doctorName))
    return Array.from(set).sort()
  }, [normalized])

  const stats = useMemo(() => {
    const now = new Date()
    return {
      total: normalized.length,
      today: normalized.filter((b) => isSameDay(b._dt, now) && b.status !== 'cancelled').length,
      waiting: normalized.filter((b) => b._dt.getTime() >= now.getTime() && b.status !== 'cancelled').length,
      pending: normalized.filter((b) => b.status === 'pending').length,
      confirmed: normalized.filter((b) => b.status === 'confirmed').length,
      completed: normalized.filter((b) => b.status === 'completed').length,
    }
  }, [normalized])

  const filtered = useMemo(() => {
    const now = new Date()
    const q = search.trim().toLowerCase()
    return normalized.filter((b) => {
      if (doctorFilter !== 'all' && b.doctorName !== doctorFilter) return false
      if (q) {
        const haystack = `${b.doctorName ?? ''} ${b.serviceTitle ?? ''} ${b.branchName ?? ''}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (tab === 'all') return true
      if (tab === 'cancelled') return b.status === 'cancelled'
      if (tab === 'past') return b._dt.getTime() < now.getTime() && b.status !== 'cancelled'
      if (tab === 'today') return isSameDay(b._dt, now) && b.status !== 'cancelled'
      return b._dt.getTime() >= now.getTime() && b.status !== 'cancelled'
    })
  }, [normalized, tab, search, doctorFilter])

  const statusMeta = (status: string) =>
    STATUS_META[status] ?? { label: status, dot: 'bg-zinc-400', text: 'text-zinc-700' }

  const role = String((user as { role?: string } | null)?.role ?? '')
  const canSee =
    role === 'owner' || role === 'admin' || role === 'super_admin' || role.startsWith('clinic_')
  if (user && !canSee) {
    return <div className="py-16 text-center text-zinc-500">{bk.forbidden ?? "Ruxsat yo'q"}</div>
  }

  const tabs: { key: TabKey; label: string; badge?: number }[] = [
    { key: 'all', label: bk.all ?? 'Barchasi' },
    { key: 'today', label: bk.today ?? 'Bugun', badge: stats.today },
    { key: 'upcoming', label: bk.upcoming ?? 'Kutilmoqda', badge: stats.waiting },
    { key: 'past', label: bk.past ?? "O'tganlar" },
    { key: 'cancelled', label: bk.cancelled ?? 'Bekor qilingan' },
  ]

  const kpis = [
    { label: bk.total ?? 'Jami', value: stats.total },
    { label: bk.today ?? 'Bugun', value: stats.today },
    { label: bk.statusPending ?? 'Kutilmoqda', value: stats.pending },
    { label: bk.statusConfirmed ?? 'Tasdiqlangan', value: stats.confirmed },
    { label: bk.statusCompleted ?? 'Yakunlangan', value: stats.completed },
  ]

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={t.sidebar.bookings}
        caption={bk.allBookings ?? 'Barcha shifokorlarning bronlari'}
        actions={
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-[14px] border bg-[color:var(--surface)] px-4 text-sm font-semibold text-[color:var(--text-1)] transition hover:bg-[color:var(--surface-muted)] disabled:opacity-60"
            style={{ borderColor: 'var(--sy-border)' }}
          >
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              size={16}
              color="var(--text-3)"
              variant="Linear"
            />
            {bk.refresh ?? 'Yangilash'}
          </button>
        }
      />

      {/* Shared KPI strip */}
      <div
        className="rounded-[20px] border bg-[color:var(--surface)] shadow-[var(--shadow-card)]"
        style={{ borderColor: 'var(--sy-border)' }}
      >
        <div className="grid grid-cols-2 divide-y sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-5 lg:divide-x" style={{ borderColor: 'var(--sy-border)' }}>
          {kpis.map((kpi, idx) => (
            <div
              key={kpi.label}
              className={cn(
                'px-5 py-4',
                idx >= 2 && 'sm:border-t lg:border-t-0'
              )}
              style={{ borderColor: 'var(--sy-border)' }}
            >
              <p className="text-sm text-[color:var(--text-2)]">{kpi.label}</p>
              <p className="mt-1 text-2xl font-bold text-[color:var(--text-1)]">{kpi.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Table panel */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-zinc-200 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-0 overflow-x-auto">
            {tabs.map((x) => (
              <button
                key={x.key}
                type="button"
                onClick={() => setTab(x.key)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-1.5 text-sm transition-colors',
                  tab === x.key
                    ? 'border-zinc-900 font-medium text-zinc-900'
                    : 'border-transparent text-zinc-500 hover:text-zinc-700'
                )}
              >
                {x.label}
                {typeof x.badge === 'number' ? (
                  <span
                    className={cn(
                      'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold',
                      tab === x.key
                        ? 'bg-blue-700 text-white'
                        : 'bg-zinc-100 text-zinc-600'
                    )}
                  >
                    {x.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="hidden text-xs text-zinc-500 lg:inline">
              Jami: <span className="font-semibold text-zinc-800">{filtered.length}</span>
            </span>
            <div className="flex h-9 w-full items-center gap-1.5 rounded-lg border border-zinc-200 px-3 text-sm text-zinc-500 sm:w-56">
              <Search className="h-3.5 w-3.5 shrink-0" size={14} variant="Linear" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={bk.searchPlaceholder ?? 'Shifokor yoki xizmat...'}
                className="w-full bg-transparent text-sm text-zinc-800 outline-none placeholder:text-zinc-400"
              />
            </div>
            <DoctorFilter
              value={doctorFilter}
              options={doctorNames}
              allLabel={bk.allDoctors ?? 'Barcha shifokorlar'}
              onChange={setDoctorFilter}
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-0 divide-y divide-zinc-100 p-0">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-4">
                <div className="h-8 w-8 animate-pulse rounded-full bg-zinc-100" />
                <div className="h-3 flex-1 animate-pulse rounded bg-zinc-100" />
                <div className="h-3 w-20 animate-pulse rounded bg-zinc-100" />
                <div className="h-3 w-16 animate-pulse rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Calendar className="h-7 w-7" size={28} variant="Bold" />
            </div>
            <p className="text-sm font-semibold text-zinc-900">{bk.noBookings ?? "Bronlar yo'q"}</p>
            <p className="mt-1 max-w-sm text-sm text-zinc-500">
              {bk.noBookingsHint ?? "Tanlangan filtrlar bo'yicha bron topilmadi"}
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-b border-zinc-100 hover:bg-transparent">
                <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Bron
                </TableHead>
                <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Sana / vaqt
                </TableHead>
                <TableHead className="h-9 px-4 text-xs font-medium uppercase tracking-wide text-zinc-400">
                  Holat
                </TableHead>
                <TableHead className="h-9 w-28 px-4 text-right text-xs font-medium uppercase tracking-wide text-zinc-400">
                  
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((b) => {
                const st = statusMeta(b.status)
                return (
                  <TableRow
                    key={b._id}
                    className="border-b border-zinc-100 transition-colors last:border-0 hover:bg-zinc-50"
                  >
                    <TableCell className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                          {initials(b.doctorName)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-900">
                            {b.doctorName || '—'}
                          </p>
                          <p className="truncate text-xs text-zinc-500">
                            {b.serviceTitle || '—'}
                            {b.branchName ? ` · ${b.branchName}` : ''}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1.5 text-sm text-zinc-700">
                          <Calendar className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                          {b.scheduledDate}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                          <Clock className="h-3 w-3 text-zinc-400" size={12} variant="Linear" />
                          {b.scheduledTime}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3">
                      <div className="inline-flex items-center gap-1.5">
                        <span className={cn('h-1.5 w-1.5 rounded-full', st.dot)} />
                        <span className={cn('text-sm', st.text)}>{st.label}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
                      <Link
                        href={`/dashboard/bookings/${b._id}`}
                        className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:text-blue-800"
                      >
                        {bk.details ?? 'Batafsil'}
                        <ArrowRight className="h-3.5 w-3.5" size={14} variant="Linear" />
                      </Link>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}

        {!loading ? (
          <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5">
            <p className="text-xs text-zinc-500">
              Jadvaldagi jami:{' '}
              <span className="font-semibold text-zinc-800">{filtered.length}</span> ta bron
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
