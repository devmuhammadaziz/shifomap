import { ObjectId } from "mongodb"
import type { Telegraf } from "telegraf"
import { cabinetUrl } from "./env.js"
import { getDb } from "./mongo.js"
import { copy, type Lang } from "./i18n.js"
import { sendPendingBroadcasts } from "./broadcast.js"

type Msg = (typeof copy)[Lang]

type OwnerRow = {
  _id: ObjectId
  displayName?: string
  role?: string
  telegramChatId?: number
  notifyLang?: string
  telegramLinkedAt?: Date | null
  removedAt?: Date | null
  isActive?: boolean
}

type ClinicShape = {
  _id: ObjectId
  clinicDisplayName?: string
  plan?: { type?: string; expiresAt?: Date | string | null }
  services?: Array<{ _id: ObjectId; title?: string }>
  doctors?: DoctorRow[]
  owners?: OwnerRow[]
}

type DoctorRow = {
  _id: ObjectId
  fullName: string
  telegramChatId: number
  notifyLang?: string
  telegramLinkedAt?: Date | null
  security?: { lastLoginAt?: Date | null }
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

const MONTHS: Record<Lang, string[]> = {
  uz: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
}

function whenLine(date: unknown, time: unknown, lang: Lang) {
  const d = String(date ?? "")
  const tm = String(time ?? "")
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
  if (!m) return `${d} ${tm}`.trim() || "—"
  const month = MONTHS[lang][Number(m[2]) - 1] || m[2]
  return `${Number(m[3])} ${month}, ${tm}`.trim()
}

function patientName(found: string | undefined, fallback: string) {
  const name = found?.trim()
  return name || fallback
}

type Button = { text: string; callback_data: string } | { text: string; url: string }

function linkRow(text: string, path: string): Button[] {
  const url = cabinetUrl(path)
  return url ? [{ text, url }] : []
}

function markup(rows: Button[][]) {
  const inline_keyboard = rows.filter((row) => row.length > 0)
  if (!inline_keyboard.length) return undefined
  return { inline_keyboard }
}

function money(price: unknown): string {
  if (price == null) return "—"
  if (typeof price === "number") return `${Math.round(price).toLocaleString("uz-UZ").replace(/,/g, " ")} UZS`
  const p = price as { amount?: number; minAmount?: number; currency?: string }
  const n = p.amount ?? p.minAmount
  if (typeof n !== "number") return "—"
  const c = p.currency || "UZS"
  return `${Math.round(n).toLocaleString("uz-UZ").replace(/,/g, " ")} ${c}`
}

async function claim(doctorId: ObjectId, kind: string, refId: string) {
  try {
    await getDb().collection("doctor_notify_log").insertOne({
      doctorId,
      kind,
      refId,
      sentAt: new Date(),
    })
    return true
  } catch {
    return false
  }
}

async function release(doctorId: ObjectId, kind: string, refId: string) {
  await getDb().collection("doctor_notify_log").deleteOne({ doctorId, kind, refId })
}

export async function pollOnce(bot: Telegraf) {
  await sendPendingBroadcasts(bot)
  const clinics = (await getDb()
    .collection("clinics")
    .find({
      deletedAt: null,
      $or: [
        { "doctors.telegramChatId": { $type: "number" } },
        { "owners.telegramChatId": { $type: "number" } },
      ],
    })
    .toArray()) as unknown as ClinicShape[]

  for (const clinic of clinics) {
    const doctors = (clinic.doctors ?? []).filter((d) => typeof d.telegramChatId === "number")
    for (const doctor of doctors) {
      const lang: Lang = doctor.notifyLang === "ru" ? "ru" : "uz"
      const t = copy[lang]
      const chatId = doctor.telegramChatId
      const linkedAt = doctor.telegramLinkedAt ? new Date(doctor.telegramLinkedAt) : new Date(0)

      await sendBookings(bot, clinic, doctor, chatId, t, lang)
      await sendPatientCancels(bot, clinic, doctor, chatId, t, lang, linkedAt)
      await sendReviews(bot, clinic, doctor, chatId, t, linkedAt)
      await sendPayments(bot, clinic, doctor, chatId, t, lang, linkedAt)
      await sendReminder(bot, doctor, chatId, t)
    }
    await sendOwnerAlerts(bot, clinic)
  }
}

async function sendBookings(
  bot: Telegraf,
  clinic: ClinicShape,
  doctor: DoctorRow,
  chatId: number,
  t: Msg,
  lang: Lang
) {
  const bookings = await getDb()
    .collection("bookings")
    .find({
      doctorId: doctor._id,
      deletedAt: null,
      status: "pending",
    })
    .sort({ createdAt: -1 })
    .limit(15)
    .toArray()

  const patients = await loadPatients(bookings.map((b) => b.userId).filter(Boolean))

  for (const b of bookings) {
    const refId = b._id.toHexString()
    if (!(await claim(doctor._id, "booking", refId))) continue
    const service = (clinic.services ?? []).find((s) => s._id?.equals?.(b.serviceId))
    const patient = patientName(patients.get(String(b.userId)), t.unknownPatient)
    const text = [
      `🆕 <b>${esc(t.bookingTitle)}</b>`,
      "",
      `👤 <b>${esc(patient)}</b>`,
      `🩺 ${esc(service?.title || "—")}`,
      `📅 ${esc(whenLine(b.scheduledDate, b.scheduledTime, lang))}`,
      `⏳ ${esc(t.pending)}`,
    ].join("\n")
    try {
      await bot.telegram.sendMessage(chatId, text, {
        parse_mode: "HTML",
        reply_markup: markup([
          [
            { text: t.confirmBtn, callback_data: `ok:${refId}` },
            { text: t.cancelBtn, callback_data: `no:${refId}` },
          ],
          linkRow(t.openBtn, `/dashboard/my-appointments/${refId}`),
        ]),
      })
    } catch (err) {
      console.error("[notify] booking send failed", err)
      await release(doctor._id, "booking", refId)
    }
  }
}

async function sendPatientCancels(
  bot: Telegraf,
  clinic: ClinicShape,
  doctor: DoctorRow,
  chatId: number,
  t: Msg,
  lang: Lang,
  linkedAt: Date
) {
  const bookings = await getDb()
    .collection("bookings")
    .find({
      doctorId: doctor._id,
      deletedAt: null,
      status: "cancelled",
      "cancel.by": "patient",
      "cancel.cancelledAt": { $gte: linkedAt },
    })
    .sort({ "cancel.cancelledAt": -1 })
    .limit(15)
    .toArray()

  const patients = await loadPatients(bookings.map((b) => b.userId).filter(Boolean))

  for (const b of bookings) {
    const refId = b._id.toHexString()
    if (!(await claim(doctor._id, "patient_cancel", refId))) continue
    const service = (clinic.services ?? []).find((s) => s._id?.equals?.(b.serviceId))
    const patient = patientName(patients.get(String(b.userId)), t.unknownPatient)
    const reason = b.cancel?.reason ? String(b.cancel.reason) : t.noReason
    const text = [
      `🚫 <b>${esc(t.patientCancelTitle)}</b>`,
      "",
      `👤 <b>${esc(patient)}</b>`,
      `🩺 ${esc(service?.title || "—")}`,
      `📅 ${esc(whenLine(b.scheduledDate, b.scheduledTime, lang))}`,
      `💬 ${esc(reason)}`,
    ].join("\n")
    try {
      await bot.telegram.sendMessage(chatId, text, {
        parse_mode: "HTML",
        reply_markup: markup([linkRow(t.openBtn, `/dashboard/my-appointments/${refId}`)]),
      })
    } catch (err) {
      console.error("[notify] patient cancel send failed", err)
      await release(doctor._id, "patient_cancel", refId)
    }
  }
}

async function sendReviews(
  bot: Telegraf,
  clinic: ClinicShape,
  doctor: DoctorRow,
  chatId: number,
  t: Msg,
  linkedAt: Date
) {
  const reviews = await getDb()
    .collection("reviews")
    .find({
      clinicId: clinic._id,
      doctorId: doctor._id,
      createdAt: { $gte: linkedAt },
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray()

  for (const r of reviews) {
    const refId = r._id.toHexString()
    if (!(await claim(doctor._id, "review", refId))) continue
    const n = Math.max(0, Math.min(5, Number(r.stars) || 0))
    const stars = `${"⭐".repeat(n)}${"☆".repeat(5 - n)}`
    const text = [
      `⭐ <b>${esc(t.reviewTitle)}</b>`,
      "",
      stars || "☆☆☆☆☆",
      `💬 ${esc(r.text ? String(r.text) : t.noComment)}`,
    ].join("\n")
    try {
      await bot.telegram.sendMessage(chatId, text, {
        parse_mode: "HTML",
        reply_markup: markup([linkRow(t.openDash, "/dashboard")]),
      })
    } catch (err) {
      console.error("[notify] review send failed", err)
      await release(doctor._id, "review", refId)
    }
  }
}

async function sendPayments(
  bot: Telegraf,
  clinic: ClinicShape,
  doctor: DoctorRow,
  chatId: number,
  t: Msg,
  lang: Lang,
  linkedAt: Date
) {
  const bookings = await getDb()
    .collection("bookings")
    .find({
      doctorId: doctor._id,
      deletedAt: null,
      status: "completed",
      updatedAt: { $gte: linkedAt },
    })
    .sort({ updatedAt: -1 })
    .limit(10)
    .toArray()

  for (const b of bookings) {
    const refId = b._id.toHexString()
    if (!(await claim(doctor._id, "payment", refId))) continue
    const service = (clinic.services ?? []).find((s) => s._id?.equals?.(b.serviceId))
    const text = [
      `💳 <b>${esc(t.payTitle)}</b>`,
      "",
      `🩺 ${esc(service?.title || "—")}`,
      `📅 ${esc(whenLine(b.scheduledDate, b.scheduledTime, lang))}`,
      `💰 <b>${esc(money(b.price ?? b.consultationPrice))}</b>`,
    ].join("\n")
    try {
      await bot.telegram.sendMessage(chatId, text, {
        parse_mode: "HTML",
        reply_markup: markup([linkRow(t.openBtn, `/dashboard/my-appointments/${refId}`)]),
      })
    } catch (err) {
      console.error("[notify] payment send failed", err)
      await release(doctor._id, "payment", refId)
    }
  }
}

async function sendReminder(bot: Telegraf, doctor: DoctorRow, chatId: number, t: Msg) {
  const last = doctor.security?.lastLoginAt ? new Date(doctor.security.lastLoginAt) : null
  const stale = !last || Date.now() - last.getTime() > 48 * 60 * 60 * 1000
  if (!stale) return
  const day = new Date().toISOString().slice(0, 10)
  const refId = day
  if (!(await claim(doctor._id, "reminder", refId))) return
  const text = `🔔 <b>${esc(t.remindTitle)}</b>\n\n${esc(t.remindBody)}`
  try {
    await bot.telegram.sendMessage(chatId, text, {
      parse_mode: "HTML",
      reply_markup: markup([linkRow(t.openDash, "/dashboard")]),
    })
  } catch (err) {
    console.error("[notify] reminder send failed", err)
    await release(doctor._id, "reminder", refId)
  }
}

async function loadPatients(ids: ObjectId[]) {
  const map = new Map<string, string>()
  if (!ids.length) return map
  const unique = [...new Map(ids.map((id) => [id.toHexString(), id])).values()]
  const rows = await getDb()
    .collection("patients")
    .find({ _id: { $in: unique } })
    .project({ fullName: 1 })
    .toArray()
  for (const row of rows) map.set(row._id.toHexString(), String(row.fullName || ""))
  return map
}

const STALE_MS = 12 * 60 * 60 * 1000

function linkedOwners(clinic: ClinicShape): Array<OwnerRow & { telegramChatId: number }> {
  return (clinic.owners ?? []).filter(
    (o): o is OwnerRow & { telegramChatId: number } =>
      typeof o.telegramChatId === "number" && o.isActive !== false && !o.removedAt
  )
}

function dayLabel(date: Date, lang: Lang) {
  return `${date.getDate()} ${MONTHS[lang][date.getMonth()]}, ${date.getFullYear()}`
}

async function sendOwnerAlerts(bot: Telegraf, clinic: ClinicShape) {
  const owners = linkedOwners(clinic)
  if (!owners.length) return
  await sendSubscriptionReminders(bot, clinic, owners)
  await sendStaleBookings(bot, clinic, owners)
  await sendOwnerReviews(bot, clinic, owners)
}

async function sendSubscriptionReminders(
  bot: Telegraf,
  clinic: ClinicShape,
  owners: Array<OwnerRow & { telegramChatId: number }>
) {
  const raw = clinic.plan?.expiresAt
  if (!raw) return
  const expires = new Date(raw)
  if (Number.isNaN(expires.getTime())) return
  const left = Math.ceil((expires.getTime() - Date.now()) / 86400000)
  // Remind only at 10, 3, and 2 days remaining
  if (left !== 10 && left !== 3 && left !== 2) return
  const kind = left === 10 ? "sub_10d" : left === 3 ? "sub_3d" : "sub_2d"
  const refId = `${expires.toISOString()}:${kind}`
  const planLabel =
    (clinic.plan as { billingMode?: string } | undefined)?.billingMode === "trial"
      ? "Free trial"
      : "350 000 UZS / 30 kun"
  for (const owner of owners) {
    const lang: Lang = owner.notifyLang === "ru" ? "ru" : "uz"
    const t = copy[lang]
    if (!(await claim(owner._id, kind, refId))) continue
    const text = [
      `📅 <b>${esc(t.subTitle)}</b>`,
      "",
      `🏥 ${esc(clinic.clinicDisplayName || "—")}`,
      `📦 ${esc(t.planWord)}: ${esc(planLabel)}`,
      `⏳ <b>${esc(t.subDays(left))}</b>`,
      `📆 ${esc(dayLabel(expires, lang))}`,
      "",
      esc(t.subRenewHint),
    ].join("\n")
    try {
      await bot.telegram.sendMessage(owner.telegramChatId, text, {
        parse_mode: "HTML",
        reply_markup: markup([linkRow(t.openDash, "/dashboard/clinic")]),
      })
    } catch (err) {
      console.error("[notify] subscription send failed", err)
      await release(owner._id, kind, refId)
    }
  }
}

async function sendStaleBookings(
  bot: Telegraf,
  clinic: ClinicShape,
  owners: Array<OwnerRow & { telegramChatId: number }>
) {
  const cutoff = new Date(Date.now() - STALE_MS)
  const bookings = await getDb()
    .collection("bookings")
    .find({
      clinicId: clinic._id,
      deletedAt: null,
      status: "pending",
      createdAt: { $lte: cutoff },
    })
    .sort({ createdAt: 1 })
    .limit(15)
    .toArray()
  if (!bookings.length) return
  const patients = await loadPatients(bookings.map((b) => b.userId).filter(Boolean))
  for (const owner of owners) {
    const lang: Lang = owner.notifyLang === "ru" ? "ru" : "uz"
    const t = copy[lang]
    for (const b of bookings) {
      const refId = b._id.toHexString()
      if (!(await claim(owner._id, "owner_stale", refId))) continue
      const service = (clinic.services ?? []).find((s) => s._id?.equals?.(b.serviceId))
      const doctor = (clinic.doctors ?? []).find((d) => d._id?.equals?.(b.doctorId))
      const patient = patientName(patients.get(String(b.userId)), t.unknownPatient)
      const text = [
        `⏳ <b>${esc(t.staleTitle)}</b>`,
        "",
        `👨‍⚕️ ${esc(doctor?.fullName || "—")}`,
        `👤 <b>${esc(patient)}</b>`,
        `🩺 ${esc(service?.title || "—")}`,
        `📅 ${esc(whenLine(b.scheduledDate, b.scheduledTime, lang))}`,
      ].join("\n")
      try {
        await bot.telegram.sendMessage(owner.telegramChatId, text, {
          parse_mode: "HTML",
          reply_markup: markup([
            [
              { text: t.confirmBtn, callback_data: `ok:${refId}` },
              { text: t.cancelBtn, callback_data: `no:${refId}` },
            ],
            linkRow(t.openBtn, `/dashboard/bookings/${refId}`),
          ]),
        })
      } catch (err) {
        console.error("[notify] stale booking send failed", err)
        await release(owner._id, "owner_stale", refId)
      }
    }
  }
}

async function sendOwnerReviews(
  bot: Telegraf,
  clinic: ClinicShape,
  owners: Array<OwnerRow & { telegramChatId: number }>
) {
  for (const owner of owners) {
    const lang: Lang = owner.notifyLang === "ru" ? "ru" : "uz"
    const t = copy[lang]
    const linkedAt = owner.telegramLinkedAt ? new Date(owner.telegramLinkedAt) : new Date(0)
    const reviews = await getDb()
      .collection("reviews")
      .find({ clinicId: clinic._id, createdAt: { $gte: linkedAt } })
      .sort({ createdAt: -1 })
      .limit(10)
      .toArray()
    const patients = await loadPatients(reviews.map((r) => r.patientId).filter(Boolean))
    for (const r of reviews) {
      const refId = r._id.toHexString()
      if (!(await claim(owner._id, "owner_review", refId))) continue
      const doctor = (clinic.doctors ?? []).find((d) => d._id?.equals?.(r.doctorId))
      const service = (clinic.services ?? []).find((s) => s._id?.equals?.(r.serviceId))
      const n = Math.max(0, Math.min(5, Number(r.stars) || 0))
      const stars = `${"⭐".repeat(n)}${"☆".repeat(5 - n)}` || "☆☆☆☆☆"
      const who = doctor?.fullName || service?.title || clinic.clinicDisplayName || t.clinicWord
      const patient = patientName(patients.get(String(r.patientId)), t.unknownPatient)
      const lines = [
        `⭐ <b>${esc(t.reviewTitle)}</b>`,
        "",
        `🏥 ${esc(who)}`,
        stars,
        `👤 ${esc(patient)}`,
      ]
      if (service?.title && doctor?.fullName) lines.push(`🩺 ${esc(service.title)}`)
      lines.push(`💬 ${esc(r.text ? String(r.text) : t.noComment)}`)
      try {
        await bot.telegram.sendMessage(owner.telegramChatId, lines.join("\n"), {
          parse_mode: "HTML",
          reply_markup: markup([linkRow(t.openDash, "/dashboard")]),
        })
      } catch (err) {
        console.error("[notify] owner review send failed", err)
        await release(owner._id, "owner_review", refId)
      }
    }
  }
}
