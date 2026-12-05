import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight2,
  Calendar,
  Add,
  Profile2User,
  Clock,
  Hospital,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { getMyBookings } from '@/lib/api'
import { formatDateUz } from '@/data/home-mock'
import { formatBookingPrice } from '@/lib/booking-price'
import { cn } from '@/lib/cn'

type Tab = 'upcoming' | 'completed' | 'cancelled'

type BookingStatus =
  | 'Kutilmoqda'
  | 'Tasdiqlangan'
  | 'Bemor kelgan'
  | 'Davomida'
  | 'Tugatildi'
  | 'Bekor qilingan'

type BookingCard = {
  id: string
  title: string
  doctor: string
  clinic: string
  date: string
  time: string
  status: BookingStatus
  priceLabel: string
  rawStatus: string
}

const TABS: { id: Tab; label: string }[] = [
  { id: 'upcoming', label: 'Kelgusi' },
  { id: 'completed', label: "Oʻtgan" },
  { id: 'cancelled', label: 'Bekor' },
]

function mapStatus(raw: string): BookingStatus {
  const s = String(raw || '').toLowerCase()
  if (s.includes('cancel')) return 'Bekor qilingan'
  if (s.includes('complete') || s.includes('done') || s.includes('finish')) return 'Tugatildi'
  if (s.includes('progress') || s.includes('ongoing')) return 'Davomida'
  if (s.includes('arriv')) return 'Bemor kelgan'
  if (s.includes('confirm') || s.includes('approved')) return 'Tasdiqlangan'
  if (s.includes('pending') || s.includes('wait')) return 'Kutilmoqda'
  return 'Tasdiqlangan'
}

function statusDot(status: BookingStatus) {
  switch (status) {
    case 'Kutilmoqda':
      return 'bg-[color:var(--amber)]'
    case 'Tasdiqlangan':
      return 'bg-[color:var(--blue)]'
    case 'Bemor kelgan':
      return 'bg-[color:var(--blue-light)]'
    case 'Davomida':
      return 'bg-[color:var(--amber)]'
    case 'Tugatildi':
      return 'bg-[color:var(--ok)]'
    case 'Bekor qilingan':
      return 'bg-[color:var(--err)]'
    default:
      return 'bg-[color:var(--ink-3)]'
  }
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
}

function dateBlock(iso: string) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return { day: '—', month: '' }
  const formatted = formatDateUz(iso) // DD.MM.YYYY
  const [d, m] = formatted.split('.')
  return { day: d || '—', month: m || '' }
}

function AppointmentsSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-36 w-full rounded-[28px]" />
      ))}
    </div>
  )
}

export function AppointmentsPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('upcoming')
  const [items, setItems] = useState<BookingCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(false)
    getMyBookings()
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.bookings || d?.items || []
        const mapped = (list as Record<string, unknown>[])
          .map((b) => {
            const consultationPrice = (b.consultationPrice ?? null) as {
              amount?: number
              minAmount?: number
              maxAmount?: number
            } | null
            const finalPrice = typeof b.price === 'number' ? b.price : null
            return {
              id: String(b._id || b.id || ''),
              title: String(b.serviceTitle || 'Xizmat'),
              doctor: String(b.doctorName || ''),
              clinic: String(b.clinicDisplayName || ''),
              date: String(b.scheduledDate || ''),
              time: String(b.scheduledTime || '').slice(0, 5),
              status: mapStatus(String(b.status || '')),
              priceLabel: formatBookingPrice(consultationPrice, finalPrice),
              rawStatus: String(b.status || ''),
            }
          })
          .filter((b) => b.id)
        setItems(mapped)
      })
      .catch(() => {
        setItems([])
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    return items
      .filter((b) => {
        if (tab === 'cancelled')
          return b.rawStatus.toLowerCase().includes('cancel') || b.status === 'Bekor qilingan'
        if (tab === 'completed')
          return (
            b.rawStatus.toLowerCase().includes('complete') ||
            b.rawStatus.toLowerCase().includes('done') ||
            b.status === 'Tugatildi'
          )
        return !(
          b.rawStatus.toLowerCase().includes('cancel') ||
          b.rawStatus.toLowerCase().includes('complete') ||
          b.rawStatus.toLowerCase().includes('done') ||
          b.status === 'Bekor qilingan' ||
          b.status === 'Tugatildi'
        )
      })
      .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  }, [items, tab])

  const counts = useMemo(() => {
    let upcoming = 0
    let completed = 0
    let cancelled = 0
    for (const b of items) {
      const raw = b.rawStatus.toLowerCase()
      if (raw.includes('cancel') || b.status === 'Bekor qilingan') cancelled += 1
      else if (
        raw.includes('complete') ||
        raw.includes('done') ||
        b.status === 'Tugatildi'
      )
        completed += 1
      else upcoming += 1
    }
    return { upcoming, completed, cancelled }
  }, [items])

  return (
    <div className="space-y-5 pb-2">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            Hisobingiz
          </p>
          <h1 className="mt-1 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
            Bronlar
          </h1>
          <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
            {loading
              ? 'Yuklanmoqda…'
              : items.length
                ? `${items.length} ta bron`
                : 'Hali bron yoʻq'}
          </p>
        </div>
        <button
          type="button"
          aria-label="Yangi bron"
          onClick={() => navigate('/clinics')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
        >
          <Add size={20} color="var(--ink)" variant="Linear" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => {
          const active = tab === t.id
          const count =
            t.id === 'upcoming'
              ? counts.upcoming
              : t.id === 'completed'
                ? counts.completed
                : counts.cancelled
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'flex h-10 shrink-0 items-center gap-2 rounded-full border-[1.5px] px-4 text-[13px] font-semibold transition active:scale-95 sy-ring',
                active
                  ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                  : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink-2)]'
              )}
            >
              {t.label}
              {!loading ? (
                <span
                  className={cn(
                    'tabular-nums',
                    active ? 'text-white/70' : 'text-[color:var(--ink-3)]'
                  )}
                >
                  {count}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* List */}
      {loading ? (
        <AppointmentsSkeleton />
      ) : error ? (
        <ErrorState onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            tab === 'upcoming'
              ? 'Kelgusi bron yoʻq'
              : tab === 'completed'
                ? 'Oʻtgan bron yoʻq'
                : 'Bekor qilinganlar yoʻq'
          }
          caption="Yangi qabulga yoziling — bu yerda koʻrinadi."
          actionLabel="Bron qilish"
          onAction={() => navigate('/clinics')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const { day, month } = dateBlock(b.date)
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => navigate(`/appointment/${b.id}`)}
                className="w-full overflow-hidden rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.99] sy-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
                    <span className={cn('h-1.5 w-1.5 rounded-full', statusDot(b.status))} />
                    {b.status}
                  </span>
                  <div className="flex min-w-[56px] flex-col items-center rounded-[16px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] px-2.5 py-1.5">
                    <span className="text-[11px] font-semibold text-[color:var(--ink-3)]">
                      {month ? `${day}.${month}` : day}
                    </span>
                    <span className="text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                      {b.time || '—'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--blue)] text-[13px] font-semibold text-white">
                    {b.doctor ? (
                      initials(b.doctor) || (
                        <Profile2User size={20} color="#fff" variant="Bulk" />
                      )
                    ) : (
                      <Hospital size={20} color="#fff" variant="Bulk" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[color:var(--ink)]">
                      {b.title}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-medium text-[color:var(--ink-2)]">
                      {[b.doctor, b.clinic].filter(Boolean).join(' · ') || 'Klinika'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[color:var(--line)] pt-3">
                  <div className="flex items-center gap-3 text-[12px] font-medium text-[color:var(--ink-3)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={14} color="var(--ink-3)" variant="Linear" />
                      {b.date ? formatDateUz(b.date) : '—'}
                    </span>
                    {b.time ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock size={14} color="var(--ink-3)" variant="Linear" />
                        {b.time}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {b.priceLabel ? (
                      <span className="max-w-[140px] truncate text-right text-[13px] font-semibold tabular-nums text-[color:var(--ink)]">
                        {b.priceLabel}
                      </span>
                    ) : null}
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                      <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
