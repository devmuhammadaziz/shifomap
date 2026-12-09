/** Single business subscription for all clinics. */

export const PLAN_TYPE = "standard" as const
export type PlanType = typeof PLAN_TYPE

export const BILLING_MODES = ["trial", "paid"] as const
export type BillingMode = (typeof BILLING_MODES)[number]

/** Monthly price in UZS (30 days). */
export const PLAN_PRICE_MONTHLY = 350_000
export const PLAN_CURRENCY = "UZS"
export const PAID_PERIOD_DAYS = 30

/** Former Pro limits become the only plan limits. */
export const STANDARD_PLAN_LIMITS = {
  maxBranches: 5,
  maxServices: 20,
  maxAdmins: 3,
} as const

export type ClinicPlanFields = {
  type: PlanType
  billingMode: BillingMode
  priceMonthly: number
  currency: string
  periodDays: number
  startedAt: Date
  expiresAt: Date
  limits: {
    maxBranches: number
    maxServices: number
    maxAdmins: number
  }
}

export function addDays(from: Date, days: number): Date {
  const d = new Date(from)
  d.setDate(d.getDate() + days)
  return d
}

/** Paid renew: extend from later of now / current expiry. Trial: now + trialDays. */
export function computeSubscriptionExpiry(opts: {
  billingMode: BillingMode
  trialDays?: number
  currentExpiresAt?: Date | null
  from?: Date
}): { expiresAt: Date; periodDays: number } {
  const from = opts.from ?? new Date()
  if (opts.billingMode === "trial") {
    const periodDays = Math.max(1, Math.floor(opts.trialDays || 30))
    return { expiresAt: addDays(from, periodDays), periodDays }
  }
  const periodDays = PAID_PERIOD_DAYS
  const base =
    opts.currentExpiresAt && opts.currentExpiresAt.getTime() > from.getTime()
      ? opts.currentExpiresAt
      : from
  return { expiresAt: addDays(base, periodDays), periodDays }
}

export function buildStandardPlan(opts: {
  billingMode: BillingMode
  trialDays?: number
  startedAt?: Date
  currentExpiresAt?: Date | null
}): ClinicPlanFields {
  const startedAt = opts.startedAt ?? new Date()
  const { expiresAt, periodDays } = computeSubscriptionExpiry({
    billingMode: opts.billingMode,
    trialDays: opts.trialDays,
    currentExpiresAt: opts.currentExpiresAt,
    from: startedAt,
  })
  return {
    type: PLAN_TYPE,
    billingMode: opts.billingMode,
    priceMonthly: PLAN_PRICE_MONTHLY,
    currency: PLAN_CURRENCY,
    periodDays,
    startedAt,
    expiresAt,
    limits: { ...STANDARD_PLAN_LIMITS },
  }
}
