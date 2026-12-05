import { ObjectId } from "mongodb"
import { getDb, PATIENTS_COLLECTION, TELEGRAM_USERS_COLLECTION } from "@/db/mongo"
import type { PatientDoc } from "./patients.model"
import type { PatientLanguage } from "./patients.model"
import { uzPhoneLookupValues } from "./patients.model"
import { badRequest } from "@/common/errors"

export interface InsertPatientInput {
  fullName: string
  gender: "male" | "female"
  age: number | null
  avatarUrl: string
  contacts: { phone: string; email: string | null; telegram: string | null }
  status: "active" | "blocked" | "deleted"
  auth: {
    passwordHash: string | null
    type: "google" | "phone"
    googleId?: string | null
    email?: string | null
    lastLoginAt?: Date | null
  }
  location: { city: string }
  preferences: { language: PatientLanguage; notificationsEnabled: boolean }
}

export async function insertPatient(input: InsertPatientInput): Promise<PatientDoc> {
  const db = getDb()
  const now = new Date()
  const doc: Omit<PatientDoc, "_id"> = {
    ...input,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  const result = await db.collection<PatientDoc>(PATIENTS_COLLECTION).insertOne(doc as PatientDoc)
  const inserted = await db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({ _id: result.insertedId })
  if (!inserted) throw badRequest("Insert patient failed")
  return inserted
}

export async function findPatientByEmail(email: string): Promise<PatientDoc | null> {
  const db = getDb()
  return db
    .collection<PatientDoc>(PATIENTS_COLLECTION)
    .findOne({ "contacts.email": email, deletedAt: null })
}

export async function findPatientByGoogleId(googleId: string): Promise<PatientDoc | null> {
  const db = getDb()
  return db
    .collection<PatientDoc>(PATIENTS_COLLECTION)
    .findOne({ "auth.googleId": googleId, deletedAt: null })
}

export async function findPatientByPhone(phone: string): Promise<PatientDoc | null> {
  const db = getDb()
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({
    "contacts.phone": { $in: uzPhoneLookupValues(phone) },
    deletedAt: null,
  })
}

export async function findPatientByTelegramChatId(tgChatId: number): Promise<PatientDoc | null> {
  const db = getDb()
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({
    telegramChatId: tgChatId,
    deletedAt: null,
  })
}

export async function linkPatientTelegram(
  patientId: ObjectId,
  data: {
    telegramChatId: number
    telegramUsername?: string | null
    fullName?: string
    gender?: "male" | "female"
    age?: number | null
    language?: PatientLanguage
  }
): Promise<PatientDoc | null> {
  const db = getDb()
  const now = new Date()
  const set: Record<string, unknown> = {
    telegramChatId: data.telegramChatId,
    updatedAt: now,
    "auth.lastLoginAt": now,
  }
  if (data.telegramUsername !== undefined) set.telegramUsername = data.telegramUsername
  if (data.fullName) set.fullName = data.fullName
  if (data.gender) set.gender = data.gender
  if (data.age !== undefined) set.age = data.age
  if (data.language) set["preferences.language"] = data.language
  if (data.telegramUsername) set["contacts.telegram"] = data.telegramUsername
  await db.collection<PatientDoc>(PATIENTS_COLLECTION).updateOne({ _id: patientId }, { $set: set })
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({ _id: patientId })
}

export async function findPatientById(id: ObjectId): Promise<PatientDoc | null> {
  const db = getDb()
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({ _id: id, deletedAt: null })
}

export async function findPatientsByIds(ids: ObjectId[]): Promise<PatientDoc[]> {
  if (ids.length === 0) return []
  const db = getDb()
  return db
    .collection<PatientDoc>(PATIENTS_COLLECTION)
    .find({ _id: { $in: ids }, deletedAt: null })
    .toArray()
}

export async function updatePatientLastLogin(patientId: ObjectId): Promise<void> {
  const db = getDb()
  const now = new Date()
  await db.collection<PatientDoc>(PATIENTS_COLLECTION).updateOne(
    { _id: patientId },
    { $set: { "auth.lastLoginAt": now, updatedAt: now } }
  )
}

/** Keep telegram_users.name in sync with patients.fullName (bot UI uses telegram_users). */
export async function syncTelegramUserProfile(
  tgChatId: number,
  data: { name?: string; lang?: PatientLanguage }
): Promise<void> {
  if (!tgChatId) return
  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (data.name !== undefined) set.name = data.name
  if (data.lang !== undefined) set.lang = data.lang === "en" ? "uz" : data.lang
  if (Object.keys(set).length <= 1) return
  const db = getDb()
  await db.collection(TELEGRAM_USERS_COLLECTION).updateOne({ tgChatId }, { $set: set })
}

export async function updatePatientProfile(
  patientId: ObjectId,
  updates: {
    fullName?: string
    gender?: "male" | "female"
    age?: number | null
    avatarUrl?: string
    "contacts.email"?: string | null
    "contacts.phone"?: string
    "contacts.telegram"?: string | null
    "location.city"?: string
    "preferences.language"?: PatientLanguage
    "preferences.notificationsEnabled"?: boolean
  }
): Promise<PatientDoc | null> {
  const db = getDb()
  const now = new Date()
  const setFields: Record<string, unknown> = { updatedAt: now }
  if (updates.fullName != null) setFields.fullName = updates.fullName
  if (updates.gender != null) setFields.gender = updates.gender
  if (updates.age !== undefined) setFields.age = updates.age
  if (updates.avatarUrl != null) setFields.avatarUrl = updates.avatarUrl
  if (updates["contacts.email"] !== undefined) setFields["contacts.email"] = updates["contacts.email"]
  if (updates["contacts.phone"] !== undefined) setFields["contacts.phone"] = updates["contacts.phone"]
  if (updates["contacts.telegram"] !== undefined) setFields["contacts.telegram"] = updates["contacts.telegram"]
  if (updates["location.city"] != null) setFields["location.city"] = updates["location.city"]
  if (updates["preferences.language"] != null) setFields["preferences.language"] = updates["preferences.language"]
  if (updates["preferences.notificationsEnabled"] !== undefined)
    setFields["preferences.notificationsEnabled"] = updates["preferences.notificationsEnabled"]

  await db.collection<PatientDoc>(PATIENTS_COLLECTION).updateOne({ _id: patientId }, { $set: setFields })
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({ _id: patientId })
}

export async function updatePatientPassword(
  patientId: ObjectId,
  passwordHash: string
): Promise<PatientDoc | null> {
  const db = getDb()
  const now = new Date()
  await db.collection<PatientDoc>(PATIENTS_COLLECTION).updateOne(
    { _id: patientId },
    { $set: { "auth.passwordHash": passwordHash, updatedAt: now } }
  )
  return db.collection<PatientDoc>(PATIENTS_COLLECTION).findOne({ _id: patientId })
}

export async function deletePatient(patientId: ObjectId): Promise<boolean> {
  const db = getDb()
  const result = await db.collection<PatientDoc>(PATIENTS_COLLECTION).deleteOne({ _id: patientId })
  return result.deletedCount > 0
}

export const TG_LOGIN_CODES_COLLECTION = "patient_tg_login_codes"

export type TgLoginCodeDoc = {
  _id?: ObjectId
  code: string
  tgChatId: number
  patientId: ObjectId
  expiresAt: Date
  createdAt: Date
}

export async function insertTgLoginCode(doc: Omit<TgLoginCodeDoc, "_id">): Promise<void> {
  const db = getDb()
  await db.collection<TgLoginCodeDoc>(TG_LOGIN_CODES_COLLECTION).insertOne(doc)
}

/** Atomically consume a one-time login code (null if missing/expired). */
export async function consumeTgLoginCode(code: string): Promise<TgLoginCodeDoc | null> {
  const db = getDb()
  const doc = await db.collection<TgLoginCodeDoc>(TG_LOGIN_CODES_COLLECTION).findOneAndDelete({
    code,
    expiresAt: { $gt: new Date() },
  })
  return (doc as TgLoginCodeDoc | null) ?? null
}

const MAX_EXPO_PUSH_TOKENS = 8

/** Stores latest Expo push token first; dedupe; cap list size. */
export async function upsertPatientExpoPushToken(patientId: ObjectId, token: string): Promise<void> {
  const patient = await findPatientById(patientId)
  if (!patient) return
  const prev = (patient.expoPushTokens ?? []).filter((t) => t !== token)
  const expoPushTokens = [token, ...prev].slice(0, MAX_EXPO_PUSH_TOKENS)
  const db = getDb()
  await db.collection<PatientDoc>(PATIENTS_COLLECTION).updateOne(
    { _id: patientId },
    { $set: { expoPushTokens, updatedAt: new Date() } }
  )
}
