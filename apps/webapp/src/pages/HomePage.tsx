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
  ScanBarcode,
  Map1,
  DocumentText,
} from 'iconsax-react'
import { ErrorState, Skeleton, SkeletonCard } from '@/components/ui'
import { useHomeData } from '@/hooks/use-home-data'
import { OfferBadge, useLoyaltyOffers } from '@/components/loyalty'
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
    caption: 'Qaysi shifokorga?',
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
    caption: 'Topish va yozilish',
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
    key: 'loyalty',
    title: 'Chegirma va keshbek',
    caption: 'QR bilan tejang',
    path: '/loyalty',
    icon: ScanBarcode,
    tile: 'bg-[#FFE4E6]',
    iconColor: '#E11D48',
  },
  {
    key: 'aid',
    title: 'Birinchi yordam',
    caption: 'Tezkor maslahat',
    path: '/first-aid',
    icon: Hospital,
    tile: 'bg-[#E0F2FE]',
    iconColor: '#0284C7',
  },  {
    key: 'history',
    title: 'Kasallik tarixi',
    caption: 'Yozuvlar',
    path: '/medical-history',
    icon: DocumentText,
    tile: 'bg-[#E0F2FE]',
    iconColor: '#0EA5E9',
  },

]

/** Bright look for quick tiles: gradient badge + soft tint (keyed by action). */
const QUICK_LOOK: Record<string, { from: string; to: string; tint: string }> = {
  ai: { from: '#3B82F6', to: '#6D28D9', tint: '#EEF2FF' },
  pills: { from: '#FBBF24', to: '#F97316', tint: '#FFF7ED' },
  clinic: { from: '#0EA5E9', to: '#0A4FD4', tint: '#EFF6FF' },
  quiz: { from: '#F472B6', to: '#DB2777', tint: '#FDF2F8' },
  visit: { from: '#34D399', to: '#059669', tint: '#ECFDF5' },
  loyalty: { from: '#FB7185', to: '#E11D48', tint: '#FFF1F2' },
  aid: { from: '#22D3EE', to: '#0284C7', tint: '#ECFEFF' },
  history: { from: '#7DD3FC', to: '#0EA5E9', tint: '#F0F9FF' },
}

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
  const loyalty = useLoyaltyOffers()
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
          {/* Map search card — same as the mobile app */}
          <button
            type="button"
            onClick={() => navigate('/map')}
            className="sy-rise flex w-full items-center gap-3 rounded-[22px] bg-[color:var(--card)] p-3.5 text-left shadow-[var(--shadow-card)] ring-1 ring-[color:var(--line)] transition active:scale-[0.98] sy-ring"
          >
            <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[16px] bg-[linear-gradient(135deg,#1D4ED8,#0B2F78)] shadow-[0_10px_20px_-8px_#0A4FD4]">
              <Map1 size={26} color="#fff" variant="Bold" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-extrabold text-[color:var(--ink)]">Xaritadan qidirish</span>
              <span className="mt-0.5 block text-[12.5px] font-medium text-[color:var(--ink-2)]">Yaqin atrofdagi klinika va aptekalar</span>
            </span>
            <ArrowRight2 size={18} color="var(--ink-2)" variant="Linear" />
          </button>

          {/* Hero — landing navy + doctor photo + ECG */}
          <section className="sy-rise relative overflow-hidden rounded-[28px] bg-[image:var(--grad-hero)] text-white shadow-[0_22px_44px_-18px_rgba(11,47,120,0.7)]">
            <img
              src="/images/hero-doctor.jpg"
              alt=""
              className="pointer-events-none absolute -right-4 bottom-0 h-full w-[50%] object-cover object-top [mask-image:linear-gradient(90deg,transparent_0%,#000_40%)]"
            />
            <svg className="sy-ecg pointer-events-none absolute bottom-2 left-0 h-9 w-full opacity-40" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden>
              <path d="M0 24 H120 L134 24 L142 8 L152 36 L160 18 L168 24 H260 L270 24 L278 12 L286 30 L292 24 H400" fill="none" stroke="#9ec4f5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="relative z-[1] max-w-[64%] p-5 pb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white/90">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" /> {hasNext ? 'Keyingi tashrif' : 'Navbatsiz'}
              </span>
              <h2 className="mt-3 text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em]">
                {hasNext ? 'Tashrifingiz tayyor' : 'Shifokorga 1 daqiqada yoziling'}
              </h2>
              <p className="mt-1.5 text-[13px] font-medium leading-snug text-white/80">
                {hasNext ? `${nextDateLabel} · ${next!.scheduledTime}` : 'Qo‘ng‘iroqsiz, bepul — vaqtni o‘zingiz tanlaysiz'}
              </p>
              <button
                type="button"
                onClick={() => navigate(hasNext ? `/appointment/${next!.id}` : '/doctor-search')}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-extrabold text-[#0b2f78] shadow-sm transition active:scale-95 sy-ring"
              >
                {hasNext ? "Ko'rish" : 'Bron qilish'}
                <ArrowRight2 size={16} color="#0b2f78" variant="Linear" />
              </button>
            </div>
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
                    className="relative flex min-h-[118px] flex-col items-start overflow-hidden rounded-[20px] border border-white p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
                    style={{
                      background: QUICK_LOOK[action.key]
                        ? `linear-gradient(150deg, ${QUICK_LOOK[action.key].tint} 0%, #ffffff 70%)`
                        : '#ffffff',
                    }}
                  >
                    {QUICK_LOOK[action.key] ? (
                      <span className="pointer-events-none absolute -right-3 -top-3 opacity-[0.10]" aria-hidden>
                        <Icon size={76} color={QUICK_LOOK[action.key].to} variant="Bold" />
                      </span>
                    ) : null}
                    {badge > 0 ? (
                      <span className="absolute right-3 top-3 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F59E0B] px-1.5 text-[11px] font-bold text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    ) : null}
                    {QUICK_LOOK[action.key] ? (
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-[16px]"
                        style={{
                          background: `linear-gradient(135deg, ${QUICK_LOOK[action.key].from}, ${QUICK_LOOK[action.key].to})`,
                          boxShadow: `0 10px 20px -8px ${QUICK_LOOK[action.key].to}`,
                        }}
                      >
                        <Icon size={24} color="#ffffff" variant="Bold" />
                      </span>
                    ) : (
                      <span className={cn('flex h-11 w-11 items-center justify-center rounded-[14px]', action.tile)}>
                        <Icon size={22} color={action.iconColor} variant="Bulk" />
                      </span>
                    )}
                    <p className="mt-3 text-[15px] font-bold text-[#0F172A]">{action.title}</p>
                    <p className="mt-0.5 text-[12px] font-medium text-[#64748B]">{action.caption}</p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* NEW (additive): trust strip */}
          <div className="sy-rise grid grid-cols-3 gap-2">
            {[
              ['0 so‘m', 'bemor uchun'],
              [data?.clinics?.length ? `${data.clinics.length}+` : '✓', data?.clinics?.length ? 'klinika' : 'tekshirilgan klinikalar'],
              ['24/7', 'AI yordamchi'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-[18px] border border-[color:var(--line)] bg-white px-3 py-2.5 text-center">
                <p className="text-[16px] font-extrabold tracking-tight text-[color:var(--blue-deep)]">{v}</p>
                <p className="text-[11px] font-semibold text-[color:var(--ink-3)]">{l}</p>
              </div>
            ))}
          </div>

          {/* AI triage card with photo */}
          <button
            type="button"
            onClick={() => navigate('/ai-chat')}
            className="sy-rise sy-rise-1 relative flex w-full items-center overflow-hidden rounded-[24px] bg-white text-left shadow-[var(--shadow-card)] ring-1 ring-[color:var(--line)] transition active:scale-[0.98] sy-ring"
          >
            <img src="/images/doctor-smile.jpg" alt="" className="h-[128px] w-[36%] shrink-0 object-cover object-[60%_center]" />
            <div className="min-w-0 flex-1 p-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-[color:var(--brand-50)] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[color:var(--blue)]">
                <MagicStar size={12} color="currentColor" variant="Bold" /> AI · bepul
              </span>
              <p className="mt-2 text-[16px] font-extrabold leading-tight text-[color:var(--ink)]">Qaysi shifokorga borish kerak?</p>
              <p className="mt-1 text-[12.5px] font-medium leading-snug text-[color:var(--ink-2)]">
                Belgilaringizni yozing — AI mutaxassisni va nima qilishni aytadi
              </p>
            </div>
          </button>

          {/* NEW (additive): QR loyalty promo with photo */}
          <button
            type="button"
            onClick={() => navigate('/loyalty')}
            className="sy-rise sy-rise-1 relative flex w-full items-center overflow-hidden rounded-[24px] bg-[linear-gradient(120deg,#e7f1ff_0%,#ffffff_70%)] text-left shadow-[var(--shadow-card)] ring-1 ring-[color:var(--line)] transition active:scale-[0.98] sy-ring"
          >
            <div className="relative z-[1] min-w-0 flex-1 p-4 pr-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0b2f78] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.08em] text-white">
                <ScanBarcode size={12} color="#fff" variant="Bold" /> Yangi
              </span>
              <p className="mt-2 text-[17px] font-extrabold leading-tight tracking-[-0.01em] text-[color:var(--ink)]">
                Chegirma va keshbek
              </p>
              <p className="mt-1 text-[12.5px] font-medium leading-snug text-[color:var(--ink-2)]">
                Hamkor klinika va dorixonalarda QR ko‘rsating — tejang
              </p>
              {loyalty.offers.length ? (
                <p className="mt-2 text-[12px] font-bold text-[color:var(--blue)]">{loyalty.offers.length} ta hamkor →</p>
              ) : null}
            </div>
            <img src="/images/consult.jpg" alt="" className="h-[132px] w-[38%] shrink-0 object-cover [mask-image:linear-gradient(90deg,transparent_0%,#000_35%)]" />
          </button>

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
                  {loyalty.byKey.get(`clinic:${c.id}`) ? (
                    <OfferBadge offer={loyalty.byKey.get(`clinic:${c.id}`)!} />
                  ) : null}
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
