import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Building,
  Call,
  Clock,
  Location,
  Star1,
  Hospital,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton, useToast } from '@/components/ui'
import { OfferCta, useOfferFor } from '@/components/loyalty'
import { HeroSymbol } from '@/components/onboarding'
import { getClinicDetail, getClinicServices } from '@/lib/api'
import { formatUzs } from '@/data/home-mock'
import { openYandexMaps } from '@/lib/maps'
import { copyPhoneNumber, openPhoneDialer } from '@/lib/phone'
import { cn } from '@/lib/cn'

type BranchView = {
  id: string
  name: string
  city: string
  street: string
  phone: string
  todayHours: string | null
  isOpen: boolean | null
  lat: number | null
  lng: number | null
}

type DoctorView = {
  id: string
  name: string
  specialty: string
  avatar?: string
}

type ServiceView = {
  id: string
  title: string
  description: string
  imageUrl: string
  priceUzs: number
  durationMin: number
}

type ClinicView = {
  id: string
  name: string
  coverUrl: string
  logoUrl: string
  phone: string
  about: string
  rating: number | null
  reviews: number
  reviewsEnabled: boolean
  bookingEnabled: boolean
  city: string
  branches: BranchView[]
  doctors: DoctorView[]
  services: ServiceView[]
}

type BranchHours = { day: number; from: string; to: string }

function tashkentNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date())
  const get = (t: string) => parts.find((p) => p.type === t)?.value || ''
  const wdMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  }
  let hour = get('hour')
  if (hour === '24') hour = '00'
  return { day: wdMap[get('weekday')], nowHm: `${hour}:${get('minute')}` }
}

function hoursForToday(hours: BranchHours[] | undefined): string | null {
  if (!Array.isArray(hours) || !hours.length) return null
  const { day } = tashkentNow()
  if (day === undefined) return null
  const today = hours.find((h) => Number(h.day) === day)
  if (!today?.from || !today?.to) return null
  return `${today.from}–${today.to}`
}

function isOpenFromHours(hours: BranchHours[] | undefined): boolean | null {
  if (!Array.isArray(hours) || !hours.length) return null
  const { day, nowHm } = tashkentNow()
  if (day === undefined) return null
  const today = hours.find((h) => Number(h.day) === day)
  if (!today?.from || !today?.to) return false
  const to = today.to === '24:00' ? '23:59' : today.to
  return today.from <= nowHm && nowHm <= to
}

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
          : 'border-white/70 bg-white/20 text-white backdrop-blur-md'
      )}
    >
      {children}
    </button>
  )
}

function OpenDot({ open }: { open: boolean | null }) {
  if (open === true) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--ink)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ok)]" />
        ochiq
      </span>
    )
  }
  if (open === false) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[color:var(--ink-3)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ink-3)]" />
        yopiq
      </span>
    )
  }
  return null
}

function mapBranch(raw: Record<string, unknown>): BranchView {
  const address = (raw.address || {}) as {
    city?: string
    street?: string
    geo?: { lat?: number; lng?: number }
  }
  const hours = raw.workingHours as BranchHours[] | undefined
  return {
    id: String(raw._id || raw.id || ''),
    name: String(raw.name || 'Filial'),
    city: String(address.city || ''),
    street: String(address.street || ''),
    phone: String(raw.phone || ''),
    todayHours: hoursForToday(hours),
    isOpen: isOpenFromHours(hours),
    lat: typeof address.geo?.lat === 'number' ? address.geo.lat : null,
    lng: typeof address.geo?.lng === 'number' ? address.geo.lng : null,
  }
}

function ClinicDetailSkeleton() {
  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-28">
      <Skeleton className="h-[300px] w-full rounded-none" />
      <div className="space-y-4 px-5 pt-5">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-28 w-full rounded-[28px]" />
        <Skeleton className="h-40 w-full rounded-[28px]" />
      </div>
    </div>
  )
}

export function ClinicDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const offer = useOfferFor('clinic', id)
  const [clinic, setClinic] = useState<ClinicView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const copyPhone = async (phone: string) => {
    const ok = await copyPhoneNumber(phone)
    if (ok) {
      try {
        window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
      } catch {
        /* ignore */
      }
      toast.show('Raqam nusxalandi', 'ok')
    } else {
      toast.show('Nusxalanmadi', 'err')
    }
  }

  const load = () => {
    if (!id) return
    setLoading(true)
    setError(false)
    Promise.all([getClinicDetail(id), getClinicServices(id).catch(() => [])])
      .then(([raw, servicesRaw]) => {
        const branding = (raw?.branding || {}) as { coverUrl?: string; logoUrl?: string }
        const contacts = (raw?.contacts || {}) as { phone?: string }
        const description = (raw?.description || {}) as { short?: string; full?: string }
        const settings = (raw?.settings || {}) as {
          reviewsEnabled?: boolean
          bookingEnabled?: boolean
        }
        const ratingObj = (raw?.rating || {}) as { avg?: number; count?: number }

        const branches = ((raw?.branches || []) as Record<string, unknown>[])
          .filter((b) => b.isActive !== false)
          .map(mapBranch)
          .filter((b) => b.id)

        const doctors = ((raw?.doctors || []) as Record<string, unknown>[])
          .filter((d) => d.isActive !== false)
          .map((d) => ({
            id: String(d._id || d.id || ''),
            name: String(d.fullName || 'Shifokor'),
            specialty: String(d.specialty || ''),
            avatar: d.avatarUrl ? String(d.avatarUrl) : undefined,
          }))
          .filter((d) => d.id)

        const svcList = Array.isArray(servicesRaw)
          ? servicesRaw
          : ((servicesRaw as { services?: unknown[] })?.services || [])
        const mapService = (s: Record<string, unknown>): ServiceView => ({
          id: String(s._id || s.id || ''),
          title: String(s.title || 'Xizmat'),
          description: String(s.description || ''),
          imageUrl: String(s.serviceImage || s.imageUrl || ''),
          priceUzs: Number(
            (s.price as { amount?: number; minAmount?: number } | undefined)?.amount ??
              (s.price as { minAmount?: number } | undefined)?.minAmount ??
              0
          ),
          durationMin: Number(s.durationMin ?? s.durationMinutes ?? 30),
        })

        const fromEndpoint = (svcList as Record<string, unknown>[])
          .filter((s) => s.isActive !== false)
          .map(mapService)
          .filter((s) => s.id)

        const fromDetail = ((raw?.services || []) as Record<string, unknown>[])
          .filter((s) => s.isActive !== false)
          .map(mapService)
          .filter((s) => s.id)

        const services = fromEndpoint.length ? fromEndpoint : fromDetail
        const reviewsEnabled = settings.reviewsEnabled !== false
        const avg = Number(ratingObj.avg || 0)
        const count = Number(ratingObj.count || 0)
        const showRating = reviewsEnabled && count > 0 && avg > 0

        const city =
          branches.find((b) => b.city)?.city ||
          String((raw?.location as { city?: string } | undefined)?.city || '')

        setClinic({
          id: String(raw?._id || raw?.id || id),
          name: String(raw?.clinicDisplayName || raw?.name || 'Klinika'),
          coverUrl: String(branding.coverUrl || raw?.coverUrl || branding.logoUrl || ''),
          logoUrl: String(branding.logoUrl || raw?.logoUrl || ''),
          phone: String(contacts.phone || ''),
          about: String(description.full || description.short || ''),
          rating: showRating ? avg : null,
          reviews: showRating ? count : 0,
          reviewsEnabled,
          bookingEnabled: settings.bookingEnabled !== false,
          city,
          branches,
          doctors,
          services,
        })
      })
      .catch(() => {
        setClinic(null)
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const clinicOpen = useMemo(() => {
    if (!clinic?.branches.length) return null
    if (clinic.branches.some((b) => b.isOpen === true)) return true
    if (clinic.branches.every((b) => b.isOpen === false)) return false
    return null
  }, [clinic])

  const primaryBranch = clinic?.branches[0]
  const todayHours = clinic?.branches.find((b) => b.todayHours)?.todayHours || null

  const minPrice = useMemo(() => {
    if (!clinic) return 0
    return clinic.services.reduce(
      (min, s) => (s.priceUzs > 0 && (min === 0 || s.priceUzs < min) ? s.priceUzs : min),
      0
    )
  }, [clinic])

  const metaBits = useMemo(() => {
    if (!clinic) return []
    const bits: string[] = []
    if (clinic.city) bits.push(clinic.city)
    if (clinic.branches.length) bits.push(`${clinic.branches.length} filial`)
    if (clinic.services.length) bits.push(`${clinic.services.length} xizmat`)
    return bits
  }, [clinic])

  const openMapsForClinic = () => {
    if (!clinic) return
    openYandexMaps({
      lat: primaryBranch?.lat,
      lng: primaryBranch?.lng,
      label: [clinic.name, primaryBranch?.street, clinic.city].filter(Boolean).join(', '),
    })
  }

  const openMapsForBranch = (b: BranchView) => {
    openYandexMaps({
      lat: b.lat,
      lng: b.lng,
      label: [b.name, b.street, b.city, clinic?.name].filter(Boolean).join(', '),
    })
  }

  if (loading && !clinic) return <ClinicDetailSkeleton />

  if (error && !clinic) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-5 py-8">
        <CircleBtn label="Orqaga" solid onClick={() => navigate(-1)}>
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </CircleBtn>
        <div className="mt-6">
          <ErrorState onRetry={load} />
        </div>
      </div>
    )
  }

  if (!clinic) return null

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-[calc(100px+var(--safe-bottom))]">
      {/* Immersive cover */}
      <div className="relative h-[300px] w-full overflow-hidden bg-[color:var(--blue)]">
        {clinic.coverUrl ? (
          <img src={clinic.coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <HeroSymbol variant="cross" size="mini" className="!h-28 !w-28" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--canvas)] via-[color:var(--ink)]/25 to-[color:var(--ink)]/20" />

        <div
          className="absolute inset-x-0 top-0 flex items-center justify-between px-4"
          style={{ paddingTop: 'max(12px, var(--safe-top))' }}
        >
          <CircleBtn label="Orqaga" onClick={() => navigate(-1)}>
            <ArrowLeft2 size={18} color="#fff" variant="Linear" />
          </CircleBtn>
          <div className="flex items-center gap-2">
            {clinic.phone ? (
              <CircleBtn label="Qoʻngʻiroq" onClick={() => openPhoneDialer(clinic.phone)}>
                <Call size={18} color="#fff" variant="Linear" />
              </CircleBtn>
            ) : null}
            <CircleBtn label="Yandex xarita" onClick={openMapsForClinic}>
              <Location size={18} color="#fff" variant="Linear" />
            </CircleBtn>
          </div>
        </div>

        {/* Logo sticker on cover edge */}
        <div className="absolute bottom-6 left-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--ink)] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          {clinic.logoUrl || clinic.coverUrl ? (
            <img
              src={clinic.logoUrl || clinic.coverUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <Hospital size={26} color="var(--blue)" variant="Bulk" />
          )}
        </div>
      </div>

      {/* Editorial header — on canvas, not inside a heavy card */}
      <div className="px-5 pt-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 max-w-[78%]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Klinika
            </p>
            <h1 className="mt-1 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              {clinic.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              <OpenDot open={clinicOpen} />
              {metaBits.length ? (
                <>
                  {clinicOpen != null ? <span className="text-[color:var(--ink-3)]">·</span> : null}
                  <span>{metaBits.join(' · ')}</span>
                </>
              ) : null}
            </div>
          </div>
          {clinic.rating != null ? (
            <div className="flex shrink-0 flex-col items-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-3 py-2">
              <Star1 size={16} color="var(--amber)" variant="Bulk" />
              <span className="mt-0.5 text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                {clinic.rating.toFixed(1)}
              </span>
            </div>
          ) : null}
        </div>

        {/* Quiet facts */}
        <div className="mt-5 overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          {todayHours ? (
            <div className="flex items-center gap-3 px-4 py-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Clock size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Bugun</p>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">{todayHours}</p>
              </div>
            </div>
          ) : null}
          {(primaryBranch?.street || clinic.city) && (
            <button
              type="button"
              onClick={openMapsForClinic}
              className={cn(
                'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                todayHours && 'border-t border-[color:var(--line)]'
              )}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Location size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Manzil · Yandex</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {[primaryBranch?.street, clinic.city].filter(Boolean).join(', ') || clinic.name}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
              </span>
            </button>
          )}
          {clinic.phone ? (
            <button
              type="button"
              onClick={() => copyPhone(clinic.phone)}
              className="flex w-full items-center gap-3 border-t border-[color:var(--line)] px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Call size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Telefon · bosib nusxalang</p>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">{clinic.phone}</p>
              </div>
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-7 space-y-7 px-5">
        {offer ? <OfferCta offer={offer} /> : null}

        {clinic.about ? (
          <section>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Haqida
            </h2>
            <p className="mt-2 max-w-[92%] text-[15px] font-medium leading-relaxed text-[color:var(--ink-2)]">
              {clinic.about}
            </p>
          </section>
        ) : null}

        {/* Branches */}
        <section>
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Filiallar
            </h2>
            {clinic.branches.length > 0 ? (
              <span className="text-[13px] font-medium text-[color:var(--ink-3)]">
                {clinic.branches.length}
              </span>
            ) : null}
          </div>
          {clinic.branches.length === 0 ? (
            <p className="rounded-[28px] bg-[color:var(--card)] px-4 py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)] shadow-[var(--shadow-card)]">
              Filiallar yoʻq
            </p>
          ) : (
            <div className="space-y-3">
              {clinic.branches.map((b) => (
                <div
                  key={b.id}
                  className="rounded-[28px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/branch/${b.id}?clinicId=${encodeURIComponent(clinic.id)}`)
                    }
                    className="flex w-full items-start gap-3 text-left sy-ring"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                      <Building size={18} color="var(--blue)" variant="Bulk" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-[15px] font-semibold text-[color:var(--ink)]">{b.name}</p>
                        <OpenDot open={b.isOpen} />
                      </div>
                      <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
                        {[b.street, b.city].filter(Boolean).join(', ') || 'Manzil yoʻq'}
                      </p>
                      {b.todayHours ? (
                        <p className="mt-1 text-[12px] font-medium text-[color:var(--ink-3)]">
                          Bugun {b.todayHours}
                        </p>
                      ) : null}
                    </div>
                  </button>
                  <div className="mt-3 flex gap-2 border-t border-[color:var(--line)] pt-3">
                    <button
                      type="button"
                      onClick={() => openMapsForBranch(b)}
                      className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[color:var(--ink)] text-[13px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
                    >
                      <Location size={16} color="var(--ink)" variant="Linear" />
                      Yandex xarita
                    </button>
                    {b.phone || clinic.phone ? (
                      <button
                        type="button"
                        onClick={() => openPhoneDialer(b.phone || clinic.phone)}
                        className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] sy-ring"
                        aria-label="Qoʻngʻiroq"
                      >
                        <Call size={16} color="var(--ink)" variant="Linear" />
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Services */}
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
                Xizmatlar
              </h2>
              {clinic.services.length > 0 ? (
                <p className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-3)]">
                  {clinic.services.length} ta xizmat · bron qilish mumkin
                </p>
              ) : null}
            </div>
            {clinic.services.length > 4 ? (
              <button
                type="button"
                onClick={() => navigate(`/clinic-services/${clinic.id}`)}
                className="flex h-9 items-center gap-1 rounded-full border-[1.5px] border-[color:var(--ink)] px-3 text-[12px] font-semibold text-[color:var(--ink)] sy-ring"
              >
                Barchasi
                <ArrowRight2 size={14} color="var(--ink)" variant="Linear" />
              </button>
            ) : null}
          </div>
          {clinic.services.length === 0 ? (
            <EmptyState
              title="Xizmatlar yoʻq"
              caption="Bu klinikada hali xizmatlar qoʻshilmagan."
            />
          ) : (
            <div className="space-y-3">
              {clinic.services.slice(0, 5).map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/service/${s.id}`)}
                  className="w-full overflow-hidden rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.99] sy-ring"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[18px] border-[1.5px] border-[color:var(--line)]',
                        idx === 0 ? 'bg-[color:var(--blue)]' : 'bg-[color:var(--canvas)]'
                      )}
                    >
                      {s.imageUrl ? (
                        <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Hospital
                          size={24}
                          color={idx === 0 ? '#fff' : 'var(--blue)'}
                          variant="Bulk"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[color:var(--ink)]">
                        {s.title}
                      </p>
                      {s.description ? (
                        <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-[color:var(--ink-2)]">
                          {s.description}
                        </p>
                      ) : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
                          <Clock size={12} color="var(--ink-2)" variant="Linear" />
                          {s.durationMin} daqiqa
                        </span>
                        {clinic.bookingEnabled ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--amber)]" />
                            bron ochiq
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[color:var(--line)] pt-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
                        narx
                      </p>
                      <p className="text-[18px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
                        {s.priceUzs > 0 ? formatUzs(s.priceUzs) : 'Kelishiladi'}
                      </p>
                    </div>
                    <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[color:var(--blue)] px-4 text-[13px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)]">
                      Tanlash
                      <ArrowRight2 size={16} color="#fff" variant="Linear" />
                    </span>
                  </div>
                </button>
              ))}

              {clinic.services.length > 5 ? (
                <button
                  type="button"
                  onClick={() => navigate(`/clinic-services/${clinic.id}`)}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[color:var(--ink)] text-[14px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
                >
                  Yana {clinic.services.length - 5} ta xizmat
                  <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                </button>
              ) : null}
            </div>
          )}
        </section>

        {/* Doctors */}
        <section>
          <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
            Shifokorlar
          </h2>
          {clinic.doctors.length === 0 ? (
            <p className="rounded-[28px] bg-[color:var(--card)] px-4 py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)] shadow-[var(--shadow-card)]">
              Shifokorlar hali qoʻshilmagan
            </p>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {clinic.doctors.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => navigate(`/doctor/${d.id}?clinicId=${clinic.id}`)}
                  className="w-[152px] shrink-0 rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
                >
                  <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] text-[13px] font-semibold text-[color:var(--blue)]">
                    {d.avatar ? (
                      <img src={d.avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      d.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')
                        .toUpperCase()
                    )}
                  </div>
                  <p className="mt-3 truncate text-[14px] font-semibold text-[color:var(--ink)]">
                    {d.name}
                  </p>
                  <p className="mt-0.5 truncate text-[12px] font-medium text-[color:var(--ink-3)]">
                    {d.specialty || 'Shifokor'}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {clinic.reviewsEnabled && clinic.rating != null ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Sharhlar
            </h2>
            <div className="flex items-center gap-4 rounded-[28px] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
              <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Star1 size={16} color="var(--amber)" variant="Bulk" />
                <span className="text-[14px] font-semibold tabular-nums text-[color:var(--ink)]">
                  {clinic.rating.toFixed(1)}
                </span>
              </div>
              <div>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">
                  {clinic.reviews} ta baho
                </p>
                <p className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-3)]">
                  Bemorlarning oʻrtacha bahosi
                </p>
              </div>
            </div>
          </section>
        ) : null}
      </div>

      {/* Sticky CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-5 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              dan boshlab
            </p>
            <p className="truncate text-[20px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
              {minPrice > 0 ? formatUzs(minPrice) : '—'}
            </p>
          </div>
          {clinic.bookingEnabled ? (
            <button
              type="button"
              onClick={() => navigate(`/clinic-services/${clinic.id}`)}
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
