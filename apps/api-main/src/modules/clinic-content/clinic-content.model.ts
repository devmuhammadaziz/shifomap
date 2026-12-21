import { z } from "zod"
import type { ObjectId } from "mongodb"

/**
 * Clinic-authored posts & stories with a monthly quota.
 * - Every clinic gets `baseMonthlyLimit` (default 3) items per calendar month (posts + stories together, Tashkent time).
 * - Extra items come from paid packs: the clinic requests a pack, pays ShifoYo'l, an admin approves it in the
 *   console and the pack size is added to the clinic's `extraCredits` (they do not expire).
 * - Deleting an item does not give the slot back.
 */

export const CLINIC_CONTENT_SETTINGS_KEY = "default"

export interface ClinicContentSettingsDoc {
  _id: string
  baseMonthlyLimit: number
  packs: Array<{ size: number; price: number | null }>
  currency: string
  /** Default story lifetime (hours). */
  storyHours: number
  paymentNote: string | null
  updatedAt: Date
  updatedBy: ObjectId | null
}

export const DEFAULT_SETTINGS: Omit<ClinicContentSettingsDoc, "_id" | "updatedAt" | "updatedBy"> = {
  baseMonthlyLimit: 3,
  packs: [
    { size: 3, price: null },
    { size: 5, price: null },
  ],
  currency: "USD",
  storyHours: 24,
  paymentNote: null,
}

export interface ClinicContentQuotaDoc {
  _id: ObjectId
  clinicId: ObjectId
  /** Per-clinic override of the monthly limit (null = use settings). */
  monthlyLimit: number | null
  extraCredits: number
  updatedAt: Date
}

export interface ClinicContentUsageDoc {
  _id: ObjectId
  clinicId: ObjectId
  /** "YYYY-MM" in Asia/Tashkent. */
  month: string
  used: number
}

export type PackRequestStatus = "pending" | "approved" | "rejected"

export interface ClinicContentPackRequestDoc {
  _id: ObjectId
  clinicId: ObjectId
  clinicName: string
  packSize: number
  price: number | null
  currency: string
  status: PackRequestStatus
  clinicNote: string | null
  adminNote: string | null
  requestedBy: ObjectId
  createdAt: Date
  decidedAt: Date | null
  decidedBy: ObjectId | null
}

export type QuotaSource = "monthly" | "extra" | "admin"

export const clinicPostBodySchema = z.object({
  imageUrls: z.array(z.string().url()).min(1).max(10),
  caption: z.string().max(2000).default(""),
  tags: z.array(z.string().min(1).max(32)).max(12).default([]),
})

export const clinicStoryBodySchema = z.object({
  title: z.string().trim().min(1).max(80),
  imageUrl: z.string().url(),
  /** 1–168 hours; default from settings. */
  durationHours: z.number().int().min(1).max(168).optional(),
})

export const packRequestBodySchema = z.object({
  packSize: z.number().int().positive(),
  note: z.string().max(300).nullable().optional(),
})

export const settingsBodySchema = z.object({
  baseMonthlyLimit: z.number().int().min(0).max(100),
  packs: z
    .array(z.object({ size: z.number().int().min(1).max(100), price: z.number().nonnegative().nullable() }))
    .min(1)
    .max(6),
  currency: z.string().trim().min(1).max(8),
  storyHours: z.number().int().min(1).max(168),
  paymentNote: z.string().max(500).nullable().optional(),
})

export const clinicQuotaBodySchema = z.object({
  monthlyLimit: z.number().int().min(0).max(100).nullable().optional(),
  /** Add (or remove with a negative number) extra credits manually. */
  extraCreditsDelta: z.number().int().min(-100).max(100).optional(),
})

export const decideBodySchema = z.object({
  adminNote: z.string().max(300).nullable().optional(),
})

/** Calendar month key in Asia/Tashkent (UTC+5, no DST). */
export function tashkentMonth(d = new Date()): string {
  const t = new Date(d.getTime() + 5 * 3600_000)
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`
}

/** First instant of the next Tashkent month, for "resets on" hints. */
export function nextMonthStart(d = new Date()): Date {
  const t = new Date(d.getTime() + 5 * 3600_000)
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1) - 5 * 3600_000)
}
