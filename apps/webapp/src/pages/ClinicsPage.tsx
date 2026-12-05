import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft2, SearchNormal1, Building4 } from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import { ClinicCard } from '@/components/clinic/ClinicCard'
import { getPublicClinics } from '@/lib/api'
import { type MockClinic } from '@/data/home-mock'
import { mapClinic } from '@/hooks/use-home-data'
import { cn } from '@/lib/cn'

const FILTERS = [
  { id: 'all', label: 'Barchasi' },
  { id: 'open', label: 'Hozir ochiq' },
  { id: 'branches', label: 'Koʻp filial' },
  { id: 'services', label: 'Koʻp xizmat' },
  { id: 'top', label: 'Reyting' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

function ClinicsSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]"
        >
          <Skeleton className="h-40 w-full rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <div className="flex gap-2">
              <Skeleton className="h-7 w-20 rounded-full" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </div>
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ClinicsPage() {
  const navigate = useNavigate()
  const [items, setItems] = useState<MockClinic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<FilterId>('all')

  const load = () => {
    setLoading(true)
    setError(false)
    getPublicClinics({ limit: 50 })
      .then((d) => {
        const list = Array.isArray(d)
          ? d
          : (d as { items?: unknown[]; clinics?: unknown[] })?.items ||
            (d as { clinics?: unknown[] })?.clinics ||
            []
        const mapped = (list as Record<string, unknown>[])
          .map((c) => mapClinic(c))
          .filter((c) => c.id)
        setItems(mapped)
      })
      .catch(() => {
        setItems([])
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let list = [...items]

    if (needle) {
      list = list.filter((c) => {
        const hay = [c.name, c.city, c.street, c.descriptionShort, c.phone || '']
          .join(' ')
          .toLowerCase()
        return hay.includes(needle)
      })
    }

    switch (filter) {
      case 'open':
        list = list.filter((c) => c.isOpen === true)
        break
      case 'branches':
        list = list
          .filter((c) => c.branchesCount > 0)
          .sort((a, b) => b.branchesCount - a.branchesCount)
        break
      case 'services':
        list = list
          .filter((c) => c.servicesCount > 0)
          .sort((a, b) => b.servicesCount - a.servicesCount)
        break
      case 'top':
        list = list
          .filter((c) => c.reviewsEnabled !== false && (c.rating ?? 0) > 0 && c.reviews > 0)
          .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
        break
      default:
        break
    }
    return list
  }, [items, filter, q])

  const openCount = items.filter((c) => c.isOpen === true).length
  const cityCount = new Set(items.map((c) => c.city).filter(Boolean)).size

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-40 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/90 px-4 pb-3 backdrop-blur-xl"
        style={{ paddingTop: 'max(12px, var(--safe-top))' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex items-center gap-3">
              <button
                type="button"
                aria-label="Orqaga"
                onClick={() => navigate(-1)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
              >
                <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
              </button>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                Katalog
              </p>
            </div>
            <h1 className="max-w-[70%] text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] text-[color:var(--ink)]">
              Klinikalar
            </h1>
            <p className="mt-1 text-[13px] font-medium text-[color:var(--ink-2)]">
              {loading
                ? 'Yuklanmoqda…'
                : `${items.length} klinika${cityCount ? ` · ${cityCount} shahar` : ''}${
                    openCount ? ` · ${openCount} ochiq` : ''
                  }`}
            </p>
          </div>
          <div className="mt-1 flex h-12 w-12 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)]">
            <Building4 size={22} color="var(--blue)" variant="Bulk" />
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
            placeholder="Klinika yoki shahar qidirish"
            aria-label="Qidirish"
            className="h-12 w-full rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] pl-11 pr-4 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)] sy-ring"
          />
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  'h-9 shrink-0 rounded-full border-[1.5px] px-3.5 text-[13px] font-semibold transition active:scale-95 sy-ring',
                  active
                    ? 'border-[color:var(--ink)] bg-[color:var(--ink)] text-white'
                    : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink-2)]'
                )}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </header>

      <div className="flex-1 space-y-4 px-4 py-4 pb-[calc(24px+var(--safe-bottom))]">
        {loading ? (
          <ClinicsSkeleton />
        ) : error && items.length === 0 ? (
          <ErrorState onRetry={load} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Klinika topilmadi"
            caption="Filtrlarni oʻzgartiring yoki boshqa soʻz bilan qidiring."
            actionLabel="Filtrlarni tozalash"
            onAction={() => {
              setFilter('all')
              setQ('')
            }}
          />
        ) : (
          filtered.map((c) => (
            <ClinicCard
              key={c.id}
              clinic={c}
              variant="list"
              onOpen={() => navigate(`/clinic/${c.id}`)}
              onBook={() => navigate(`/book?clinicId=${encodeURIComponent(c.id)}`)}
            />
          ))
        )}
      </div>
    </div>
  )
}
