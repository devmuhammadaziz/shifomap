import { ObjectId } from "mongodb"
import { z } from "zod"

export const NOTIFICATION_KINDS = [
  "booking",
  "clinic",
  "reminder",
  "ai",
  "system",
  "chat",
] as const

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number]

export type PatientNotificationDoc = {
  _id: ObjectId
  patientId: ObjectId
  kind: NotificationKind
  title: string
  body: string
  href: string | null
  /** Unique per patient — prevents duplicate event rows. */
  dedupeKey: string
  meta: {
    bookingId?: string
    conversationId?: string
    clinicId?: string
  }
  readAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export type CreateNotificationInput = {
  patientId: ObjectId
  kind: NotificationKind
  title: string
  body: string
  href?: string | null
  dedupeKey: string
  meta?: PatientNotificationDoc["meta"]
  createdAt?: Date
  /** If set, insert already-read (used for historical backfill). */
  readAt?: Date | null
}

export function mapNotificationToPublic(doc: PatientNotificationDoc) {
  return {
    _id: doc._id.toHexString(),
    kind: doc.kind,
    title: doc.title,
    body: doc.body,
    href: doc.href,
    meta: doc.meta ?? {},
    read: Boolean(doc.readAt),
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
})
