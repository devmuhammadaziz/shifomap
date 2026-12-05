import { ObjectId } from "mongodb"
import { findClinicById } from "@/modules/clinics/clinics.repo"
import { findBookingsByUserId } from "@/modules/bookings/bookings.repo"
import type { BookingDoc } from "@/modules/bookings/bookings.model"
import { toObjectId } from "@/common/utils/id"
import { notFound } from "@/common/errors"
import {
  countUnreadByPatient,
  findNotificationsByPatient,
  insertNotificationIgnoreDup,
  markAllNotificationsRead,
  markNotificationRead,
  softDeleteAllNotifications,
  softDeleteNotification,
} from "./notifications.repo"
import {
  mapNotificationToPublic,
  type CreateNotificationInput,
  type NotificationKind,
} from "./notifications.model"

function bookingCopy(
  status: BookingDoc["status"] | "created",
  ctx: { clinicName: string; serviceTitle: string; doctorName: string | null; date: string; time: string }
) {
  const when = [ctx.date, ctx.time].filter(Boolean).join(" · ")
  const who = ctx.doctorName ? `${ctx.doctorName}` : ctx.clinicName || "Klinika"
  const service = ctx.serviceTitle || "xizmat"

  switch (status) {
    case "created":
    case "pending":
      return {
        title: "Bron yuborildi",
        body: `${who} — ${service}${when ? ` · ${when}` : ""}. Tasdiqlash kutilmoqda.`,
      }
    case "confirmed":
      return {
        title: "Bron tasdiqlandi",
        body: `${who} — ${service}${when ? ` · ${when}` : ""}. Klinikaga biroz oldinroq keling.`,
      }
    case "patient_arrived":
      return {
        title: "Kelganingiz qayd etildi",
        body: `${ctx.clinicName || who}: qabul navbati yaqinlashmoqda.`,
      }
    case "in_progress":
      return {
        title: "Qabul boshlandi",
        body: `${who} bilan konsultatsiya davom etmoqda.`,
      }
    case "completed":
      return {
        title: "Qabul yakunlandi",
        body: `${service} — rahmat! Kerak boʻlsa qayta bron qilishingiz mumkin.`,
      }
    case "cancelled":
      return {
        title: "Bron bekor qilindi",
        body: `${who} — ${service}${when ? ` · ${when}` : ""}.`,
      }
    default:
      return {
        title: "Bron yangilandi",
        body: `${who} — ${service}`,
      }
  }
}

/** Fire-and-forget safe create (deduped). */
export async function createPatientNotification(
  input: Omit<CreateNotificationInput, "patientId"> & { patientId: string | ObjectId }
) {
  const patientId =
    typeof input.patientId === "string" ? toObjectId(input.patientId) : input.patientId
  return insertNotificationIgnoreDup({ ...input, patientId })
}

export async function notifyBookingEvent(opts: {
  patientId: string | ObjectId
  bookingId: string | ObjectId
  status: BookingDoc["status"] | "created"
  clinicName?: string
  serviceTitle?: string
  doctorName?: string | null
  scheduledDate?: string
  scheduledTime?: string
  createdAt?: Date
  /** Historical sync should not spike unread badge. */
  markRead?: boolean
}) {
  const bookingId =
    typeof opts.bookingId === "string" ? opts.bookingId : opts.bookingId.toHexString()
  const copy = bookingCopy(opts.status, {
    clinicName: opts.clinicName || "",
    serviceTitle: opts.serviceTitle || "",
    doctorName: opts.doctorName ?? null,
    date: opts.scheduledDate || "",
    time: (opts.scheduledTime || "").slice(0, 5),
  })
  const createdAt = opts.createdAt ?? new Date()
  return createPatientNotification({
    patientId: opts.patientId,
    kind: "booking",
    title: copy.title,
    body: copy.body,
    href: `/appointment/${bookingId}`,
    dedupeKey: `booking:${bookingId}:${opts.status}`,
    meta: { bookingId },
    createdAt,
    readAt: opts.markRead ? createdAt : null,
  })
}

/** Backfill inbox from existing bookings so the page is not empty for old accounts. */
export async function syncBookingNotificationsForPatient(patientId: ObjectId) {
  const bookings = await findBookingsByUserId(patientId, { limit: 40 })
  const clinicCache = new Map<string, Awaited<ReturnType<typeof findClinicById>>>()
  for (const b of bookings) {
    const clinicKey = b.clinicId.toHexString()
    let clinic = clinicCache.get(clinicKey)
    if (clinic === undefined) {
      clinic = await findClinicById(b.clinicId)
      clinicCache.set(clinicKey, clinic)
    }
    const service = clinic?.services?.find((s) => s._id.equals(b.serviceId))
    const doctor = b.doctorId
      ? clinic?.doctors?.find((d) => d._id.equals(b.doctorId))
      : null
    const ctx = {
      clinicName: clinic?.clinicDisplayName || "",
      serviceTitle: service?.title || "",
      doctorName: doctor?.fullName ?? null,
      scheduledDate: b.scheduledDate,
      scheduledTime: b.scheduledTime,
    }

    await notifyBookingEvent({
      patientId,
      bookingId: b._id,
      status: b.status === "pending" ? "created" : b.status,
      ...ctx,
      createdAt: b.updatedAt || b.createdAt || new Date(),
      markRead: true,
    })

    for (const h of b.statusHistory ?? []) {
      const t = String(h.type || "")
      if (t === "created" || t === "confirmed" || t === "cancelled" || t === "completed") {
        const status =
          t === "created" ? ("created" as const) : (t as BookingDoc["status"] | "created")
        await notifyBookingEvent({
          patientId,
          bookingId: b._id,
          status,
          ...ctx,
          createdAt: h.at ? new Date(h.at) : b.createdAt,
          markRead: true,
        })
      }
    }
  }
}

export async function listPatientNotifications(patientId: string, limit = 50) {
  const pid = toObjectId(patientId)
  // One-time style backfill: only when inbox is empty
  try {
    const existing = await findNotificationsByPatient(pid, 1)
    if (existing.length === 0) {
      await syncBookingNotificationsForPatient(pid)
    }
  } catch {
    /* ignore sync errors — still return whatever is stored */
  }
  const [items, unreadCount] = await Promise.all([
    findNotificationsByPatient(pid, limit),
    countUnreadByPatient(pid),
  ])
  return {
    items: items.map(mapNotificationToPublic),
    unreadCount,
  }
}

export async function getUnreadNotificationCount(patientId: string) {
  return countUnreadByPatient(toObjectId(patientId))
}

export async function markPatientNotificationRead(patientId: string, id: string) {
  const doc = await markNotificationRead(toObjectId(id), toObjectId(patientId))
  if (!doc) throw notFound("Notification not found")
  return mapNotificationToPublic(doc)
}

export async function markAllPatientNotificationsRead(patientId: string) {
  const modified = await markAllNotificationsRead(toObjectId(patientId))
  return { modified }
}

export async function deletePatientNotification(patientId: string, id: string) {
  const ok = await softDeleteNotification(toObjectId(id), toObjectId(patientId))
  if (!ok) throw notFound("Notification not found")
  return { ok: true }
}

export async function clearPatientNotifications(patientId: string) {
  const modified = await softDeleteAllNotifications(toObjectId(patientId))
  return { modified }
}

export type { NotificationKind }
