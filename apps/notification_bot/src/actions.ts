import { ObjectId } from "mongodb"
import { getDb } from "./mongo.js"
import { upsertNotifyUser, type NotifyRole } from "./users.js"

export type ActorHit = {
  clinicId: ObjectId
  actorId: ObjectId
  role: NotifyRole
  fullName: string
  lang: "uz" | "ru"
}

export async function findActorByChat(chatId: number): Promise<ActorHit | null> {
  const db = getDb()
  const doctorClinic = await db.collection("clinics").findOne({
    deletedAt: null,
    "doctors.telegramChatId": chatId,
  })
  const doctor = doctorClinic?.doctors?.find(
    (d: { telegramChatId?: number }) => d.telegramChatId === chatId
  )
  if (doctorClinic && doctor) {
    return {
      clinicId: doctorClinic._id,
      actorId: doctor._id,
      role: "doctor",
      fullName: String(doctor.fullName ?? ""),
      lang: doctor.notifyLang === "ru" ? "ru" : "uz",
    }
  }
  const ownerClinic = await db.collection("clinics").findOne({
    deletedAt: null,
    "owners.telegramChatId": chatId,
  })
  const owner = ownerClinic?.owners?.find(
    (o: { telegramChatId?: number; removedAt?: Date | null; isActive?: boolean }) =>
      o.telegramChatId === chatId && !o.removedAt && o.isActive !== false
  )
  if (!ownerClinic || !owner) return null
  return {
    clinicId: ownerClinic._id,
    actorId: owner._id,
    role: "owner",
    fullName: String(owner.displayName ?? ""),
    lang: owner.notifyLang === "ru" ? "ru" : "uz",
  }
}

export async function linkByCode(code: string, chatId: number, username: string | null) {
  const now = new Date()
  const clinic = await getDb().collection("clinics").findOne({
    deletedAt: null,
    "doctors.telegramLinkCode": code,
    "doctors.telegramLinkExpiresAt": { $gt: now },
  })
  if (!clinic) return null
  const doctor = (clinic.doctors ?? []).find(
    (d: { telegramLinkCode?: string; telegramLinkExpiresAt?: Date }) =>
      d.telegramLinkCode === code && d.telegramLinkExpiresAt && new Date(d.telegramLinkExpiresAt) > now
  )
  if (!doctor) return null

  await getDb().collection("clinics").updateOne(
    { _id: clinic._id, "doctors._id": doctor._id },
    {
      $set: {
        "doctors.$.telegramChatId": chatId,
        "doctors.$.telegramUsername": username,
        "doctors.$.telegramLinkedAt": now,
        "doctors.$.telegramLinkCode": null,
        "doctors.$.telegramLinkExpiresAt": null,
        "doctors.$.updatedAt": now,
      },
    }
  )
  const lang = doctor.notifyLang === "ru" ? ("ru" as const) : ("uz" as const)
  await upsertNotifyUser({
    chatId,
    username,
    role: "doctor",
    fullName: String(doctor.fullName ?? ""),
    lang,
    clinicId: clinic._id,
    actorId: doctor._id,
    clinicName: String(clinic.clinicDisplayName ?? ""),
  })
  return {
    fullName: String(doctor.fullName ?? ""),
    lang,
    role: "doctor" as const,
  }
}

export async function linkOwnerByCode(code: string, chatId: number, username: string | null) {
  const now = new Date()
  const clinic = await getDb().collection("clinics").findOne({
    deletedAt: null,
    "owners.telegramLinkCode": code,
    "owners.telegramLinkExpiresAt": { $gt: now },
  })
  if (!clinic) return null
  const owner = (clinic.owners ?? []).find(
    (o: { telegramLinkCode?: string; telegramLinkExpiresAt?: Date; removedAt?: Date | null; isActive?: boolean }) =>
      o.telegramLinkCode === code &&
      o.telegramLinkExpiresAt &&
      new Date(o.telegramLinkExpiresAt) > now &&
      !o.removedAt &&
      o.isActive !== false
  )
  if (!owner) return null

  await getDb().collection("clinics").updateOne(
    { _id: clinic._id, "owners._id": owner._id },
    {
      $set: {
        "owners.$.telegramChatId": chatId,
        "owners.$.telegramUsername": username,
        "owners.$.telegramLinkedAt": now,
        "owners.$.telegramLinkCode": null,
        "owners.$.telegramLinkExpiresAt": null,
      },
    }
  )
  const lang = owner.notifyLang === "ru" ? ("ru" as const) : ("uz" as const)
  await upsertNotifyUser({
    chatId,
    username,
    role: "owner",
    fullName: String(owner.displayName ?? ""),
    lang,
    clinicId: clinic._id,
    actorId: owner._id,
    clinicName: String(clinic.clinicDisplayName ?? ""),
  })
  return {
    fullName: String(owner.displayName ?? ""),
    lang,
    role: "owner" as const,
  }
}

export async function applyBookingAction(
  chatId: number,
  bookingId: string,
  action: "confirm" | "cancel"
): Promise<"ok" | "already" | "not_yours" | "fail"> {
  if (!ObjectId.isValid(bookingId)) return "fail"
  const who = await findActorByChat(chatId)
  if (!who) return "not_yours"
  const id = new ObjectId(bookingId)
  const filter: Record<string, unknown> = {
    _id: id,
    clinicId: who.clinicId,
    deletedAt: null,
  }
  if (who.role === "doctor") filter.doctorId = who.actorId
  const booking = await getDb().collection("bookings").findOne(filter)
  if (!booking) return "not_yours"
  if (booking.status === "cancelled" || booking.status === "completed") return "already"
  if (action === "confirm" && booking.status !== "pending") return "already"

  const now = new Date()
  const next = action === "confirm" ? "confirmed" : "cancelled"
  const by = who.role === "doctor" ? "doctor" : "clinic"
  const set: Record<string, unknown> = { status: next, updatedAt: now }
  if (next === "cancelled") {
    set["cancel.by"] = by
    set["cancel.reason"] = "telegram"
    set["cancel.cancelledAt"] = now
  }
  const result = await getDb().collection("bookings").updateOne(
    { _id: id, clinicId: who.clinicId, status: booking.status },
    {
      $set: set,
      $push: {
        statusHistory: { type: next, at: now, by: { role: by, id: who.actorId } },
      },
    } as never
  )
  return result.modifiedCount > 0 ? "ok" : "already"
}
