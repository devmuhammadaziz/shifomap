import dotenv from "dotenv"

dotenv.config()

function required(key: string): string {
  const v = process.env[key]
  if (!v) throw new Error(`Missing env: ${key}`)
  return v
}

export const env = {
  TELEGRAM_BOT_TOKEN: required("TELEGRAM_BOT_TOKEN"),
  MONGODB_URI: required("MONGODB_URI"),
  MONGODB_DB_NAME: required("MONGODB_DB_NAME"),
  CLINIC_WEB_URL: (process.env.CLINIC_WEB_URL || "http://localhost:3000").replace(/\/$/, ""),
}

/** Telegram rejects localhost and private hosts on inline buttons, and drops the whole message. */
export function cabinetUrl(path: string): string | null {
  try {
    const url = new URL(path, `${env.CLINIC_WEB_URL}/`)
    if (url.protocol !== "http:" && url.protocol !== "https:") return null
    const host = url.hostname.toLowerCase()
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return null
    }
    return url.toString()
  } catch {
    return null
  }
}
