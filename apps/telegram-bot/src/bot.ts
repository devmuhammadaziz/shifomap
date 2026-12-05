import { Telegraf, Markup } from "telegraf"
import { message } from "telegraf/filters"
import { env } from "./env.js"
import { connectMongo, getDb, TELEGRAM_USERS_COLLECTION } from "./db/mongo.js"
import {
  findUserByTgChatId,
  findUserByPhoneNumber,
  upsertUser,
  appendMessage,
  updateUserName,
  setUserLang,
  setRegistrationState,
  clearRegistrationState,
  canUseAi,
  consumeAiUsage,
  addReferralBonus,
} from "./db/telegram-users.repo.js"
import { getLang, t, type Lang } from "./i18n.js"
import { generateHealthReply } from "./ai/openai.js"
import {
  upsertPatientFromBot,
  updatePatientProfileFromBot,
  createWebappLoginCode,
} from "./patient-api.js"
import { recordPillAction, startPillReminderScheduler } from "./pill-reminders.js"

const bot = new Telegraf(env.TELEGRAM_BOT_TOKEN)
const GROUP_CHAT_ID = env.TELEGRAM_GROUP_CHAT_ID

// Only handle private chats (DMs).
bot.use((ctx, next) => {
  if (ctx.chat?.type !== "private") return
  return next()
})

// In-memory: language and pending referral (not saved to DB)
const userLang = new Map<number, Lang>()
const pendingReferral = new Map<number, number>() // chatId -> referrerChatId
const waitingForSupportMessage = new Set<number>()
const waitingForAiPrompt = new Set<number>()
const waitingForNewName = new Set<number>()
const waitingForLanguageChange = new Set<number>()
const waitingForProfileName = new Set<number>()
const waitingForProfileAge = new Set<number>()
const waitingForProfileGender = new Set<number>()
const pendingPhone = new Map<number, string>()
const pendingProfile = new Map<
  number,
  { fullName?: string; age?: number; gender?: "male" | "female" }
>()

function formatDate(d: Date): string {
  const day = d.getDate().toString().padStart(2, "0")
  const month = (d.getMonth() + 1).toString().padStart(2, "0")
  const year = d.getFullYear()
  const hour = d.getHours().toString().padStart(2, "0")
  const min = d.getMinutes().toString().padStart(2, "0")
  return `${day}.${month}.${year} ${hour}.${min}`
}

function lang(ctx: { chat: { id: number } }): Lang {
  return userLang.get(ctx.chat.id) ?? "uz"
}

function webAppUrlOk(url: string): boolean {
  return /^https:\/\//i.test(url)
}

/** HTTPS Mini App URL with one-time login code (initData often empty on tunnels). */
async function webAppLaunchUrl(tgChatId: number): Promise<string | null> {
  if (!env.WEBAPP_URL || !webAppUrlOk(env.WEBAPP_URL)) return null
  const code = await createWebappLoginCode(tgChatId)
  const u = new URL(env.WEBAPP_URL)
  if (code) u.searchParams.set("tg_login", code)
  return u.toString()
}

async function mainMenuKeyboard(l: Lang, tgChatId: number) {
  const msg = getLang(l)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[][] = []
  const launchUrl = await webAppLaunchUrl(tgChatId)
  if (launchUrl) {
    rows.push([Markup.button.webApp(msg.openWebApp, launchUrl)])
  } else {
    rows.push([Markup.button.text(msg.openWebApp)])
  }
  rows.push(
    [Markup.button.text(msg.myDoctor)],
    [Markup.button.text(msg.support), Markup.button.text(msg.aboutUs)],
    [Markup.button.text(msg.settings)]
  )
  return Markup.keyboard(rows).resize()
}

async function setUserMenuButton(tgChatId: number) {
  const launchUrl = await webAppLaunchUrl(tgChatId)
  if (!launchUrl) return
  try {
    await bot.telegram.setChatMenuButton({
      chatId: tgChatId,
      menuButton: {
        type: "web_app",
        text: "📱 Ilova",
        web_app: { url: launchUrl },
      },
    })
  } catch (e) {
    console.warn("[telegram-bot] setChatMenuButton", e)
  }
}

async function replyMenu(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: any,
  text: string
) {
  const launchUrl = await webAppLaunchUrl(ctx.chat.id)
  await ctx.reply(text, await mainMenuKeyboard(lang(ctx), ctx.chat.id))
  if (launchUrl) {
    const msg = getLang(lang(ctx))
    await ctx.reply(msg.openWebApp, Markup.inlineKeyboard([
      [Markup.button.webApp(msg.openWebApp, launchUrl)],
    ]))
    await setUserMenuButton(ctx.chat.id)
  }
}

async function rememberLang(chatId: number, l: Lang) {
  userLang.set(chatId, l)
  await setUserLang(chatId, l).catch(() => null)
  // Keep webapp patient.preferences.language in sync when account is linked
  void updatePatientProfileFromBot({ tgChatId: chatId, language: l }).catch(() => null)
}

async function restoreLang(chatId: number): Promise<Lang | null> {
  if (userLang.has(chatId)) return userLang.get(chatId)!
  const user = await findUserByTgChatId(chatId)
  if (user?.lang === "uz" || user?.lang === "ru") {
    userLang.set(chatId, user.lang)
    return user.lang
  }
  return null
}

async function restoreRegistration(chatId: number) {
  const user = await findUserByTgChatId(chatId)
  if (!user?.regStep) return
  if (user.pendingPhone) pendingPhone.set(chatId, user.pendingPhone)
  if (user.regDraft) pendingProfile.set(chatId, { ...user.regDraft })
  waitingForProfileName.delete(chatId)
  waitingForProfileAge.delete(chatId)
  waitingForProfileGender.delete(chatId)
  if (user.regStep === "name") waitingForProfileName.add(chatId)
  if (user.regStep === "age") waitingForProfileAge.add(chatId)
  if (user.regStep === "gender") waitingForProfileGender.add(chatId)
}

function genderKeyboard(l: Lang) {
  const msg = getLang(l)
  return Markup.keyboard([[Markup.button.text(msg.genderMale), Markup.button.text(msg.genderFemale)]]).resize()
}

async function finishRegistration(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ctx: any,
  phone: string,
  profile?: { fullName?: string; age?: number | null; gender?: "male" | "female" }
) {
  const l = lang(ctx)
  const msg = getLang(l)
  try {
    await upsertPatientFromBot({
      phone,
      tgChatId: ctx.chat.id,
      telegramUsername: ctx.from?.username ?? null,
      fullName: profile?.fullName,
      age: profile?.age ?? null,
      gender: profile?.gender,
      language: l,
    })
    await clearRegistrationState(ctx.chat.id)
    pendingPhone.delete(ctx.chat.id)
    pendingProfile.delete(ctx.chat.id)
    waitingForProfileName.delete(ctx.chat.id)
    waitingForProfileAge.delete(ctx.chat.id)
    waitingForProfileGender.delete(ctx.chat.id)
    await replyMenu(ctx, profile?.fullName ? `${msg.profileSaved}\n\n${msg.thanks}` : msg.thanks)
  } catch (err) {
    console.error("[telegram-bot] patient upsert", err)
    // Drop mid-signup flags so the next message never re-asks language/gender
    await clearRegistrationState(ctx.chat.id).catch(() => null)
    pendingPhone.delete(ctx.chat.id)
    pendingProfile.delete(ctx.chat.id)
    waitingForProfileName.delete(ctx.chat.id)
    waitingForProfileAge.delete(ctx.chat.id)
    waitingForProfileGender.delete(ctx.chat.id)
    // Still open the menu — user can retry WebApp / support
    await replyMenu(ctx, `${msg.registerError}\n\n${msg.thanks}`)
  }
}

function settingsMenuKeyboard(l: Lang) {
  const msg = getLang(l)
  return Markup.keyboard([
    [Markup.button.text(msg.back)],
    [Markup.button.text(msg.changeName), Markup.button.text(msg.changeLanguage)],
    [Markup.button.text(msg.myAiUsage)],
  ]).resize()
}

function isMyDoctorButton(text: string): boolean {
  return text === t.uz.myDoctor || text === t.ru.myDoctor
}
function isSupportButton(text: string): boolean {
  return text === t.uz.support || text === t.ru.support
}
function isAboutUsButton(text: string): boolean {
  return text === t.uz.aboutUs || text === t.ru.aboutUs
}
function isSettingsButton(text: string): boolean {
  return text === t.uz.settings || text === t.ru.settings
}
function isBackButton(text: string): boolean {
  return text === t.uz.back || text === t.ru.back
}
function isChangeNameButton(text: string): boolean {
  return text === t.uz.changeName || text === t.ru.changeName
}
function isChangeLanguageButton(text: string): boolean {
  return text === t.uz.changeLanguage || text === t.ru.changeLanguage
}
function isMyAiUsageButton(text: string): boolean {
  return text === t.uz.myAiUsage || text === t.ru.myAiUsage
}
function isOpenWebAppButton(text: string): boolean {
  return text === t.uz.openWebApp || text === t.ru.openWebApp
}
function isGenderMale(text: string): boolean {
  return text === t.uz.genderMale || text === t.ru.genderMale
}
function isGenderFemale(text: string): boolean {
  return text === t.uz.genderFemale || text === t.ru.genderFemale
}

// /start – language selection or referral payload
bot.start(async (ctx) => {
  const payload = ctx.startPayload?.trim() || ""
  const referrerMatch = payload.startsWith("ref_") ? payload.slice(4) : ""
  const referrerId = referrerMatch ? parseInt(referrerMatch, 10) : NaN
  if (payload.startsWith("ref_") && !Number.isNaN(referrerId) && referrerId !== ctx.chat.id) {
    pendingReferral.set(ctx.chat.id, referrerId)
  }

  const name = ctx.from?.first_name ?? "there"
  const existingLang = await restoreLang(ctx.chat.id)
  await restoreRegistration(ctx.chat.id)

  // Already mid signup — continue that step, do not ask language again
  if (waitingForProfileName.has(ctx.chat.id)) {
    const msg = getLang(existingLang ?? "uz")
    await ctx.reply(msg.askName, Markup.removeKeyboard())
    return
  }
  if (waitingForProfileAge.has(ctx.chat.id)) {
    const msg = getLang(existingLang ?? "uz")
    await ctx.reply(msg.askAge, Markup.removeKeyboard())
    return
  }
  if (waitingForProfileGender.has(ctx.chat.id)) {
    const msg = getLang(existingLang ?? "uz")
    await ctx.reply(msg.askGender, genderKeyboard(existingLang ?? "uz"))
    return
  }

  if (existingLang) {
    const msg = getLang(existingLang)
    const user = await findUserByTgChatId(ctx.chat.id)
    if (user?.phoneNumber) {
      await replyMenu(ctx, `${msg.hi}, ${name}! 👋\n\n${msg.thanks}`)
      return
    }
    await ctx.reply(
      `${msg.hi}, ${name}! 👋\n\n${msg.sharePhonePrompt}`,
      Markup.keyboard([Markup.button.contactRequest(msg.sharePhone)]).resize()
    )
    return
  }

  const msg = getLang("uz")
  await ctx.reply(
    `${msg.hi}, ${name}! 👋\n\n${msg.chooseLang}`,
    Markup.keyboard([
      [Markup.button.text(msg.langUz), Markup.button.text(msg.langRu)],
    ]).resize()
  )
})

// /ai – open AI (personal doctor) flow
bot.command("ai", async (ctx) => {
  const chatId = ctx.chat.id
  if (!userLang.has(chatId)) {
    await ctx.reply(
      "Tilni tanlang / Выберите язык:",
      Markup.keyboard([
        [Markup.button.text(t.uz.langUz), Markup.button.text(t.uz.langRu)],
      ]).resize()
    )
    return
  }
  const l = lang(ctx)
  const msg = getLang(l)
  const user = await findUserByTgChatId(chatId)
  if (!user) {
    await ctx.reply(msg.pleaseStartAndShareFirst)
    return
  }
  if (!canUseAi(user)) {
    const botUsername = (await ctx.telegram.getMe()).username
    await ctx.reply(
      `${msg.aiLimitReached}\n\n${msg.yourReferralLink}\nhttps://t.me/${botUsername}?start=ref_${chatId}`
    )
    return
  }
  waitingForAiPrompt.add(chatId)
  await ctx.reply(msg.personalDoctorIntro, Markup.removeKeyboard())
})

// /settings – open settings menu
bot.command("settings", async (ctx) => {
  const chatId = ctx.chat.id
  if (!userLang.has(chatId)) {
    await ctx.reply(
      "Tilni tanlang / Выберите язык:",
      Markup.keyboard([
        [Markup.button.text(t.uz.langUz), Markup.button.text(t.uz.langRu)],
      ]).resize()
    )
    return
  }
  const l = lang(ctx)
  const msg = getLang(l)
  await ctx.reply(msg.chooseAction, settingsMenuKeyboard(l))
})

// /about – show about us
bot.command("about", async (ctx) => {
  const chatId = ctx.chat.id
  if (!userLang.has(chatId)) {
    await ctx.reply(
      "Tilni tanlang / Выберите язык:",
      Markup.keyboard([
        [Markup.button.text(t.uz.langUz), Markup.button.text(t.uz.langRu)],
      ]).resize()
    )
    return
  }
  const l = lang(ctx)
  const msg = getLang(l)
  await ctx.reply(`${msg.aboutUsPost}\n\n`)
})

// Language selection (start flow or change-language-from-settings)
bot.hears([t.uz.langUz, t.uz.langRu], async (ctx) => {
  const text = ctx.message.text
  const newLang: Lang = text === t.uz.langRu ? "ru" : "uz"
  await rememberLang(ctx.chat.id, newLang)
  const msg = getLang(newLang)
  if (waitingForLanguageChange.has(ctx.chat.id)) {
    waitingForLanguageChange.delete(ctx.chat.id)
    await replyMenu(ctx, msg.thanks)
    return
  }
  // Already collecting profile — do not bounce back to phone share
  await restoreRegistration(ctx.chat.id)
  if (waitingForProfileName.has(ctx.chat.id)) {
    await ctx.reply(msg.askName, Markup.removeKeyboard())
    return
  }
  if (waitingForProfileAge.has(ctx.chat.id)) {
    await ctx.reply(msg.askAge, Markup.removeKeyboard())
    return
  }
  if (waitingForProfileGender.has(ctx.chat.id)) {
    await ctx.reply(msg.askGender, genderKeyboard(newLang))
    return
  }
  const existing = await findUserByTgChatId(ctx.chat.id)
  if (existing?.phoneNumber) {
    await replyMenu(ctx, msg.thanks)
    return
  }
  await ctx.reply(msg.sharePhonePrompt, Markup.keyboard([Markup.button.contactRequest(msg.sharePhone)]).resize())
})

bot.on(message("contact"), async (ctx) => {
  await restoreLang(ctx.chat.id)
  const contact = ctx.message.contact
  const userId = contact?.user_id ?? ctx.from?.id
  if (userId !== ctx.from?.id) {
    const msg = getLang(lang(ctx))
    await ctx.reply(msg.shareOwnPhone)
    return
  }
  const phone = contact?.phone_number
    ? (contact.phone_number.startsWith("+") ? contact.phone_number : `+${contact.phone_number}`)
    : ""
  const name = ctx.from?.first_name ?? ctx.from?.username ?? "User"
  const msg = getLang(lang(ctx))
  const referrerChatId = pendingReferral.get(ctx.chat.id)

  const userByTg = await findUserByTgChatId(ctx.chat.id)
  const userByPhone = await findUserByPhoneNumber(phone)
  const isTrulyNew = !userByTg && !userByPhone

  await upsertUser({
    name,
    tgChatId: ctx.chat.id,
    phoneNumber: phone,
    referredBy: referrerChatId,
  })

  if (referrerChatId != null) {
    if (isTrulyNew) {
      pendingReferral.delete(ctx.chat.id)
      await addReferralBonus(referrerChatId)
      try {
        const refMsg = getLang(userLang.get(referrerChatId) ?? "uz")
        await ctx.telegram.sendMessage(referrerChatId, refMsg.bonusAdded)
      } catch (_) {}
    } else {
      pendingReferral.delete(ctx.chat.id)
      await ctx.reply(msg.referralNotAllowed)
    }
  }

  // Link/create Patient in api-main. New users complete name → age → gender first.
  pendingPhone.set(ctx.chat.id, phone)
  try {
    const linked = await upsertPatientFromBot({
      phone,
      tgChatId: ctx.chat.id,
      telegramUsername: ctx.from?.username ?? null,
      language: lang(ctx),
    })
    if (linked.needsProfile) {
      waitingForProfileName.add(ctx.chat.id)
      pendingProfile.set(ctx.chat.id, {})
      await setRegistrationState(ctx.chat.id, {
        regStep: "name",
        regDraft: {},
        pendingPhone: phone,
      })
      await ctx.reply(msg.askName, Markup.removeKeyboard())
      return
    }
    pendingPhone.delete(ctx.chat.id)
    await clearRegistrationState(ctx.chat.id)
    await replyMenu(ctx, msg.thanks)
  } catch (err) {
    console.error("[telegram-bot] patient upsert on contact", err)
    // Still collect profile locally then retry
    waitingForProfileName.add(ctx.chat.id)
    pendingProfile.set(ctx.chat.id, {})
    await setRegistrationState(ctx.chat.id, {
      regStep: "name",
      regDraft: {},
      pendingPhone: phone,
    })
    await ctx.reply(msg.askName, Markup.removeKeyboard())
  }
})

bot.on(message("text"), async (ctx) => {
  const text = ctx.message.text
  const chatId = ctx.chat.id

  // Restore after bot restart so we never re-ask language mid-signup
  await restoreLang(chatId)
  await restoreRegistration(chatId)

  const inProfile =
    waitingForProfileName.has(chatId) ||
    waitingForProfileAge.has(chatId) ||
    waitingForProfileGender.has(chatId)

  if (!userLang.has(chatId) && !inProfile) {
    await ctx.reply(
      "Tilni tanlang / Выберите язык:",
      Markup.keyboard([
        [Markup.button.text(t.uz.langUz), Markup.button.text(t.uz.langRu)],
      ]).resize()
    )
    return
  }
  if (!userLang.has(chatId) && inProfile) {
    userLang.set(chatId, "uz")
  }

  const l = lang(ctx)
  const msg = getLang(l)

  // Profile completion after phone share (name → age → gender)
  if (waitingForProfileName.has(chatId)) {
    const nameValue = text.trim()
    if (nameValue.length < 2) {
      await ctx.reply(msg.askName)
      return
    }
    waitingForProfileName.delete(chatId)
    const draft = pendingProfile.get(chatId) || {}
    draft.fullName = nameValue
    pendingProfile.set(chatId, draft)
    waitingForProfileAge.add(chatId)
    await setRegistrationState(chatId, {
      regStep: "age",
      regDraft: draft,
      pendingPhone: pendingPhone.get(chatId) ?? null,
    })
    await ctx.reply(msg.askAge, Markup.removeKeyboard())
    return
  }
  if (waitingForProfileAge.has(chatId)) {
    const age = Number(text.trim())
    if (!Number.isFinite(age) || age < 1 || age > 120) {
      await ctx.reply(msg.invalidAge)
      return
    }
    waitingForProfileAge.delete(chatId)
    const draft = pendingProfile.get(chatId) || {}
    draft.age = age
    pendingProfile.set(chatId, draft)
    waitingForProfileGender.add(chatId)
    await setRegistrationState(chatId, {
      regStep: "gender",
      regDraft: draft,
      pendingPhone: pendingPhone.get(chatId) ?? null,
    })
    await ctx.reply(msg.askGender, genderKeyboard(l))
    return
  }
  if (waitingForProfileGender.has(chatId)) {
    if (!isGenderMale(text) && !isGenderFemale(text)) {
      await ctx.reply(msg.askGender, genderKeyboard(l))
      return
    }
    waitingForProfileGender.delete(chatId)
    const draft = pendingProfile.get(chatId) || {}
    draft.gender = isGenderFemale(text) ? "female" : "male"
    pendingProfile.set(chatId, draft)
    const phone = pendingPhone.get(chatId)
    if (!phone) {
      await ctx.reply(msg.pleaseStartAndShareFirst)
      return
    }
    await finishRegistration(ctx, phone, draft)
    return
  }

  // 1. Priority: Main menu / Settings buttons
  // If user clicks a button, we reset any "waiting for text" state.
  if (
    isSettingsButton(text) ||
    isBackButton(text) ||
    isSupportButton(text) ||
    isAboutUsButton(text) ||
    isMyDoctorButton(text) ||
    isChangeNameButton(text) ||
    isChangeLanguageButton(text) ||
    isMyAiUsageButton(text) ||
    isOpenWebAppButton(text)
  ) {
    // Clear all potential "waiting" states when a button was pressed
    waitingForSupportMessage.delete(chatId)
    waitingForAiPrompt.delete(chatId)
    waitingForNewName.delete(chatId)
    waitingForLanguageChange.delete(chatId)

    if (isOpenWebAppButton(text)) {
      const launchUrl = await webAppLaunchUrl(chatId)
      if (launchUrl) {
        // Inline WebApp button opens Mini App; URL carries one-time ?tg_login=
        await ctx.reply(msg.openWebApp, Markup.inlineKeyboard([
          [Markup.button.webApp(msg.openWebApp, launchUrl)],
        ]))
      } else if (env.WEBAPP_URL) {
        await replyMenu(ctx, `${msg.webappNeedsHttps}\n\n${env.WEBAPP_URL}`)
      } else {
        await replyMenu(ctx, msg.webappNotConfigured)
      }
      return
    }
    if (isSettingsButton(text)) {
      await ctx.reply(msg.chooseAction, settingsMenuKeyboard(l))
      return
    }
    if (isBackButton(text)) {
      await replyMenu(ctx, msg.backToMenu)
      return
    }
    if (isChangeNameButton(text)) {
      const user = await findUserByTgChatId(chatId)
      if (!user) {
        await ctx.reply(msg.pleaseStartAndShareFirst)
        return
      }
      waitingForNewName.add(chatId)
      await ctx.reply(msg.enterNewName, Markup.removeKeyboard())
      return
    }
    if (isChangeLanguageButton(text)) {
      waitingForLanguageChange.add(chatId)
      await ctx.reply(msg.chooseLang, Markup.keyboard([
        [Markup.button.text(msg.langUz), Markup.button.text(msg.langRu)],
      ]).resize())
      return
    }
    if (isMyAiUsageButton(text)) {
      const user = await findUserByTgChatId(chatId)
      if (!user) {
        await ctx.reply(msg.pleaseStartAndShareFirst)
        return
      }
      const today = new Date()
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`
      const usedToday = user.aiUsedTodayDate === todayStr ? (user.aiUsedToday ?? 0) : 0
      const total = user.aiQuestionsTotal ?? 0
      const bonus = user.aiBonusBank ?? 0
      const statsText = msg.aiUsageStats(total, usedToday, bonus)
      await ctx.reply(statsText, settingsMenuKeyboard(l))
      return
    }
    if (isSupportButton(text)) {
      const user = await findUserByTgChatId(chatId)
      if (!user) {
        await ctx.reply(msg.pleaseStartAndShareFirst)
        return
      }
      waitingForSupportMessage.add(chatId)
      await ctx.reply(msg.typeSupportMessage, Markup.removeKeyboard())
      return
    }
    if (isAboutUsButton(text)) {
      await ctx.reply(`${msg.aboutUsPost}\n\n`)
      return
    }
    if (isMyDoctorButton(text)) {
      const user = await findUserByTgChatId(chatId)
      if (!user) {
        await ctx.reply(msg.pleaseStartAndShareFirst)
        return
      }
      if (!canUseAi(user)) {
        const botUsername = (await ctx.telegram.getMe()).username
        await ctx.reply(
          `${msg.aiLimitReached}\n\n${msg.yourReferralLink}\nhttps://t.me/${botUsername}?start=ref_${chatId}`
        )
        return
      }
      waitingForAiPrompt.add(chatId)
      await ctx.reply(msg.personalDoctorIntro, Markup.removeKeyboard())
      return
    }
  }

  // 2. Secondary: If not a button, check "Waiting for Input" states
  if (waitingForNewName.has(chatId)) {
    waitingForNewName.delete(chatId)
    const user = await findUserByTgChatId(chatId)
    if (!user) {
      await ctx.reply(msg.pleaseStartAndShareFirst)
      return
    }
    const newName = text.trim() || user.name
    // Single source of truth: patients.fullName (also mirrors telegram_users.name)
    try {
      await updatePatientProfileFromBot({ tgChatId: chatId, fullName: newName })
    } catch (err) {
      console.error("[telegram-bot] profile sync", err)
      // Still update local bot cache so chat UX works offline from API
      await updateUserName(chatId, newName)
    }
    await replyMenu(ctx, msg.nameUpdated)
    return
  }

  if (waitingForSupportMessage.has(chatId)) {
    waitingForSupportMessage.delete(chatId)
    const user = await findUserByTgChatId(chatId)
    if (!user) {
      await ctx.reply(msg.pleaseStartAndShareFirst)
      return
    }
    await appendMessage(chatId, text)
    const now = new Date()
    const accountValue = ctx.from?.username
      ? `@${ctx.from.username}`
      : ctx.from?.id
        ? `tg://user?id=${ctx.from.id}`
        : "—"
    const groupMessage = [
      "👤 user",
      `ismi: ${user.name}`,
      `phone: ${user.phoneNumber}`,
      `account: ${accountValue}`,
      `message: ${text}`,
      "",
      formatDate(now),
    ].join("\n")
    await ctx.telegram.sendMessage(GROUP_CHAT_ID, groupMessage)
    await replyMenu(ctx, msg.sentToSupport)
    return
  }

  if (waitingForAiPrompt.has(chatId)) {
    waitingForAiPrompt.delete(chatId)
    const user = await findUserByTgChatId(chatId)
    if (!user) {
      await ctx.reply(msg.pleaseStartAndShareFirst)
      return
    }
    if (!canUseAi(user)) {
      const botUsername = (await ctx.telegram.getMe()).username
      await ctx.reply(
        `${msg.aiLimitReached}\n\n${msg.yourReferralLink}\nhttps://t.me/${botUsername}?start=ref_${chatId}`
      )
      return
    }
    await ctx.sendChatAction("typing")
    const preparingMsg = await ctx.reply(msg.meaningPreparing)
    try {
      const aiText = await generateHealthReply(text, l)
      await consumeAiUsage(chatId)
      await ctx.telegram.editMessageText(
        ctx.chat.id,
        preparingMsg.message_id,
        undefined,
        aiText.slice(0, 4096)
      )
      await replyMenu(ctx, msg.askNewPressButton)
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      console.error("[Shaxsiy doktor AI error]", errMsg)
      await ctx.telegram.editMessageText(
        ctx.chat.id,
        preparingMsg.message_id,
        undefined,
        msg.aiError
      ).catch(() => { })
      await replyMenu(ctx, msg.askNewPressButton)
    }
    return
  }

  // 3. Fallback: remind buttons
  const user = await findUserByTgChatId(chatId)
  if (user) {
    await replyMenu(ctx, msg.tapSupport)
  } else {
    await ctx.reply(msg.startAndSharePhone, Markup.keyboard([Markup.button.contactRequest(msg.sharePhone)]).resize())
  }
})

function getCommandsForLang(l: Lang) {
  const msg = getLang(l)
  return [
    { command: "start", description: msg.cmdStart },
    { command: "ai", description: msg.cmdAi },
    { command: "settings", description: msg.cmdSettings },
    { command: "about", description: msg.cmdAbout },
  ]
}

bot.on("callback_query", async (ctx) => {
  const data = ctx.callbackQuery && "data" in ctx.callbackQuery ? ctx.callbackQuery.data : ""
  const chatId = ctx.chat?.id
  if (!data || !chatId) {
    await ctx.answerCbQuery().catch(() => null)
    return
  }

  if (data.startsWith("pt:") || data.startsWith("ps:")) {
    const parts = data.split(":")
    // pt|ps : reminderId : YYYY-MM-DD : HH : MM
    if (parts.length !== 5) {
      await ctx.answerCbQuery().catch(() => null)
      return
    }
    const action = parts[0] === "pt" ? "taken" : "skipped"
    const reminderId = parts[1]!
    const date = parts[2]!
    const time = `${parts[3]}:${parts[4]}`
    const l = (await restoreLang(chatId)) || "uz"
    const result = await recordPillAction({ reminderId, date, time, action, chatId })

    const okMsg =
      action === "taken"
        ? l === "ru"
          ? "Приём отмечен ✅"
          : "Qabul belgilandi ✅"
        : l === "ru"
          ? "Пропуск отмечен"
          : "Oʻtkazib yuborildi"
    const failMsg =
      l === "ru" ? "Не удалось сохранить" : "Saqlab boʻlmadi"

    if (result !== "ok") {
      await ctx.answerCbQuery(failMsg).catch(() => null)
      return
    }

    await ctx.answerCbQuery(okMsg).catch(() => null)
    const doneLine =
      action === "taken"
        ? l === "ru"
          ? "\n\n✅ <b>Принято</b> — спасибо!"
          : "\n\n✅ <b>Ichdingiz</b> — rahmat!"
        : l === "ru"
          ? "\n\n⏭ <b>Пропущено</b>"
          : "\n\n⏭ <b>Oʻtkazib yuborildi</b>"

    if (ctx.callbackQuery.message && "text" in ctx.callbackQuery.message) {
      const prev = ctx.callbackQuery.message.text || ""
      try {
        await ctx.editMessageText(`${prev}${doneLine}`, {
          parse_mode: "HTML",
          reply_markup: { inline_keyboard: [] },
        })
      } catch {
        /* already edited */
      }
    }
    return
  }

  await ctx.answerCbQuery().catch(() => null)
})

export async function runBot(): Promise<void> {
  await connectMongo()
  const db = getDb()
  try {
    await db.collection(TELEGRAM_USERS_COLLECTION).createIndex({ tgChatId: 1 }, { unique: true })
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    if (!msg.includes("already exists") && !msg.includes("duplicate")) throw e
  }
  const commandsUz = getCommandsForLang("uz")
  const commandsRu = getCommandsForLang("ru")
  await bot.telegram.setMyCommands(commandsUz)
  await bot.telegram.setMyCommands(commandsUz, { language_code: "uz" })
  await bot.telegram.setMyCommands(commandsRu, { language_code: "ru" })
  // Default menu (per-chat URL with login code is set on /start)
  if (env.WEBAPP_URL && webAppUrlOk(env.WEBAPP_URL)) {
    try {
      await bot.telegram.setChatMenuButton({
        menuButton: {
          type: "web_app",
          text: "📱 Ilova",
          web_app: { url: env.WEBAPP_URL },
        },
      })
    } catch (e) {
      console.warn("[telegram-bot] setChatMenuButton failed", e)
    }
  }
  // Ensure no stale webhook fights polling
  await bot.telegram.deleteWebhook({ drop_pending_updates: true }).catch(() => null)
  startPillReminderScheduler(bot)
  await bot.launch({ dropPendingUpdates: true })
  console.log("Telegram bot is running")
}

process.once("SIGINT", () => bot.stop("SIGINT"))
process.once("SIGTERM", () => bot.stop("SIGTERM"))
