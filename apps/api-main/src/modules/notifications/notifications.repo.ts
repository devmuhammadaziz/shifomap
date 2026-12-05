import { ObjectId } from "mongodb"
import { getDb, PATIENT_NOTIFICATIONS_COLLECTION } from "@/db/mongo"
import type { CreateNotificationInput, PatientNotificationDoc } from "./notifications.model"

let indexesReady = false

async function ensureIndexes() {
  if (indexesReady) return
  const col = getDb().collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
  await Promise.all([
    col.createIndex({ patientId: 1, createdAt: -1 }),
    col.createIndex({ patientId: 1, dedupeKey: 1 }, { unique: true }),
    col.createIndex({ patientId: 1, readAt: 1, deletedAt: 1 }),
  ])
  indexesReady = true
}

export async function insertNotificationIgnoreDup(
  input: CreateNotificationInput
): Promise<PatientNotificationDoc | null> {
  await ensureIndexes()
  const now = new Date()
  const doc: PatientNotificationDoc = {
    _id: new ObjectId(),
    patientId: input.patientId,
    kind: input.kind,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
    dedupeKey: input.dedupeKey,
    meta: input.meta ?? {},
    readAt: input.readAt === undefined ? null : input.readAt,
    deletedAt: null,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  }
  try {
    await getDb().collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION).insertOne(doc)
    return doc
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code
    if (code === 11000) return null
    throw err
  }
}

export async function findNotificationsByPatient(
  patientId: ObjectId,
  limit = 50
): Promise<PatientNotificationDoc[]> {
  await ensureIndexes()
  return getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .find({ patientId, deletedAt: null })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray()
}

export async function countUnreadByPatient(patientId: ObjectId): Promise<number> {
  await ensureIndexes()
  return getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .countDocuments({ patientId, deletedAt: null, readAt: null })
}

export async function markNotificationRead(
  id: ObjectId,
  patientId: ObjectId
): Promise<PatientNotificationDoc | null> {
  await ensureIndexes()
  const now = new Date()
  const res = await getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .findOneAndUpdate(
      { _id: id, patientId, deletedAt: null },
      { $set: { readAt: now, updatedAt: now } },
      { returnDocument: "after" }
    )
  return res ?? null
}

export async function markAllNotificationsRead(patientId: ObjectId): Promise<number> {
  await ensureIndexes()
  const now = new Date()
  const res = await getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .updateMany(
      { patientId, deletedAt: null, readAt: null },
      { $set: { readAt: now, updatedAt: now } }
    )
  return res.modifiedCount
}

export async function softDeleteNotification(
  id: ObjectId,
  patientId: ObjectId
): Promise<boolean> {
  await ensureIndexes()
  const now = new Date()
  const res = await getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .updateOne(
      { _id: id, patientId, deletedAt: null },
      { $set: { deletedAt: now, updatedAt: now } }
    )
  return res.modifiedCount > 0
}

export async function softDeleteAllNotifications(patientId: ObjectId): Promise<number> {
  await ensureIndexes()
  const now = new Date()
  const res = await getDb()
    .collection<PatientNotificationDoc>(PATIENT_NOTIFICATIONS_COLLECTION)
    .updateMany(
      { patientId, deletedAt: null },
      { $set: { deletedAt: now, updatedAt: now } }
    )
  return res.modifiedCount
}
