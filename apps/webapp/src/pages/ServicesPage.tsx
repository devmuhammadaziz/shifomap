import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Clock,
  CloseCircle,
  Health,
  Hospital,
  SearchNormal1,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { searchServices } from '@/lib/api'
import { formatServicePriceLabel } from '@/lib/booking-price'
import { cn } from '@/lib/cn'

type ServiceRow = {
  id: string
  title: string
  description: string
  clinicName: string
  clinicId: string
  imageUrl: string
  priceLabel: string
  durationMin: number
}

function mapService(s: Record<string, unknown>): ServiceRow {
  return {
    id: String(s._id || s.id || ''),
    title: String(s.title || 'Xizmat'),
    description: String(s.description || ''),
    clinicName: String(s.clinicDisplayName || s.clinicName || ''),
    clinicId: String(s.clinicId || ''),
    imageUrl: String(s.serviceImage || s.imageUrl || ''),
    priceLabel: formatServicePriceLabel(
      s.price as { amount?: number; minAmount?: number; maxAmount?: number } | undefined
    ),
    durationMin: Number(s.durationMin ?? s.durationMinutes ?? 0),
  }
}

function PageSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-40 w-full rounded-[28px]" />
      ))}
    </div>
  )
}

export function ServicesPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const initialQ = params.get('q') || ''
  const clinicIdFilter = params.get('clinicId') || ''

  const [query, setQuery] = useState(initialQ)
  const [items, setItems] = useState<ServiceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    setError(false)
    searchServices({
      q: query.trim() || undefined,
      clinicId: clinicIdFilter || undefined,
      limit: 60,
    })
      .then((d) => {
        const list = Array.isArray(d) ? d : d?.items || d?.services || []
        setItems(
          (list as Record<string, unknown>[])
            .map(mapService)
            .filter((s) => s.id)
        )
      })
      .catch(() => {
        setItems([])
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [query, clinicIdFilter])

  useEffect(() => {
    const t = window.setTimeout(() => load(), query === initialQ ? 0 : 280)
    return () => window.clearTimeout(t)
  }, [load, query, initialQ])

  useEffect(() => {
    const next = new URLSearchParams(params)
    if (query.trim()) next.set('q', query.trim())
    else next.delete('q')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const clinics = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of items) {
      if (!s.clinicName) continue
      map.set(s.clinicName, (map.get(s.clinicName) || 0) + 1)
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [items])

  const [clinicChip, setClinicChip] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!clinicChip) return items
    return items.filter((s) => s.clinicName === clinicChip)
  }, [items, clinicChip])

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
              Qidiruv
            </p>
            <h1 className="mt-0.5 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-[color:var(--ink)]">
              Xizmatlar
            </h1>
            <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              {loading
                ? 'Yuklanmoqda…'
                : filtered.length
                  ? `${filtered.length} ta xizmat`
                  : 'Natija yoʻq'}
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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Xizmat yoki klinika qidirish"
            aria-label="Xizmat qidirish"
            className="h-12 w-full rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] pl-11 pr-11 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)] sy-ring"
          />
          {query ? (
            <button
              type="button"
              aria-label="Tozalash"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full sy-ring"
            >
              <CloseCircle size={18} color="var(--ink-3)" variant="Bold" />
            </button>
          ) : null}
        </div>

        {!loading && clinics.length > 1 ? (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setClinicChip(null)}
              className={cn(
                'h-9 shrink-0 rounded-full border-[1.5px] px-3.5 text-[12px] font-semibold transition active:scale-95 sy-ring',
                !clinicChip
                  ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                  : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink-2)]'
              )}
            >
              Barchasi
            </button>
            {clinics.slice(0, 8).map(([name, count]) => {
              const active = clinicChip === name
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setClinicChip(active ? null : name)}
                  className={cn(
                    'h-9 shrink-0 rounded-full border-[1.5px] px-3.5 text-[12px] font-semibold transition active:scale-95 sy-ring',
                    active
                      ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                      : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink-2)]'
                  )}
                >
                  {name}
                  <span className={cn('ml-1.5 tabular-nums', active ? 'text-white/70' : 'text-[color:var(--ink-3)]')}>
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        ) : null}
      </header>

      <div className="flex-1 space-y-3 px-4 py-4 pb-[calc(24px+var(--safe-bottom))]">
        {loading ? (
          <PageSkeleton />
        ) : error ? (
          <ErrorState onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Xizmat topilmadi"
            caption={
              query.trim()
                ? 'Boshqa soʻz bilan qidiring yoki filterni olib tashlang.'
                : 'Hozircha xizmatlar yoʻq.'
            }
            actionLabel={query.trim() || clinicChip ? 'Tozalash' : undefined}
            onAction={
              query.trim() || clinicChip
                ? () => {
                    setQuery('')
                    setClinicChip(null)
                  }
                : undefined
            }
            icon={Health}
          />
        ) : (
          filtered.map((s, idx) => (
            <article
              key={`${s.id}-${s.clinicId}`}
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
                      idx % 3 === 0
                        ? 'bg-[color:var(--blue)]'
                        : idx % 3 === 1
                          ? 'bg-[color:var(--ink)]'
                          : 'bg-[color:var(--canvas)]'
                    )}
                  >
                    {s.imageUrl ? (
                      <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Health
                        size={24}
                        color={idx % 3 === 2 ? 'var(--blue)' : '#fff'}
                        variant="Bulk"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold leading-snug tracking-[-0.02em] text-[color:var(--ink)]">
                      {s.title}
                    </p>
                    {s.clinicName ? (
                      <p className="mt-1 flex items-center gap-1.5 text-[13px] font-medium text-[color:var(--ink-2)]">
                        <Hospital size={14} color="var(--ink-3)" variant="Linear" />
                        <span className="truncate">{s.clinicName}</span>
                      </p>
                    ) : null}
                    {s.description ? (
                      <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-[color:var(--ink-3)]">
                        {s.description}
                      </p>
                    ) : null}
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {s.durationMin > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
                          <Clock size={12} color="var(--ink-2)" variant="Linear" />
                          {s.durationMin} daqiqa
                        </span>
                      ) : null}
                      {s.priceLabel ? (
                        <span className="inline-flex items-center rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-[color:var(--ink)]">
                          {s.priceLabel}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-2)]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--amber)]" />
                          Kelishiladi
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </button>

              <div className="flex items-center gap-2 border-t border-[color:var(--line)] px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
                    narx
                  </p>
                  <p className="truncate text-[16px] font-semibold tabular-nums tracking-[-0.02em] text-[color:var(--ink)]">
                    {s.priceLabel || 'Kelishiladi'}
                  </p>
                </div>
                {s.clinicId ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/clinic/${s.clinicId}`)}
                    className="flex h-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] px-3.5 text-[12px] font-semibold text-[color:var(--ink-2)] transition active:scale-95 sy-ring"
                  >
                    Klinika
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => navigate(`/service/${s.id}`)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
                  aria-label="Batafsil"
                >
                  <ArrowRight2 size={18} color="var(--ink)" variant="Linear" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (s.clinicId) {
                      navigate(
                        `/book?clinicId=${encodeURIComponent(s.clinicId)}&serviceId=${encodeURIComponent(s.id)}`
                      )
                    } else {
                      navigate(`/service/${s.id}`)
                    }
                  }}
                  className="flex h-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] px-4 text-[13px] font-semibold text-white shadow-[0_4px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
                >
                  Bron
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  )
}
