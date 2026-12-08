import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight2,
  Building,
  CallCalling,
  Health,
  Hospital,
  MagicStar,
  Setting4,
  SearchNormal1,
  Star1,
  Timer1,
} from 'iconsax-react'
import { ErrorState, Skeleton, SkeletonCard } from '@/components/ui'
import { useHomeData } from '@/hooks/use-home-data'
import {
  clinicMetaParts,
  clinicShowsRating,
  formatDateUz,
  formatUzs,
} from '@/data/home-mock'
import { cn } from '@/lib/cn'

type QuickTile = {
  key: string
  title: string
  caption: string
  path: string
  icon: typeof MagicStar
  tile: string
  iconColor: string
  badgeKey?: 'pills'
}

const QUICK: QuickTile[] = [
  {
    key: 'ai',
    title: 'AI Doktor',
    caption: 'Suhbat',
    path: '/ai-chat',
    icon: MagicStar,
    tile: 'bg-[#DBEAFE]',
    iconColor: '#2563EB',
  },
  {
    key: 'pills',
    title: 'Dori eslatma',
    caption: 'Vaqtida ichish',
    path: '/pill-reminder',
    icon: Timer1,
    tile: 'bg-[#FEF3C7]',
    iconColor: '#D97706',
    badgeKey: 'pills',
  },
  {
    key: 'clinic',
    title: 'Klinikalar',
    caption: 'Topish va bron',
    path: '/clinics',
    icon: Building,
    tile: 'bg-[#DBEAFE]',
    iconColor: '#1E3A8A',
  },
  {
    key: 'quiz',
    title: '10 ta savol',
    caption: 'Holatingizni baholang',
    path: '/health-test',
    icon: Health,
    tile: 'bg-[#FCE7F3]',
    iconColor: '#DB2777',
  },
  {
    key: 'visit',
    title: 'Uyga chaqirish',
    caption: 'Shifokor uyingizga',
    path: '/home-visit-request',
    icon: CallCalling,
    tile: 'bg-[#D1FAE5]',
    iconColor: '#059669',
  },
  {
    key: 'aid',
    title: 'Birinchi yordam',
    caption: 'Tezkor maslahat',
    path: '/first-aid',
    icon: Hospital,
    tile: 'bg-[#E0F2FE]',
    iconColor: '#0284C7',
  },
]

function HomeLoading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-40 w-full rounded-[28px]" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonCard key={i} lines={2} />
        ))}
      </div>
    </div>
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
    <div className="space-y-4">
      {/* Search pill + filter */}
      <div className="flex items-center gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2">
            <SearchNormal1 size={18} color="#94A3B8" variant="Linear" />
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitSearch()
            }}
            placeholder="Qidirish"
            aria-label="Qidirish"
            className="h-12 w-full rounded-full border-0 bg-[#F1F5F9] pl-11 pr-12 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[#94A3B8] focus:ring-4 focus:ring-[rgba(37,99,235,0.15)]"
          />
          <button
            type="button"
            aria-label="Filtr"
            onClick={() => navigate('/services')}
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-[#64748B] transition active:scale-95 sy-ring"
          >
            <Setting4 size={18} color="currentColor" variant="Linear" />
          </button>
        </label>
      </div>

      {isLoading && !data ? (
        <HomeLoading />
      ) : isError && !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          {/* Blue hero banner */}
          <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#3B82F6_0%,#1D4ED8_55%,#1E3A8A_100%)] p-5 shadow-[0_12px_28px_-12px_rgba(37,99,235,0.45)]">
            <div className="relative z-[1] max-w-[68%]">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">
                Siz uchun
              </p>
              <h2 className="mt-2 text-[22px] font-extrabold leading-[1.2] tracking-[-0.02em] text-white">
                {hasNext ? 'Keyingi tashrif tayyor' : "Shifokor bilan bog'laning"}
              </h2>
              <p className="mt-1.5 text-[13px] font-medium leading-snug text-white/80">
                {hasNext
                  ? `${nextDateLabel} · ${next!.scheduledTime}`
                  : 'Bir necha daqiqada bron qiling'}
              </p>
              <button
                type="button"
                onClick={() =>
                  navigate(hasNext ? `/appointment/${next!.id}` : '/doctor-search')
                }
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-bold text-[#1D4ED8] shadow-sm transition active:scale-95 sy-ring"
              >
                {hasNext ? "Ko'rish" : 'Bron qilish'}
                <ArrowRight2 size={16} color="#1D4ED8" variant="Linear" />
              </button>
            </div>

            {/* Decorative hospital orb */}
            <div
              className="pointer-events-none absolute -right-3 top-1/2 flex h-[132px] w-[132px] -translate-y-1/2 items-center justify-center rounded-full bg-white/15"
              aria-hidden
            >
              <div className="flex h-[96px] w-[96px] items-center justify-center rounded-full bg-white/20">
                <Hospital size={48} color="#FFFFFF" variant="Bulk" />
              </div>
            </div>
            <div
              className="pointer-events-none absolute -bottom-10 -left-8 h-28 w-28 rounded-full bg-white/10"
              aria-hidden
            />
          </section>

          {/* Tezkor grid */}
          <section>
            <h2 className="mb-3 text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
              Tezkor
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {QUICK.map((action) => {
                const Icon = action.icon
                const badge =
                  action.badgeKey === 'pills' && todaysPillCount > 0 ? todaysPillCount : 0
                return (
                  <button
                    key={action.key}
                    type="button"
                    onClick={() => navigate(action.path)}
                    className="relative flex min-h-[118px] flex-col items-start rounded-[20px] border border-[#E2E8F0] bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-[0.98] sy-ring"
                  >
                    {badge > 0 ? (
                      <span className="absolute right-3 top-3 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-[11px] font-bold text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-[14px]',
                        action.tile
                      )}
                    >
                      <Icon size={22} color={action.iconColor} variant="Bulk" />
                    </span>
                    <p className="mt-3 text-[15px] font-bold text-[#0F172A]">{action.title}</p>
                    <p className="mt-0.5 text-[12px] font-medium text-[#64748B]">{action.caption}</p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Clinics */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
                Klinikalar
              </h2>
              <button
                type="button"
                onClick={() => navigate('/clinics')}
                className="text-[13px] font-semibold text-[#64748B] sy-ring"
              >
                Barchasi
              </button>
            </div>
            <div className="overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              {(data?.clinics || []).slice(0, 5).map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate(`/clinic/${c.id}`)}
                  className={cn(
                    'flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left transition active:bg-[#F8FAFC] sy-ring',
                    idx > 0 && 'border-t border-[#E2E8F0]'
                  )}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-[#EFF6FF]">
                    {c.coverUrl ? (
                      <img src={c.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Building size={20} color="#1D4ED8" variant="Bulk" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-[#0F172A]">{c.name}</p>
                    <p className="mt-0.5 truncate text-[12px] font-medium text-[#64748B]">
                      {clinicMetaParts(c).join(' · ') || 'Klinika'}
                    </p>
                  </div>
                  {clinicShowsRating(c) && c.rating != null ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                      <Star1 size={12} color="#F59E0B" variant="Bulk" />
                      {c.rating.toFixed(1)}
                    </span>
                  ) : null}
                  <ArrowRight2 size={16} color="#94A3B8" variant="Linear" />
                </button>
              ))}
              {!data?.clinics?.length ? (
                <p className="px-4 py-8 text-center text-[13px] text-[#94A3B8]">
                  Klinikalar topilmadi
                </p>
              ) : null}
            </div>
          </section>

          {hasNext && next ? (
            <section className="rounded-[20px] border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                <span className="text-[12px] font-semibold text-[#64748B]">{next.status}</span>
              </div>
              <p className="text-[15px] font-semibold text-[#0F172A]">{next.serviceTitle}</p>
              <p className="mt-1 text-[13px] text-[#64748B]">
                {next.doctorName}
                {next.clinicName ? ` · ${next.clinicName}` : ''}
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[#E2E8F0] pt-3">
                <p className="text-[12px] text-[#64748B]">
                  {nextDateLabel} · {next.scheduledTime}
                </p>
                {next.priceLabel || next.priceUzs > 0 ? (
                  <p className="max-w-[55%] text-right text-[14px] font-semibold tabular-nums text-[#0F172A]">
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
