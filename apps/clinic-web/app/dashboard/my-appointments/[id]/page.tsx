'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import Link from 'next/link'
import { getApiUrl } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { useShell } from '@/components/shell-context'
import { useToast } from '@/contexts/toast-context'
import { ArrowLeft, Building2, Calendar, Clock, MapPin, RefreshCw, Stethoscope, User } from '@/components/icons'
import { cn } from '@/lib/utils'

type PriceObj = { amount?: number; minAmount?: number; maxAmount?: number; currency?: string } | number | null

type BookingDetail = {
  _id: string
  status: string
  scheduledDate?: string
  scheduledTime?: string
  scheduledAt?: string | null
  clinicDisplayName?: string
  doctorName?: string | null
  serviceTitle?: string | null
  branchName?: string | null
  patientName?: string | null
  patientPhone?: string | null
  durationMin?: number | null
  consultationPrice?: PriceObj
  price?: number | null
  cancel?: { reason?: string | null; cancelledAt?: string | null } | null
  statusHistory?: Array<{ type: string; at?: string | null }>
}

type Medicine = {
  key?: string
  name?: string
  dosage?: string
  durationDays?: number
  timesPerDay?: number
  notes?: string
}

const STATUS_UI: Record<string, { label: string; badge: string; dot: string }> = {
  pending: { label: 'Kutilmoqda', badge: 'bg-amber-50 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  confirmed: { label: 'Tasdiqlangan', badge: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-500' },
  patient_arrived: { label: 'Bemor keldi', badge: 'bg-violet-50 text-violet-700 border-violet-200', dot: 'bg-violet-500' },
  in_progress: { label: 'Davomida', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200', dot: 'bg-cyan-500' },
  completed: { label: 'Yakunlangan', badge: 'bg-green-50 text-green-700 border-green-200', dot: 'bg-green-500' },
  cancelled: { label: 'Bekor qilingan', badge: 'bg-red-50 text-red-700 border-red-200', dot: 'bg-red-500' },
}

function extractPrice(p?: PriceObj, fallback?: number | null): number | null {
  if (typeof fallback === 'number' && !Number.isNaN(fallback) && fallback > 0) return fallback
  if (p == null) return null
  if (typeof p === 'number') return Number.isNaN(p) || p <= 0 ? null : p
  if (typeof p.amount === 'number' && p.amount > 0) return p.amount
  if (typeof p.minAmount === 'number' && typeof p.maxAmount === 'number') {
    return Math.round((p.minAmount + p.maxAmount) / 2)
  }
  if (typeof p.minAmount === 'number' && p.minAmount > 0) return p.minAmount
  if (typeof p.maxAmount === 'number' && p.maxAmount > 0) return p.maxAmount
  return null
}

function formatUzs(n: number | null) {
  if (n == null) return '—'
  return `${Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')} UZS`
}

function initials(name?: string | null) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).slice(0, 2)
  return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || '?'
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-zinc-100 py-3 last:border-0">
      <span className="shrink-0 text-sm text-zinc-500">{label}</span>
      <span className="text-right text-sm font-medium text-zinc-900">{value}</span>
    </div>
  )
}

export default function DoctorBookingDetailPage() {
  const { t } = useLanguage()
  const { toast } = useToast()
  const { setMeta } = useShell()
  const params = useParams<{ id: string }>()
  const id = params.id
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const token = useMemo(() => Cookies.get('clinic_auth_token') || null, [])
  const apiUrl = getApiUrl()

  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [booking, setBooking] = useState<BookingDetail | null>(null)
  const [rx, setRx] = useState<{ medicines?: Medicine[] } | null>(null)
  const [error, setError] = useState(false)

  const bk = ((t as { bookings?: Record<string, string> }).bookings ?? {}) as Record<string, string>
  const isDoctor = (user as { role?: string } | null)?.role === 'doctor'

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    setError(false)
    try {
      const res = await fetch(`${apiUrl}/v1/bookings-manage/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (res.ok && json?.success) setBooking(json.data)
      else {
        setBooking(null)
        setError(true)
      }
      const rxRes = await fetch(`${apiUrl}/v1/prescriptions/booking/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const rxJson = await rxRes.json()
      setRx(rxRes.ok && rxJson?.success ? rxJson.data : null)
    } catch {
      setBooking(null)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [apiUrl, id, token])

  const action = useCallback(
    async (path: string) => {
      if (!token) return
      setActing(true)
      try {
        const res = await fetch(`${apiUrl}/v1/bookings-manage/${id}/${path}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: path === 'cancel' ? JSON.stringify({ reason: null }) : undefined,
        })
        const json = await res.json().catch(() => null)
        if (!res.ok || !json?.success) {
          toast(json?.error ?? (bk.actionFailed ?? "Amalni bajarib bo'lmadi"), 'error')
          return
        }
        toast(bk.actionSuccess ?? 'Bajarildi', 'success')
        await load()
      } catch {
        toast(bk.actionFailed ?? "Amalni bajarib bo'lmadi", 'error')
      } finally {
        setActing(false)
      }
    },
    [apiUrl, id, token, load, toast, bk]
  )

  useEffect(() => {
    setMeta({ title: bk.bookingDetails ?? 'Qabul tafsilotlari', subtitle: '' })
  }, [setMeta, bk.bookingDetails])

  useEffect(() => {
    if (!isDoctor) return
    load()
  }, [load, isDoctor])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-zinc-100" />
        <div className="h-40 animate-pulse rounded-xl bg-zinc-100" />
        <div className="h-56 animate-pulse rounded-xl bg-zinc-100" />
      </div>
    )
  }

  if (error || !booking) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-zinc-900">{bk.notFound ?? 'Topilmadi'}</p>
        <button
          type="button"
          onClick={() => router.push('/dashboard/my-appointments')}
          className="mt-4 text-sm font-medium text-blue-700 hover:underline"
        >
          Qabullarga qaytish
        </button>
      </div>
    )
  }

  const st = STATUS_UI[booking.status] ?? {
    label: booking.status,
    badge: 'bg-zinc-50 text-zinc-700 border-zinc-200',
    dot: 'bg-zinc-400',
  }
  const price = extractPrice(booking.consultationPrice, booking.price)
  const doctor = booking.doctorName || '—'
  const service = booking.serviceTitle || '—'
  const canWriteRx = booking.status === 'in_progress' || booking.status === 'completed'

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => router.push('/dashboard/my-appointments')}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" size={16} variant="Linear" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">Qabul tafsilotlari</h1>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
                  st.badge
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', st.dot)} />
                {st.label}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-500">
              {booking.patientName || 'Bemor'} · {booking.scheduledDate} {booking.scheduledTime}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <RefreshCw className="h-4 w-4 text-zinc-500" size={16} variant="Linear" />
            {bk.refresh ?? 'Yangilash'}
          </button>
          {booking.status === 'pending' ? (
            <button
              type="button"
              disabled={acting}
              onClick={() => action('confirm')}
              className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {bk.confirm ?? 'Tasdiqlash'}
            </button>
          ) : null}
          {booking.status === 'confirmed' || booking.status === 'patient_arrived' ? (
            <button
              type="button"
              disabled={acting}
              onClick={() => action('start')}
              className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {bk.start ?? 'Boshlash'}
            </button>
          ) : null}
          {booking.status === 'in_progress' ? (
            <button
              type="button"
              disabled={acting}
              onClick={() => action('finish')}
              className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {bk.finish ?? 'Tugatish'}
            </button>
          ) : null}
          {canWriteRx ? (
            <Link
              href={`/dashboard/my-appointments/prescription/${booking._id}`}
              className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              {bk.prescription ?? 'Retsept'}
            </Link>
          ) : null}
          {booking.status !== 'cancelled' && booking.status !== 'completed' ? (
            <button
              type="button"
              disabled={acting}
              onClick={() => action('cancel')}
              className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              {bk.cancel ?? 'Bekor qilish'}
            </button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold text-zinc-900">{bk.details ?? "Asosiy ma'lumotlar"}</p>
            <div className="mt-2">
              <InfoRow label={bk.clinic ?? 'Klinika'} value={booking.clinicDisplayName || '—'} />
              <InfoRow
                label="Bemor"
                value={
                  <span className="inline-flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[10px] font-semibold text-blue-700">
                      {initials(booking.patientName)}
                    </span>
                    {booking.patientName || '—'}
                  </span>
                }
              />
              <InfoRow label={bk.doctor ?? 'Shifokor'} value={doctor} />
              <InfoRow label={bk.service ?? 'Xizmat'} value={service} />
              <InfoRow
                label="Filial"
                value={
                  booking.branchName ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                      {booking.branchName}
                    </span>
                  ) : (
                    '—'
                  )
                }
              />
              <InfoRow
                label="Sana"
                value={
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                    {booking.scheduledDate || '—'}
                  </span>
                }
              />
              <InfoRow
                label="Vaqt"
                value={
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                    {booking.scheduledTime || '—'}
                    {booking.durationMin ? ` · ${booking.durationMin} daq` : ''}
                  </span>
                }
              />
              <InfoRow label="Narx" value={formatUzs(price)} />
              <InfoRow label={bk.status ?? 'Holat'} value={st.label} />
              {booking.patientPhone ? <InfoRow label="Telefon" value={booking.patientPhone} /> : null}
              {booking.cancel?.reason ? <InfoRow label="Bekor sababi" value={booking.cancel.reason} /> : null}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-zinc-900">{bk.prescription ?? 'Retsept'}</p>
              {canWriteRx ? (
                <Link
                  href={`/dashboard/my-appointments/prescription/${booking._id}`}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  Retsept yozish →
                </Link>
              ) : null}
            </div>
            {!rx?.medicines?.length ? (
              <div className="mt-4 rounded-lg border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
                <p className="text-sm text-zinc-500">{bk.noPrescription ?? "Retsept yo'q"}</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {rx.medicines.map((m, idx) => (
                  <div key={m.key ?? `${m.name}-${idx}`} className="rounded-lg border border-zinc-200 px-4 py-3">
                    <p className="text-sm font-medium text-zinc-900">
                      {m.name} {m.dosage ? `— ${m.dosage}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {m.durationDays != null ? `${m.durationDays} kun` : null}
                      {m.timesPerDay != null ? ` · ${m.timesPerDay}×/kun` : null}
                    </p>
                    {m.notes ? <p className="mt-1 text-xs text-zinc-600">{m.notes}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold text-zinc-900">Qisqa ko&apos;rinish</p>
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <User size={18} color="currentColor" variant="Bold" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">Bemor</p>
                  <p className="truncate text-sm font-medium text-zinc-900">{booking.patientName || '—'}</p>
                  {booking.patientPhone ? <p className="text-xs text-zinc-500">{booking.patientPhone}</p> : null}
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-200 text-zinc-700">
                  <Building2 size={18} color="currentColor" variant="Bold" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">Xizmat</p>
                  <p className="truncate text-sm font-medium text-zinc-900">{service}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-zinc-50 px-3 py-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <Stethoscope size={18} color="currentColor" variant="Bold" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">Shifokor</p>
                  <p className="truncate text-sm font-medium text-zinc-900">{doctor}</p>
                </div>
              </div>
            </div>
            <div className="mt-4 border-t border-zinc-100 pt-4">
              <p className="text-xs text-zinc-500">To&apos;lov</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">{formatUzs(price)}</p>
            </div>
          </div>

          {booking.statusHistory && booking.statusHistory.length > 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <p className="text-sm font-semibold text-zinc-900">Holat tarixi</p>
              <div className="mt-3 space-y-3">
                {[...booking.statusHistory].reverse().map((h, i) => (
                  <div key={`${h.type}-${h.at}-${i}`} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-700" />
                      {i < booking.statusHistory!.length - 1 ? (
                        <span className="mt-1 w-px flex-1 bg-zinc-200" />
                      ) : null}
                    </div>
                    <div className="pb-2">
                      <p className="text-sm font-medium text-zinc-900">{STATUS_UI[h.type]?.label ?? h.type}</p>
                      <p className="text-xs text-zinc-500">
                        {h.at ? new Date(h.at).toLocaleString('uz-UZ') : '—'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
