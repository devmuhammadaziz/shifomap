import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Clock,
  Hospital,
  Profile2User,
  Building,
  Star1,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { HeroSymbol } from '@/components/onboarding'
import { getServiceById } from '@/lib/api'
import { formatUzs } from '@/data/home-mock'
import { cn } from '@/lib/cn'

type DiscountView = {
  originalAmount: number
  discountedAmount: number
  percentOff: number
  title: string
  expiresAt: string
} | null

type ServiceView = {
  id: string
  title: string
  description: string
  imageUrl: string
  priceMin: number
  priceMax: number
  durationMin: number
  categoryName: string
  clinicId: string
  clinicName: string
  bookingEnabled: boolean
  reviewsEnabled: boolean
  ratingAvg: number | null
  ratingCount: number
  branchNames: string[]
  doctors: Array<{ id: string; name: string; avatarUrl?: string; specialty?: string }>
  discount: DiscountView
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
          : 'border-white/70 bg-white/20 backdrop-blur-md'
      )}
    >
      {children}
    </button>
  )
}

function ServiceSkeleton() {
  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-28">
      <Skeleton className="h-[280px] w-full rounded-none" />
      <div className="space-y-4 px-5 pt-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-32 w-full rounded-[28px]" />
        <Skeleton className="h-40 w-full rounded-[28px]" />
      </div>
    </div>
  )
}

function formatPrice(min: number, max: number) {
  if (min > 0 && max > 0 && min !== max) return `${formatUzs(min)} – ${formatUzs(max)}`
  if (min > 0) return formatUzs(min)
  if (max > 0) return formatUzs(max)
  return 'Kelishiladi'
}

export function ServiceDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [service, setService] = useState<ServiceView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = () => {
    if (!id) return
    setLoading(true)
    setError(false)
    getServiceById(id)
      .then((d) => {
        const s = (d?.service || d) as Record<string, unknown>
        const clinic = (d?.clinic || {}) as Record<string, unknown>
        const price = (s?.price || {}) as {
          amount?: number
          minAmount?: number
          maxAmount?: number
        }
        const amount = Number(price.amount ?? 0)
        const minAmount = Number(price.minAmount ?? amount)
        const maxAmount = Number(price.maxAmount ?? amount)

        const rating = (s?.rating || {}) as { avg?: number; count?: number }
        const reviewsEnabled =
          s?.reviewsEnabled !== false && clinic?.reviewsEnabled !== false
        const bookingEnabled =
          s?.bookingEnabled !== false && clinic?.bookingEnabled !== false
        const avg = Number(rating.avg || 0)
        const count = Number(rating.count || 0)
        const showRating = reviewsEnabled && count > 0 && avg > 0

        const disc = d?.activeDiscount || s?.activeDiscount
        let discount: DiscountView = null
        if (disc && typeof disc === 'object') {
          const dd = disc as Record<string, unknown>
          discount = {
            originalAmount: Number(dd.originalAmount || 0),
            discountedAmount: Number(dd.discountedAmount || 0),
            percentOff: Number(dd.percentOff || 0),
            title: String(dd.title || ''),
            expiresAt: String(dd.expiresAt || ''),
          }
        }

        setService({
          id: String(s?._id || s?.id || id),
          title: String(s?.title || 'Xizmat'),
          description: String(s?.description || ''),
          imageUrl: String(s?.serviceImage || s?.imageUrl || ''),
          priceMin: minAmount,
          priceMax: maxAmount,
          durationMin: Number(s?.durationMin || s?.durationMinutes || 30),
          categoryName: String(s?.categoryName || ''),
          clinicId: String(
            s?.clinicId ||
              clinic?._id ||
              clinic?.id ||
              (s?.clinic as { _id?: string } | undefined)?._id ||
              ''
          ),
          clinicName: String(
            s?.clinicDisplayName ||
              clinic?.clinicDisplayName ||
              (s?.clinic as { clinicDisplayName?: string } | undefined)?.clinicDisplayName ||
              ''
          ),
          bookingEnabled,
          reviewsEnabled,
          ratingAvg: showRating ? avg : null,
          ratingCount: showRating ? count : 0,
          branchNames: Array.isArray(s?.branchNames)
            ? (s.branchNames as string[]).map(String).filter(Boolean)
            : [],
          doctors: (() => {
            // Prefer paired {id,name} from API — never zip doctorIds × doctorNames by index
            if (Array.isArray(s?.doctors) && (s.doctors as unknown[]).length) {
              return (s.doctors as Record<string, unknown>[])
                .map((doc) => ({
                  id: String(doc.id || doc._id || ''),
                  name: String(doc.name || doc.fullName || 'Shifokor'),
                  avatarUrl: doc.avatarUrl ? String(doc.avatarUrl) : undefined,
                  specialty: doc.specialty ? String(doc.specialty) : undefined,
                }))
                .filter((doc) => doc.id)
            }
            return []
          })(),
          discount,
        })
      })
      .catch(() => {
        setService(null)
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (loading && !service) return <ServiceSkeleton />

  if (error && !service) {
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

  if (!service) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)] px-5 py-8">
        <EmptyState title="Xizmat topilmadi" caption="Boshqa xizmatni tanlang." />
      </div>
    )
  }

  const displayPrice =
    service.discount && service.discount.discountedAmount > 0
      ? formatUzs(service.discount.discountedAmount)
      : formatPrice(service.priceMin, service.priceMax)

  const originalPrice =
    service.discount && service.discount.originalAmount > 0
      ? formatUzs(service.discount.originalAmount)
      : null

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-[calc(100px+var(--safe-bottom))]">
      {/* Cover */}
      <div className="relative h-[280px] w-full overflow-hidden bg-[color:var(--blue)]">
        {service.imageUrl ? (
          <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center">
            <HeroSymbol variant="cross" size="mini" className="!h-28 !w-28" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[color:var(--canvas)] via-[color:var(--ink)]/20 to-[color:var(--ink)]/25" />

        <div
          className="absolute inset-x-0 top-0 flex items-center justify-between px-4"
          style={{ paddingTop: 'max(12px, var(--safe-top))' }}
        >
          <CircleBtn label="Orqaga" onClick={() => navigate(-1)}>
            <ArrowLeft2 size={18} color="#fff" variant="Linear" />
          </CircleBtn>
          {service.discount?.percentOff ? (
            <span className="rounded-full border border-white/40 bg-[color:var(--amber)] px-3 py-1.5 text-[12px] font-semibold text-[color:var(--ink)]">
              −{service.discount.percentOff}%
            </span>
          ) : null}
        </div>

        <div className="absolute bottom-6 left-5 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[20px] border-[1.5px] border-[color:var(--ink)] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          {service.imageUrl ? (
            <img src={service.imageUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <Hospital size={26} color="var(--blue)" variant="Bulk" />
          )}
        </div>
      </div>

      {/* Editorial header */}
      <div className="px-5 pt-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 max-w-[78%]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Xizmat
            </p>
            <h1 className="mt-1 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              {service.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              {service.clinicName ? <span>{service.clinicName}</span> : null}
              {service.clinicName && service.categoryName ? (
                <span className="text-[color:var(--ink-3)]">·</span>
              ) : null}
              {service.categoryName ? <span>{service.categoryName}</span> : null}
            </div>
          </div>
          {service.ratingAvg != null ? (
            <div className="flex shrink-0 flex-col items-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-3 py-2">
              <Star1 size={16} color="var(--amber)" variant="Bulk" />
              <span className="mt-0.5 text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                {service.ratingAvg.toFixed(1)}
              </span>
            </div>
          ) : null}
        </div>

        {/* Facts card */}
        <div className="mt-5 overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
              <Clock size={18} color="var(--ink)" variant="Linear" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Davomiyligi</p>
              <p className="text-[15px] font-semibold text-[color:var(--ink)]">
                {service.durationMin} daqiqa
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-t border-[color:var(--line)] px-4 py-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
              <Hospital size={18} color="var(--ink)" variant="Linear" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Narx</p>
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                  {displayPrice}
                </p>
                {originalPrice ? (
                  <p className="text-[13px] font-medium tabular-nums text-[color:var(--ink-3)] line-through">
                    {originalPrice}
                  </p>
                ) : null}
              </div>
            </div>
            {service.bookingEnabled ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--amber)]" />
                bron ochiq
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-3)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ink-3)]" />
                yopiq
              </span>
            )}
          </div>

          {service.clinicId ? (
            <button
              type="button"
              onClick={() => navigate(`/clinic/${service.clinicId}`)}
              className="flex w-full items-center gap-3 border-t border-[color:var(--line)] px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)]">
                <Building size={18} color="var(--ink)" variant="Linear" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium text-[color:var(--ink-3)]">Klinika</p>
                <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                  {service.clinicName || 'Klinika'}
                </p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-7 space-y-7 px-5">
        {service.description ? (
          <section>
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Haqida
            </h2>
            <p className="mt-2 max-w-[92%] text-[15px] font-medium leading-relaxed text-[color:var(--ink-2)]">
              {service.description}
            </p>
          </section>
        ) : null}

        {service.discount ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Chegirma
            </h2>
            <div className="rounded-[28px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--amber)] text-[14px] font-semibold text-[color:var(--ink)]">
                  −{service.discount.percentOff || '?'}%
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-[color:var(--ink)]">
                    {service.discount.title || 'Maxsus narx'}
                  </p>
                  <p className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-2)]">
                    {formatUzs(service.discount.discountedAmount)}
                    {service.discount.originalAmount > 0 ? (
                      <span className="ml-2 text-[color:var(--ink-3)] line-through">
                        {formatUzs(service.discount.originalAmount)}
                      </span>
                    ) : null}
                  </p>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {service.branchNames.length > 0 ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Filiallar
            </h2>
            <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {service.branchNames.map((name, idx) => (
                <div
                  key={`${name}-${idx}`}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3.5',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                    <Building size={18} color="var(--blue)" variant="Bulk" />
                  </div>
                  <p className="text-[15px] font-semibold text-[color:var(--ink)]">{name}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {service.doctors.length > 0 ? (
          <section>
            <h2 className="mb-3 text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Shifokorlar
            </h2>
            <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {service.doctors.map((doc, idx) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      `/doctor/${doc.id}?clinicId=${encodeURIComponent(service.clinicId)}`
                    )
                  }
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)] text-[12px] font-semibold text-[color:var(--blue)]">
                    {doc.avatarUrl ? (
                      <img src={doc.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      doc.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')
                        .toUpperCase() || (
                        <Profile2User size={18} color="var(--blue)" variant="Bulk" />
                      )
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                      {doc.name}
                    </p>
                    {doc.specialty ? (
                      <p className="mt-0.5 truncate text-[12px] font-medium text-[color:var(--ink-3)]">
                        {doc.specialty}
                      </p>
                    ) : null}
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                    <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                  </span>
                </button>
              ))}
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
              narx
            </p>
            <div className="flex flex-wrap items-baseline gap-2">
              <p className="truncate text-[20px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
                {displayPrice}
              </p>
              {originalPrice ? (
                <p className="text-[13px] font-medium text-[color:var(--ink-3)] line-through">
                  {originalPrice}
                </p>
              ) : null}
            </div>
          </div>
          {service.bookingEnabled && service.clinicId ? (
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/book?clinicId=${encodeURIComponent(service.clinicId)}&serviceId=${encodeURIComponent(service.id)}`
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
