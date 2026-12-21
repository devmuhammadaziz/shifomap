import {
  ArrowRight2,
  Building,
  Clock,
  Location,
  Star1,
  Call,
} from 'iconsax-react'
import { HeroSymbol } from '@/components/onboarding'
import { clinicMetaParts, clinicShowsRating, type MockClinic } from '@/data/home-mock'
import { openPhoneDialer } from '@/lib/phone'
import { cn } from '@/lib/cn'
import { OfferBadge } from '@/components/loyalty'
import type { LoyaltyOffer } from '@/lib/loyalty'

type Variant = 'carousel' | 'list'

function OpenDot({ open }: { open: boolean | null }) {
  if (open === true) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ok)]" />
        ochiq
      </span>
    )
  }
  if (open === false) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink-3)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--ink-3)]" />
        yopiq
      </span>
    )
  }
  return null
}

export function ClinicCard({
  clinic,
  variant = 'list',
  onOpen,
  onBook,
  className,
  offer,
}: {
  clinic: MockClinic
  variant?: Variant
  onOpen: () => void
  onBook?: () => void
  className?: string
  /** Live QR discount / cashback for this clinic, if any. */
  offer?: Pick<LoyaltyOffer, 'mode' | 'percent'> | null
}) {
  const showRating = clinicShowsRating(clinic)
  const meta = clinicMetaParts(clinic).join(' · ')
  const cover = clinic.coverUrl || clinic.logoUrl

  if (variant === 'carousel') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'w-[248px] shrink-0 snap-start overflow-hidden rounded-[28px] bg-[color:var(--card)] text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring',
          className
        )}
      >
        <div className="relative h-28 w-full bg-[color:var(--canvas)]">
          {cover ? (
            <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <HeroSymbol variant="cross" size="mini" className="!h-14 !w-14" />
            </div>
          )}
          <div className="absolute left-2.5 top-2.5">
            <OpenDot open={clinic.isOpen} />
          </div>
        </div>
        <div className="p-4">
          <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">{clinic.name}</p>
          <p className="mt-1 truncate text-[13px] font-medium text-[color:var(--ink-3)]">
            {meta || 'Klinika'}
          </p>
        </div>
      </button>
    )
  }

  return (
    <article
      className={cn(
        'overflow-hidden rounded-[28px] bg-[color:var(--card)] shadow-[var(--shadow-card)]',
        className
      )}
    >
      <button type="button" onClick={onOpen} className="block w-full text-left sy-ring">
        <div className="relative h-40 w-full bg-[color:var(--canvas)]">
          <img src={cover || '/images/clinic-interior.jpg'} alt="" className="h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[color:var(--ink)]/45 to-transparent" />
          <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2">
            <OpenDot open={clinic.isOpen} />
            {offer ? <OfferBadge offer={offer} className="border border-white/60 shadow-sm" /> : null}
            {showRating && clinic.rating != null ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] bg-[color:var(--card)]/95 px-2.5 py-1 text-[11px] font-semibold text-[color:var(--ink)] backdrop-blur-sm">
                <Star1 size={12} color="var(--amber)" variant="Bulk" />
                {clinic.rating.toFixed(1)}
                {clinic.reviews > 0 ? (
                  <span className="text-[color:var(--ink-3)]">({clinic.reviews})</span>
                ) : null}
              </span>
            ) : null}
          </div>
          {clinic.logoUrl && clinic.logoUrl !== cover ? (
            <div className="absolute bottom-3 left-3 h-12 w-12 overflow-hidden rounded-full border-[1.5px] border-white bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              <img src={clinic.logoUrl} alt="" className="h-full w-full object-cover" />
            </div>
          ) : null}
        </div>

        <div className="space-y-3 p-4">
          <div>
            <h3 className="text-[18px] font-semibold leading-snug tracking-[-0.02em] text-[color:var(--ink)]">
              {clinic.name}
            </h3>
            {clinic.descriptionShort ? (
              <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-[color:var(--ink-2)]">
                {clinic.descriptionShort}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {clinic.city ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--ink-2)]">
                <Location size={14} color="var(--ink-2)" variant="Linear" />
                {clinic.city}
              </span>
            ) : null}
            {clinic.branchesCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--ink-2)]">
                <Building size={14} color="var(--ink-2)" variant="Linear" />
                {clinic.branchesCount} filial
              </span>
            ) : null}
            {clinic.todayHours ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--line)] px-2.5 py-1 text-[12px] font-semibold text-[color:var(--ink-2)]">
                <Clock size={14} color="var(--ink-2)" variant="Linear" />
                {clinic.todayHours}
              </span>
            ) : null}
          </div>

          {(clinic.street || clinic.servicesCount > 0) && (
            <div className="space-y-1.5 border-t border-[color:var(--line)] pt-3">
              {clinic.street ? (
                <p className="flex items-start gap-2 text-[13px] font-medium text-[color:var(--ink-2)]">
                  <span className="mt-0.5 shrink-0">
                    <Location size={16} color="var(--ink-3)" variant="Linear" />
                  </span>
                  <span className="line-clamp-2">{clinic.street}</span>
                </p>
              ) : null}
              {clinic.servicesCount > 0 ? (
                <p className="text-[13px] font-medium text-[color:var(--ink-3)]">
                  {clinic.servicesCount} ta xizmat mavjud
                </p>
              ) : null}
            </div>
          )}
        </div>
      </button>

      <div className="flex items-center gap-2 border-t border-[color:var(--line)] px-4 py-3">
        {clinic.phone ? (
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
            aria-label="Qoʻngʻiroq"
            onClick={(e) => {
              e.stopPropagation()
              openPhoneDialer(clinic.phone || '')
            }}
          >
            <Call size={18} color="var(--ink)" variant="Linear" />
          </button>
        ) : null}
        {onBook && clinic.bookingEnabled !== false ? (
          <button
            type="button"
            onClick={onBook}
            className="flex h-11 flex-1 items-center justify-center rounded-full bg-[color:var(--blue)] text-[14px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none sy-ring"
          >
            Bron qilish
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[color:var(--ink)] text-[14px] font-semibold text-[color:var(--ink)] transition active:scale-[0.98] sy-ring"
          >
            Batafsil
            <ArrowRight2 size={16} color="var(--ink)" variant="Linear" />
          </button>
        )}
        <button
          type="button"
          onClick={onOpen}
          aria-label="Ochish"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
        >
          <ArrowRight2 size={18} color="var(--ink)" variant="Linear" />
        </button>
      </div>
    </article>
  )
}
