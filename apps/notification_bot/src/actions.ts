import { ObjectId } from "mongodb"
import { getDb } from "./mongo.js"
import { deactivateNotifyChat, upsertNotifyUser, type NotifyRole } from "./users.js"

const SUPPORT_URL = "https://t.me/shifoyol_admin"

export type LinkResult =
  | { status: "linked"; fullName: string; lang: "uz" | "ru"; role: NotifyRole }
  | { status: "taken"; lang: "uz" | "ru" }

export { SUPPORT_URL }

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

async function chatUsedBySomeoneElse(
  chatId: number,
  self: { role: NotifyRole; actorId: ObjectId }
): Promise<boolean> {
  const db = getDb()
  const doctorClinic = await db.collection("clinics").findOne({
    deletedAt: null,
    "doctors.telegramChatId": chatId,
  })
  const doctor = doctorClinic?.doctors?.find(
    (d: { _id: ObjectId; telegramChatId?: number }) => d.telegramChatId === chatId
  )
  if (doctor) return !(self.role === "doctor" && String(doctor._id) === String(self.actorId))

  const ownerClinic = await db.collection("clinics").findOne({
    deletedAt: null,
    "owners.telegramChatId": chatId,
  })
  const owner = ownerClinic?.owners?.find(
    (o: { _id: ObjectId; telegramChatId?: number; removedAt?: Date | null }) =>
      o.telegramChatId === chatId && !o.removedAt
  )
  if (owner) return !(self.role === "owner" && String(owner._id) === String(self.actorId))
  return false
}

export async function linkByCode(
  code: string,
  chatId: number,
  username: string | null
): Promise<LinkResult | null> {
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
  const lang = doctor.notifyLang === "ru" ? ("ru" as const) : ("uz" as const)
  if (await chatUsedBySomeoneElse(chatId, { role: "doctor", actorId: doctor._id })) {
    return { status: "taken", lang }
  }
  const previousChat = typeof doctor.telegramChatId === "number" ? doctor.telegramChatId : null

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
  if (previousChat && previousChat !== chatId) await deactivateNotifyChat(previousChat)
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
    status: "linked",
    fullName: String(doctor.fullName ?? ""),
    lang,
    role: "doctor",
  }
}

export async function linkOwnerByCode(
  code: string,
  chatId: number,
  username: string | null
): Promise<LinkResult | null> {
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
  const lang = owner.notifyLang === "ru" ? ("ru" as const) : ("uz" as const)
  if (await chatUsedBySomeoneElse(chatId, { role: "owner", actorId: owner._id })) {
    return { status: "taken", lang }
  }
  const previousChat = typeof owner.telegramChatId === "number" ? owner.telegramChatId : null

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
  if (previousChat && previousChat !== chatId) await deactivateNotifyChat(previousChat)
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
    status: "linked",
    fullName: String(owner.displayName ?? ""),
    lang,
    role: "owner",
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
