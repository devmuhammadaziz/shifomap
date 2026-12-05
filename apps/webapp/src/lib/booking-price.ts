import { formatUzs } from '@/data/home-mock'

export type PriceLike =
  | number
  | {
      amount?: number
      minAmount?: number
      maxAmount?: number
      currency?: string
    }
  | null
  | undefined

/**
 * Booking price display:
 * - If final `price` is set (after visit) → that number
 * - Else fixed `amount` → that number
 * - Else range min–max → "700 000 – 1 000 000 UZS"
 * Never averages a range (that caused patient vs clinic mismatch).
 */
export function formatBookingPrice(
  consultationPrice?: PriceLike,
  finalPrice?: number | null
): string {
  if (typeof finalPrice === 'number' && !Number.isNaN(finalPrice) && finalPrice > 0) {
    return formatUzs(finalPrice)
  }

  if (consultationPrice == null) return ''

  if (typeof consultationPrice === 'number') {
    return consultationPrice > 0 ? formatUzs(consultationPrice) : ''
  }

  const amount = Number(consultationPrice.amount || 0)
  if (amount > 0) return formatUzs(amount)

  const min = Number(consultationPrice.minAmount || 0)
  const max = Number(consultationPrice.maxAmount || 0)
  if (min > 0 && max > 0 && min !== max) {
    return `${formatUzs(min)} – ${formatUzs(max)}`
  }
  if (min > 0) return formatUzs(min)
  if (max > 0) return formatUzs(max)
  return ''
}

export function formatServicePriceLabel(price?: PriceLike): string {
  return formatBookingPrice(price, null)
}
