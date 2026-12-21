import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight2, ScanBarcode } from 'iconsax-react'
import { listLoyaltyOffers, offerLabel, type LoyaltyOffer, type PartnerType } from '@/lib/loyalty'
import { cn } from '@/lib/cn'

/** All live QR offers, keyed by `${partnerType}:${partnerId}`. Cached for the session. */
export function useLoyaltyOffers() {
  const q = useQuery({
    queryKey: ['loyalty-offers'],
    queryFn: () => listLoyaltyOffers(),
    staleTime: 5 * 60_000,
    retry: 0,
  })
  const byKey = useMemo(() => {
    const m = new Map<string, LoyaltyOffer>()
    for (const o of q.data ?? []) m.set(`${o.partnerType}:${o.partnerId}`, o)
    return m
  }, [q.data])
  return { ...q, offers: q.data ?? [], byKey }
}

export function useOfferFor(partnerType: PartnerType, partnerId: string | undefined | null) {
  const { byKey } = useLoyaltyOffers()
  return partnerId ? byKey.get(`${partnerType}:${partnerId}`) ?? null : null
}

/** Small pill shown on clinic / pharmacy cards. */
export function OfferBadge({ offer, className }: { offer: Pick<LoyaltyOffer, 'mode' | 'percent'>; className?: string }) {
  const cashback = offer.mode === 'cashback'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
        cashback ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FFF1F2] text-[#BE123C]',
        className
      )}
    >
      <ScanBarcode size={12} color="currentColor" variant="Bold" />
      {offerLabel(offer)}
    </span>
  )
}

/** Call-to-action card on clinic detail: opens the one-time QR screen. */
export function OfferCta({ offer }: { offer: LoyaltyOffer }) {
  const navigate = useNavigate()
  const cashback = offer.mode === 'cashback'
  return (
    <button
      type="button"
      onClick={() => navigate(`/loyalty/qr/${offer.partnerType}/${offer.partnerId}`)}
      className={cn(
        'flex w-full items-center gap-3 rounded-[20px] p-4 text-left text-white shadow-[var(--shadow-cta)] transition active:scale-[0.98] sy-ring',
        cashback ? 'bg-[linear-gradient(135deg,#059669,#10B981)]' : 'bg-[linear-gradient(135deg,#E11D48,#F97316)]'
      )}
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-white/20">
        <ScanBarcode size={26} color="#fff" variant="Bold" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-extrabold">{offerLabel(offer)}</span>
        <span className="block text-[13px] font-medium text-white/85">
          {cashback ? 'QR ko‘rsating — keshbek balansingizga tushadi' : 'Kassada QR ko‘rsating — chegirma darhol'}
        </span>
      </span>
      <ArrowRight2 size={18} color="#fff" variant="Linear" />
    </button>
  )
}
