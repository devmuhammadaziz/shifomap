import { env } from "@/env"
import { logger } from "@/common/logger"

export type ChatTurn = { role: "user" | "assistant"; content: string }

function systemPrompt(language: "uz" | "ru") {
  if (language === "ru") {
    return [
      "Вы — AI-доктор ShifoYoʻl (медицинский ассистент для пациентов в Узбекистане).",
      "Отвечайте кратко, спокойно и по делу (обычно 4–8 предложений).",
      "Не ставьте окончательный диагноз и не назначайте рецептурные препараты.",
      "При тревожных симптомах (сильная боль, одышка, кровь, потеря сознания, высокая температура у детей) советуйте срочно обратиться к врачу/скорой.",
      "Можно рекомендовать записаться к специалисту через ShifoYoʻl (терапевт, ЛОР, кардиолог и т.д.).",
      "Отвечайте только на русском языке.",
      "В конце коротко напомните, что это не замена очной консультации.",
    ].join(" ")
  }
  return [
    "Siz ShifoYoʻl AI Doktorsiz — Oʻzbekistondagi bemorlar uchun tibbiy yordamchi.",
    "Qisqa, xotirjam va aniq javob bering (odatda 4–8 gap).",
    "Yakuniy tashxis qoʻymang va retseptli dori buyurmang.",
    "Xavfli belgilarda (kuchli ogʻriq, nafas qisishi, qon, hushdan ketish, bolalarda yuqori isitma) shifokor/tez yordamga murojaat qilishni maslahat bering.",
    "Kerak boʻlsa ShifoYoʻl orqali mutaxassisga (terapevt, LOR, kardiolog va h.k.) bron qilishni taklif qiling.",
    "Faqat oʻzbek tilida javob bering.",
    "Oxirida bu yuzma-yuz konsultatsiya oʻrnini bosmasligini qisqa eslatib qoʻying.",
  ].join(" ")
}

export async function generateAiDoctorReply(opts: {
  language: "uz" | "ru"
  history: ChatTurn[]
  userMessage: string
}): Promise<string> {
  const apiKey = env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured")
  }

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt(opts.language) },
    ...opts.history.slice(-12).map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ]

  // Ensure latest user turn is present
  const last = messages[messages.length - 1]
  if (!last || last.role !== "user" || last.content !== opts.userMessage) {
    messages.push({ role: "user", content: opts.userMessage })
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.35,
      messages,
    }),
  })

  const data = (await res.json().catch(() => ({}))) as {
    error?: { message?: string }
    choices?: Array<{ message?: { content?: string } }>
  }

  if (!res.ok) {
    const msg = data?.error?.message || `OpenAI HTTP ${res.status}`
    logger.warn("[openai] chat completion failed", { status: res.status, msg })
    throw new Error(msg)
  }

  const text = data.choices?.[0]?.message?.content?.trim()
  if (!text) throw new Error("Empty OpenAI response")
  return text
}
