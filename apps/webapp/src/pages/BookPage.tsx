import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft2, ArrowRight2, TickCircle } from 'iconsax-react'
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
} from '@/components/ui'
import { StickyCtaBar } from '@/components/detail/DetailCover'
import { createBooking, getBookedSlots, getClinicDetail, getServiceById } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { formatUzs } from '@/data/home-mock'
import { cn } from '@/lib/cn'

function dateStr(d: Date) {
  return d.toISOString().slice(0, 10)
}

function buildWeek(offset: number) {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() + offset * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
}

function slotsFromSchedule(weekly: any[] | undefined, day: number, booked: string[]) {
  const wh = (weekly || []).find((w) => w.day === day)
  if (!wh) {
    // demo slots when schedule missing
    return ['09:00', '09:30', '10:00', '10:30', '11:30', '14:00', '15:00', '16:30'].filter(
      (s) => !booked.includes(s)
    )
  }
  const out: string[] = []
  const [fh, fm] = String(wh.from).split(':').map(Number)
  const [th, tm] = String(wh.to).split(':').map(Number)
  let cur = fh * 60 + (fm || 0)
  const end = th * 60 + (tm || 0)
  while (cur + 30 <= end) {
    const h = String(Math.floor(cur / 60)).padStart(2, '0')
    const m = String(cur % 60).padStart(2, '0')
    const slot = `${h}:${m}`
    if (!booked.includes(slot)) out.push(slot)
    cur += 30
  }
  return out
}

const STEPS = ['Xizmat', 'Shifokor', 'Sana', 'Tasdiqlash'] as const

export function BookPage() {
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const serviceId = params.get('serviceId') || ''
  const preDoctor = params.get('doctorId') || ''
  const preDate = params.get('date') || ''
  const preTime = params.get('time') || ''
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()

  const [clinic, setClinic] = useState<any>(null)
  const [service, setService] = useState<any>(null)
  const [doctorId, setDoctorId] = useState(preDoctor)
  const [branchId, setBranchId] = useState('')
  const [week, setWeek] = useState(0)
  const [date, setDate] = useState(preDate || dateStr(new Date()))
  const [time, setTime] = useState(preTime)
  const [booked, setBooked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [step, setStep] = useState(preDoctor ? 2 : 1)

  useEffect(() => {
    if (!clinicId) return
    Promise.all([
      getClinicDetail(clinicId),
      serviceId ? getServiceById(serviceId) : Promise.resolve(null),
    ])
      .then(([c, s]) => {
        setClinic(c)
        const svc = s?.service || s
        setService(svc)
        const docs = (c.doctors || []).filter((d: any) =>
          svc?.doctorIds?.length ? svc.doctorIds.includes(d._id) : true
        )
        if (!preDoctor && docs[0]) setDoctorId(docs[0]._id)
        const branches = c.branches || []
        if (branches[0]) setBranchId(branches[0]._id)
      })
      .catch((e) => setError(String(e)))
  }, [clinicId, serviceId, preDoctor])

  const doctor = useMemo(
    () => (clinic?.doctors || []).find((d: any) => d._id === doctorId),
    [clinic, doctorId]
  )

  useEffect(() => {
    if (!clinicId || !doctorId || !date) return
    getBookedSlots(clinicId, doctorId, date)
      .then((d) => setBooked(Array.isArray(d) ? d : d?.times || d?.booked || []))
      .catch(() => setBooked([]))
  }, [clinicId, doctorId, date])

  const dayNum = new Date(date + 'T12:00:00').getDay() || 7
  const slots = slotsFromSchedule(doctor?.schedule?.weekly, dayNum, booked)
  const days = buildWeek(week)
  const doctors = (clinic?.doctors || []).filter((d: any) => d.isActive !== false)
  const price = Number(service?.price?.amount ?? service?.price?.minAmount ?? 0)
  const progress = ((step + 1) / STEPS.length) * 100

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
      setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik')
    } finally {
      setBusy(false)
    }
  }

  if (!clinicId) {
    return (
      <div className="px-5 py-8">
        <EmptyState
          title="Klinika tanlanmagan"
          caption="Avval klinikani tanlang."
          actionLabel="Klinikalar"
          onAction={() => navigate('/clinics')}
        />
      </div>
    )
  }

  if (!clinic) {
    return (
      <div>
        <PageHeader title={t(lang, 'book')} onBack={() => navigate(-1)} />
        <PageSkeleton />
      </div>
    )
  }

  if (done) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-5">
        <div className="mb-5 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-grad-brand shadow-[var(--shadow-cta)]">
          <TickCircle size={36} color="#fff" variant="Bulk" />
        </div>
        <h1 className="text-h1 text-text-1">Bron yaratildi</h1>
        <p className="mt-2 text-center text-body">
          {date} · {time}
          {doctor?.fullName ? ` · ${doctor.fullName}` : ''}
        </p>
        <Button className="mt-6 w-full max-w-sm" onClick={() => navigate('/app/appointments', { replace: true })}>
          {t(lang, 'appointments')}
        </Button>
      </div>
    )
  }

  return (
    <div className="pb-28">
      <PageHeader title={service?.title || t(lang, 'book')} onBack={() => navigate(-1)} />

      <div className="px-5 pt-2">
        <div className="mb-2 flex justify-between text-[12px] font-bold text-text-3">
          <span>
            Qadam {step + 1}/{STEPS.length}
          </span>
          <span>{STEPS[step]}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-brand-100">
          <div className="h-full rounded-full bg-grad-brand transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="mt-5 space-y-5 px-5">
        <Card>
          <p className="text-[13px] font-medium text-text-3">{clinic.clinicDisplayName}</p>
          <p className="mt-1 text-[15px] font-bold text-text-1">{service?.title || 'Xizmat'}</p>
        </Card>

        {step === 1 ? (
          <section>
            <h2 className="mb-3 text-h3 text-text-1">{t(lang, 'doctors')}</h2>
            <div className="space-y-2">
              {doctors.map((d: any) => (
                <button
                  key={d._id}
                  type="button"
                  onClick={() => setDoctorId(d._id)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-[20px] border p-3 text-left transition active:scale-[0.98] sy-ring',
                    doctorId === d._id
                      ? 'border-brand-600 bg-brand-50'
                      : 'border-border bg-surface'
                  )}
                >
                  <Avatar name={d.fullName || 'D'} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-text-1">{d.fullName}</p>
                    <p className="text-[13px] font-medium text-text-3">{d.specialty}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {step === 2 ? (
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-h3 text-text-1">Sana</h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted sy-ring"
                  onClick={() => setWeek((w) => w - 1)}
                >
                  <ArrowLeft2 size={16} color="var(--text-2)" variant="Linear" />
                </button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted sy-ring"
                  onClick={() => setWeek((w) => w + 1)}
                >
                  <ArrowRight2 size={16} color="var(--text-2)" variant="Linear" />
                </button>
              </div>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {days.map((d) => {
                const key = dateStr(d)
                const active = date === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setDate(key)
                      setTime('')
                    }}
                    className={cn(
                      'flex h-16 w-12 shrink-0 flex-col items-center justify-center rounded-[14px] text-[13px] font-bold transition sy-ring',
                      active
                        ? 'bg-grad-brand text-white shadow-[var(--shadow-cta)]'
                        : 'bg-surface-muted text-text-2'
                    )}
                  >
                    <span className="text-[11px] opacity-80">
                      {d.toLocaleDateString('uz-UZ', { weekday: 'short' })}
                    </span>
                    <span className="text-[16px]">{d.getDate()}</span>
                  </button>
                )
              })}
            </div>

            <h2 className="mb-3 mt-5 text-h3 text-text-1">Vaqt</h2>
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setTime(s)}
                  className={cn(
                    'h-11 rounded-full px-4 text-[14px] font-bold transition sy-ring',
                    time === s
                      ? 'bg-brand-600 text-white shadow-[var(--shadow-cta)]'
                      : 'bg-surface-muted text-text-2'
                  )}
                >
                  {s}
                </button>
              ))}
              {slots.length === 0 ? (
                <p className="text-body">Bu kunda bo‘sh vaqt yo‘q.</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <Card>
            <h2 className="text-h3 text-text-1">Tasdiqlash</h2>
            <div className="mt-3 space-y-2 text-[14px] font-medium text-text-2">
              <p>
                <span className="text-text-3">Xizmat: </span>
                {service?.title}
              </p>
              <p>
                <span className="text-text-3">Shifokor: </span>
                {doctor?.fullName || '—'}
              </p>
              <p>
                <span className="text-text-3">Sana: </span>
                {date} · {time || '—'}
              </p>
              <p>
                <span className="text-text-3">Narx: </span>
                {price ? formatUzs(price) : '—'}
              </p>
            </div>
          </Card>
        ) : null}

        {error ? <ErrorState title="Xatolik" caption={error} /> : null}
      </div>

      <StickyCtaBar
        left={
          step > 1 ? (
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(1, s - 1))}>
              Orqaga
            </Button>
          ) : (
            <span />
          )
        }
      >
        {step < 3 ? (
          <Button
            disabled={step === 1 ? !doctorId : !time}
            onClick={() => setStep((s) => Math.min(3, s + 1))}
          >
            Keyingi
          </Button>
        ) : (
          <Button loading={busy} disabled={!time || !doctorId || !serviceId} onClick={() => void submit()}>
            {t(lang, 'confirm')}
          </Button>
        )}
      </StickyCtaBar>
    </div>
  )
}
