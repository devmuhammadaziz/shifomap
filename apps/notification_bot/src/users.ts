import { ObjectId } from "mongodb"
import { getDb } from "./mongo.js"

export type NotifyRole = "doctor" | "owner"

export async function upsertNotifyUser(input: {
  chatId: number
  username: string | null
  role: NotifyRole
  fullName: string
  lang: "uz" | "ru"
  clinicId: ObjectId
  actorId: ObjectId
  clinicName: string
}) {
  const now = new Date()
  await getDb().collection("notify_bot_users").updateOne(
    { chatId: input.chatId },
    {
      $set: { ...input, active: true, updatedAt: now },
      $setOnInsert: { linkedAt: now },
    },
    { upsert: true }
  )
}

export async function deactivateNotifyChat(chatId: number) {
  await getDb().collection("notify_bot_users").updateOne(
    { chatId },
    { $set: { active: false, updatedAt: new Date() } }
  )
}

export async function syncLinkedUsers() {
  const clinics = await getDb()
    .collection("clinics")
    .find({ deletedAt: null })
    .project({
      clinicDisplayName: 1,
      "doctors._id": 1,
      "doctors.fullName": 1,
      "doctors.telegramChatId": 1,
      "doctors.telegramUsername": 1,
      "doctors.notifyLang": 1,
      "owners._id": 1,
      "owners.displayName": 1,
      "owners.telegramChatId": 1,
      "owners.telegramUsername": 1,
      "owners.notifyLang": 1,
      "owners.removedAt": 1,
      "owners.isActive": 1,
    })
    .toArray()

  for (const clinic of clinics) {
    const clinicName = String(clinic.clinicDisplayName ?? "")
    for (const doctor of clinic.doctors ?? []) {
      if (typeof doctor.telegramChatId !== "number") continue
      await upsertNotifyUser({
        chatId: doctor.telegramChatId,
        username: doctor.telegramUsername ?? null,
        role: "doctor",
        fullName: String(doctor.fullName ?? ""),
        lang: doctor.notifyLang === "ru" ? "ru" : "uz",
        clinicId: clinic._id,
        actorId: doctor._id,
        clinicName,
      })
    }
    for (const owner of clinic.owners ?? []) {
      if (typeof owner.telegramChatId !== "number") continue
      if (owner.removedAt || owner.isActive === false) continue
      await upsertNotifyUser({
        chatId: owner.telegramChatId,
        username: owner.telegramUsername ?? null,
        role: "owner",
        fullName: String(owner.displayName ?? ""),
        lang: owner.notifyLang === "ru" ? "ru" : "uz",
        clinicId: clinic._id,
        actorId: owner._id,
        clinicName,
      })
    }
  }
}
