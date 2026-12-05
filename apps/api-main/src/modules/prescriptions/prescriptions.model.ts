import { z } from "zod"
import type { ObjectId } from "mongodb"

export type FoodRelation = "before_food" | "after_food" | "no_relation"

export interface PrescriptionMedicine {
  key: string
  name: string
  dosage: string
  durationDays: number
  timesPerDay: number
  foodRelation: FoodRelation
  foodTiming: string | null
  notes: string | null
  scheduleTimes: string[] // HH:mm
}

export interface PrescriptionDoc {
  _id: ObjectId
  bookingId: ObjectId
  clinicId: ObjectId
  doctorId: ObjectId
  userId: ObjectId
  medicines: PrescriptionMedicine[]
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

export type PrescriptionEventAction = "taken" | "skipped"

export interface PrescriptionEventDoc {
  _id: ObjectId
  prescriptionId: ObjectId
  medicineKey: string
  date: string // YYYY-MM-DD
  time: string // HH:mm
  action: PrescriptionEventAction
  actedAt: Date
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

const medicineSchema = z.object({
  key: z.string().min(1).max(64),
  name: z.string().min(1).max(128),
  dosage: z.string().min(1).max(64),
  durationDays: z.number().int().min(1).max(365),
  timesPerDay: z.number().int().min(1).max(10),
  foodRelation: z.enum(["before_food", "after_food", "no_relation"]),
  foodTiming: z.string().max(128).nullable().optional(),
  notes: z.string().max(500).nullable().optional(),
  scheduleTimes: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(10).optional(),
})

export const upsertPrescriptionBodySchema = z.object({
  bookingId: z.string().min(1),
  medicines: z.array(medicineSchema).min(1).max(30),
})
export type UpsertPrescriptionBody = z.infer<typeof upsertPrescriptionBodySchema>

export const prescriptionEventBodySchema = z.object({
  medicineKey: z.string().min(1).max(64),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  action: z.enum(["taken", "skipped"]),
})
export type PrescriptionEventBody = z.infer<typeof prescriptionEventBodySchema>

/** ISO weekday: 1=Mon … 7=Sun */
export type MealTiming = "before" | "during" | "after" | "any"

export interface CustomReminderDoc {
  _id: ObjectId
  userId: ObjectId
  pillName: string
  time: string // HH:mm
  notes: string | null
  timesPerDay: number
  /** ISO weekdays to remind on. Missing/empty = every day (legacy docs). */
  daysOfWeek: number[]
  mealTiming: MealTiming
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7] as const

export const createCustomReminderSchema = z.object({
  pillName: z.string().min(1).max(128),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().max(500).nullable().optional(),
  timesPerDay: z.number().int().min(1).max(10),
  daysOfWeek: z
    .array(z.number().int().min(1).max(7))
    .min(1)
    .max(7)
    .optional()
    .transform((days) => {
      const src = days?.length ? days : [...ALL_DAYS]
      return [...new Set(src)].sort((a, b) => a - b)
    }),
  mealTiming: z.enum(["before", "during", "after", "any"]).optional().default("any"),
})

export type CreateCustomReminderBody = z.infer<typeof createCustomReminderSchema>

export type PillCheckEventAction = "taken" | "skipped"

export interface PillCheckEventDoc {
  _id: ObjectId
  userId: ObjectId
  reminderId: ObjectId
  date: string
  time: string
  action: PillCheckEventAction
  actedAt: Date
  createdAt: Date
}

export const customReminderPillEventBodySchema = z.object({
  action: z.enum(["taken", "skipped"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
})
export type CustomReminderPillEventBody = z.infer<typeof customReminderPillEventBodySchema>

