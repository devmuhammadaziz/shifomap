import OpenAI from "openai"
import { env } from "../env.js"
import { searchRelevantServices, type RelevantService } from "../db/clinics.repo.js"

const openai = new OpenAI({
  apiKey: env.OPENAI_API_KEY.trim(),
})

const MODEL = "gpt-4o-mini"

const MEDICATION_PATTERN = new RegExp(
  [
    "\\d+(?:[.,]\\d+)?\\s?(?:mg|мг|mkg|мкг|ml|мл|g|гр?|ЕД|IU)(?![a-zа-яёʻ'])",
    "paratsetamol|paracetamol|парацетамол|ibuprofen|ибупрофен|nurofen|нурофен|analgin|анальгин|aspirin|аспирин|sitramon|цитрамон",
    "no-?shpa|но-?шпа|drotaverin|дротаверин|amoksitsillin|amoxicillin|амоксициллин|azitromitsin|azithromycin|азитромицин|antibiotik|антибиотик",
    "omeprazol|омепразол|loratadin|лоратадин|suprastin|супрастин|diklofenak|diclofenac|диклофенак|ketorol|кеторол|smekta|смекта|mezim|мезим",
    "tabletka iching|tabletka qabul|dori iching|dorini iching|примите таблетк|выпейте таблетк|принимайте по",
  ].join("|"),
  "i"
)

export type AiLang = "uz" | "ru"

/**
 * Format service results into a text block to append AFTER the AI response.
 * This is NOT sent to the AI — we append it ourselves to save tokens.
 */
function formatServiceBlock(services: RelevantService[], lang: AiLang): string {
  const lines: string[] = []

  for (const svc of services) {
    if (lang === "ru") {
      let line = `• ${svc.serviceTitle} — "${svc.clinicName}"`
      if (svc.price) line += `, ${svc.price}`
      if (svc.doctorName && svc.specialty) line += ` (${svc.doctorName}, ${svc.specialty})`
      lines.push(line)
    } else {
      let line = `• ${svc.serviceTitle} — "${svc.clinicName}"`
      if (svc.price) line += `, ${svc.price}`
      if (svc.doctorName && svc.specialty) line += ` (${svc.doctorName}, ${svc.specialty})`
      lines.push(line)
    }
  }

  const header = lang === "ru"
    ? "🏥 На платформе ShifoYo'l:"
    : "🏥 ShifoYo'l ilovamizda:"

  const footer = lang === "ru"
    ? "\n\n📲 Скачайте приложение ShifoYo'l для записи к врачу!"
    : "\n\n📲 Shifokorga yozilish uchun ShifoYo'l ilovasini yuklab oling!"

  return `\n\n${header}\n${lines.join("\n")}${footer}`
}

export async function generateHealthReply(userMessage: string, replyLang: AiLang = "uz"): Promise<string> {
  // Step 1: Query DB for matching services (uses actual user words, not a keyword map)
  let services: RelevantService[] = []
  try {
    services = await searchRelevantServices(userMessage, 2)
  } catch (err) {
    console.error("[Clinics DB query error]", err)
  }

  // Step 2: Build system prompt — simple, no DB context injected (saves tokens)
  const langInstruction =
    replyLang === "ru"
      ? "Reply ONLY in Russian (Русский). Do not use Uzbek or other languages."
      : "Reply ONLY in Uzbek (O'zbekcha). Do not use Russian or other languages."

  const systemPrompt = `You are ShifoYo'l's health triage assistant. Your job: tell the person WHICH DOCTOR (specialty) to see, HOW URGENT it is, what they can do before the visit WITHOUT medicines (rest, water, watch temperature), and which red-flag signs mean calling 103 immediately.
STRICTLY FORBIDDEN: naming any medicine (including over-the-counter drugs, vitamins, supplements, herbs, antibiotics), doses, mg/ml or how to take them. Never say "take ...". If the user asks about a medicine, say only a doctor chooses medicine and dose after an exam, and name the specialist.
Do not diagnose. Use simple words, emoji per section (🩺 ⏱ 📌 ⚠️). Keep reply under 500 chars when possible.\n\n${langInstruction}`

  try {
    const response = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      max_tokens: 512,
      temperature: 0.4,
    })

    let text = response.choices[0]?.message?.content?.trim()
    if (!text) throw new Error("OpenAI returned empty response")

    // Safety net: never send medicine names / doses to patients.
    if (MEDICATION_PATTERN.test(text)) {
      text =
        replyLang === "ru"
          ? "🩺 Лекарство и дозу подбирает только врач после осмотра.\n⏱ Начните с терапевта (ребёнку — педиатр), он направит к нужному специалисту.\n📌 До визита: покой, больше воды, следите за температурой.\n⚠️ Боль в груди, сильная одышка, кровотечение, потеря сознания — сразу звоните 103."
          : "🩺 Dori va dozani faqat shifokor koʻrikdan keyin tanlaydi.\n⏱ Avval terapevtga (bolaga — pediatrga) boring, u kerakli mutaxassisga yoʻnaltiradi.\n📌 Shifokorgacha: dam oling, koʻproq suv iching, haroratni kuzating.\n⚠️ Koʻkrakda ogʻriq, kuchli nafas qisishi, qon ketishi, hushdan ketish — darhol 103 ga qoʻngʻiroq qiling."
    }

    // Step 3: Append service recommendations ONLY if we found matching services
    if (services.length > 0) {
      text += formatServiceBlock(services, replyLang)
    }

    return text
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : String(error)
    console.error("[OpenAI Error]", errMsg)
    throw error
  }
}
