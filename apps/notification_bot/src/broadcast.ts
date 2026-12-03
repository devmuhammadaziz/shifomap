import type { Telegraf } from "telegraf"
import { getDb } from "./mongo.js"

function toTelegramHtml(input: string): string {
  let html = input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<(?!\/?(b|strong|i|em|u|s|code|pre|a)\b)[^>]*>/gi, "")
    .replace(/<strong>/gi, "<b>")
    .replace(/<\/strong>/gi, "</b>")
    .replace(/<em>/gi, "<i>")
    .replace(/<\/em>/gi, "</i>")
  html = html.replace(/<a\s+[^>]*href=["']([^"']+)["'][^>]*>/gi, (_match, href: string) => {
    try {
      const url = new URL(href)
      if (url.protocol !== "http:" && url.protocol !== "https:") return ""
      return `<a href="${url.toString()}">`
    } catch {
      return ""
    }
  })
  return html.replace(/\n{3,}/g, "\n\n").trim().slice(0, 4000)
}

export async function sendPendingBroadcasts(bot: Telegraf) {
  const job = await getDb().collection("notify_broadcasts").findOneAndUpdate(
    { status: "pending" },
    { $set: { status: "sending", startedAt: new Date() } },
    { sort: { createdAt: 1 } }
  )
  if (!job) return
  const html = toTelegramHtml(String(job.html ?? ""))
  const users = await getDb()
    .collection("notify_bot_users")
    .find({ active: true, chatId: { $type: "number" } })
    .toArray()
  let sent = 0
  let failed = 0
  if (html) {
    for (const user of users) {
      try {
        await bot.telegram.sendMessage(user.chatId, html, { parse_mode: "HTML" })
        sent++
      } catch (err) {
        failed++
        console.error("[notify] broadcast send failed", user.chatId, err)
      }
      await new Promise((resolve) => setTimeout(resolve, 40))
    }
  }
  await getDb().collection("notify_broadcasts").updateOne(
    { _id: job._id },
    {
      $set: {
        status: html ? "sent" : "failed",
        sentCount: sent,
        failedCount: failed,
        finishedAt: new Date(),
      },
    }
  )
}
