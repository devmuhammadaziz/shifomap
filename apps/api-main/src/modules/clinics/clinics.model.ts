import { z } from "zod"
import type { ObjectId } from "mongodb"

/**
 * MongoDB document shape for collection "clinics"
 */
export interface ClinicDoc {
  _id: ObjectId
  clinicDisplayName: string
  clinicUniqueName: string
  status: "active" | "inactive" | "suspended"
  category: string[]
  branding: {
    logoUrl: string | null
    coverUrl: string | null
  }
  contacts: {
    phone: string | null
    email: string | null
    telegram: string | null
  }
  description: {
    short: string | null
    full: string | null
  }
  plan: {
    /** Only one commercial plan. Legacy docs may still say starter|pro. */
    type: "standard" | "starter" | "pro"
    billingMode?: "trial" | "paid"
    priceMonthly?: number
    currency?: string
    periodDays?: number
    startedAt: Date
    expiresAt: Date | null
    limits: {
      maxBranches: number
      maxServices: number
      maxAdmins: number
    }
  }
  ranking: {
    score: number
    boosted: boolean
    updatedAt: Date
  }
  rating: {
    avg: number
    count: number
  }
  /** Feature switches controlled by the clinic admin. Missing = enabled. */
  settings?: {
    reviewsEnabled?: boolean
    bookingEnabled?: boolean
  }
  owners: ClinicOwner[]
  branches: ClinicBranch[]
  services: ClinicService[]
  doctors: ClinicDoctor[]
  categories?: ClinicCategory[]
  stats: {
    branchesCount: number
    servicesCount: number
    doctorsCount: number
    adminsCount: number
    bookingsTotal: number
    completedBookings: number
    updatedAt: Date
  }
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

export interface ClinicOwner {
  _id: ObjectId
  adminId: ObjectId
  role: "owner" | "admin" | "super_admin"
  userName: string
  displayName: string
  security: {
    passwordHash: string
    passwordUpdatedAt: Date
    lastLoginAt: Date | null
    lastLoginIP: string | null
  }
  addedAt: Date
  removedAt: Date | null
  isActive: boolean
  /** Clinic owner notification bot. Absent until they connect Telegram. */
  telegramChatId?: number | null
  telegramUsername?: string | null
  notifyLang?: "uz" | "ru"
  telegramLinkedAt?: Date | null
  telegramLinkCode?: string | null
  telegramLinkExpiresAt?: Date | null
}

export interface ClinicBranch {
  _id: ObjectId
  name: string
  phone: string
  address: {
    city: string
    street: string
    geo: { lat: number; lng: number }
  }
  workingHours: Array<{
    day: number
    from: string
    to: string
  }>
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface ClinicCategory {
  _id: ObjectId
  name: string
  createdAt: Date
  updatedAt: Date
}

export interface ClinicService {
  _id: ObjectId
  title: string
  description: string
  serviceImage: string | null
  categoryId: ObjectId
  durationMin: number
  price: {
    amount?: number
    minAmount?: number
    maxAmount?: number
    currency: string
  }
  branchIds: ObjectId[]
  doctorIds: ObjectId[]
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export interface ClinicDoctor {
  _id: ObjectId
  fullName: string
  username: string
  security: {
    passwordHash: string
    passwordUpdatedAt: Date
    lastLoginAt: Date | null
    lastLoginIP: string | null
  }
  specialty: string
  bio: string
  avatarUrl: string | null
  serviceIds: ObjectId[]
  branchIds: ObjectId[] // single branch: one element
  isActive: boolean
  /** Set by the clinic admin (not the doctor). Missing = disabled. */
  homeVisitEnabled?: boolean
  schedule: {
    timezone: string
    weekly: Array<{
      day: number
      from: string
      to: string
      lunchFrom?: string
      lunchTo?: string
    }>
  }
  /** Doctor notification bot. Absent until they connect Telegram. */
  telegramChatId?: number | null
  telegramUsername?: string | null
  notifyLang?: "uz" | "ru"
  telegramLinkedAt?: Date | null
  telegramLinkCode?: string | null
  telegramLinkExpiresAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

// Validation schema for creating clinic
export const createClinicBodySchema = z.object({
  clinicDisplayName: z.string().min(2, "Clinic display name must be at least 2 characters").max(128),
  clinicUniqueName: z
    .string()
    .min(2, "Clinic unique name must be at least 2 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Unique name can only contain letters, numbers, _ and -"),
  ownerUserName: z
    .string()
    .min(2, "Owner username must be at least 2 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Username can only contain letters, numbers, _ and -"),
  ownerDisplayName: z.string().min(1, "Owner display name is required").max(128),
  ownerPassword: z.string().min(8, "Owner password must be at least 8 characters"),
  /** @deprecated ignored — single standard plan */
  plan: z.enum(["standard", "starter", "pro"]).optional(),
  isFreeTrial: z.boolean().optional().default(false),
  trialDays: z.number().int().min(1).max(365).optional(),
}).superRefine((val, ctx) => {
  if (val.isFreeTrial && (val.trialDays == null || val.trialDays < 1)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "trialDays is required when isFreeTrial is true",
      path: ["trialDays"],
    })
  }
})

// Validation schema for clinic owner login
export const loginClinicOwnerBodySchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})

// Add admin (owner with role super_admin) to my clinic
export const addOwnerBodySchema = z.object({
  userName: z
    .string()
    .min(2, "Username must be at least 2 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Username can only contain letters, numbers, _ and -"),
  displayName: z.string().min(1, "Display name is required").max(128),
  password: z.string().min(8, "Password must be at least 8 characters"),
})
export type AddOwnerBody = z.infer<typeof addOwnerBodySchema>

/** Renew / set subscription (console). Single plan — trial days or paid 30 days. */
export const changePlanBodySchema = z
  .object({
    billingMode: z.enum(["trial", "paid"]),
    trialDays: z.number().int().min(1).max(365).optional(),
    /** @deprecated ignored */
    plan: z.enum(["standard", "starter", "pro"]).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.billingMode === "trial" && (val.trialDays == null || val.trialDays < 1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "trialDays is required for free trial",
        path: ["trialDays"],
      })
    }
  })

// Platform admin: update core clinic fields
export const adminUpdateClinicBodySchema = z
  .object({
    clinicDisplayName: z
      .string()
      .min(2, "Clinic display name must be at least 2 characters")
      .max(128)
      .optional(),
    clinicUniqueName: z
      .string()
      .min(2, "Clinic unique name must be at least 2 characters")
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, "Unique name can only contain letters, numbers, _ and -")
      .optional(),
    rankingScore: z.number().min(0).max(100000).optional(),
    contacts: z
      .object({
        phone: z.string().max(32).nullable().optional(),
        email: z.union([z.string().email().max(128), z.literal(""), z.null()]).optional(),
        telegram: z.string().max(128).nullable().optional(),
      })
      .optional(),
    description: z
      .object({
        short: z.string().max(512).nullable().optional(),
        full: z.string().max(4000).nullable().optional(),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.clinicDisplayName !== undefined ||
      data.clinicUniqueName !== undefined ||
      data.rankingScore !== undefined ||
      data.contacts !== undefined ||
      data.description !== undefined,
    { message: "At least one field is required" }
  )
export type AdminUpdateClinicBody = z.infer<typeof adminUpdateClinicBodySchema>

// Platform admin: update clinic owner credentials / profile
export const adminUpdateOwnerBodySchema = z
  .object({
    displayName: z.string().min(1).max(128).optional(),
    userName: z
      .string()
      .min(2, "Username must be at least 2 characters")
      .max(64)
      .regex(/^[a-zA-Z0-9_-]+$/, "Username can only contain letters, numbers, _ and -")
      .optional(),
    password: z.string().min(8, "Password must be at least 8 characters").optional(),
  })
  .refine(
    (data) =>
      data.displayName !== undefined || data.userName !== undefined || data.password !== undefined,
    { message: "At least one field is required" }
  )
export type AdminUpdateOwnerBody = z.infer<typeof adminUpdateOwnerBodySchema>

// Update clinic info body (branding, contacts, description - clinic owner)
export const updateClinicInfoBodySchema = z.object({
  branding: z
    .object({
      logoUrl: z.string().url().nullable().optional(),
      coverUrl: z.string().url().nullable().optional(),
    })
    .optional(),
  contacts: z
    .object({
      phone: z.string().max(32).nullable().optional(),
      email: z.string().email().max(128).nullable().optional(),
      telegram: z.string().max(128).nullable().optional(),
    })
    .optional(),
  description: z
    .object({
      short: z.string().max(512).nullable().optional(),
      full: z.string().max(4000).nullable().optional(),
    })
    .optional(),
})
export type UpdateClinicInfoBody = z.infer<typeof updateClinicInfoBodySchema>

// Create branch body (for clinic owner)
const workingHourSchema = z.object({
  day: z.number().min(1).max(7),
  from: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  to: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
})
export const createBranchBodySchema = z.object({
  name: z.string().min(1, "Branch name is required").max(128),
  phone: z.string().min(1, "Phone is required").max(32),
  address: z.object({
    city: z.string().min(1, "City is required").max(64),
    street: z.string().min(1, "Street is required").max(256),
    geo: z.object({
      lat: z.number(),
      lng: z.number(),
    }),
  }),
  workingHours: z.array(workingHourSchema).min(0).max(7),
})
export type CreateBranchBody = z.infer<typeof createBranchBodySchema>

// Create category body (clinic owner)
export const createCategoryBodySchema = z.object({
  name: z.string().min(1, "Category name is required").max(128),
})
export type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>

// Update category body (partial)
export const updateCategoryBodySchema = z.object({
  name: z.string().min(1).max(128).optional(),
})
export type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>

// Create service body (clinic owner; requires branches, doctors, categories)
const priceSchema = z
  .object({
    amount: z.number().min(0).optional(),
    minAmount: z.number().min(0).optional(),
    maxAmount: z.number().min(0).optional(),
    currency: z.string().min(1).max(8).default("UZS"),
  })
  .refine(
    (p) =>
      (p.amount != null && p.amount >= 0) ||
      (p.minAmount != null && p.maxAmount != null && p.minAmount <= p.maxAmount),
    { message: "Use amount (fixed) or minAmount and maxAmount (range)" }
  )
export const createServiceBodySchema = z.object({
  title: z.string().min(1, "Title is required").max(128),
  description: z.string().max(2000).default(""),
  serviceImage: z.string().url().nullable().optional(),
  categoryId: z.string().min(1, "Category is required"),
  durationMin: z.number().min(1).max(480),
  price: priceSchema,
  branchIds: z.array(z.string()).min(1, "Select at least one branch"),
  doctorIds: z.array(z.string()).min(1, "Select at least one doctor"),
})
export type CreateServiceBody = z.infer<typeof createServiceBodySchema>

export const updateServiceBodySchema = z.object({
  title: z.string().min(1).max(128).optional(),
  description: z.string().max(2000).optional(),
  serviceImage: z.string().url().nullable().optional(),
  categoryId: z.string().min(1).optional(),
  durationMin: z.number().min(1).max(480).optional(),
  price: priceSchema.optional(),
  branchIds: z.array(z.string()).min(0).optional(),
  doctorIds: z.array(z.string()).min(0).optional(),
})
export type UpdateServiceBody = z.infer<typeof updateServiceBodySchema>

// Create doctor body (clinic owner; requires existing branch)
export const createDoctorBodySchema = z.object({
  fullName: z.string().min(1, "Full name is required").max(128),
  username: z
    .string()
    .min(2, "Username must be at least 2 characters")
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/, "Username can only contain letters, numbers, _ and -"),
  specialty: z.string().min(1, "Specialty is required").max(128),
  bio: z.string().max(512).default(""),
  password: z.string().min(8, "Password must be at least 8 characters"),
  branchId: z.string().min(1, "Branch is required"),
  avatarUrl: z.string().url().nullable().optional(),
})
export type CreateDoctorBody = z.infer<typeof createDoctorBodySchema>

// Update doctor body (partial)
export const updateDoctorBodySchema = z.object({
  fullName: z.string().min(1).max(128).optional(),
  username: z
    .string()
    .min(2)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  specialty: z.string().min(1).max(128).optional(),
  bio: z.string().max(512).optional(),
  password: z.string().min(8).optional(),
  branchId: z.string().min(1).optional(),
  avatarUrl: z.string().url().nullable().optional(),
})
export type UpdateDoctorBody = z.infer<typeof updateDoctorBodySchema>

// Doctor login body (same shape as owner login)
export const loginDoctorBodySchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
})
export type LoginDoctorBody = z.infer<typeof loginDoctorBodySchema>

// Doctor self-update profile (by doctor)
export const updateDoctorByDoctorBodySchema = z.object({
  fullName: z.string().min(1).max(128).optional(),
  username: z.string().min(2).max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  specialty: z.string().min(1).max(128).optional(),
  bio: z.string().max(512).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  password: z.string().min(8).optional(),
})
export type UpdateDoctorByDoctorBody = z.infer<typeof updateDoctorByDoctorBodySchema>

// Doctor schedule (weekly with optional lunch per day)
const scheduleDaySchema = z.object({
  day: z.number().min(1).max(7),
  from: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  to: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM"),
  lunchFrom: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  lunchTo: z.string().regex(/^\d{2}:\d{2}$/).optional(),
})
export const updateDoctorScheduleBodySchema = z.object({
  timezone: z.string().min(1).max(64).default("Asia/Tashkent"),
  weekly: z.array(scheduleDaySchema).min(0).max(7),
})
export type UpdateDoctorScheduleBody = z.infer<typeof updateDoctorScheduleBodySchema>

export const updateClinicSettingsBodySchema = z
  .object({
    reviewsEnabled: z.boolean().optional(),
    bookingEnabled: z.boolean().optional(),
  })
  .refine((v) => v.reviewsEnabled !== undefined || v.bookingEnabled !== undefined, {
    message: "Nothing to update",
  })
export type UpdateClinicSettingsBody = z.infer<typeof updateClinicSettingsBodySchema>

export const setHomeVisitBodySchema = z.object({ enabled: z.boolean() })

export type ClinicFeatures = { reviewsEnabled: boolean; bookingEnabled: boolean }

export function getClinicFeatures(doc: Pick<ClinicDoc, "settings"> | null | undefined): ClinicFeatures {
  return {
    reviewsEnabled: doc?.settings?.reviewsEnabled !== false,
    bookingEnabled: doc?.settings?.bookingEnabled !== false,
  }
}

export function isDoctorHomeVisitEnabled(doctor: Pick<ClinicDoctor, "homeVisitEnabled" | "isActive">): boolean {
  return doctor.isActive !== false && doctor.homeVisitEnabled === true
}

export type CreateClinicBody = z.infer<typeof createClinicBodySchema>
export type LoginClinicOwnerBody = z.infer<typeof loginClinicOwnerBodySchema>
export type ChangePlanBody = z.infer<typeof changePlanBodySchema>

/**
 * Map clinic document to public format (without sensitive data)
 */
export function mapDocToPublicClinic(doc: ClinicDoc) {
  return {
    _id: doc._id.toHexString(),
    clinicDisplayName: doc.clinicDisplayName,
    clinicUniqueName: doc.clinicUniqueName,
    status: doc.status,
    category: doc.category,
    plan: {
      type: doc.plan.type === "standard" || doc.plan.type === "pro" || doc.plan.type === "starter"
        ? "standard"
        : "standard",
      billingMode: doc.plan.billingMode || (doc.plan.type === "pro" ? "paid" : "trial"),
      priceMonthly: doc.plan.priceMonthly ?? 350_000,
      currency: doc.plan.currency ?? "UZS",
      periodDays: doc.plan.periodDays ?? null,
      startedAt: doc.plan.startedAt.toISOString(),
      expiresAt: doc.plan.expiresAt?.toISOString() ?? null,
      limits: doc.plan.limits,
    },
    ranking: {
      score: doc.ranking.score,
      boosted: doc.ranking.boosted,
      updatedAt: doc.ranking.updatedAt.toISOString(),
    },
    rating: doc.rating,
    settings: getClinicFeatures(doc),
    owners: doc.owners.map((o) => ({
      _id: o._id.toHexString(),
      role: o.role,
      userName: o.userName,
      displayName: o.displayName,
      addedAt: o.addedAt.toISOString(),
      isActive: o.isActive,
      lastLoginAt: o.security.lastLoginAt?.toISOString() ?? null,
    })),
    stats: {
      ...doc.stats,
      updatedAt: doc.stats.updatedAt.toISOString(),
    },
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
    deletedAt: doc.deletedAt?.toISOString() ?? null,
  }
}

/**
 * Map clinic document to detailed format (includes all nested data)
 */
export function mapDocToDetailedClinic(doc: ClinicDoc) {
  return {
    ...mapDocToPublicClinic(doc),
    branding: doc.branding,
    contacts: doc.contacts,
    description: doc.description,
    branches: doc.branches.map((b) => ({
      ...b,
      _id: b._id.toHexString(),
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
    services: doc.services.map((s) => {
      const svc = s as ClinicService & { category?: string; categoryId?: ObjectId }
      return {
        _id: svc._id.toHexString(),
        title: svc.title,
        description: svc.description,
        serviceImage: svc.serviceImage ?? null,
        categoryId: svc.categoryId ? svc.categoryId.toHexString() : (typeof svc.category === "string" ? svc.category : ""),
        durationMin: svc.durationMin,
        price: svc.price,
        branchIds: svc.branchIds.map((id) => id.toHexString()),
        doctorIds: (svc.doctorIds ?? []).map((id) => id.toHexString()),
        isActive: svc.isActive,
        createdAt: svc.createdAt.toISOString(),
        updatedAt: svc.updatedAt.toISOString(),
      }
    }),
    doctors: doc.doctors.map((d) => ({
      _id: d._id.toHexString(),
      fullName: d.fullName,
      username: d.username,
      specialty: d.specialty,
      bio: d.bio,
      avatarUrl: d.avatarUrl,
      serviceIds: (d.serviceIds ?? []).map((id) => id.toHexString()),
      branchIds: d.branchIds.map((id) => id.toHexString()),
      isActive: d.isActive,
      homeVisitEnabled: d.homeVisitEnabled === true,
      schedule: d.schedule,
      lastLoginAt: d.security.lastLoginAt?.toISOString() ?? null,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    })),
    categories: (doc.categories ?? []).map((c) => ({
      _id: c._id.toHexString(),
      name: c.name,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
  }
}
