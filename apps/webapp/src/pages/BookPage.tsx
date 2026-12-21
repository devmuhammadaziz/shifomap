import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Calendar,
  Profile2User,
  TickCircle,
  Clock,
  Hospital,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { createBooking, getBookedSlots, getClinicDetail, getServiceById } from '@/lib/api'
import { formatDateUz } from '@/data/home-mock'
import { formatServicePriceLabel } from '@/lib/booking-price'
import { useOfferFor } from '@/components/loyalty'
import { computeQuote, formatSom } from '@/lib/loyalty'
import {
  normalizeBusyPayload,
  slotConflictsWithBusy,
  type BusyInterval,
} from '@/lib/booking-slots'
import { cn } from '@/lib/cn'

const STEPS = ['Shifokor', 'Sana', 'Tasdiqlash'] as const

type DoctorRow = {
  id: string
  name: string
  specialty: string
  avatarUrl: string
  branchIds: string[]
  weekly: Array<{ day: number; from: string; to: string; lunchFrom?: string; lunchTo?: string }>
}

function dateStr(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function buildWeek(offset: number) {
  const start = new Date()
  start.setHours(12, 0, 0, 0)
  start.setDate(start.getDate() + offset * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

/** JS getDay 0=Sun → ISO 1=Mon … 7=Sun */
function isoWeekdayFromDateKey(key: string) {
  const js = new Date(`${key}T12:00:00`).getDay()
  return js === 0 ? 7 : js
}

function toMinutes(hm: string) {
  const [h, m] = String(hm).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function fromMinutes(total: number) {
  const h = String(Math.floor(total / 60)).padStart(2, '0')
  const m = String(total % 60).padStart(2, '0')
  return `${h}:${m}`
}

/** Real schedule only — empty when doctor has no hours that day. Duration-aware busy filter. */
function slotsFromSchedule(
  weekly: DoctorRow['weekly'] | undefined,
  day: number,
  busy: BusyInterval[],
  durationMin: number
) {
  const wh = (weekly || []).find((w) => Number(w.day) === day)
  if (!wh?.from || !wh?.to) return []

  const step = Math.max(5, durationMin || 30)
  const start = toMinutes(wh.from)
  const end = toMinutes(wh.to === '24:00' ? '23:59' : wh.to)
  const lunchFrom = wh.lunchFrom ? toMinutes(wh.lunchFrom) : null
  const lunchTo = wh.lunchTo ? toMinutes(wh.lunchTo) : null

  const out: string[] = []
  for (let cur = start; cur + step <= end; cur += step) {
    if (lunchFrom != null && lunchTo != null && cur >= lunchFrom && cur < lunchTo) continue
    const slot = fromMinutes(cur)
    if (!slotConflictsWithBusy(slot, step, busy)) out.push(slot)
  }
  return out
}

function CircleBtn({
  onClick,
  label,
  children,
  disabled,
}: {
  onClick?: () => void
  label: string
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] sy-ring',
        disabled && 'opacity-40'
      )}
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

function BookSkeleton() {
  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] px-5 pt-4">
      <Skeleton className="h-11 w-11 rounded-full" />
      <Skeleton className="mt-4 h-8 w-2/3" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <Skeleton className="mt-6 h-2 w-full rounded-full" />
      <div className="mt-6 space-y-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-[28px]" />
        ))}
      </div>
    </div>
  )
}

export function BookPage() {
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const [basePrice, setBasePrice] = useState(0)
  const clinicOffer = useOfferFor('clinic', clinicId)
  const quote = computeQuote(clinicOffer, basePrice)
  const serviceId = params.get('serviceId') || ''
  const preDoctor = params.get('doctorId') || ''
  const preDate = params.get('date') || ''
  const preTime = params.get('time') || ''
  const navigate = useNavigate()

  const [clinicName, setClinicName] = useState('')
  const [serviceTitle, setServiceTitle] = useState('')
  const [servicePriceLabel, setServicePriceLabel] = useState('')
  const [durationMin, setDurationMin] = useState(30)
  const [serviceDoctorIds, setServiceDoctorIds] = useState<string[]>([])
  const [allDoctors, setAllDoctors] = useState<DoctorRow[]>([])
  const [doctorId, setDoctorId] = useState(preDoctor)
  const [branchId, setBranchId] = useState('')
  const [week, setWeek] = useState(0)
  const [date, setDate] = useState(preDate || dateStr(new Date()))
  const [time, setTime] = useState(preTime)
  const [busyIntervals, setBusyIntervals] = useState<BusyInterval[]>([])
  /** Branch working hours — used when a doctor has no personal schedule yet. */
  const [branchHours, setBranchHours] = useState<Record<string, DoctorRow['weekly']>>({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  /** 0 = Shifokor, 1 = Sana, 2 = Tasdiqlash */
  const [step, setStep] = useState(preDoctor ? 1 : 0)

  useEffect(() => {
    if (!clinicId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    Promise.all([
      getClinicDetail(clinicId),
      serviceId ? getServiceById(serviceId) : Promise.resolve(null),
    ])
      .then(([c, s]) => {
        const svc = (s?.service || s) as Record<string, unknown> | null
        setClinicName(String(c?.clinicDisplayName || c?.name || ''))
        setServiceTitle(String(svc?.title || 'Xizmat'))

        setServicePriceLabel(formatServicePriceLabel(svc?.price as { amount?: number; minAmount?: number; maxAmount?: number } | undefined))
        {
          const p = (svc?.price ?? {}) as { amount?: number; minAmount?: number }
          setBasePrice(Number(p.amount ?? p.minAmount ?? 0) || 0)
        }
        setDurationMin(Number(svc?.durationMin ?? svc?.durationMinutes ?? 30))

        const paired = Array.isArray(svc?.doctors)
          ? (svc!.doctors as { id?: string }[]).map((d) => String(d.id || '')).filter(Boolean)
          : []
        const ids = paired.length
          ? paired
          : Array.isArray(svc?.doctorIds)
            ? (svc!.doctorIds as string[]).map(String)
            : []
        setServiceDoctorIds(ids)

        const mapped: DoctorRow[] = ((c?.doctors || []) as Record<string, unknown>[])
          .filter((d) => d.isActive !== false)
          .map((d) => {
            const schedule = (d.schedule || {}) as { weekly?: DoctorRow['weekly'] }
            return {
              id: String(d._id || d.id || ''),
              name: String(d.fullName || 'Shifokor'),
              specialty: String(d.specialty || ''),
              avatarUrl: String(d.avatarUrl || ''),
              branchIds: Array.isArray(d.branchIds) ? d.branchIds.map(String) : [],
              weekly: Array.isArray(schedule.weekly) ? schedule.weekly : [],
            }
          })
          .filter((d) => d.id)

        setAllDoctors(mapped)

        const allowed = ids.length ? mapped.filter((d) => ids.includes(d.id)) : mapped
        const pick =
          (preDoctor && allowed.find((d) => d.id === preDoctor)) ||
          allowed[0] ||
          mapped[0] ||
          null
        if (pick) {
          setDoctorId(pick.id)
          if (pick.branchIds[0]) setBranchId(pick.branchIds[0])
        }

        const branches = (c?.branches || []) as { _id?: string; id?: string; isActive?: boolean }[]
        const hours: Record<string, DoctorRow['weekly']> = {}
        for (const b of (c?.branches || []) as { _id?: string; id?: string; isActive?: boolean; workingHours?: unknown }[]) {
          if (b.isActive === false || !Array.isArray(b.workingHours)) continue
          hours[String(b._id || b.id || '')] = b.workingHours as DoctorRow['weekly']
        }
        setBranchHours(hours)
        const firstBranch = branches.find((b) => b.isActive !== false)
        if (!pick?.branchIds[0] && firstBranch) {
          setBranchId(String(firstBranch._id || firstBranch.id || ''))
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Yuklash xatosi'))
      .finally(() => setLoading(false))
  }, [clinicId, serviceId, preDoctor])

  const doctors = useMemo(() => {
    if (!serviceDoctorIds.length) return allDoctors
    const filtered = allDoctors.filter((d) => serviceDoctorIds.includes(d.id))
    return filtered.length ? filtered : allDoctors
  }, [allDoctors, serviceDoctorIds])

  const doctor = useMemo(
    () => doctors.find((d) => d.id === doctorId) || allDoctors.find((d) => d.id === doctorId),
    [doctors, allDoctors, doctorId]
  )

  useEffect(() => {
    if (doctor?.branchIds[0]) setBranchId(doctor.branchIds[0])
  }, [doctor])

  useEffect(() => {
    if (!clinicId || !doctorId || !date) return
    getBookedSlots(clinicId, doctorId, date)
      .then((d) => {
        setBusyIntervals(normalizeBusyPayload(d).busyIntervals)
      })
      .catch(() => setBusyIntervals([]))
  }, [clinicId, doctorId, date])

  const dayNum = isoWeekdayFromDateKey(date)
  // Doctor schedule first; if the clinic never filled it, fall back to branch hours so booking still works.
  const effectiveWeekly = doctor?.weekly?.length
    ? doctor.weekly
    : branchHours[branchId] || branchHours[doctor?.branchIds[0] ?? ''] || Object.values(branchHours)[0] || []
  const slots = slotsFromSchedule(effectiveWeekly, dayNum, busyIntervals, durationMin)
  const days = buildWeek(week)
  const progress = ((step + 1) / STEPS.length) * 100

  const canNext =
    step === 0 ? Boolean(doctorId) : step === 1 ? Boolean(date && time) : Boolean(doctorId && time && serviceId)

  const submit = async () => {
    if (!doctorId || !time || !serviceId) return
    setBusy(true)
    setError('')
    try {
      await createBooking({
        clinicId,
        serviceId,
        doctorId,
        branchId: branchId || null,
        scheduledDate: date,
        scheduledTime: time,
      })
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium')
      } catch {
        /* ignore */
      }
      setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik')
    } finally {
      setBusy(false)
    }
  }

  if (!clinicId) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-5 py-8">
        <EmptyState
          title="Klinika tanlanmagan"
          caption="Avval klinikani tanlang."
          actionLabel="Klinikalar"
          onAction={() => navigate('/clinics')}
        />
      </div>
    )
  }

  if (loading) return <BookSkeleton />

  if (done) {
    return (
      <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)] px-5">
        <div
          className="flex flex-1 flex-col items-center justify-center text-center"
          style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[color:var(--blue)] shadow-[0_6px_0_var(--blue-deep)]">
            <TickCircle size={40} color="#fff" variant="Bulk" />
          </div>
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            Tayyor
          </p>
          <h1 className="mt-2 max-w-[280px] text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
            Bron yaratildi
          </h1>
          <p className="mt-3 text-[15px] font-medium text-[color:var(--ink-2)]">
            {formatDateUz(date)} · {time}
            {doctor?.name ? ` · ${doctor.name}` : ''}
          </p>
          {serviceTitle ? (
            <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-3)]">{serviceTitle}</p>
          ) : null}
          <button
            type="button"
            onClick={() => navigate('/app/appointments', { replace: true })}
            className="mt-8 flex h-[52px] w-full max-w-sm items-center justify-center rounded-full bg-[color:var(--blue)] text-[15px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
          >
            Bronlarim
          </button>
          <button
            type="button"
            onClick={() => navigate('/app/home', { replace: true })}
            className="mt-3 flex h-11 w-full max-w-sm items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] text-[14px] font-semibold text-[color:var(--ink)] sy-ring"
          >
            Bosh sahifa
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)] pb-[calc(100px+var(--safe-bottom))]">
      <header
        className="px-4 pb-3"
        style={{ paddingTop: 'max(12px, var(--safe-top))' }}
      >
        <div className="flex items-start gap-3">
          <CircleBtn
            label="Orqaga"
            onClick={() => {
              if (step > 0) setStep((s) => s - 1)
              else navigate(-1)
            }}
          >
            <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
          </CircleBtn>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Bron
            </p>
            <h1 className="mt-0.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              {STEPS[step]}
            </h1>
            <p className="mt-1 truncate text-[13px] font-medium text-[color:var(--ink-2)]">
              {[clinicName, serviceTitle].filter(Boolean).join(' · ') || 'Bron qilish'}
            </p>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-4">
          <div className="mb-2 flex items-center gap-1.5">
            {STEPS.map((label, i) => (
              <div key={label} className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'rounded-sm transition-all',
                    i === step
                      ? 'h-1 w-[18px] bg-[color:var(--ink)]'
                      : i < step
                        ? 'h-1 w-1 rounded-full bg-[color:var(--blue)]'
                        : 'h-1 w-1 rounded-full bg-[color:var(--ink-3)]'
                  )}
                />
              </div>
            ))}
            <span className="ml-auto text-[12px] font-semibold text-[color:var(--ink-3)]">
              {step + 1}/{STEPS.length}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--line)]">
            <div
              className="h-full rounded-full bg-[color:var(--ink)] transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-5 px-4 pt-2">
        {/* Context card */}
        <div className="rounded-[28px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[color:var(--blue)]">
              <Hospital size={20} color="#fff" variant="Bulk" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-[color:var(--ink-3)]">
                {clinicName || 'Klinika'}
              </p>
              <p className="mt-0.5 text-[15px] font-semibold text-[color:var(--ink)]">
                {serviceTitle || 'Xizmat'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
                  <Clock size={12} color="var(--ink-2)" variant="Linear" />
                  {durationMin} daqiqa
                </span>
                {servicePriceLabel ? (
                  <span className="inline-flex items-center rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[color:var(--ink)]">
                    {servicePriceLabel}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Step 0 — Doctor */}
        {step === 0 ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Shifokor tanlang
            </h2>
            {doctors.length === 0 ? (
              <p className="rounded-[28px] bg-[color:var(--card)] px-4 py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)] shadow-[var(--shadow-card)]">
                Bu xizmat uchun shifokor yoʻq
              </p>
            ) : (
              <div className="space-y-3">
                {doctors.map((d) => {
                  const selected = doctorId === d.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setDoctorId(d.id)
                        setTime('')
                        try {
                          window.Telegram?.WebApp?.HapticFeedback?.selectionChanged?.()
                        } catch {
                          /* ignore */
                        }
                      }}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[28px] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.99] sy-ring',
                        selected
                          ? 'border-[1.5px] border-[color:var(--ink)] bg-[color:var(--card)]'
                          : 'border border-[color:var(--line)] bg-[color:var(--card)]'
                      )}
                    >
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] text-[14px] font-semibold text-[color:var(--blue)]">
                        {d.avatarUrl ? (
                          <img
                            src={d.avatarUrl}
                            alt=""
                            className="h-full w-full object-cover object-center"
                          />
                        ) : (
                          initials(d.name) || (
                            <Profile2User size={22} color="var(--blue)" variant="Bulk" />
                          )
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                          {d.name}
                        </p>
                        <p className="mt-0.5 truncate text-[13px] font-medium text-[color:var(--ink-3)]">
                          {d.specialty || 'Shifokor'}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] transition',
                          selected
                            ? 'border-[color:var(--blue)] bg-[color:var(--blue)]'
                            : 'border-[color:var(--ink)]'
                        )}
                      >
                        {selected ? (
                          <TickCircle size={18} color="#fff" variant="Bulk" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-transparent" />
                        )}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* Step 1 — Date & time */}
        {step === 1 ? (
          <section className="space-y-5">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
                  Sana
                </h2>
                <div className="flex gap-2">
                  <CircleBtn
                    label="Oldingi hafta"
                    disabled={week <= 0}
                    onClick={() => setWeek((w) => Math.max(0, w - 1))}
                  >
                    <ArrowLeft2 size={16} color="var(--ink)" variant="Linear" />
                  </CircleBtn>
                  <CircleBtn label="Keyingi hafta" onClick={() => setWeek((w) => w + 1)}>
                    <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                  </CircleBtn>
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {days.map((d) => {
                  const key = dateStr(d)
                  const active = date === key
                  const today = dateStr(new Date()) === key
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setDate(key)
                        setTime('')
                      }}
                      className={cn(
                        'flex h-[72px] w-14 shrink-0 flex-col items-center justify-center rounded-[20px] border-[1.5px] transition sy-ring',
                        active
                          ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                          : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink)]'
                      )}
                    >
                      <span
                        className={cn(
                          'text-[11px] font-semibold uppercase',
                          active ? 'text-white/70' : 'text-[color:var(--ink-3)]'
                        )}
                      >
                        {d.toLocaleDateString('uz-UZ', { weekday: 'short' })}
                      </span>
                      <span className="mt-1 text-[18px] font-semibold tabular-nums">
                        {d.getDate()}
                      </span>
                      {today && !active ? (
                        <span className="mt-1 h-1 w-1 rounded-full bg-[color:var(--amber)]" />
                      ) : (
                        <span className="mt-1 h-1 w-1" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
                Vaqt
              </h2>
              {slots.length === 0 ? (
                <div className="rounded-[28px] bg-[color:var(--card)] px-4 py-8 text-center shadow-[var(--shadow-card)]">
                  <div className="flex justify-center">
                    <Calendar size={28} color="var(--ink-3)" variant="Linear" />
                  </div>
                  <p className="mt-3 text-[14px] font-semibold text-[color:var(--ink)]">
                    Boʻsh vaqt yoʻq
                  </p>
                  <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-3)]">
                    Boshqa kunni tanlang
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slots.map((s) => {
                    const active = time === s
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setTime(s)
                          try {
                            window.Telegram?.WebApp?.HapticFeedback?.selectionChanged?.()
                          } catch {
                            /* ignore */
                          }
                        }}
                        className={cn(
                          'h-11 min-w-[72px] rounded-full border-[1.5px] px-4 text-[14px] font-semibold tabular-nums transition active:scale-95 sy-ring',
                          active
                            ? 'border-[color:var(--blue)] bg-[color:var(--blue)] text-white'
                            : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink)]'
                        )}
                      >
                        {s}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {doctor ? (
              <p className="text-[13px] font-medium text-[color:var(--ink-3)]">
                Shifokor: <span className="text-[color:var(--ink)]">{doctor.name}</span>
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Step 2 — Confirm */}
        {step === 2 ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Tasdiqlash
            </h2>
            <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {[
                { label: 'Klinika', value: clinicName || '—' },
                { label: 'Xizmat', value: serviceTitle || '—' },
                { label: 'Shifokor', value: doctor?.name || '—' },
                {
                  label: 'Sana',
                  value: `${formatDateUz(date)}${time ? ` · ${time}` : ''}`,
                },
                {
                  label: 'Davomiyligi',
                  value: `${durationMin} daqiqa`,
                },
                {
                  label: 'Narx',
                  value: servicePriceLabel || 'Kelishiladi',
                },
                ...(quote.mode === 'discount' && quote.discountAmount > 0
                  ? [
                      { label: `Chegirma ${quote.percent}%`, value: `−${formatSom(quote.discountAmount)}` },
                      { label: 'To‘lanadi', value: formatSom(quote.payableAmount) },
                    ]
                  : quote.mode === 'cashback' && quote.cashbackAmount > 0
                    ? [{ label: `Keshbek ${quote.percent}%`, value: `+${formatSom(quote.cashbackAmount)} tashrifdan keyin` }]
                    : []),
              ].map((row, idx) => (
                <div
                  key={row.label}
                  className={cn(
                    'flex items-start justify-between gap-3 px-4 py-3.5',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <p className="text-[13px] font-medium text-[color:var(--ink-3)]">{row.label}</p>
                  <p className="max-w-[60%] text-right text-[14px] font-semibold text-[color:var(--ink)]">
                    {row.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {error ? <ErrorState title="Xatolik" caption={error} /> : null}
      </div>

      {/* Sticky CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="flex h-[52px] min-w-[100px] items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] px-5 text-[14px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
            >
              Orqaga
            </button>
          ) : null}
          {step < 2 ? (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setStep((s) => Math.min(2, s + 1))}
              className={cn(
                'flex h-[52px] flex-1 items-center justify-center gap-1.5 rounded-full px-6 text-[15px] font-semibold transition sy-ring',
                canNext
                  ? 'bg-[color:var(--blue)] text-white shadow-[0_6px_0_var(--blue-deep)] active:translate-y-[2px] active:shadow-none'
                  : 'border-[1.5px] border-[color:var(--line)] text-[color:var(--ink-3)]'
              )}
            >
              Keyingi
              <ArrowRight2 size={18} color={canNext ? '#fff' : 'var(--ink-3)'} variant="Linear" />
            </button>
          ) : (
            <button
              type="button"
              disabled={!canNext || busy}
              onClick={() => void submit()}
              className={cn(
                'flex h-[52px] flex-1 items-center justify-center rounded-full px-6 text-[15px] font-semibold transition sy-ring',
                canNext && !busy
                  ? 'bg-[color:var(--blue)] text-white shadow-[0_6px_0_var(--blue-deep)] active:translate-y-[2px] active:shadow-none'
                  : 'border-[1.5px] border-[color:var(--line)] text-[color:var(--ink-3)]'
              )}
            >
              {busy ? 'Yuborilmoqda…' : 'Tasdiqlash'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
