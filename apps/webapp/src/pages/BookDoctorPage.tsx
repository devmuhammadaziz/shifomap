import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageSkeleton,
} from '@/components/ui'
import { StickyCtaBar } from '@/components/detail/DetailCover'
import { createBooking, getClinicDetail, getDoctorSlots } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/cn'

function dateStr(d: Date) {
  return d.toISOString().slice(0, 10)
}

export function BookDoctorPage() {
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const doctorId = params.get('doctorId') || ''
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [clinic, setClinic] = useState<any>(null)
  const [date, setDate] = useState(dateStr(new Date()))
  const [slotData, setSlotData] = useState<any>(null)
  const [serviceId, setServiceId] = useState('')
  const [time, setTime] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!clinicId) return
    getClinicDetail(clinicId).then(setClinic).catch(() => setClinic(null))
  }, [clinicId])

  useEffect(() => {
    if (!clinicId || !doctorId || !date) return
    getDoctorSlots(clinicId, doctorId, date)
      .then((d) => {
        setSlotData(d)
        const services = d?.services || []
        if (services[0] && !serviceId) setServiceId(services[0]._id || services[0].serviceId)
      })
      .catch(() => setSlotData(null))
  }, [clinicId, doctorId, date, serviceId])

  const doctor = (clinic?.doctors || []).find((d: any) => d._id === doctorId)
  const times: string[] = slotData?.availableTimes || slotData?.slots || slotData?.times || []
  const services: any[] = slotData?.services || []

  const submit = async () => {
    if (!serviceId || !time) return
    setBusy(true)
    setError('')
    try {
      const booking = await createBooking({
        clinicId,
        doctorId,
        serviceId,
        scheduledDate: date,
        scheduledTime: time,
      })
      const id = booking?._id || booking?.booking?._id
      navigate(id ? `/appointment/${id}` : '/app/appointments', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Xatolik')
    } finally {
      setBusy(false)
    }
  }

  if (!clinicId || !doctorId) {
    return (
      <div className="px-5 py-8">
        <EmptyState
          title="Ma’lumot yetarli emas"
          caption="Shifokor va klinikani tanlang."
          actionLabel="Orqaga"
          onAction={() => navigate(-1)}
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

  return (
    <div className="pb-28">
      <PageHeader title={doctor?.fullName || t(lang, 'book')} onBack={() => navigate(-1)} />
      <div className="space-y-5 px-5 pt-2">
        <Card>
          <p className="text-[13px] font-medium text-text-3">{clinic.clinicDisplayName}</p>
          <p className="mt-1 text-[15px] font-bold text-text-1">
            {doctor?.fullName} · {doctor?.specialty}
          </p>
        </Card>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Sana</h2>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value)
              setTime('')
            }}
            className="h-12 w-full rounded-[14px] border border-border bg-surface px-4 text-[15px] font-medium text-text-1 sy-ring"
          />
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">{t(lang, 'services')}</h2>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => {
              const sid = s._id || s.serviceId
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setServiceId(sid)}
                  className={cn(
                    'h-11 rounded-full px-4 text-[14px] font-bold transition sy-ring',
                    serviceId === sid
                      ? 'bg-brand-600 text-white shadow-[var(--shadow-cta)]'
                      : 'bg-surface-muted text-text-2'
                  )}
                >
                  {s.title || s.name}
                </button>
              )
            })}
            {services.length === 0 ? <p className="text-body">Xizmatlar yuklanmadi.</p> : null}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Vaqt</h2>
          <div className="flex flex-wrap gap-2">
            {times.map((tm) => (
              <button
                key={tm}
                type="button"
                onClick={() => setTime(tm)}
                className={cn(
                  'h-11 rounded-full px-4 text-[14px] font-bold transition sy-ring',
                  time === tm
                    ? 'bg-grad-brand text-white shadow-[var(--shadow-cta)]'
                    : 'bg-surface-muted text-text-2'
                )}
              >
                {tm}
              </button>
            ))}
            {times.length === 0 ? <p className="text-body">{t(lang, 'empty')}</p> : null}
          </div>
        </section>

        {error ? <ErrorState title="Xatolik" caption={error} /> : null}
      </div>

      <StickyCtaBar
        left={
          <div>
            <p className="text-[12px] font-medium text-text-3">{date}</p>
            <p className="text-[15px] font-extrabold text-text-1">{time || 'Vaqt tanlang'}</p>
          </div>
        }
      >
        <Button loading={busy} disabled={!time || !serviceId} onClick={() => void submit()}>
          {t(lang, 'confirm')}
        </Button>
      </StickyCtaBar>
    </div>
  )
}
