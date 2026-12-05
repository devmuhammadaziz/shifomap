import { createRemoteJWKSet, jwtVerify } from "jose"
import { ObjectId } from "mongodb"
import {
  insertPatient,
  findPatientByEmail,
  findPatientByGoogleId,
  findPatientByPhone,
  findPatientById,
  findPatientByTelegramChatId,
  linkPatientTelegram,
  updatePatientLastLogin,
  updatePatientProfile,
  updatePatientPassword,
  deletePatient,
  upsertPatientExpoPushToken,
  insertTgLoginCode,
  consumeTgLoginCode,
  syncTelegramUserProfile,
} from "./patients.repo"
import { createHmac, timingSafeEqual, randomBytes } from "crypto"
import { logger } from "@/common/logger"
import type {
  AuthGoogleBody,
  AuthPhoneBody,
  AuthPhonePasswordBody,
  AuthTelegramBotBody,
  AuthTelegramWebappBody,
  AuthTelegramLoginCodeBody,
  CreateTelegramLoginCodeBody,
  CompleteProfileBody,
  UpdatePatientBody,
  UpdateTelegramBotProfileBody,
  ChangePatientPasswordBody,
} from "./patients.model"
import { mapDocToPublicPatient, normalizeUzPhone } from "./patients.model"
import {
  AUTH_ERROR_CODES,
  signPatientToken,
  verifyPatientTokenForRefresh,
} from "@/common/middleware/auth"
import { unauthorized, badRequest, conflict } from "@/common/errors"
import { env } from "@/env"
import type { PatientLanguage } from "./patients.model"
import { toObjectId } from "@/common/utils/id"

const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
)

const DEFAULT_AVATAR = "https://static.vecteezy.com/system/resources/previews/069/446/524/non_2x/avatar-gender-neutral-silhouette-illustration-profile-picture-no-image-for-social-media-profiles-flat-icons-no-photo-default-avatar-profile-icon-in-grayscale-user-profile-person-icon-vector.jpg"

function hashPassword(plain: string): Promise<string> {
  return Bun.password.hash(plain, { algorithm: "bcrypt", cost: 10 })
}

function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return Bun.password.verify(plain, hash, "bcrypt")
}

export async function authGoogle(body: AuthGoogleBody) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw badRequest("Google sign-in is not configured")
  }
  const { payload } = await jwtVerify(body.idToken, GOOGLE_JWKS, {
    issuer: "https://accounts.google.com",
    audience: env.GOOGLE_CLIENT_ID,
  })
  const googleId = payload.sub as string
  const email = (payload.email as string) ?? null
  const name = (payload.name as string) ?? ""
  const picture = (payload.picture as string) ?? DEFAULT_AVATAR

  let patient = await findPatientByGoogleId(googleId)
  if (!patient && email) {
    patient = await findPatientByEmail(email)
    if (patient) {
      // Link existing account to Google
      const db = (await import("@/db/mongo")).getDb()
      const now = new Date()
      await db.collection("patients").updateOne(
        { _id: patient._id },
        {
          $set: {
            "auth.googleId": googleId,
            "auth.email": email,
            "auth.lastLoginAt": now,
            avatarUrl: picture || patient.avatarUrl,
            fullName: name || patient.fullName,
            "contacts.email": email,
            updatedAt: now,
          },
        }
      )
      patient = await findPatientById(patient._id)
      if (!patient) throw badRequest("Failed to link account")
    }
  }
  if (!patient) {
    patient = await insertPatient({
      fullName: name || "User",
      gender: "male",
      age: null,
      avatarUrl: picture,
      contacts: { phone: "", email, telegram: null },
      status: "active",
      auth: {
        passwordHash: null,
        type: "google",
        googleId,
        email,
        lastLoginAt: new Date(),
      },
      location: { city: "Tashkent" },
      preferences: { language: "uz", notificationsEnabled: true },
    })
  } else {
    await updatePatientLastLogin(patient._id)
    patient = await findPatientById(patient._id)
    if (!patient) throw unauthorized("Patient not found")
  }
  if (patient.status !== "active") {
    throw unauthorized("Account is not active")
  }
  const token = await signPatientToken(patient._id.toHexString())
  return {
    token,
    patient: mapDocToPublicPatient(patient),
    expiresIn: env.PATIENT_JWT_EXPIRES_IN,
  }
}

export async function authPhone(body: AuthPhoneBody, preferredLanguage: PatientLanguage = "uz") {
  logger.info("[patients.service] authPhone start", {
    phone: body.phone,
    preferredLanguage,
  })
  let patient = await findPatientByPhone(body.phone)
  if (!patient) {
    logger.info("[patients.service] authPhone: no existing patient, inserting new", {
      phone: body.phone,
    })
    patient = await insertPatient({
      fullName: "",
      gender: "male",
      age: null,
      avatarUrl: DEFAULT_AVATAR,
      contacts: { phone: body.phone, email: null, telegram: null },
      status: "active",
      auth: {
        passwordHash: null,
        type: "phone",
        lastLoginAt: null,
      },
      location: { city: "Tashkent" },
      preferences: { language: preferredLanguage, notificationsEnabled: true },
    })
    logger.info("[patients.service] authPhone: insertPatient done", {
      patientId: patient._id.toHexString(),
    })
  } else {
    logger.info("[patients.service] authPhone: existing patient found, updating lastLogin", {
      patientId: patient._id.toHexString(),
    })
    await updatePatientLastLogin(patient._id)
    patient = await findPatientById(patient._id)
    if (!patient) throw unauthorized("Patient not found")
  }
  if (patient.status !== "active") {
    logger.warn("[patients.service] authPhone: patient not active", {
      patientId: patient._id.toHexString(),
      status: patient.status,
    })
    throw unauthorized("Account is not active")
  }
  const token = await signPatientToken(patient._id.toHexString())
  const needsProfile = !patient.fullName || patient.fullName === ""
  logger.info("[patients.service] authPhone success", {
    patientId: patient._id.toHexString(),
    needsProfile,
  })
  return {
    token,
    patient: mapDocToPublicPatient(patient),
    expiresIn: env.PATIENT_JWT_EXPIRES_IN,
    needsProfile,
  }
}

function isIncompleteProfile(patient: {
  fullName?: string | null
  age?: number | null
  gender?: string | null
}): boolean {
  const noName = !patient.fullName || patient.fullName.trim() === ""
  const noAge = patient.age == null || !Number.isFinite(patient.age)
  const noGender = patient.gender !== "male" && patient.gender !== "female"
  return noName || noAge || noGender
}

async function issuePatientSession(patientId: ObjectId) {
  await updatePatientLastLogin(patientId)
  const patient = await findPatientById(patientId)
  if (!patient) throw unauthorized("Patient not found")
  const token = await signPatientToken(patient._id.toHexString())
  const needsProfile = isIncompleteProfile(patient)
  return {
    token,
    patient: mapDocToPublicPatient(patient),
    expiresIn: env.PATIENT_JWT_EXPIRES_IN,
    needsProfile,
  }
}

export async function authPhonePassword(
  body: AuthPhonePasswordBody,
  preferredLanguage: PatientLanguage = "uz"
) {
  const phone = normalizeUzPhone(body.phone)
  logger.info("[patients.service] authPhonePassword start", { phone, intent: body.intent })
  let patient = await findPatientByPhone(phone)
  const passwordHash = await hashPassword(body.password)

  if (!patient) {
    logger.info("[patients.service] authPhonePassword: creating new patient")
    try {
      patient = await insertPatient({
        fullName: "",
        gender: "male",
        age: null,
        avatarUrl: DEFAULT_AVATAR,
        contacts: { phone, email: null, telegram: null },
        status: "active",
        auth: {
          passwordHash,
          type: "phone",
          lastLoginAt: null,
        },
        location: { city: "Tashkent" },
        preferences: { language: preferredLanguage, notificationsEnabled: true },
      })
    } catch (err) {
      const code = (err as { code?: number }).code
      if (code !== 11000) throw err
      patient = await findPatientByPhone(phone)
      if (!patient) throw err
    }
  }

  if (patient.status !== "active") {
    throw unauthorized("Account is not active")
  }

  const incomplete = isIncompleteProfile(patient)

  if (body.intent === "signup" && !incomplete && patient.auth.passwordHash) {
    throw conflict("Phone already registered")
  }

  if (incomplete || !patient.auth.passwordHash) {
    await updatePatientPassword(patient._id, passwordHash)
  } else {
    const valid = await verifyPassword(body.password, patient.auth.passwordHash)
    if (!valid) throw unauthorized("Invalid password")
  }

  const result = await issuePatientSession(patient._id)
  logger.info("[patients.service] authPhonePassword success", {
    patientId: patient._id.toHexString(),
    needsProfile: result.needsProfile,
  })
  return result
}

/**
 * Exchange a valid or recently-expired patient token for a fresh one.
 * Lets the app keep users signed in across releases without a forced logout.
 */
export async function refreshPatientSession(token: string) {
  const payload = await verifyPatientTokenForRefresh(token)
  if (!ObjectId.isValid(payload.sub)) {
    throw unauthorized("Session expired, please sign in again", AUTH_ERROR_CODES.invalid)
  }
  const patient = await findPatientById(toObjectId(payload.sub))
  if (!patient) {
    throw unauthorized("Session expired, please sign in again", AUTH_ERROR_CODES.invalid)
  }
  if (patient.status !== "active") {
    throw unauthorized("Account is not active", AUTH_ERROR_CODES.invalid)
  }
  const newToken = await signPatientToken(patient._id.toHexString())
  return {
    token: newToken,
    patient: mapDocToPublicPatient(patient),
    expiresIn: env.PATIENT_JWT_EXPIRES_IN,
  }
}

export async function getMe(patientId: string) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  return mapDocToPublicPatient(patient)
}

async function mirrorPatientToTelegramUser(patient: {
  telegramChatId?: number | null
  fullName?: string
  preferences?: { language?: PatientLanguage }
}) {
  if (typeof patient.telegramChatId !== "number") return
  await syncTelegramUserProfile(patient.telegramChatId, {
    name: patient.fullName,
    lang: patient.preferences?.language,
  })
}

export async function completeProfile(patientId: string, body: CompleteProfileBody) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  const updated = await updatePatientProfile(toObjectId(patientId), {
    fullName: body.fullName,
    gender: body.gender,
    age: body.age,
  })
  if (!updated) throw badRequest("Failed to update profile")
  await mirrorPatientToTelegramUser(updated)
  return mapDocToPublicPatient(updated)
}

export async function updateMe(patientId: string, body: UpdatePatientBody) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  const updates: Parameters<typeof updatePatientProfile>[1] = {}
  if (body.fullName !== undefined) updates.fullName = body.fullName
  if (body.gender !== undefined) updates.gender = body.gender
  if (body.age !== undefined) updates.age = body.age
  if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl
  if (body.contacts?.email !== undefined) updates["contacts.email"] = body.contacts.email
  if (body.contacts?.phone !== undefined) updates["contacts.phone"] = body.contacts.phone
  if (body.contacts?.telegram !== undefined) updates["contacts.telegram"] = body.contacts.telegram
  if (body.location?.city !== undefined) updates["location.city"] = body.location.city
  if (body.preferences?.language !== undefined)
    updates["preferences.language"] = body.preferences.language
  if (body.preferences?.notificationsEnabled !== undefined)
    updates["preferences.notificationsEnabled"] = body.preferences.notificationsEnabled
  const updated = await updatePatientProfile(toObjectId(patientId), updates)
  if (!updated) throw badRequest("Failed to update profile")
  await mirrorPatientToTelegramUser(updated)
  return mapDocToPublicPatient(updated)
}

/** Bot settings → patients collection (then mirrored back to telegram_users). */
export async function updateProfileFromTelegramBot(body: UpdateTelegramBotProfileBody) {
  const patient = await findPatientByTelegramChatId(body.tgChatId)
  if (!patient) throw badRequest("Patient not linked for this Telegram account")
  if (patient.status !== "active") throw unauthorized("Account is not active")

  const updates: Parameters<typeof updatePatientProfile>[1] = {}
  if (body.fullName !== undefined) updates.fullName = body.fullName.trim()
  if (body.gender !== undefined) updates.gender = body.gender
  if (body.age !== undefined) updates.age = body.age
  if (body.language !== undefined) updates["preferences.language"] = body.language

  if (Object.keys(updates).length === 0) {
    return mapDocToPublicPatient(patient)
  }

  const updated = await updatePatientProfile(patient._id, updates)
  if (!updated) throw badRequest("Failed to update profile")
  await mirrorPatientToTelegramUser(updated)
  return mapDocToPublicPatient(updated)
}

export async function changePatientPassword(
  patientId: string,
  body: ChangePatientPasswordBody
) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  if (patient.auth.type !== "phone" || !patient.auth.passwordHash) {
    throw badRequest("Password change is not available for this account")
  }
  const valid = await verifyPassword(body.oldPassword, patient.auth.passwordHash)
  if (!valid) throw unauthorized("Invalid password")
  const passwordHash = await hashPassword(body.newPassword)
  const updated = await updatePatientPassword(toObjectId(patientId), passwordHash)
  if (!updated) throw badRequest("Failed to update password")
  return mapDocToPublicPatient(updated)
}

export async function deleteMe(patientId: string) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  const deleted = await deletePatient(toObjectId(patientId))
  if (!deleted) throw badRequest("Failed to delete account")
  return { success: true }
}

export async function registerPatientExpoPushToken(patientId: string, expoPushToken: string) {
  if (!ObjectId.isValid(patientId)) throw badRequest("Invalid patient ID")
  const patient = await findPatientById(toObjectId(patientId))
  if (!patient) throw unauthorized("Patient not found")
  await upsertPatientExpoPushToken(toObjectId(patientId), expoPushToken)
  logger.info("[patients] expo push token registered", { patientId })
}

function botInternalSecret(): string {
  return env.TELEGRAM_BOT_INTERNAL_SECRET || env.TELEGRAM_BOT_TOKEN
}

export function assertTelegramBotSecret(header: string | null) {
  const expected = botInternalSecret()
  const got = (header ?? "").trim()
  if (!got || got !== expected) throw unauthorized("Invalid bot secret")
}

/**
 * Upsert patient from telegram-bot after phone share (+ optional name/age/gender).
 * Does not return a JWT to the chat — WebApp logs in via initData later.
 */
export async function authTelegramBot(body: AuthTelegramBotBody) {
  const phone = body.phone.startsWith("+") ? body.phone : `+${body.phone.replace(/\D/g, "")}`
  const language = body.language ?? "uz"
  let patient =
    (await findPatientByTelegramChatId(body.tgChatId)) || (await findPatientByPhone(phone))

  if (!patient) {
    patient = await insertPatient({
      fullName: body.fullName?.trim() || "",
      gender: body.gender ?? "male",
      age: body.age ?? null,
      avatarUrl: DEFAULT_AVATAR,
      contacts: {
        phone,
        email: null,
        telegram: body.telegramUsername ?? null,
      },
      status: "active",
      auth: {
        passwordHash: null,
        type: "phone",
        lastLoginAt: new Date(),
      },
      location: { city: "Tashkent" },
      preferences: { language, notificationsEnabled: true },
    })
  }

  const linked = await linkPatientTelegram(patient._id, {
    telegramChatId: body.tgChatId,
    telegramUsername: body.telegramUsername ?? null,
    fullName: body.fullName,
    gender: body.gender,
    age: body.age,
    language,
  })
  if (!linked) throw badRequest("Failed to link Telegram account")
  if (linked.status !== "active") throw unauthorized("Account is not active")

  // Keep telegram_users display name aligned with patient
  await mirrorPatientToTelegramUser(linked)

  return {
    patientId: linked._id.toHexString(),
    needsProfile: isIncompleteProfile(linked),
    patient: mapDocToPublicPatient(linked),
  }
}

/** Validate Telegram WebApp initData per https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app */
export function verifyTelegramWebAppInitData(initData: string): {
  user: { id: number; username?: string; first_name?: string; language_code?: string }
  authDate: number
} {
  const params = new URLSearchParams(initData)
  const hash = params.get("hash")
  if (!hash) throw unauthorized("Missing initData hash")

  const pairs: string[] = []
  for (const [key, value] of params.entries()) {
    if (key === "hash") continue
    pairs.push(`${key}=${value}`)
  }
  pairs.sort()
  const dataCheckString = pairs.join("\n")

  const botToken = env.TELEGRAM_WEBAPP_BOT_TOKEN || env.TELEGRAM_BOT_TOKEN
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest()
  const computed = createHmac("sha256", secretKey).update(dataCheckString).digest("hex")

  const a = Buffer.from(computed, "hex")
  const b = Buffer.from(hash, "hex")
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw unauthorized("Invalid Telegram initData")
  }

  const authDate = Number(params.get("auth_date") || 0)
  const maxAgeSec = 86400
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) {
    throw unauthorized("Telegram initData expired")
  }

  const userRaw = params.get("user")
  if (!userRaw) throw unauthorized("Missing Telegram user in initData")
  let user: { id: number; username?: string; first_name?: string; language_code?: string }
  try {
    user = JSON.parse(userRaw)
  } catch {
    throw unauthorized("Invalid Telegram user payload")
  }
  if (!user?.id) throw unauthorized("Invalid Telegram user id")
  return { user, authDate }
}

export async function authTelegramWebapp(body: AuthTelegramWebappBody) {
  const { user } = verifyTelegramWebAppInitData(body.initData)
  const patient = await findPatientByTelegramChatId(user.id)
  if (!patient) {
    throw unauthorized(
      "Patient not linked. Open the bot, share your phone, and complete registration first."
    )
  }
  if (patient.status !== "active") throw unauthorized("Account is not active")

  if (user.username && patient.telegramUsername !== user.username) {
    await linkPatientTelegram(patient._id, {
      telegramChatId: user.id,
      telegramUsername: user.username,
    })
  }

  return issuePatientSession(patient._id)
}

/** Bot mints a short-lived code so Mini App can login even if initData is empty (local tunnels). */
export async function createTelegramLoginCode(body: CreateTelegramLoginCodeBody) {
  const patient = await findPatientByTelegramChatId(body.tgChatId)
  if (!patient) {
    throw badRequest(
      "Patient not linked. Open the bot, share your phone, and complete registration first."
    )
  }
  if (patient.status !== "active") throw unauthorized("Account is not active")
  const code = randomBytes(24).toString("hex")
  await insertTgLoginCode({
    code,
    tgChatId: body.tgChatId,
    patientId: patient._id,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    createdAt: new Date(),
  })
  return { code, expiresInSec: 600 }
}

export async function authTelegramLoginCode(body: AuthTelegramLoginCodeBody) {
  const doc = await consumeTgLoginCode(body.code.trim())
  if (!doc) throw unauthorized("Invalid or expired login code")
  const patient = await findPatientById(doc.patientId)
  if (!patient || patient.status !== "active") throw unauthorized("Account is not active")
  return issuePatientSession(patient._id)
}
