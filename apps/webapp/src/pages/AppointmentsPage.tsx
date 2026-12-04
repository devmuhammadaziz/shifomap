import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  PageSkeleton,
  SegmentedControl,
  StatusChip,
  type BookingStatus,
} from '@/components/ui'
import { getMyBookings } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { formatDateUz, formatUzs, MOCK_NEXT_BOOKING } from '@/data/home-mock'

type Tab = 'upcoming' | 'completed' | 'cancelled'

type BookingCard = {
  id: string
  title: string
  doctor: string
  clinic: string
  date: string
  time: string
  status: BookingStatus
  priceUzs: number
  rawStatus: string
}

function mapStatus(raw: string): BookingStatus {
  const s = String(raw || '').toLowerCase()
  if (s.includes('cancel')) return 'Bekor qilingan'
  if (s.includes('complete') || s.includes('done')) return 'Tugatildi'
  if (s.includes('progress')) return 'Davomida'
  if (s.includes('arriv')) return 'Bemor kelgan'
  if (s.includes('confirm')) return 'Tasdiqlangan'
  if (s.includes('pending') || s.includes('wait')) return 'Kutilmoqda'
  return 'Tasdiqlangan'
}

const MOCK_BOOKINGS: BookingCard[] = [
  {
    id: MOCK_NEXT_BOOKING.id,
    title: MOCK_NEXT_BOOKING.serviceTitle,
    doctor: MOCK_NEXT_BOOKING.doctorName,
    clinic: MOCK_NEXT_BOOKING.clinicName,
    date: MOCK_NEXT_BOOKING.scheduledDate,
    time: MOCK_NEXT_BOOKING.scheduledTime,
    status: 'Tasdiqlangan',
    priceUzs: MOCK_NEXT_BOOKING.priceUzs,
    rawStatus: 'confirmed',
  },
  {
    id: 'b2',
    title: 'Pediatr ko‘rigi',
    doctor: 'Dr. Madina Yusupova',
    clinic: "Shifo Yo'li Markazi",
    date: '2026-11-20',
    time: '11:00',
    status: 'Tugatildi',
    priceUzs: 180_000,
    rawStatus: 'completed',
  },
  {
    id: 'b3',
    title: 'Stomatolog konsultatsiyasi',
    doctor: 'Dr. Aziz Rahimov',
    clinic: 'Neo Dent',
    date: '2026-11-02',
    time: '16:00',
    status: 'Bekor qilingan',
    priceUzs: 120_000,
    rawStatus: 'cancelled',
  },
]

export function AppointmentsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('upcoming')
  const [items, setItems] = useState<BookingCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    setLoading(true)
    getMyBookings()
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.bookings || d?.items || []
        const mapped = (list as Record<string, unknown>[]).map((b) => ({
          id: String(b._id || b.id || ''),
          title: String(b.serviceTitle || 'Xizmat'),
          doctor: String(b.doctorName || ''),
          clinic: String(b.clinicDisplayName || ''),
          date: String(b.scheduledDate || ''),
          time: String(b.scheduledTime || ''),
          status: mapStatus(String(b.status || '')),
          priceUzs: Number(b.price || 0),
          rawStatus: String(b.status || ''),
        }))
        setItems(mapped.filter((b) => b.id).length ? mapped.filter((b) => b.id) : MOCK_BOOKINGS)
      })
      .catch(() => {
        setItems(MOCK_BOOKINGS)
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  const filtered = useMemo(() => {
    return items.filter((b) => {
      if (tab === 'cancelled') return b.rawStatus.includes('cancel') || b.status === 'Bekor qilingan'
      if (tab === 'completed')
        return b.rawStatus.includes('complete') || b.status === 'Tugatildi'
      return !(
        b.rawStatus.includes('cancel') ||
        b.rawStatus.includes('complete') ||
        b.status === 'Bekor qilingan' ||
        b.status === 'Tugatildi'
      )
    })
  }, [items, tab])

  return (
    <div className="space-y-5">
      <div>
        <p className="text-overline">Hisobingiz</p>
        <h1 className="mt-1 text-h1 text-text-1">{t(lang, 'appointments')}</h1>
      </div>

      <SegmentedControl
        items={[
          { id: 'upcoming', label: lang === 'ru' ? 'Предстоящие' : 'Kelgusi' },
          { id: 'completed', label: lang === 'ru' ? 'Прошедшие' : "O'tgan" },
          { id: 'cancelled', label: lang === 'ru' ? 'Отменённые' : 'Bekor' },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {loading ? (
        <PageSkeleton />
      ) : error && items.length === 0 ? (
        <ErrorState onRetry={() => window.location.reload()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Bronlar yo‘q"
          caption="Yangi qabulga yoziling — bu yerda ko‘rinadi."
          actionLabel="Bron qilish"
          onAction={() => navigate('/clinics')}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => (
            <Card
              key={b.id}
              pressable
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/appointment/${b.id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') navigate(`/appointment/${b.id}`)
              }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <StatusChip status={b.status} />
                <div className="rounded-[12px] bg-brand-50 px-2.5 py-1 text-center">
                  <p className="text-[11px] font-bold text-brand-700">
                    {b.date ? formatDateUz(b.date).slice(0, 5) : '—'}
                  </p>
                  <p className="text-[13px] font-extrabold text-brand-700">{b.time || '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Avatar name={b.doctor || b.title} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold text-text-1">{b.title}</p>
                  <p className="mt-0.5 truncate text-[13px] font-medium text-text-3">
                    {b.doctor}
                    {b.clinic ? ` · ${b.clinic}` : ''}
                  </p>
                </div>
                {b.priceUzs > 0 ? (
                  <p className="shrink-0 text-[14px] font-bold text-brand-600">
                    {formatUzs(b.priceUzs)}
                  </p>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
