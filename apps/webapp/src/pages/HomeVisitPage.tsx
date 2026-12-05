import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft2,
  Call,
  Home2,
  Location,
  TickCircle,
  User,
  Warning2,
} from 'iconsax-react'
import { createHomeVisit, getApiErrorMessage, getClinicDetail } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'
import { Skeleton } from '@/components/ui'

const SYMPTOM_CHIPS_UZ = [
  'Isitma',
  'Bosh ogʻrigʻi',
  'Yoʻtal',
  'Holiszlik',
  'Qorin ogʻrigʻi',
  'Nafas qisishi',
]

const SYMPTOM_CHIPS_RU = [
  'Температура',
  'Головная боль',
  'Кашель',
  'Слабость',
  'Боль в животе',
  'Одышка',
]

type DoctorCtx = {
  name: string
  specialty: string
  avatarUrl: string
  clinicName: string
  phone: string
}

export function HomeVisitPage() {
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const doctorId = params.get('doctorId') || ''
  const lang = (useAuthStore((s) => s.language) || 'uz') === 'ru' ? 'ru' : 'uz'
  const isUz = lang === 'uz'
  const patient = useAuthStore((s) => s.patient)
  const navigate = useNavigate()

  const [ctx, setCtx] = useState<DoctorCtx | null>(null)
  const [loadingCtx, setLoadingCtx] = useState(Boolean(clinicId && doctorId))
  const [street, setStreet] = useState('')
  const [building, setBuilding] = useState('')
  const [apartment, setApartment] = useState('')
  const [notes, setNotes] = useState('')
  const [symptoms, setSymptoms] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const chips = isUz ? SYMPTOM_CHIPS_UZ : SYMPTOM_CHIPS_RU

  useEffect(() => {
    if (!clinicId || !doctorId) {
      setLoadingCtx(false)
      return
    }
    setLoadingCtx(true)
    getClinicDetail(clinicId)
      .then((c) => {
        const doctors = (c?.doctors || []) as Record<string, unknown>[]
        const d =
          doctors.find((x) => String(x._id || x.id) === doctorId) ||
          doctors.find((x) => String(x.id) === doctorId)
        setCtx({
          name: String(d?.fullName || d?.name || (isUz ? 'Shifokor' : 'Врач')),
          specialty: String(d?.specialty || ''),
          avatarUrl: String(d?.avatarUrl || ''),
          clinicName: String(c?.clinicDisplayName || c?.name || ''),
          phone: String(
            (c?.contacts as { phone?: string } | undefined)?.phone ||
              d?.phone ||
              patient?.contacts?.phone ||
              ''
          ),
        })
      })
      .catch(() => setCtx(null))
      .finally(() => setLoadingCtx(false))
  }, [clinicId, doctorId, isUz, patient?.contacts?.phone])

  const canSubmit = useMemo(
    () => Boolean(clinicId && doctorId && street.trim() && !busy),
    [clinicId, doctorId, street, busy]
  )

  const toggleSymptom = (s: string) => {
    setSymptoms((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s].slice(0, 8)))
  }

  const submit = async () => {
    if (!canSubmit) return
    setBusy(true)
    setError('')
    try {
      await createHomeVisit({
        clinicId,
        doctorId,
        address: {
          street: street.trim(),
          building: building.trim() || null,
          apartment: apartment.trim() || null,
        },
        notes: notes.trim(),
        symptoms,
      })
      setDone(true)
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('medium')
      } catch {
        /* ignore */
      }
    } catch (e) {
      setError(getApiErrorMessage(e) || (isUz ? 'Yuborilmadi' : 'Не отправлено'))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <div
        className="flex min-h-dvh flex-col bg-[color:var(--canvas)] px-4"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top))',
          paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
        }}
      >
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[color:var(--blue)] shadow-[0_6px_0_var(--blue-deep)]">
            <TickCircle size={40} color="#fff" variant="Bulk" />
          </div>
          <h1 className="mt-6 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
            {isUz ? 'Soʻrov yuborildi' : 'Заявка отправлена'}
          </h1>
          <p className="mt-2 max-w-[280px] text-[14px] font-medium text-[color:var(--ink-2)]">
            {isUz
              ? 'Klinika tez orada bogʻlanadi. Telefoningizni yoqib turing.'
              : 'Клиника скоро свяжется. Держите телефон рядом.'}
          </p>
          {ctx?.name ? (
            <p className="mt-3 text-[13px] font-semibold text-[color:var(--ink)]">
              {ctx.name}
              {ctx.specialty ? ` · ${ctx.specialty}` : ''}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => navigate('/app/home')}
            className="mt-8 flex h-12 w-full max-w-xs items-center justify-center rounded-full bg-[color:var(--blue)] text-[15px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
          >
            {isUz ? 'Bosh sahifa' : 'На главную'}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-3 text-[14px] font-semibold text-[color:var(--ink-3)] sy-ring"
          >
            {isUz ? 'Orqaga' : 'Назад'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-30 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-4 pb-3 backdrop-blur-xl"
        style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            aria-label="Orqaga"
            onClick={() => navigate(-1)}
            className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
          >
            <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              {isUz ? 'Uyga' : 'На дом'}
            </p>
            <h1 className="mt-0.5 text-[26px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              {isUz ? 'Uyga chaqirish' : 'Вызов на дом'}
            </h1>
            <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              {isUz ? 'Shifokor uyingizga keladi' : 'Врач приедет к вам'}
            </p>
          </div>
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[color:var(--blue)]">
            <Home2 size={20} color="#fff" variant="Bulk" />
          </div>
        </div>
      </header>

      <div
        className="mx-auto w-full max-w-lg flex-1 space-y-4 px-4 py-4"
        style={{ paddingBottom: 'calc(96px + env(safe-area-inset-bottom))' }}
      >
        {/* Doctor card */}
        {loadingCtx ? (
          <Skeleton className="h-24 w-full rounded-[24px]" />
        ) : ctx ? (
          <div className="flex items-center gap-3 rounded-[24px] bg-[color:var(--card)] p-3.5 shadow-[var(--shadow-card)]">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--blue)]/10">
              {ctx.avatarUrl ? (
                <img src={ctx.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <User size={24} color="var(--blue)" variant="Bulk" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">{ctx.name}</p>
              {ctx.specialty ? (
                <p className="truncate text-[12px] font-medium text-[color:var(--ink-3)]">{ctx.specialty}</p>
              ) : null}
              {ctx.clinicName ? (
                <p className="mt-0.5 truncate text-[12px] font-medium text-[color:var(--ink-2)]">
                  {ctx.clinicName}
                </p>
              ) : null}
            </div>
          </div>
        ) : !clinicId || !doctorId ? (
          <div className="flex items-start gap-2 rounded-[20px] border border-[color:var(--line)] bg-[color:var(--card)] px-3.5 py-3">
            <Warning2 size={18} color="var(--amber)" variant="Bold" className="mt-0.5 shrink-0" />
            <p className="text-[13px] font-medium text-[color:var(--ink-2)]">
              {isUz
                ? 'Avval shifokor sahifasidan «Uyga chaqirish»ni bosing.'
                : 'Сначала нажмите «Вызов на дом» на странице врача.'}
            </p>
          </div>
        ) : null}

        {/* Address */}
        <section className="rounded-[24px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
          <div className="mb-3 flex items-center gap-2">
            <Location size={18} color="var(--blue)" variant="Bold" />
            <h2 className="text-[15px] font-semibold text-[color:var(--ink)]">
              {isUz ? 'Manzil' : 'Адрес'}
            </h2>
          </div>

          <label className="block text-[12px] font-semibold text-[color:var(--ink-3)]">
            {isUz ? 'Koʻcha, mahalla' : 'Улица, район'}
          </label>
          <input
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            placeholder={isUz ? 'Masalan: Chilonzor, 9-mavze' : 'Например: Чиланзар, 9-й квартал'}
            className="mt-1.5 h-12 w-full rounded-[16px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] px-3.5 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)]"
          />

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold text-[color:var(--ink-3)]">
                {isUz ? 'Uy' : 'Дом'}
              </label>
              <input
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                placeholder="12A"
                className="mt-1.5 h-12 w-full rounded-[16px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] px-3.5 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[color:var(--ink-3)]">
                {isUz ? 'Xonadon' : 'Кв.'}
              </label>
              <input
                value={apartment}
                onChange={(e) => setApartment(e.target.value)}
                placeholder="45"
                className="mt-1.5 h-12 w-full rounded-[16px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] px-3.5 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)]"
              />
            </div>
          </div>
        </section>

        {/* Symptoms */}
        <section className="rounded-[24px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
          <h2 className="text-[15px] font-semibold text-[color:var(--ink)]">
            {isUz ? 'Belgilar' : 'Симптомы'}
          </h2>
          <p className="mt-0.5 text-[12px] font-medium text-[color:var(--ink-3)]">
            {isUz ? 'Ixtiyoriy — bir nechtasini tanlang' : 'Необязательно — выберите несколько'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((s) => {
              const on = symptoms.includes(s)
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleSymptom(s)}
                  className={cn(
                    'h-9 rounded-full border-[1.5px] px-3.5 text-[12px] font-semibold transition active:scale-95 sy-ring',
                    on
                      ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                      : 'border-[color:var(--line)] bg-[color:var(--canvas)] text-[color:var(--ink-2)]'
                  )}
                >
                  {s}
                </button>
              )
            })}
          </div>
        </section>

        {/* Notes */}
        <section className="rounded-[24px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
          <h2 className="text-[15px] font-semibold text-[color:var(--ink)]">
            {isUz ? 'Izoh' : 'Комментарий'}
          </h2>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={
              isUz
                ? 'Qoʻshimcha maʼlumot: qachondan, nima ogʻriyapti…'
                : 'Дополнительно: с какого дня, что беспокоит…'
            }
            className="mt-2 w-full resize-none rounded-[16px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] px-3.5 py-3 text-[14px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)]"
          />
        </section>

        {patient?.contacts?.phone ? (
          <div className="flex items-center gap-2 px-1 text-[12px] font-medium text-[color:var(--ink-3)]">
            <Call size={14} color="var(--ink-3)" variant="Linear" />
            {isUz ? 'Bogʻlanish:' : 'Связь:'} {patient.contacts.phone}
          </div>
        ) : null}

        {error ? (
          <p className="rounded-[16px] bg-red-50 px-3.5 py-2.5 text-[13px] font-semibold text-red-600">
            {error}
          </p>
        ) : null}
      </div>

      {/* Sticky CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void submit()}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--blue)] text-[15px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none disabled:opacity-40 sy-ring"
          >
            <Home2 size={18} color="#fff" variant="Bulk" />
            {busy
              ? isUz
                ? 'Yuborilmoqda…'
                : 'Отправка…'
              : isUz
                ? 'Soʻrov yuborish'
                : 'Отправить заявку'}
          </button>
        </div>
      </div>
    </div>
  )
}
