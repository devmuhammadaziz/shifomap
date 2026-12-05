import { z } from "zod"

/**
 * Environment variables schema
 * All required env vars are validated on startup
 */
const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  MONGODB_DB_NAME: z.string().min(1, "MONGODB_DB_NAME is required"),
  JWT_SECRET: z.string().min(1, "JWT_SECRET is required"),
  JWT_ISSUER: z.string().default("api-main"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  PATIENT_JWT_EXPIRES_IN: z.string().default("90d"),
  /** How long after expiry a patient token can still be exchanged for a new one */
  PATIENT_REFRESH_GRACE: z.string().default("365d"),
  /** Public base URL of this API (e.g. https://api.shifoyol.uz); defaults to the request's host */
  PUBLIC_API_URL: z.string().url().optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  TELEGRAM_BOT_TOKEN: z.string().min(1, "TELEGRAM_BOT_TOKEN is required for landing notifications"),
  TELEGRAM_GROUP_CHAT_ID: z.string().min(1, "TELEGRAM_GROUP_CHAT_ID is required (e.g. -1001234567890)"),
  /** Public @username of the doctor notification bot, without @ */
  NOTIFY_BOT_USERNAME: z.string().min(1).optional(),
  /**
   * Shared secret for telegram-bot → api patient upsert.
   * Prefer setting explicitly; falls back to TELEGRAM_BOT_TOKEN hash usage in callers if omitted.
   */
  TELEGRAM_BOT_INTERNAL_SECRET: z.string().min(8).optional(),
  /**
   * Patient Mini App bot token (apps/telegram-bot). Used to verify WebApp initData.
   * Falls back to TELEGRAM_BOT_TOKEN if unset (only correct when they are the same bot).
   */
  TELEGRAM_WEBAPP_BOT_TOKEN: z.string().min(1).optional(),
  /** OpenAI API key for AI Doktor (server-side only). */
  OPENAI_API_KEY: z.string().min(1).optional(),
  OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
})

export type Env = z.infer<typeof envSchema>

/**
 * Load and validate environment variables
 * Throws if validation fails
 */
function loadEnv(): Env {
  const parsed = envSchema.safeParse({
    PORT: process.env.PORT,
    NODE_ENV: process.env.NODE_ENV,
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB_NAME: process.env.MONGODB_DB_NAME,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_ISSUER: process.env.JWT_ISSUER,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    PATIENT_JWT_EXPIRES_IN: process.env.PATIENT_JWT_EXPIRES_IN,
    PATIENT_REFRESH_GRACE: process.env.PATIENT_REFRESH_GRACE,
    PUBLIC_API_URL: process.env.PUBLIC_API_URL || undefined,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_GROUP_CHAT_ID: process.env.TELEGRAM_GROUP_CHAT_ID,
    NOTIFY_BOT_USERNAME: process.env.NOTIFY_BOT_USERNAME || undefined,
    TELEGRAM_BOT_INTERNAL_SECRET: process.env.TELEGRAM_BOT_INTERNAL_SECRET || undefined,
    TELEGRAM_WEBAPP_BOT_TOKEN: process.env.TELEGRAM_WEBAPP_BOT_TOKEN || undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    OPENAI_MODEL: process.env.OPENAI_MODEL || undefined,
  })

  if (!parsed.success) {
    console.error("Invalid environment variables:")
    console.error(parsed.error.flatten().fieldErrors)
    throw new Error("Environment validation failed")
  }

  return parsed.data
}

export const env = loadEnv()
