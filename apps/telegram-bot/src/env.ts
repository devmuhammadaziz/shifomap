const required = (key: string): string => {
  const v = process.env[key]
  if (!v) throw new Error(`Missing env: ${key}`)
  return v
}

export const env = {
  TELEGRAM_BOT_TOKEN: required("TELEGRAM_BOT_TOKEN"),
  TELEGRAM_GROUP_CHAT_ID: required("TELEGRAM_GROUP_CHAT_ID"),
  MONGODB_URI: required("MONGODB_URI"),
  MONGODB_DB_NAME: required("MONGODB_DB_NAME"),
  OPENAI_API_KEY: required("OPENAI_API_KEY"),
  /** Public HTTPS URL of apps/webapp (Telegram Mini App). */
  WEBAPP_URL: (process.env.WEBAPP_URL || "").replace(/\/$/, ""),
  /** api-main base, e.g. https://api.shifoyol.uz */
  API_URL: (process.env.API_URL || "http://localhost:8080").replace(/\/$/, ""),
  /** Must match api-main TELEGRAM_BOT_INTERNAL_SECRET (or TELEGRAM_BOT_TOKEN fallback). */
  TELEGRAM_BOT_INTERNAL_SECRET:
    process.env.TELEGRAM_BOT_INTERNAL_SECRET || process.env.TELEGRAM_BOT_TOKEN || "",
}
