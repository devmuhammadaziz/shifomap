import { env } from "./env.js"

export type UpsertPatientBody = {
  phone: string
  tgChatId: number
  telegramUsername?: string | null
  fullName?: string
  gender?: "male" | "female"
  age?: number | null
  language?: "uz" | "ru" | "en"
}

export async function upsertPatientFromBot(body: UpsertPatientBody): Promise<{
  patientId: string
  needsProfile: boolean
}> {
  const res = await fetch(`${env.API_URL}/v1/patients/auth/telegram-bot`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Bot-Secret": env.TELEGRAM_BOT_INTERNAL_SECRET,
    },
    body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean
    data?: { patientId: string; needsProfile: boolean }
    error?: string
  }
  if (!res.ok || !json.success || !json.data) {
    throw new Error(json.error || `Patient upsert failed (${res.status})`)
  }
  return json.data
}

/** Sync bot profile edits onto the shared patient record (webapp reads this). */
export async function updatePatientProfileFromBot(body: {
  tgChatId: number
  fullName?: string
  gender?: "male" | "female"
  age?: number | null
  language?: "uz" | "ru" | "en"
}): Promise<void> {
  const res = await fetch(`${env.API_URL}/v1/patients/auth/telegram-bot/profile`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "X-Bot-Secret": env.TELEGRAM_BOT_INTERNAL_SECRET,
    },
    body: JSON.stringify(body),
  })
  const json = (await res.json().catch(() => ({}))) as {
    success?: boolean
    error?: string
  }
  if (!res.ok || !json.success) {
    throw new Error(json.error || `Patient profile sync failed (${res.status})`)
  }
}

/** One-time Mini App login code (works even when Telegram initData is empty). */
export async function createWebappLoginCode(tgChatId: number): Promise<string | null> {
  try {
    const res = await fetch(`${env.API_URL}/v1/patients/auth/telegram-login-code/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Bot-Secret": env.TELEGRAM_BOT_INTERNAL_SECRET,
      },
      body: JSON.stringify({ tgChatId }),
    })
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean
      data?: { code: string }
      error?: string
    }
    if (!res.ok || !json.success || !json.data?.code) return null
    return json.data.code
  } catch {
    return null
  }
}
