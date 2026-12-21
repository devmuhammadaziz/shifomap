import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Building,
  Calendar,
  Call,
  Clock,
  Hospital,
  Profile2User,
  Refresh,
  CloseCircle,
  ScanBarcode,
} from 'iconsax-react'
import { ErrorState, Input, Sheet, Skeleton, useToast } from '@/components/ui'
import { cancelBooking, getBookingById } from '@/lib/api'
import { formatDateUz } from '@/data/home-mock'
import { formatSom } from '@/lib/loyalty'
import { formatBookingPrice } from '@/lib/booking-price'
import { openPhoneDialer } from '@/lib/phone'
import { cn } from '@/lib/cn'

type BookingStatus =
  | 'Kutilmoqda'
  | 'Tasdiqlangan'
  | 'Bemor kelgan'
  | 'Davomida'
  | 'Tugatildi'
  | 'Bekor qilingan'

type BookingView = {
  id: string
  status: BookingStatus
  rawStatus: string
  serviceTitle: string
  serviceId: string
  doctorName: string
  doctorId: string
  clinicName: string
  clinicId: string
  branchName: string
  branchId: string
  date: string
  time: string
  durationMin: number
  priceLabel: string
  loyalty: {
    mode: 'discount' | 'cashback' | 'none'
    percent: number
    discountAmount: number
    payableAmount: number
    cashbackAmount: number
  } | null
  cancelReason: string
  cancelledAt: string
  phone: string
}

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

function CircleBtn({
  onClick,
  label,
  children,
}: {
  onClick?: () => void
  label: string
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
    >
      {children}
    </button>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
}

function DetailSkeleton() {
  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] px-4 pt-4">
      <Skeleton className="h-11 w-11 rounded-full" />
      <Skeleton className="mt-4 h-8 w-2/3" />
      <Skeleton className="mt-6 h-40 w-full rounded-[28px]" />
      <Skeleton className="mt-4 h-56 w-full rounded-[28px]" />
    </div>
  )
}

function mapBooking(raw: Record<string, unknown>): BookingView {
  const consultationPrice = (raw.consultationPrice ?? null) as {
    amount?: number
    minAmount?: number
    maxAmount?: number
  } | null
  const finalPrice =
    typeof raw.price === 'number'
      ? raw.price
      : typeof raw.priceUzs === 'number'
        ? raw.priceUzs
        : null
  const cancel = (raw.cancel || {}) as { reason?: string; cancelledAt?: string }
  return {
    id: String(raw._id || raw.id || ''),
    status: mapStatus(String(raw.status || '')),
    rawStatus: String(raw.status || ''),
    serviceTitle: String(raw.serviceTitle || 'Xizmat'),
    serviceId: String(raw.serviceId || ''),
    doctorName: String(raw.doctorName || ''),
    doctorId: String(raw.doctorId || ''),
    clinicName: String(raw.clinicDisplayName || ''),
    clinicId: String(raw.clinicId || ''),
    branchName: String(raw.branchName || ''),
    branchId: String(raw.branchId || ''),
    date: String(raw.scheduledDate || ''),
    time: String(raw.scheduledTime || '').slice(0, 5),
    durationMin: Number(raw.durationMin || 0),
    priceLabel: formatBookingPrice(consultationPrice, finalPrice),
    loyalty: (raw.loyalty as BookingView['loyalty']) ?? null,
    cancelReason: String(cancel.reason || ''),
    cancelledAt: String(cancel.cancelledAt || ''),
    phone: String(
      (raw.contacts as { phone?: string } | undefined)?.phone ||
        raw.clinicPhone ||
        ''
    ),
  }
}

export function AppointmentDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [booking, setBooking] = useState<BookingView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [showCancel, setShowCancel] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    if (!id) return
    setLoading(true)
    setError(false)
    getBookingById(id)
      .then((d) => {
        const mapped = mapBooking((d || {}) as Record<string, unknown>)
        if (!mapped.id) {
          setBooking(null)
          setError(true)
          return
        }
        setBooking(mapped)
      })
      .catch(() => {
        setBooking(null)
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const canCancel =
    !!booking &&
    !['cancelled', 'completed', 'done', 'finished'].some((s) =>
      booking.rawStatus.toLowerCase().includes(s)
    ) &&
    booking.status !== 'Bekor qilingan' &&
    booking.status !== 'Tugatildi'

  const onCancel = async () => {
    if (!booking) return
    setBusy(true)
    try {
      await cancelBooking(booking.id, reason.trim() || undefined)
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium')
      } catch {
        /* ignore */
      }
      toast.show('Bron bekor qilindi', 'ok')
      setShowCancel(false)
      setReason('')
      load()
    } catch (e) {
      toast.show(e instanceof Error ? e.message : 'Bekor qilib boʻlmadi', 'err')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !booking) return <DetailSkeleton />

  if (error && !booking) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-4 py-8">
        <CircleBtn label="Orqaga" onClick={() => navigate(-1)}>
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </CircleBtn>
        <div className="mt-6">
          <ErrorState onRetry={load} />
        </div>
      </div>
    )
  }

  if (!booking) return null

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-[calc(24px+var(--safe-bottom))]">
      <header
        className="px-4 pb-2"
        style={{ paddingTop: 'max(12px, var(--safe-top))' }}
      >
        <div className="flex items-start gap-3">
          <CircleBtn label="Orqaga" onClick={() => navigate(-1)}>
            <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
          </CircleBtn>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Bron
            </p>
            <h1 className="mt-0.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              Tafsilot
            </h1>
          </div>
        </div>
      </header>

      <div className="space-y-4 px-4 pt-2">
        {/* Hero status / datetime card */}
        <div className="rounded-[28px] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
            <span className={cn('h-1.5 w-1.5 rounded-full', statusDot(booking.status))} />
            {booking.status}
          </span>

          <h2 className="mt-4 text-[22px] font-semibold leading-snug tracking-[-0.02em] text-[color:var(--ink)]">
            {booking.serviceTitle}
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-[20px] bg-[color:var(--canvas)] px-3 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[color:var(--ink-3)]">
                <Calendar size={14} color="var(--ink-3)" variant="Linear" />
                Sana
              </div>
              <p className="mt-1.5 text-[16px] font-semibold tabular-nums text-[color:var(--ink)]">
                {booking.date ? formatDateUz(booking.date) : '—'}
              </p>
            </div>
            <div className="rounded-[20px] bg-[color:var(--canvas)] px-3 py-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[color:var(--ink-3)]">
                <Clock size={14} color="var(--ink-3)" variant="Linear" />
                Vaqt
              </div>
              <p className="mt-1.5 text-[16px] font-semibold tabular-nums text-[color:var(--ink)]">
                {booking.time || '—'}
                {booking.durationMin > 0 ? (
                  <span className="ml-1 text-[12px] font-medium text-[color:var(--ink-3)]">
                    · {booking.durationMin} daq
                  </span>
                ) : null}
              </p>
            </div>
          </div>

          {booking.priceLabel ? (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-[color:var(--line)] pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
                Narx
              </p>
              <p className="max-w-[70%] text-right text-[16px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
                {booking.priceLabel}
              </p>
            </div>
          ) : null}
          {booking.loyalty?.mode === 'discount' && booking.loyalty.discountAmount > 0 ? (
            <div className="mt-2 flex items-center justify-between gap-3 text-[14px]">
              <p className="font-medium text-[#BE123C]">Chegirma {booking.loyalty.percent}% bilan to‘lanadi</p>
              <p className="font-semibold tabular-nums text-[color:var(--ink)]">{formatSom(booking.loyalty.payableAmount)}</p>
            </div>
          ) : booking.loyalty?.mode === 'cashback' && booking.loyalty.cashbackAmount > 0 ? (
            <div className="mt-2 flex items-center justify-between gap-3 text-[14px]">
              <p className="font-medium text-[#047857]">Keshbek {booking.loyalty.percent}% tashrifdan keyin</p>
              <p className="font-semibold tabular-nums text-[#047857]">+{formatSom(booking.loyalty.cashbackAmount)}</p>
            </div>
          ) : null}
        </div>

        {/* People / place */}
        <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          {booking.doctorName ? (
            <button
              type="button"
              disabled={!booking.doctorId || !booking.clinicId}
              onClick={() => {
                if (booking.doctorId && booking.clinicId) {
                  navigate(
                    `/doctor/${booking.doctorId}?clinicId=${encodeURIComponent(booking.clinicId)}`
                  )
                }
              }}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring disabled:active:bg-transparent"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--blue)] text-[13px] font-semibold text-white">
                {initials(booking.doctorName) || (
                  <Profile2User size={20} color="#fff" variant="Bulk" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Shifokor</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {booking.doctorName}
                </p>
              </div>
              {booking.doctorId && booking.clinicId ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                  <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                </span>
              ) : null}
            </button>
          ) : null}

          {booking.clinicName ? (
            <button
              type="button"
              disabled={!booking.clinicId}
              onClick={() => {
                if (booking.clinicId) navigate(`/clinic/${booking.clinicId}`)
              }}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring disabled:active:bg-transparent',
                booking.doctorName && 'border-t border-[color:var(--line)]'
              )}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                <Building size={20} color="var(--blue)" variant="Bulk" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Klinika</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {booking.clinicName}
                </p>
                {booking.branchName ? (
                  <p className="mt-0.5 truncate text-[12px] font-medium text-[color:var(--ink-3)]">
                    {booking.branchName}
                  </p>
                ) : null}
              </div>
              {booking.clinicId ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                  <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                </span>
              ) : null}
            </button>
          ) : null}

          {booking.serviceId ? (
            <button
              type="button"
              onClick={() => navigate(`/service/${booking.serviceId}`)}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                (booking.doctorName || booking.clinicName) && 'border-t border-[color:var(--line)]'
              )}
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                <Hospital size={20} color="var(--blue)" variant="Bulk" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Xizmat</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {booking.serviceTitle}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
              </span>
            </button>
          ) : null}
        </div>

        {booking.status === 'Bekor qilingan' && booking.cancelReason ? (
          <div className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
              Bekor sababi
            </p>
            <p className="mt-2 text-[14px] font-medium text-[color:var(--ink-2)]">
              {booking.cancelReason}
            </p>
          </div>
        ) : null}

        {/* Actions */}
        <div className="space-y-3 pb-4">
          {booking.clinicId && (booking.status === 'Kutilmoqda' || booking.status === 'Tasdiqlangan') ? (
            <button
              type="button"
              onClick={() => navigate(`/loyalty/qr/clinic/${booking.clinicId}`)}
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[color:var(--ink)] text-[15px] font-semibold text-white transition active:scale-[0.98] sy-ring"
            >
              <ScanBarcode size={18} color="#fff" variant="Linear" />
              Qabulxonada QR ko‘rsatish
            </button>
          ) : null}
          {booking.clinicId && booking.serviceId ? (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/book?clinicId=${encodeURIComponent(booking.clinicId)}&serviceId=${encodeURIComponent(booking.serviceId)}${
                    booking.doctorId
                      ? `&doctorId=${encodeURIComponent(booking.doctorId)}`
                      : ''
                  }`
                )
              }
              className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[color:var(--blue)] text-[15px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
            >
              <Refresh size={18} color="#fff" variant="Linear" />
              Qayta bron
            </button>
          ) : null}

          {booking.phone ? (
            <button
              type="button"
              onClick={() => openPhoneDialer(booking.phone)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[color:var(--ink)] text-[14px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
            >
              <Call size={18} color="var(--ink)" variant="Linear" />
              Klinikaga qoʻngʻiroq
            </button>
          ) : null}

          {canCancel ? (
            <button
              type="button"
              onClick={() => setShowCancel(true)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[color:var(--err)] text-[14px] font-semibold text-[color:var(--err)] transition active:scale-[0.98] sy-ring"
            >
              <CloseCircle size={18} color="var(--err)" variant="Linear" />
              Bronni bekor qilish
            </button>
          ) : null}
        </div>
      </div>

      <Sheet
        open={showCancel}
        onClose={() => {
          if (!busy) setShowCancel(false)
        }}
        title="Bronni bekor qilish"
      >
        <p className="mb-4 text-[14px] font-medium text-[color:var(--ink-2)]">
          Rostdan ham bu bronni bekor qilmoqchimisiz?
        </p>
        <Input
          placeholder="Sabab (ixtiyoriy)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowCancel(false)}
            className="flex h-12 flex-1 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] text-[14px] font-semibold text-[color:var(--ink)] sy-ring"
          >
            Orqaga
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onCancel()}
            className="flex h-12 flex-1 items-center justify-center rounded-full bg-[color:var(--err)] text-[14px] font-semibold text-white sy-ring"
          >
            {busy ? '…' : 'Bekor qilish'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}
