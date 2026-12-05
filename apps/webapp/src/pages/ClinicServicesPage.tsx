import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Clock,
  Hospital,
  SearchNormal1,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { getClinicDetail, getClinicServices } from '@/lib/api'
import { formatUzs } from '@/data/home-mock'
import { cn } from '@/lib/cn'

type ServiceItem = {
  id: string
  title: string
  description: string
  imageUrl: string
  priceUzs: number
  durationMin: number
}

function mapService(s: Record<string, unknown>): ServiceItem {
  return {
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
  }
}

function PageSkeleton() {
  return (
    <div className="space-y-3 px-5 pt-4">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-36 w-full rounded-[28px]" />
      ))}
    </div>
  )
}

export function ClinicServicesPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [clinicName, setClinicName] = useState('')
  const [bookingEnabled, setBookingEnabled] = useState(true)
  const [items, setItems] = useState<ServiceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')

  const load = () => {
    if (!id) return
    setLoading(true)
    setError(false)
    Promise.all([
      getClinicServices(id).catch(() => []),
      getClinicDetail(id).catch(() => null),
    ])
      .then(([servicesRaw, clinicRaw]) => {
        const list = Array.isArray(servicesRaw)
          ? servicesRaw
          : (servicesRaw as { services?: unknown[] })?.services ||
            (servicesRaw as { items?: unknown[] })?.items ||
            []

        let mapped = (list as Record<string, unknown>[])
          .filter((s) => s.isActive !== false)
          .map(mapService)
          .filter((s) => s.id)

        // Fallback to services embedded on clinic detail
        if (!mapped.length && clinicRaw?.services) {
          mapped = ((clinicRaw.services || []) as Record<string, unknown>[])
            .filter((s) => s.isActive !== false)
            .map(mapService)
            .filter((s) => s.id)
        }

        setItems(mapped)
        setClinicName(String(clinicRaw?.clinicDisplayName || clinicRaw?.name || ''))
        const settings = (clinicRaw?.settings || {}) as { bookingEnabled?: boolean }
        setBookingEnabled(settings.bookingEnabled !== false)
      })
      .catch(() => {
        setItems([])
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return items
    return items.filter((s) => {
      const hay = `${s.title} ${s.description}`.toLowerCase()
      return hay.includes(needle)
    })
  }, [items, q])

  const minPrice = useMemo(
    () =>
      items.reduce(
        (min, s) => (s.priceUzs > 0 && (min === 0 || s.priceUzs < min) ? s.priceUzs : min),
        0
      ),
    [items]
  )

  const startBook = (serviceId: string) => {
    if (!bookingEnabled) return
    navigate(
      `/book?clinicId=${encodeURIComponent(id)}&serviceId=${encodeURIComponent(serviceId)}`
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-40 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-4 pb-3 backdrop-blur-xl"
        style={{ paddingTop: 'max(12px, var(--safe-top))' }}
      >
        <div className="flex items-start gap-3">
          <button
            type="button"
            aria-label="Orqaga"
            onClick={() => navigate(-1)}
            className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
          >
            <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              Bron qilish
            </p>
            <h1 className="mt-0.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              Xizmatlar
            </h1>
            <p className="mt-1 truncate text-[13px] font-medium text-[color:var(--ink-2)]">
              {loading
                ? 'Yuklanmoqda…'
                : [
                    clinicName || null,
                    items.length ? `${items.length} xizmat` : null,
                    minPrice > 0 ? `dan ${formatUzs(minPrice)}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Xizmatni tanlang'}
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <SearchNormal1
            size={18}
            color="var(--ink-3)"
            variant="Linear"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Xizmat qidirish"
            aria-label="Xizmat qidirish"
            className="h-12 w-full rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] pl-11 pr-4 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)] sy-ring"
          />
        </div>
      </header>

      <div className="flex-1 space-y-3 px-4 py-4 pb-[calc(24px+var(--safe-bottom))]">
        {loading ? (
          <PageSkeleton />
        ) : error && items.length === 0 ? (
          <ErrorState onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Xizmat topilmadi"
            caption={
              q.trim()
                ? 'Boshqa soʻz bilan qidiring.'
                : 'Bu klinikada hali xizmatlar qoʻshilmagan.'
            }
            actionLabel={q.trim() ? 'Qidiruvni tozalash' : undefined}
            onAction={q.trim() ? () => setQ('') : undefined}
          />
        ) : (
          filtered.map((s, idx) => (
            <article
              key={s.id}
              className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]"
            >
              <button
                type="button"
                onClick={() => navigate(`/service/${s.id}`)}
                className="w-full p-4 text-left sy-ring"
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
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
                        <Clock size={12} color="var(--ink-2)" variant="Linear" />
                        {s.durationMin} daqiqa
                      </span>
                      {bookingEnabled ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--amber)]" />
                          bron ochiq
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 border-t border-[color:var(--line)] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
                    narx
                  </p>
                  <p className="truncate text-[18px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
                    {s.priceUzs > 0 ? formatUzs(s.priceUzs) : 'Kelishiladi'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(`/service/${s.id}`)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 sy-ring"
                  aria-label="Batafsil"
                >
                  <ArrowRight2 size={18} color="var(--ink)" variant="Linear" />
                </button>
                {bookingEnabled ? (
                  <button
                    type="button"
                    onClick={() => startBook(s.id)}
                    className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-full bg-[color:var(--blue)] px-4 text-[13px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
                  >
                    Bron qilish
                  </button>
                ) : (
                  <span className="flex h-11 items-center rounded-full border-[1.5px] border-[color:var(--line)] px-4 text-[13px] font-semibold text-[color:var(--ink-3)]">
                    Yopiq
                  </span>
                )}
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  )
}
