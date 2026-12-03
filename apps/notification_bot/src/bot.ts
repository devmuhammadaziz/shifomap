import { Telegraf } from "telegraf"
import { cabinetUrl, env } from "./env.js"
import { copy } from "./i18n.js"
import {
  SUPPORT_URL,
  applyBookingAction,
  findActorByChat,
  linkByCode,
  linkOwnerByCode,
  type LinkResult,
} from "./actions.js"
import { pollOnce } from "./poll.js"

function escHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export function createBot() {
  const bot = new Telegraf(env.TELEGRAM_BOT_TOKEN)

  bot.start(async (ctx) => {
    const code = (ctx.startPayload || "").trim()
    if (!code) {
      await ctx.reply(copy.uz.needCode)
      return
    }
    const username = ctx.from?.username ?? null
    const linked: LinkResult | null =
      (await linkByCode(code, ctx.chat.id, username)) ||
      (await linkOwnerByCode(code, ctx.chat.id, username))
    if (!linked) {
      await ctx.reply(copy.uz.badCode)
      return
    }
    const t = copy[linked.lang]
    if (linked.status === "taken") {
      await ctx.reply(t.alreadyConnected, {
        reply_markup: {
          inline_keyboard: [[{ text: t.contactBtn, url: SUPPORT_URL }]],
        },
      })
      return
    }
    const name = escHtml(linked.fullName || ctx.from?.first_name || "")
    const hello = linked.role === "owner" ? t.ownerLinked(name) : t.linked(name)
    await ctx.reply(hello, { parse_mode: "HTML" })
  })

  bot.on("callback_query", async (ctx) => {
    const data = ctx.callbackQuery && "data" in ctx.callbackQuery ? ctx.callbackQuery.data : ""
    const chatId = ctx.chat?.id
    if (!data || !chatId) return
    const [kind, id] = data.split(":")
    if ((kind !== "ok" && kind !== "no") || !id) {
      await ctx.answerCbQuery()
      return
    }
    const who = await findActorByChat(chatId)
    const t = copy[who?.lang === "ru" ? "ru" : "uz"]
    const result = await applyBookingAction(chatId, id, kind === "ok" ? "confirm" : "cancel")
    const msg =
      result === "ok"
        ? kind === "ok"
          ? t.confirmed
          : t.cancelled
        : result === "already"
          ? t.already
          : result === "not_yours"
            ? t.notYours
            : t.fail
    await ctx.answerCbQuery(msg)
    if (result === "ok" && ctx.callbackQuery.message && "text" in ctx.callbackQuery.message) {
      const done = kind === "ok" ? t.doneConfirmed : t.doneCancelled
      const path =
        who?.role === "owner" ? `/dashboard/bookings/${id}` : `/dashboard/my-appointments/${id}`
      const url = cabinetUrl(path)
      try {
        await ctx.editMessageText(`${ctx.callbackQuery.message.text}\n\n${done}`, {
          reply_markup: {
            inline_keyboard: url ? [[{ text: t.openBtn, url }]] : [],
          },
        })
      } catch {
        /* message already edited */
      }
    }
  })

  return bot
}

export function startPolling(bot: Telegraf) {
  let running = false
  const tick = () => {
    if (running) return
    running = true
    pollOnce(bot)
      .catch((err) => console.error("[notify] poll", err))
      .finally(() => {
        running = false
      })
  }
  tick()
  setInterval(tick, 5_000)
}
