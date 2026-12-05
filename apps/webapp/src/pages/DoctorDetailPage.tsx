import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Building,
  Clock,
  Hospital,
  Home2,
  MessageText1,
  Profile2User,
  Star1,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { HeroSymbol } from '@/components/onboarding'
import { getClinicDetail, getClinicServices } from '@/lib/api'
import { formatUzs } from '@/data/home-mock'
import { cn } from '@/lib/cn'

type BranchView = {
  id: string
  name: string
  city: string
  street: string
}

type ServiceView = {
  id: string
  title: string
  priceUzs: number
  durationMin: number
}

type DoctorView = {
  id: string
  name: string
  specialty: string
  bio: string
  avatarUrl: string
  coverUrl: string
  clinicId: string
  clinicName: string
  homeVisit: boolean
  bookingEnabled: boolean
  reviewsEnabled: boolean
  rating: number | null
  reviews: number
  branches: BranchView[]
  services: ServiceView[]
  /** ISO weekdays 1–7 that appear in schedule.weekly */
  workDays: number[]
}

const DAY_LABELS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

function CircleBtn({
  onClick,
  label,
  children,
  solid,
}: {
  onClick?: () => void
  label: string
  children: ReactNode
  solid?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] transition active:scale-94 sy-ring',
        solid
          ? 'border-[color:var(--ink)] bg-[color:var(--card)]'
          : 'border-white/70 bg-white/20 backdrop-blur-md'
      )}
    >
      {children}
    </button>
  )
}

function DoctorSkeleton() {
  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-28">
      <Skeleton className="h-[280px] w-full rounded-none" />
      <div className="space-y-4 px-5 pt-4">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-28 w-full rounded-[28px]" />
        <Skeleton className="h-40 w-full rounded-[28px]" />
      </div>
    </div>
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

export function DoctorDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const clinicIdParam = params.get('clinicId') || ''
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState<DoctorView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = () => {
    if (!id) return
    if (!clinicIdParam) {
      setDoctor(null)
      setError(true)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(false)

    Promise.all([
      getClinicDetail(clinicIdParam),
      getClinicServices(clinicIdParam).catch(() => []),
    ])
      .then(([clinic, servicesRaw]) => {
        const branding = (clinic?.branding || {}) as { coverUrl?: string; logoUrl?: string }
        const settings = (clinic?.settings || {}) as {
          bookingEnabled?: boolean
          reviewsEnabled?: boolean
        }
        const doctors = (clinic?.doctors || []) as Record<string, unknown>[]
        const d = doctors.find((x) => String(x._id || x.id) === id)

        if (!d || d.isActive === false) {
          setDoctor(null)
          setError(true)
          return
        }

        const branchIds = new Set(
          (Array.isArray(d.branchIds) ? d.branchIds : []).map((x: unknown) => String(x))
        )
        const serviceIds = new Set(
          (Array.isArray(d.serviceIds) ? d.serviceIds : []).map((x: unknown) => String(x))
        )

        const branches = ((clinic?.branches || []) as Record<string, unknown>[])
          .filter((b) => b.isActive !== false)
          .filter((b) => !branchIds.size || branchIds.has(String(b._id || b.id)))
          .map((b) => {
            const address = (b.address || {}) as { city?: string; street?: string }
            return {
              id: String(b._id || b.id || ''),
              name: String(b.name || 'Filial'),
              city: String(address.city || ''),
              street: String(address.street || ''),
            }
          })
          .filter((b) => b.id)

        const svcList = Array.isArray(servicesRaw)
          ? servicesRaw
          : (servicesRaw as { services?: unknown[] })?.services || clinic?.services || []

        const services = (svcList as Record<string, unknown>[])
          .filter((s) => s.isActive !== false)
          .filter((s) => {
            const sid = String(s._id || s.id || '')
            if (!sid) return false
            if (!serviceIds.size) return true
            return serviceIds.has(sid)
          })
          .map((s) => ({
            id: String(s._id || s.id || ''),
            title: String(s.title || 'Xizmat'),
            priceUzs: Number(
              (s.price as { amount?: number; minAmount?: number } | undefined)?.amount ??
                (s.price as { minAmount?: number } | undefined)?.minAmount ??
                0
            ),
            durationMin: Number(s.durationMin ?? s.durationMinutes ?? 30),
          }))
          .filter((s) => s.id)

        const scheduleObj = (d.schedule || {}) as {
          weekly?: Array<{ day?: number }>
        }
        const weekly = Array.isArray(scheduleObj.weekly)
          ? scheduleObj.weekly
          : Array.isArray(d.schedule)
            ? (d.schedule as Array<{ day?: number }>)
            : []
        const workDays = Array.from(
          new Set(
            weekly
              .map((slot) => Number(slot?.day))
              .filter((day) => day >= 1 && day <= 7)
          )
        ).sort((a, b) => a - b)

        const reviewsEnabled = settings.reviewsEnabled !== false
        const ratingRaw = d.rating as { avg?: number; count?: number } | number | undefined
        let avg = 0
        let count = 0
        if (ratingRaw && typeof ratingRaw === 'object') {
          avg = Number(ratingRaw.avg || 0)
          count = Number(ratingRaw.count || 0)
        } else if (typeof ratingRaw === 'number') {
          avg = ratingRaw
          count = Number(d.reviewsCount || 0)
        } else if (typeof d.ratingAvg === 'number') {
          avg = Number(d.ratingAvg)
          count = Number(d.reviewsCount || 0)
        }
        const showRating = reviewsEnabled && count > 0 && avg > 0

        setDoctor({
          id: String(d._id || d.id || id),
          name: String(d.fullName || 'Shifokor'),
          specialty: String(d.specialty || ''),
          bio: String(d.bio || ''),
          avatarUrl: String(d.avatarUrl || ''),
          coverUrl: String(
            branding.coverUrl || clinic?.coverUrl || branding.logoUrl || clinic?.logoUrl || ''
          ),
          clinicId: String(clinic?._id || clinic?.id || clinicIdParam),
          clinicName: String(clinic?.clinicDisplayName || clinic?.name || ''),
          homeVisit: d.homeVisitEnabled === true,
          bookingEnabled: settings.bookingEnabled !== false,
          reviewsEnabled,
          rating: showRating ? avg : null,
          reviews: showRating ? count : 0,
          branches,
          services,
          workDays,
        })
      })
      .catch(() => {
        setDoctor(null)
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, clinicIdParam])

  const minPrice = useMemo(() => {
    if (!doctor) return 0
    return doctor.services.reduce(
      (min, s) => (s.priceUzs > 0 && (min === 0 || s.priceUzs < min) ? s.priceUzs : min),
      0
    )
  }, [doctor])

  if (loading && !doctor) return <DoctorSkeleton />

  if (error && !doctor) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-5 py-8">
        <CircleBtn label="Orqaga" solid onClick={() => navigate(-1)}>
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </CircleBtn>
        <div className="mt-6">
          <ErrorState
            title="Shifokor topilmadi"
            caption="Klinikadan ochib koʻring yoki qayta urinib koʻring."
            onRetry={clinicIdParam ? load : () => navigate(-1)}
          />
        </div>
      </div>
    )
  }

  if (!doctor) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-5 py-8">
        <EmptyState title="Shifokor topilmadi" caption="Boshqa shifokorni tanlang." />
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-[calc(100px+var(--safe-bottom))]">
      {/* Cover + full avatar (avatar lives outside overflow:hidden so nothing is clipped) */}
      <div className="relative">
        <div className="relative h-[240px] w-full overflow-hidden bg-[color:var(--blue)]">
          {doctor.coverUrl ? (
            <img src={doctor.coverUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <HeroSymbol variant="cross" size="mini" className="!h-28 !w-28" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--canvas)] via-[color:var(--ink)]/20 to-[color:var(--ink)]/20" />

          <div
            className="absolute inset-x-0 top-0 flex items-center justify-between px-4"
            style={{ paddingTop: 'max(12px, var(--safe-top))' }}
          >
            <CircleBtn label="Orqaga" onClick={() => navigate(-1)}>
              <ArrowLeft2 size={18} color="#fff" variant="Linear" />
            </CircleBtn>
            {doctor.clinicId ? (
              <CircleBtn
                label="Chat"
                onClick={() =>
                  navigate(
                    `/chat?doctorId=${encodeURIComponent(doctor.id)}&clinicId=${encodeURIComponent(doctor.clinicId)}`
                  )
                }
              >
                <MessageText1 size={18} color="#fff" variant="Linear" />
              </CircleBtn>
            ) : null}
          </div>
        </div>

        {/* Profile photo — left, fill the whole circle (no empty gaps) */}
        <div className="relative z-10 -mt-16 flex justify-start px-5">
          <div className="h-36 w-36 shrink-0 overflow-hidden rounded-full border-[3px] border-[color:var(--canvas)] bg-[color:var(--card)] text-[32px] font-semibold text-[color:var(--blue)] shadow-[var(--shadow-card)]">
            {doctor.avatarUrl ? (
              <img
                src={doctor.avatarUrl}
                alt={doctor.name}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                {initials(doctor.name) || (
                  <Profile2User size={44} color="var(--blue)" variant="Bulk" />
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Profile header */}
      <div className="px-5 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 max-w-[78%]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Shifokor
            </p>
            <h1 className="mt-1 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              {doctor.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              {doctor.specialty ? <span>{doctor.specialty}</span> : null}
              {doctor.specialty && doctor.clinicName ? (
                <span className="text-[color:var(--ink-3)]">·</span>
              ) : null}
              {doctor.clinicName ? <span>{doctor.clinicName}</span> : null}
            </div>
          </div>
          {doctor.rating != null ? (
            <div className="flex shrink-0 flex-col items-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-3 py-2">
              <Star1 size={16} color="var(--amber)" variant="Bulk" />
              <span className="mt-0.5 text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                {doctor.rating.toFixed(1)}
              </span>
            </div>
          ) : null}
        </div>

        {/* Quick chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {doctor.homeVisit ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--amber)]" />
              uyga chaqirish
            </span>
          ) : null}
          {doctor.bookingEnabled ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ok)]" />
              bron ochiq
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-3)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ink-3)]" />
              bron yopiq
            </span>
          )}
          {doctor.services.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
              {doctor.services.length} xizmat
            </span>
          ) : null}
          {doctor.branches.length > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] bg-[color:var(--card)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
              {doctor.branches.length} filial
            </span>
          ) : null}
        </div>

        {/* Facts */}
        <div className="mt-5 overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          {doctor.clinicId ? (
            <button
              type="button"
              onClick={() => navigate(`/clinic/${doctor.clinicId}`)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Building size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Klinika</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {doctor.clinicName || 'Klinika'}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
              </span>
            </button>
          ) : null}

          {doctor.workDays.length > 0 ? (
            <div
              className={cn(
                'flex items-center gap-3 px-4 py-3.5',
                doctor.clinicId && 'border-t border-[color:var(--line)]'
              )}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Clock size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Ish kunlari</p>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">
                  {doctor.workDays.length} kun / hafta
                </p>
              </div>
              <div className="flex gap-1">
                {DAY_LABELS.map((label, i) => {
                  const day = i + 1
                  const on = doctor.workDays.includes(day)
                  return (
                    <span
                      key={label}
                      className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-semibold',
                        on
                          ? 'bg-[color:var(--blue)] text-white'
                          : 'border border-[color:var(--line)] text-[color:var(--ink-3)]'
                      )}
                    >
                      {label[0]}
                    </span>
                  )
                })}
              </div>
            </div>
          ) : null}

          {doctor.homeVisit ? (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/home-visit-request?clinicId=${encodeURIComponent(doctor.clinicId)}&doctorId=${encodeURIComponent(doctor.id)}`
                )
              }
              className="flex w-full items-center gap-3 border-t border-[color:var(--line)] px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Home2 size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Uyga chaqirish</p>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">Mavjud</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-7 space-y-7 px-5">
        {doctor.bio ? (
          <section>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Haqida
            </h2>
            <p className="mt-2 max-w-[92%] text-[15px] font-medium leading-relaxed text-[color:var(--ink-2)]">
              {doctor.bio}
            </p>
          </section>
        ) : null}

        {/* Branches */}
        {doctor.branches.length > 0 ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Filiallar
            </h2>
            <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {doctor.branches.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      `/branch/${b.id}?clinicId=${encodeURIComponent(doctor.clinicId)}`
                    )
                  }
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                    <Building size={18} color="var(--blue)" variant="Bulk" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                      {b.name}
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-medium text-[color:var(--ink-3)]">
                      {[b.street, b.city].filter(Boolean).join(', ') || 'Manzil'}
                    </p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                    <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        {/* Services */}
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Xizmatlar
            </h2>
            {doctor.services.length > 0 ? (
              <span className="text-[13px] font-medium text-[color:var(--ink-3)]">
                {doctor.services.length}
              </span>
            ) : null}
          </div>
          {doctor.services.length === 0 ? (
            <p className="rounded-[28px] bg-[color:var(--card)] px-4 py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)] shadow-[var(--shadow-card)]">
              Bu shifokorga biriktirilgan xizmat yoʻq
            </p>
          ) : (
            <div className="space-y-3">
              {doctor.services.slice(0, 5).map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/service/${s.id}`)}
                  className="w-full overflow-hidden rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.99] sy-ring"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] border-[1.5px] border-[color:var(--line)]',
                        idx === 0 ? 'bg-[color:var(--blue)]' : 'bg-[color:var(--canvas)]'
                      )}
                    >
                      <Hospital
                        size={22}
                        color={idx === 0 ? '#fff' : 'var(--blue)'}
                        variant="Bulk"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-semibold text-[color:var(--ink)]">{s.title}</p>
                      <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-3)]">
                        {s.durationMin} daqiqa
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[color:var(--line)] pt-3">
                    <p className="text-[16px] font-semibold tabular-nums text-[color:var(--ink)]">
                      {s.priceUzs > 0 ? formatUzs(s.priceUzs) : 'Kelishiladi'}
                    </p>
                    <span className="inline-flex h-10 items-center gap-1 rounded-full bg-[color:var(--blue)] px-3.5 text-[12px] font-semibold text-white">
                      Tanlash
                      <ArrowRight2 size={14} color="#fff" variant="Linear" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Quick actions */}
        <section>
          <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
            Amallar
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/chat?doctorId=${encodeURIComponent(doctor.id)}&clinicId=${encodeURIComponent(doctor.clinicId)}`
                )
              }
              className="rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <MessageText1 size={20} color="var(--ink)" variant="Linear" />
              </div>
              <p className="mt-3 text-[15px] font-semibold text-[color:var(--ink)]">Chat</p>
              <p className="mt-0.5 text-[12px] font-medium text-[color:var(--ink-3)]">
                Savol yozing
              </p>
            </button>
            {doctor.homeVisit ? (
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/home-visit-request?clinicId=${encodeURIComponent(doctor.clinicId)}&doctorId=${encodeURIComponent(doctor.id)}`
                  )
                }
                className="rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                  <Home2 size={20} color="var(--ink)" variant="Linear" />
                </div>
                <p className="mt-3 text-[15px] font-semibold text-[color:var(--ink)]">Uyga</p>
                <p className="mt-0.5 text-[12px] font-medium text-[color:var(--ink-3)]">
                  Chaqirish
                </p>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(`/clinic/${doctor.clinicId}`)}
                className="rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                  <Building size={20} color="var(--ink)" variant="Linear" />
                </div>
                <p className="mt-3 text-[15px] font-semibold text-[color:var(--ink)]">Klinika</p>
                <p className="mt-0.5 text-[12px] font-medium text-[color:var(--ink-3)]">Ochish</p>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Sticky CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-5 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              {doctor.specialty || 'Shifokor'}
            </p>
            <p className="truncate text-[16px] font-semibold text-[color:var(--ink)]">
              {minPrice > 0 ? `dan ${formatUzs(minPrice)}` : doctor.name}
            </p>
          </div>
          {doctor.bookingEnabled ? (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/book-doctor?clinicId=${encodeURIComponent(doctor.clinicId)}&doctorId=${encodeURIComponent(doctor.id)}`
                )
              }
              className="flex h-[52px] min-w-[160px] items-center justify-center rounded-full bg-[color:var(--blue)] px-6 text-[15px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
            >
              Bron qilish
            </button>
          ) : (
            <button
              type="button"
              disabled
              className="flex h-[52px] min-w-[160px] items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] px-6 text-[15px] font-semibold text-[color:var(--ink-3)]"
            >
              Bron yopiq
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
