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

function formatUzsDigits(n: number) {
  return Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')
}

/**
 * Display booking price consistently:
 * final `price` → fixed amount → min–max range.
 * Never average a range (patient/clinic mismatch).
 */
export function formatBookingPrice(
  consultationPrice?: PriceLike,
  finalPrice?: number | null
): string {
  if (typeof finalPrice === 'number' && !Number.isNaN(finalPrice) && finalPrice > 0) {
    return `${formatUzsDigits(finalPrice)} UZS`
  }

  if (consultationPrice == null) return '—'

  if (typeof consultationPrice === 'number') {
    return consultationPrice > 0 ? `${formatUzsDigits(consultationPrice)} UZS` : '—'
  }

  const amount = Number(consultationPrice.amount || 0)
  if (amount > 0) return `${formatUzsDigits(amount)} UZS`

  const min = Number(consultationPrice.minAmount || 0)
  const max = Number(consultationPrice.maxAmount || 0)
  if (min > 0 && max > 0 && min !== max) {
    return `${formatUzsDigits(min)} – ${formatUzsDigits(max)} UZS`
  }
  if (min > 0) return `${formatUzsDigits(min)} UZS`
  if (max > 0) return `${formatUzsDigits(max)} UZS`
  return '—'
}

/** Numeric estimate for charts/KPIs only — not for booking detail UI. */
export function estimatePriceAmount(
  consultationPrice?: PriceLike,
  finalPrice?: number | null
): number {
  if (typeof finalPrice === 'number' && !Number.isNaN(finalPrice) && finalPrice > 0) {
    return finalPrice
  }
  if (consultationPrice == null) return 0
  if (typeof consultationPrice === 'number') return consultationPrice > 0 ? consultationPrice : 0
  if (typeof consultationPrice.amount === 'number' && consultationPrice.amount > 0) {
    return consultationPrice.amount
  }
  const min = Number(consultationPrice.minAmount || 0)
  const max = Number(consultationPrice.maxAmount || 0)
  if (min > 0 && max > 0) return Math.round((min + max) / 2)
  if (min > 0) return min
  if (max > 0) return max
  return 0
}
