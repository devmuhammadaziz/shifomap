import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight2,
  SearchNormal1,
  Star1,
} from 'iconsax-react'
import { HeroSymbol, type HeroVariant } from '@/components/onboarding'
import { ErrorState, Skeleton, SkeletonCard } from '@/components/ui'
import { useHomeData } from '@/hooks/use-home-data'
import {
  clinicMetaParts,
  clinicShowsRating,
  formatDateUz,
  formatUzs,
} from '@/data/home-mock'
import { cn } from '@/lib/cn'

const QUICK: {
  key: string
  title: string
  path: string
  variant: HeroVariant
  accent?: 'blue' | 'ink' | 'amber'
  badgeKey?: 'pills'
}[] = [
  { key: 'ai', title: 'AI Doktor', path: '/ai-chat', variant: 'sparkle', accent: 'blue' },
  { key: 'book', title: 'Bron qilish', path: '/doctor-search', variant: 'calendar', accent: 'amber' },
  { key: 'clinic', title: 'Klinikalar', path: '/clinics', variant: 'cross', accent: 'blue' },
  {
    key: 'pills',
    title: 'Dori eslatma',
    path: '/pill-reminder',
    variant: 'shield',
    accent: 'amber',
    badgeKey: 'pills',
  },
]

function HomeLoading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-40 w-full rounded-[36px]" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonCard key={i} lines={2} />
        ))}
      </div>
    </div>
  )
}

function OutlineCircle({
  onClick,
  children,
  className,
  'aria-label': ariaLabel,
}: {
  onClick?: () => void
  children: ReactNode
  className?: string
  'aria-label'?: string
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring',
        className
      )}
    >
      {children}
    </button>
  )
}

export function HomePage() {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useHomeData()
  const [q, setQ] = useState('')

  const next = data?.nextBooking
  const nextDateLabel = next ? formatDateUz(next.scheduledDate) : ''
  const hasNext = Boolean(next && nextDateLabel && next.scheduledTime)
  const todaysPillCount = data?.todaysPillCount ?? 0

  const submitSearch = () => {
    const value = q.trim()
    if (!value) {
      navigate('/services')
      return
    }
    navigate(`/services?q=${encodeURIComponent(value)}`)
  }

  return (
    <div className="space-y-5">
      {/* Search pill */}
      <label className="relative block">
        <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2">
          <SearchNormal1 size={18} color="var(--ink-3)" variant="Linear" />
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitSearch()
          }}
          placeholder="Klinika, shifokor yoki xizmat..."
          aria-label="Qidirish"
          className="h-12 w-full rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] pl-11 pr-4 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)] focus:shadow-[var(--ring)]"
        />
      </label>

      {isLoading && !data ? (
        <HomeLoading />
      ) : isError && !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          {/* Hero card */}
          <section className="relative overflow-hidden rounded-[36px] bg-[color:var(--card)] p-6 shadow-[var(--shadow-card)]">
            <div className="relative z-[1] max-w-[70%]">
              <p className="text-overline mb-2">Siz uchun</p>
              <h2 className="text-h2 text-[color:var(--ink)]">
                {hasNext ? 'Keyingi tashrif tayyor' : 'Xizmatlarni toping'}
              </h2>
              <p className="mt-2 text-body">
                {hasNext
                  ? `${nextDateLabel} · ${next!.scheduledTime}`
                  : 'Kerakli xizmatni tanlang va bron qiling'}
              </p>
              <div className="mt-5">
                <OutlineCircle
                  aria-label={hasNext ? 'Koʻrish' : 'Xizmatlarni topish'}
                  onClick={() =>
                    navigate(hasNext ? `/appointment/${next!.id}` : '/services')
                  }
                >
                  <ArrowRight2 size={18} color="currentColor" variant="Linear" />
                </OutlineCircle>
              </div>
            </div>
            <div className="pointer-events-none absolute -bottom-2 -right-2 opacity-95">
              <HeroSymbol variant="cross" size="mini" className="!h-28 !w-28 scale-150" />
            </div>
            <span
              className="pointer-events-none absolute right-8 top-6 h-2 w-2 rounded-full bg-[color:var(--amber)]"
              aria-hidden
            />
          </section>

          {/* Quick actions */}
          <section>
            <h2 className="mb-3 text-h2 text-[color:var(--ink)]">Tezkor</h2>
            <div className="grid grid-cols-2 gap-3">
              {QUICK.map((action) => {
                const badge =
                  action.badgeKey === 'pills' && todaysPillCount > 0 ? todaysPillCount : 0
                return (
                  <button
                    key={action.key}
                    type="button"
                    onClick={() => navigate(action.path)}
                    className="relative flex min-h-[120px] flex-col items-start rounded-[28px] bg-[color:var(--card)] p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
                  >
                    {badge > 0 ? (
                      <span className="absolute right-3 top-3 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[color:var(--amber)] px-1.5 text-[11px] font-bold text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : null}
                    <HeroSymbol variant={action.variant} size="mini" />
                    <p className="mt-3 text-[15px] font-semibold text-[color:var(--ink)]">
                      {action.title}
                    </p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Clinics list */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-h2 text-[color:var(--ink)]">Klinikalar</h2>
              <button
                type="button"
                onClick={() => navigate('/clinics')}
                className="text-[13px] font-semibold text-[color:var(--ink-2)] sy-ring"
              >
                Barchasi
              </button>
            </div>
            <div className="overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {(data?.clinics || []).slice(0, 5).map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/clinic/${c.id}`)}
                  className={cn(
                    'flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--canvas)]">
                    {c.coverUrl ? (
                      <img src={c.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <HeroSymbol variant="cross" size="mini" className="!h-8 !w-8" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                      {c.name}
                    </p>
                    <p className="mt-0.5 truncate text-caption">
                      {clinicMetaParts(c).join(' · ') || 'Klinika'}
                    </p>
                  </div>
                  {clinicShowsRating(c) && c.rating != null ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--ink-2)]">
                      <Star1 size={12} color="var(--amber)" variant="Bulk" />
                      {c.rating.toFixed(1)}
                    </span>
                  ) : null}
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                    <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
                  </span>
                </button>
              ))}
              {!data?.clinics?.length ? (
                <p className="px-4 py-8 text-center text-caption">Klinikalar topilmadi</p>
              ) : null}
            </div>
          </section>

          {hasNext && next ? (
            <section className="rounded-[28px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--blue)]" />
                <span className="text-[12px] font-semibold text-[color:var(--ink-2)]">
                  {next.status}
                </span>
              </div>
              <p className="text-[15px] font-semibold text-[color:var(--ink)]">{next.serviceTitle}</p>
              <p className="mt-1 text-caption">
                {next.doctorName}
                {next.clinicName ? ` · ${next.clinicName}` : ''}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[color:var(--line)] pt-3">
                <p className="text-caption">
                  {nextDateLabel} · {next.scheduledTime}
                </p>
                {next.priceLabel || next.priceUzs > 0 ? (
                  <p className="max-w-[55%] text-right text-[14px] font-semibold tabular-nums text-[color:var(--ink)]">
                    {next.priceLabel || formatUzs(next.priceUzs)}
                  </p>
                ) : null}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
