import { z } from "zod"
import type { ObjectId } from "mongodb"

/**
 * QR loyalty: each clinic / pharmacy can run ONE program, either a percent
 * discount at the till or percent cashback credited to the patient.
 * Programs are configured by platform admins (console) and, for clinics,
 * by the clinic itself from its panel unless an admin locks it. The partner
 * funds the benefit; ShifoYo'l issues QR codes and keeps the ledger.
 */

export const PARTNER_TYPES = ["clinic", "pharmacy"] as const
export type PartnerType = (typeof PARTNER_TYPES)[number]

export const LOYALTY_MODES = ["discount", "cashback"] as const
export type LoyaltyMode = (typeof LOYALTY_MODES)[number]
/**
 * What a patient's QR does at a partner:
 *  - "discount": % off the price (also shown and applied when paying online)
 *  - "cashback": % credited to the patient's balance after the visit
 *  - "visit": the clinic has no offer — the QR only confirms the visit at reception
 */
export type CodeMode = LoyaltyMode | "visit"

/** One-time QR code lifetime. */
export const CODE_TTL_MS = 10 * 60 * 1000
/** Cashier PIN brute-force protection. */
export const PIN_MAX_FAILS = 5
export const PIN_LOCK_MS = 15 * 60 * 1000

export interface LoyaltyProgramDoc {
  _id: ObjectId
  partnerType: PartnerType
  partnerId: ObjectId
  mode: LoyaltyMode
  /** 1–50 */
  percent: number
  isActive: boolean
  startsAt: Date | null
  endsAt: Date | null
  /** Max redemptions per patient per day at this partner. */
  maxPerPatientPerDay: number
  /** Optional cap on the benefit of a single redemption (so'm). */
  maxBenefitPerRedemption: number | null
  /** Hash of the cashier PIN used on the /kassa page (null = PIN redemption disabled). */
  cashierPinHash: string | null
  pinFailCount: number
  pinLockedUntil: Date | null
  /** Free-form note visible to admins only (contract no., contact...). */
  adminNote: string | null
  /** Admin can lock the program so the clinic cannot change it from its panel. */
  clinicLocked?: boolean
  /** Who changed it last: admin (console) or clinic (panel / registration). */
  lastEditedBy?: "admin" | "clinic"
  updatedBy: ObjectId | null
  createdAt: Date
  updatedAt: Date
}

export interface LoyaltyCodeDoc {
  _id: ObjectId
  code: string
  /** null for "visit" codes (clinic without an offer). */
  programId: ObjectId | null
  patientId: ObjectId
  partnerType: PartnerType
  partnerId: ObjectId
  mode: CodeMode
  percent: number
  expiresAt: Date
  usedAt: Date | null
  createdAt: Date
}

export type RedeemedBy =
  | { kind: "clinic_user"; userId: string; role: string }
  | { kind: "cashier_pin" }
  | { kind: "admin"; userId: string }

export interface LoyaltyTransactionDoc {
  _id: ObjectId
  programId: ObjectId | null
  codeId: ObjectId
  patientId: ObjectId
  partnerType: PartnerType
  partnerId: ObjectId
  partnerName: string
  mode: CodeMode
  percent: number
  /** Purchase / visit amount entered by the cashier (so'm). 0 for a "visit" check-in. */
  purchaseAmount: number
  /** Discount given or cashback credited (so'm). */
  benefitAmount: number
  redeemedBy: RedeemedBy
  createdAt: Date
}

const partnerTypeSchema = z.enum(PARTNER_TYPES)
const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id")
const pinSchema = z.string().regex(/^\d{4,8}$/, "PIN must be 4–8 digits")
const codeSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ""))
  .pipe(z.string().length(8, "Invalid code"))
const amountSchema = z.number().int().positive().max(1_000_000_000)

export const upsertProgramBodySchema = z
  .object({
    mode: z.enum(LOYALTY_MODES),
    percent: z.number().int().min(1).max(50),
    isActive: z.boolean(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    maxPerPatientPerDay: z.number().int().min(1).max(20).default(1),
    maxBenefitPerRedemption: z.number().int().positive().nullable().optional(),
    /** Set a new cashier PIN; null removes it; omit to keep the current one. */
    cashierPin: pinSchema.nullable().optional(),
    adminNote: z.string().max(500).nullable().optional(),
    clinicLocked: z.boolean().optional(),
  })
  .refine((d) => !d.startsAt || !d.endsAt || new Date(d.startsAt) < new Date(d.endsAt), {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  })

export const partnerParamsSchema = z.object({
  partnerType: partnerTypeSchema,
  partnerId: objectIdString,
})

export const issueCodeBodySchema = z.object({
  partnerType: partnerTypeSchema,
  partnerId: objectIdString,
})

export const cashierRedeemBodySchema = z.object({
  code: codeSchema,
  amount: amountSchema,
  pin: pinSchema,
})

export const cashierLookupBodySchema = z.object({
  code: codeSchema,
  pin: pinSchema,
})

export const staffRedeemBodySchema = z.object({
  code: codeSchema,
  /** Required for discount / cashback codes; not needed for a "visit" check-in. */
  amount: amountSchema.optional(),
})

export const quoteQuerySchema = z.object({
  partnerType: partnerTypeSchema,
  partnerId: objectIdString,
  amount: z.coerce.number().int().min(0).max(1_000_000_000),
})

export type UpsertProgramBody = z.infer<typeof upsertProgramBodySchema>

export function computeBenefit(
  program: Pick<LoyaltyProgramDoc, "percent" | "maxBenefitPerRedemption">,
  amount: number
): number {
  const raw = Math.floor((amount * program.percent) / 100)
  return program.maxBenefitPerRedemption ? Math.min(raw, program.maxBenefitPerRedemption) : raw
}

/**
 * Price breakdown for a partner's live offer. One source of truth for the booking
 * screen, the stored booking snapshot and (later) online payment: charge `payableAmount`.
 */
export type LoyaltyQuote = {
  mode: LoyaltyMode | "none"
  percent: number
  originalAmount: number
  /** Taken off the price (discount mode). */
  discountAmount: number
  /** What the patient pays — online or at the till. */
  payableAmount: number
  /** Credited to the patient's balance after the visit (cashback mode). */
  cashbackAmount: number
}

export function computeQuote(
  program: Pick<LoyaltyProgramDoc, "mode" | "percent" | "maxBenefitPerRedemption"> | null,
  amount: number
): LoyaltyQuote {
  const originalAmount = Math.max(0, Math.floor(amount))
  if (!program || originalAmount <= 0) {
    return { mode: program?.mode ?? "none", percent: program?.percent ?? 0, originalAmount, discountAmount: 0, payableAmount: originalAmount, cashbackAmount: 0 }
  }
  const benefit = computeBenefit(program, originalAmount)
  return program.mode === "discount"
    ? { mode: "discount", percent: program.percent, originalAmount, discountAmount: benefit, payableAmount: originalAmount - benefit, cashbackAmount: 0 }
    : { mode: "cashback", percent: program.percent, originalAmount, discountAmount: 0, payableAmount: originalAmount, cashbackAmount: benefit }
}

export function isProgramLive(p: Pick<LoyaltyProgramDoc, "isActive" | "startsAt" | "endsAt">, now = new Date()) {
  if (!p.isActive) return false
  if (p.startsAt && p.startsAt > now) return false
  if (p.endsAt && p.endsAt <= now) return false
  return true
}

/** What a clinic may change about its own program (from panel or registration). */
export const clinicProgramBodySchema = z
  .object({
    mode: z.enum(LOYALTY_MODES),
    percent: z.number().int().min(1).max(50),
    isActive: z.boolean(),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    /** Set a new cashier PIN for /kassa; null removes it; omit to keep. */
    cashierPin: pinSchema.nullable().optional(),
  })
  .refine((d) => !d.startsAt || !d.endsAt || new Date(d.startsAt) < new Date(d.endsAt), {
    message: "endsAt must be after startsAt",
    path: ["endsAt"],
  })

export type ClinicProgramBody = z.infer<typeof clinicProgramBodySchema>
