import { ObjectId, type Db } from "mongodb"
import type { Telegraf } from "telegraf"
import { getDb } from "./db/mongo.js"

const CUSTOM_REMINDERS = "custom_reminders"
const PATIENTS = "patients"
const PILL_CHECK_EVENTS = "pill_check_events"
const PILL_NOTIFY_LOG = "pill_notify_log"
/** How many minutes back a tick may still send a missed dose. */
const CATCH_UP_MINUTES = 5

type Lang = "uz" | "ru"

type ReminderDoc = {
  _id: ObjectId
  userId: ObjectId
  pillName: string
  time: string
  notes: string | null
  timesPerDay: number
  /** ISO 1=Mon … 7=Sun; missing = every day */
  daysOfWeek?: number[] | null
  mealTiming?: "before" | "during" | "after" | "any" | null
  isActive: boolean
  deletedAt: Date | null
}

type PatientDoc = {
  _id: ObjectId
  telegramChatId?: number | null
  preferences?: { language?: string; notificationsEnabled?: boolean }
  deletedAt?: Date | null
  status?: string
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

const WEEKDAY_SHORT: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
}

/** Current calendar date + HH:mm + ISO weekday in Asia/Tashkent. */
export function nowInTashkent(d = new Date()): { date: string; hhmm: string; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(d)
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "00"
  let hour = get("hour")
  if (hour === "24") hour = "00"
  const wdRaw = get("weekday")
  const weekday = WEEKDAY_SHORT[wdRaw] ?? 1
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hhmm: `${hour}:${get("minute")}`,
    weekday,
  }
}

function noteLine(notes: string | null, lang: Lang): string | null {
  if (!notes?.trim()) return null
  try {
    const parsed = JSON.parse(notes) as { label?: string }
    if (parsed?.label?.trim()) return parsed.label.trim()
  } catch {
    /* plain text */
  }
  return notes.trim()
}

function mealLine(meal: ReminderDoc["mealTiming"], lang: Lang): string | null {
  if (!meal || meal === "any") return null
  if (lang === "ru") {
    if (meal === "before") return "🍽 Перед едой"
    if (meal === "during") return "🍽 Во время еды"
    return "🍽 После еды"
  }
  if (meal === "before") return "🍽 Ovqatdan oldin"
  if (meal === "during") return "🍽 Ovqat vaqtida"
  return "🍽 Ovqatdan keyin"
}

function buildMessage(rem: ReminderDoc, lang: Lang): string {
  const subtitle = noteLine(rem.notes, lang)
  const meal = mealLine(rem.mealTiming, lang)
  if (lang === "ru") {
    return [
      "💊 <b>Время принять лекарство!</b>",
      "",
      `🧴 <b>${esc(rem.pillName)}</b>`,
      `🕐 ${esc(rem.time)}`,
      meal,
      subtitle ? `📝 ${esc(subtitle)}` : null,
      "",
      "Нажмите кнопку ниже после приёма.",
    ]
      .filter(Boolean)
      .join("\n")
  }
  return [
    "💊 <b>Dori ichish vaqti!</b>",
    "",
    `🧴 <b>${esc(rem.pillName)}</b>`,
    `🕐 ${esc(rem.time)}`,
    meal,
    subtitle ? `📝 ${esc(subtitle)}` : null,
    "",
    "Ichganingizdan keyin pastdagi tugmani bosing.",
  ]
    .filter(Boolean)
    .join("\n")
}

function actionLabels(lang: Lang) {
  return lang === "ru"
    ? { taken: "✅ Принял(а)", skip: "⏭ Пропустить" }
    : { taken: "✅ Ichdim", skip: "⏭ Oʻtkazib yuborish" }
}

async function ensureNotifyIndex(db: Db) {
  await db.collection(PILL_NOTIFY_LOG).createIndex(
    { reminderId: 1, date: 1, time: 1 },
    { unique: true, name: "pill_notify_unique" }
  )
}

async function claimSend(db: Db, reminderId: ObjectId, date: string, time: string) {
  try {
    await db.collection(PILL_NOTIFY_LOG).insertOne({
      reminderId,
      date,
      time,
      sentAt: new Date(),
    })
    return true
  } catch {
    return false
  }
}

async function releaseClaim(db: Db, reminderId: ObjectId, date: string, time: string) {
  await db.collection(PILL_NOTIFY_LOG).deleteOne({ reminderId, date, time })
}

export async function recordPillAction(input: {
  reminderId: string
  date: string
  time: string
  action: "taken" | "skipped"
  chatId: number
}): Promise<"ok" | "not_found" | "forbidden" | "bad"> {
  if (!ObjectId.isValid(input.reminderId)) return "bad"
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !/^\d{2}:\d{2}$/.test(input.time)) return "bad"

  const db = getDb()
  const reminderId = new ObjectId(input.reminderId)
  const rem = await db.collection<ReminderDoc>(CUSTOM_REMINDERS).findOne({
    _id: reminderId,
    deletedAt: null,
  })
  if (!rem) return "not_found"

  const patient = await db.collection<PatientDoc>(PATIENTS).findOne({
    _id: rem.userId,
    deletedAt: null,
  })
  if (!patient || patient.telegramChatId !== input.chatId) return "forbidden"

  const now = new Date()
  await db.collection(PILL_CHECK_EVENTS).findOneAndUpdate(
    {
      userId: rem.userId,
      reminderId,
      date: input.date,
      time: input.time,
    },
    {
      $set: { action: input.action, actedAt: now },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  )
  return "ok"
}

export async function sendDuePillReminders(bot: Telegraf) {
  const db = getDb()
  // Look back a few minutes so a restart or slow tick doesn't drop a dose.
  // claimSend() de-duplicates per reminder/date/time, so each dose is sent once.
  const now = Date.now()
  const slots = new Map<string, { date: string; weekday: number; at: number }>()
  for (let k = CATCH_UP_MINUTES - 1; k >= 0; k--) {
    const at = now - k * 60_000
    const t = nowInTashkent(new Date(at))
    // start of that minute
    slots.set(t.hhmm, { date: t.date, weekday: t.weekday, at: at - (at % 60_000) })
  }

  const due = await db
    .collection<ReminderDoc>(CUSTOM_REMINDERS)
    .find({
      time: { $in: [...slots.keys()] },
      isActive: true,
      deletedAt: null,
    })
    .toArray()

  if (!due.length) return

  for (const rem of due) {
    const slot = slots.get(rem.time)
    if (!slot) continue
    const { date, weekday, at } = slot
    const days =
      rem.daysOfWeek && rem.daysOfWeek.length > 0 ? rem.daysOfWeek : [1, 2, 3, 4, 5, 6, 7]
    if (!days.includes(weekday)) continue
    // A reminder created after this dose's minute ended waits for the next one.
    const created = (rem as ReminderDoc & { createdAt?: Date }).createdAt
    if (created instanceof Date && created.getTime() >= at + 60_000) continue

    if (!(await claimSend(db, rem._id, date, rem.time))) continue

    try {
      const patient = await db.collection<PatientDoc>(PATIENTS).findOne({
        _id: rem.userId,
        deletedAt: null,
        status: { $ne: "deleted" },
      })
      if (!patient || typeof patient.telegramChatId !== "number") {
        await releaseClaim(db, rem._id, date, rem.time)
        continue
      }
      const chatId = patient.telegramChatId
      if (patient.preferences?.notificationsEnabled === false) {
        // claimed so we don't spam retries; user opted out
        continue
      }

      const lang: Lang = patient.preferences?.language === "ru" ? "ru" : "uz"
      const labels = actionLabels(lang)
      const text = buildMessage(rem, lang)
      const id = rem._id.toHexString()

      await bot.telegram.sendMessage(chatId, text, {
        parse_mode: "HTML",
        reply_markup: {
          inline_keyboard: [
            [
              { text: labels.taken, callback_data: `pt:${id}:${date}:${rem.time}` },
              { text: labels.skip, callback_data: `ps:${id}:${date}:${rem.time}` },
            ],
          ],
        },
      })
    } catch (err) {
      console.error("[pill] send failed", rem._id.toHexString(), err)
      await releaseClaim(db, rem._id, date, rem.time)
    }
  }
}

let started = false

/** Poll every 20s; sends once per reminder at its HH:mm (Tashkent). */
export function startPillReminderScheduler(bot: Telegraf) {
  if (started) return
  started = true

  void ensureNotifyIndex(getDb()).catch((err) => console.error("[pill] index", err))

  const tick = async () => {
    try {
      await sendDuePillReminders(bot)
    } catch (err) {
      console.error("[pill] tick", err)
    }
  }

  void tick()
  setInterval(() => void tick(), 20_000)
  console.log("[pill] reminder scheduler started (Asia/Tashkent)")
}
