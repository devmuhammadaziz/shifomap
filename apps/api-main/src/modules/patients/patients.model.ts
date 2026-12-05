import { z } from "zod"
import type { ObjectId } from "mongodb"

/**
 * Uzbekistan number: +998 + 2-digit code + 7 digits. Any code is accepted (no national
 * code starts with 0 or 1) so new operator ranges work without an app/server update.
 * Known mobile codes: 20 33 50 70 77 80 87 88 90 91 92 93 94 95 97 98 99 (+55 VoIP, 61–79 fixed).
 */
export const UZ_PHONE_REGEX = /^\+998[2-9]\d{8}$/

const uzPhoneSchema = z.preprocess(
  (v) => (typeof v === "string" ? normalizeUzPhone(v.trim()) : v),
  z.string().regex(UZ_PHONE_REGEX, "Invalid Uzbekistan phone number")
)

const passwordStrength = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/\d/, "Password must contain at least one number")

export type PatientStatus = "active" | "blocked" | "deleted"
export type AuthType = "google" | "phone"
export type PatientLanguage = "uz" | "ru" | "en"

/**
 * MongoDB document shape for collection "patients"
 */
export interface PatientDoc {
  _id: ObjectId
  /** Expo Push tokens for remote notifications (mobile app registers via POST /patients/me/push-token). */
  expoPushTokens?: string[]
  fullName: string
  gender: "male" | "female"
  age: number | null
  avatarUrl: string
  contacts: {
    phone: string
    email: string | null
    telegram: string | null
  }
  /** Telegram Mini App / patient bot identity (sparse unique). */
  telegramChatId?: number | null
  telegramUsername?: string | null
  status: PatientStatus
  auth: {
    passwordHash: string | null
    type: AuthType
    googleId?: string | null
    email?: string | null
    lastLoginAt?: Date | null
  }
  location: {
    city: string
  }
  preferences: {
    language: PatientLanguage
    notificationsEnabled: boolean
  }
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

// Validation: Google auth body (ID token from client)
export const authGoogleBodySchema = z.object({
  idToken: z.string().min(1, "ID token is required"),
})

// Validation: Phone auth body
export const authPhoneBodySchema = z.object({
  phone: uzPhoneSchema,
})

export function normalizeUzPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (digits.startsWith("998") && digits.length === 12) return `+${digits}`
  if (digits.length === 9) return `+998${digits}`
  return phone.startsWith("+") ? phone : `+${phone}`
}

/** E.164 for Telegram contact share (may be non-UZ while testing). */
export function normalizeE164Phone(phone: string): string {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return phone
  if (digits.startsWith("998") && digits.length === 12) return `+${digits}`
  if (digits.length === 9) return `+998${digits}`
  return `+${digits}`
}

const e164PhoneSchema = z.preprocess(
  (v) => (typeof v === "string" ? normalizeE164Phone(v.trim()) : v),
  z.string().regex(/^\+[1-9]\d{7,14}$/, "Invalid phone number")
)

export function uzPhoneLookupValues(phone: string): string[] {
  const normalized = normalizeUzPhone(phone)
  const digits = normalized.replace(/\D/g, "")
  const national = digits.slice(-9)
  return [...new Set([normalized, digits, `+${digits}`, national, `998${national}`].filter(Boolean))]
}

// Validation: Phone + password auth (login or signup: one field checks or creates password)
export const authPhonePasswordBodySchema = z.object({
  phone: uzPhoneSchema,
  password: passwordStrength,
  intent: z.enum(["login", "signup"]).optional(),
})

// Validation: Complete profile after phone signup
export const completeProfileBodySchema = z.object({
  fullName: z.string().min(1, "Full name is required").max(128),
  gender: z.enum(["male", "female"]),
  age: z.number().int().min(1).max(150).nullable(),
})

// Validation: Update profile (partial)
export const updatePatientBodySchema = z.object({
  fullName: z.string().min(1).max(128).optional(),
  gender: z.enum(["male", "female"]).optional(),
  age: z.number().int().min(1).max(150).nullable().optional(),
  avatarUrl: z.string().url().optional(),
  contacts: z
    .object({
      email: z.string().email().nullable().optional(),
      phone: uzPhoneSchema.optional(),
      telegram: z.string().max(64).nullable().optional(),
    })
    .optional(),
  location: z.object({ city: z.string().max(64).optional() }).optional(),
  preferences: z
    .object({
      language: z.enum(["uz", "ru", "en"]).optional(),
      notificationsEnabled: z.boolean().optional(),
    })
    .optional(),
})

export const changePatientPasswordBodySchema = z.object({
  oldPassword: z.string().min(8, "Password must be at least 8 characters"),
  newPassword: passwordStrength,
})

/** Mobile registers Expo Push token after login */
export const registerExpoPushTokenBodySchema = z.object({
  expoPushToken: z.string().min(20).max(512),
})

export type ChangePatientPasswordBody = z.infer<typeof changePatientPasswordBodySchema>

export type AuthGoogleBody = z.infer<typeof authGoogleBodySchema>
export type AuthPhoneBody = z.infer<typeof authPhoneBodySchema>
export type AuthPhonePasswordBody = z.infer<typeof authPhonePasswordBodySchema>
export type CompleteProfileBody = z.infer<typeof completeProfileBodySchema>
export type UpdatePatientBody = z.infer<typeof updatePatientBodySchema>

/** Bot → API: upsert patient after Telegram contact + optional profile. */
export const authTelegramBotBodySchema = z.object({
  // Telegram contacts can be non-UZ (+7 etc.) — keep mobile app UZ-only separately
  phone: e164PhoneSchema,
  tgChatId: z.number().int(),
  telegramUsername: z.string().max(64).nullable().optional(),
  fullName: z.string().min(1).max(128).optional(),
  gender: z.enum(["male", "female"]).optional(),
  age: z.number().int().min(1).max(150).nullable().optional(),
  language: z.enum(["uz", "ru", "en"]).optional(),
})
export type AuthTelegramBotBody = z.infer<typeof authTelegramBotBodySchema>

/** Bot → API: sync profile fields onto the linked patient (single source of truth). */
export const updateTelegramBotProfileBodySchema = z.object({
  tgChatId: z.number().int(),
  fullName: z.string().min(1).max(128).optional(),
  gender: z.enum(["male", "female"]).optional(),
  age: z.number().int().min(1).max(150).nullable().optional(),
  language: z.enum(["uz", "ru", "en"]).optional(),
})
export type UpdateTelegramBotProfileBody = z.infer<typeof updateTelegramBotProfileBodySchema>

/** WebApp → API: login with Telegram WebApp initData. */
export const authTelegramWebappBodySchema = z.object({
  initData: z.string().min(1),
})
export type AuthTelegramWebappBody = z.infer<typeof authTelegramWebappBodySchema>

/** Bot → API: mint one-time Mini App login code for a linked patient. */
export const createTelegramLoginCodeBodySchema = z.object({
  tgChatId: z.number().int(),
})
export type CreateTelegramLoginCodeBody = z.infer<typeof createTelegramLoginCodeBodySchema>

/** WebApp → API: exchange one-time login code for JWT. */
export const authTelegramLoginCodeBodySchema = z.object({
  code: z.string().min(16).max(128),
})
export type AuthTelegramLoginCodeBody = z.infer<typeof authTelegramLoginCodeBodySchema>

const DEFAULT_AVATAR = "https://media.istockphoto.com/id/1214284287/vector/anonymous-gender-neutral-face-avatar-incognito-head-silhouette.jpg?s=612x612&w=0&k=20&c=z33R0MN3yX_-qIcIe_oJqz4QFuH0NwvWGN8TZZW48sk="

export function mapDocToPublicPatient(doc: PatientDoc) {
  return {
    _id: doc._id.toHexString(),
    fullName: doc.fullName,
    gender: doc.gender,
    age: doc.age,
    avatarUrl: doc.avatarUrl || DEFAULT_AVATAR,
    contacts: doc.contacts,
    status: doc.status,
    location: doc.location,
    preferences: doc.preferences,
    auth: { type: doc.auth.type },
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}
