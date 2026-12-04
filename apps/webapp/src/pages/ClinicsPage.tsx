import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  Skeleton,
} from '@/components/ui'
import { ClinicCard } from '@/components/clinic/ClinicCard'
import { getPublicClinics } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { MOCK_CLINICS, type MockClinic } from '@/data/home-mock'
import { mapClinic } from '@/hooks/use-home-data'
import { cn } from '@/lib/cn'

const FILTERS = [
  { id: 'all', label: 'Barchasi' },
  { id: 'open', label: 'Hozir ochiq' },
  { id: 'nearby', label: 'Yaqin' },
  { id: 'top', label: 'Yuqori reyting' },
  { id: 'dental', label: 'Stomatologiya' },
  { id: 'diagnostics', label: 'Diagnostika' },
] as const

type FilterId = (typeof FILTERS)[number]['id']

function ClinicsSkeleton() {
  return (
    <div className="space-y-4 px-5 pt-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="overflow-hidden rounded-[20px] border border-border bg-surface">
          <Skeleton className="h-36 w-full rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="h-8 w-full rounded-[14px]" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ClinicsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items, setItems] = useState<MockClinic[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<FilterId>('all')

  const load = (query: string) => {
    setLoading(true)
    setError(false)
    getPublicClinics({ q: query || undefined, limit: 50 })
      .then((d) => {
        const list = Array.isArray(d)
          ? d
          : (d as { items?: unknown[]; clinics?: unknown[] })?.items ||
            (d as { clinics?: unknown[] })?.clinics ||
            []
        const mapped = (list as Record<string, unknown>[]).map((c, i) => mapClinic(c, i)).filter((c) => c.id)
        setItems(mapped.length ? mapped : MOCK_CLINICS)
      })
      .catch(() => {
        setItems(MOCK_CLINICS)
        setError(true)
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const timer = window.setTimeout(() => load(q), 250)
    return () => window.clearTimeout(timer)
  }, [q])

  const filtered = useMemo(() => {
    let list = [...items]
    switch (filter) {
      case 'open':
        list = list.filter((c) => c.isOpen)
        break
      case 'nearby':
        list = list.sort((a, b) => a.distanceKm - b.distanceKm)
        break
      case 'top':
        list = list.filter((c) => c.rating >= 4.7).sort((a, b) => b.rating - a.rating)
        break
      case 'dental':
        list = list.filter(
          (c) =>
            c.category.toLowerCase().includes('stomat') ||
            c.tags.some((t) => t.toLowerCase().includes('stomat') || t.toLowerCase().includes('dent'))
        )
        break
      case 'diagnostics':
        list = list.filter(
          (c) =>
            c.category.toLowerCase().includes('diagn') ||
            c.tags.some((t) => /lab|uzi|mrt|tahlil|diagn/i.test(t))
        )
        break
      default:
        break
    }
    return list
  }, [items, filter])

  return (
    <div className="flex min-h-dvh flex-col">
      <PageHeader title={t(lang, 'clinics')} onBack={() => navigate(-1)} />

      <div className="sticky top-14 z-30 space-y-3 border-b border-[color:var(--border-soft)] bg-[color:var(--surface-glass)] px-5 py-3 backdrop-blur-xl">
        <SearchInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t(lang, 'search')}
          aria-label={t(lang, 'search')}
        />
        <div className="flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => {
            const active = filter === f.id
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3.5 text-[13px] font-bold transition active:scale-95 sy-ring',
                  active
                    ? 'bg-grad-brand text-white shadow-[var(--shadow-cta)]'
                    : 'bg-surface-muted text-text-2'
                )}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex-1 space-y-4 px-5 py-4">
        {loading ? (
          <ClinicsSkeleton />
        ) : error && items.length === 0 ? (
          <ErrorState onRetry={() => load(q)} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Klinika topilmadi"
            caption="Filtrlarni o‘zgartiring yoki boshqa so‘z bilan qidiring."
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
