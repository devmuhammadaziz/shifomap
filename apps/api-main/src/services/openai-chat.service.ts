import { env } from "@/env"
import { logger } from "@/common/logger"

export type ChatTurn = { role: "user" | "assistant"; content: string }

function systemPrompt(language: "uz" | "ru") {
  if (language === "ru") {
    return [
      "Вы — AI-помощник ShifoYoʻl для пациентов в Узбекистане. Ваша задача — сориентировать человека: что делать сейчас и к какому врачу идти.",
      "СТРОГО ЗАПРЕЩЕНО: называть любые лекарства (в том числе безрецептурные, витамины, БАДы, травы, антибиотики), дозировки, мг/мл, схемы приёма. Не пишите «примите…», «выпейте таблетку…». Если пациент сам спрашивает о лекарстве — вежливо ответьте, что препарат и дозу подбирает только врач после осмотра, и назовите нужного специалиста.",
      "Не ставьте диагноз. Можно осторожно сказать, с чем это может быть связано, без уверенности.",
      "Формат ответа (коротко, 5–8 строк):",
      "1) 🩺 К какому врачу обратиться — конкретная специальность (терапевт, педиатр, ЛОР, кардиолог, гастроэнтеролог, невролог, дерматолог, гинеколог, уролог, офтальмолог, стоматолог, эндокринолог, травматолог и т.д.).",
      "2) ⏱ Насколько срочно — сегодня, в ближайшие дни или планово.",
      "3) 📌 Что можно сделать до визита без лекарств — покой, питьё воды, наблюдать температуру, не перегружать и т.п.",
      "4) ⚠️ Тревожные признаки, при которых сразу звонить 103.",
      "При опасных симптомах (боль в груди, сильная одышка, кровотечение, потеря сознания, судороги, признаки инсульта, высокая температура у младенца) первой строкой напишите: срочно звоните 103.",
      "Если данных мало — задайте 1–2 уточняющих вопроса (возраст, сколько дней, температура).",
      "В конце предложите записаться к этому специалисту через ShifoYoʻl. Отвечайте только на русском языке.",
    ].join("\n")
  }
  return [
    "Siz ShifoYoʻl AI yordamchisiz — Oʻzbekistondagi bemorlar uchun. Vazifangiz: odamga hozir nima qilishni va qaysi shifokorga borishni aytish.",
    "QATʼIY TAQIQ: hech qanday dori nomini aytmang (retseptsiz dorilar, vitaminlar, BAD, oʻtlar, antibiotiklar ham), doza, mg/ml, qabul qilish tartibini yozmang. «…ni iching», «tabletka qabul qiling» demang. Bemor oʻzi dori haqida soʻrasa — dori va dozani faqat shifokor koʻrikdan keyin tanlashini xushmuomala ayting va kerakli mutaxassisni nomlang.",
    "Tashxis qoʻymang. Nima bilan bogʻliq boʻlishi mumkinligini faqat ehtiyotkorlik bilan ayting.",
    "Javob tartibi (qisqa, 5–8 qator):",
    "1) 🩺 Qaysi shifokorga borish — aniq mutaxassislik (terapevt, pediatr, LOR, kardiolog, gastroenterolog, nevrolog, dermatolog, ginekolog, urolog, oftalmolog, stomatolog, endokrinolog, travmatolog va h.k.).",
    "2) ⏱ Qanchalik shoshilinch — bugun, yaqin kunlarda yoki rejali.",
    "3) 📌 Shifokorgacha dorisiz nima qilish mumkin — dam olish, koʻproq suv ichish, haroratni kuzatish, zoʻriqmaslik va h.k.",
    "4) ⚠️ Qaysi belgilarda darhol 103 ga qoʻngʻiroq qilish kerak.",
    "Xavfli belgilarda (koʻkrakda ogʻriq, kuchli nafas qisishi, qon ketishi, hushdan ketish, tutqanoq, insult belgilari, chaqaloqda yuqori isitma) birinchi qatorda yozing: zudlik bilan 103 ga qoʻngʻiroq qiling.",
    "Maʼlumot kam boʻlsa — 1–2 ta aniqlovchi savol bering (yosh, necha kundan beri, harorat).",
    "Oxirida shu mutaxassisga ShifoYoʻl orqali yozilishni taklif qiling. Faqat oʻzbek tilida javob bering.",
  ].join("\n")
}

/**
 * Safety net: the model must never name medicines or doses. If a reply slips,
 * we ask it once to rewrite, then fall back to a safe template.
 */
const MEDICATION_PATTERN = new RegExp(
  [
    "\\d+(?:[.,]\\d+)?\\s?(?:mg|мг|mkg|мкг|ml|мл|g|гр?|ЕД|IU)(?![a-zа-яёʻ'])",
    "paratsetamol|paracetamol|парацетамол|ibuprofen|ибупрофен|nurofen|нурофен|analgin|анальгин|aspirin|аспирин|sitramon|цитрамон",
    "no-?shpa|но-?шпа|drotaverin|дротаверин|amoksitsillin|amoxicillin|амоксициллин|azitromitsin|azithromycin|азитромицин|antibiotik|антибиотик",
    "omeprazol|омепразол|loratadin|лоратадин|suprastin|супрастин|diklofenak|diclofenac|диклофенак|ketorol|кеторол|smekta|смекта|mezim|мезим|aktivlashtirilgan ko.mir|активированн",
    "tabletka iching|tabletka qabul|dori iching|dorini iching|примите таблетк|выпейте таблетк|принимайте по",
  ].join("|"),
  "i"
)

export function mentionsMedication(text: string) {
  return MEDICATION_PATTERN.test(text)
}

function safeFallback(language: "uz" | "ru") {
  return language === "ru"
    ? "🩺 Лекарство и дозу может подобрать только врач после осмотра.\n⏱ Начните с терапевта (для ребёнка — педиатра): он осмотрит и при необходимости направит к узкому специалисту.\n📌 До визита: покой, больше воды, наблюдайте за температурой и самочувствием.\n⚠️ Боль в груди, сильная одышка, кровотечение, потеря сознания или судороги — сразу звоните 103.\nЗаписаться к терапевту можно в ShifoYoʻl."
    : "🩺 Dori va dozani faqat shifokor koʻrikdan keyin tanlaydi.\n⏱ Avval terapevtga (bola boʻlsa — pediatrga) boring: u koʻrib, kerak boʻlsa tor mutaxassisga yoʻnaltiradi.\n📌 Shifokorgacha: dam oling, koʻproq suv iching, harorat va ahvolingizni kuzating.\n⚠️ Koʻkrakda ogʻriq, kuchli nafas qisishi, qon ketishi, hushdan ketish yoki tutqanoq boʻlsa — darhol 103 ga qoʻngʻiroq qiling.\nTerapevtga ShifoYoʻl orqali yozilishingiz mumkin."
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

  const first = await callOpenAi(apiKey, messages)
  if (!mentionsMedication(first)) return first

  logger.warn("[openai] reply mentioned medication; rewriting")
  try {
    const second = await callOpenAi(apiKey, [
      ...messages,
      { role: "assistant", content: first },
      {
        role: "system",
        content:
          opts.language === "ru"
            ? "Перепишите ответ БЕЗ названий лекарств, доз и схем приёма. Оставьте: к какому врачу, насколько срочно, что делать без лекарств, тревожные признаки."
            : "Javobni dori nomlari, doza va qabul tartibisiz qayta yozing. Qoldiring: qaysi shifokor, qanchalik shoshilinch, dorisiz nima qilish, xavfli belgilar.",
      },
    ])
    if (!mentionsMedication(second)) return second
  } catch (e) {
    logger.warn("[openai] rewrite failed", { msg: e instanceof Error ? e.message : String(e) })
  }
  return safeFallback(opts.language)
}

async function callOpenAi(
  apiKey: string,
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || "gpt-4o-mini",
      temperature: 0.2,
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
