import { MongoClient, Db } from "mongodb"
import { env } from "@/env"

let client: MongoClient | null = null
let db: Db | null = null

/**
 * Connect to MongoDB
 * Database name comes from env.MONGODB_DB_NAME (e.g. "projects")
 * Collections: platform_admin, etc.
 */
export async function connectMongo(): Promise<Db> {
  if (db) return db

  client = new MongoClient(env.MONGODB_URI)
  await client.connect()
  db = client.db(env.MONGODB_DB_NAME)
  return db
}

/**
 * Get MongoDB database instance
 * Throws if not connected
 */
export function getDb(): Db {
  if (!db) {
    throw new Error("MongoDB not connected. Call connectMongo() first.")
  }
  return db
}

/**
 * Close MongoDB connection
 */
export async function closeMongo(): Promise<void> {
  if (client) {
    await client.close()
    client = null
    db = null
  }
}

// Collection names
export const PLATFORM_ADMIN_COLLECTION = "platform_admin"
export const CLINICS_COLLECTION = "clinics"
export const PATIENTS_COLLECTION = "patients"
export const BOOKINGS_COLLECTION = "bookings"
export const REVIEWS_COLLECTION = "reviews"
export const PRESCRIPTIONS_COLLECTION = "prescriptions"
export const PRESCRIPTION_EVENTS_COLLECTION = "prescription_events"
export const CUSTOM_REMINDERS_COLLECTION = "custom_reminders"
export const PILL_CHECK_EVENTS_COLLECTION = "pill_check_events"
export const DISCOUNTS_COLLECTION = "discounts"
export const LOYALTY_PROGRAMS_COLLECTION = "loyalty_programs"
export const LOYALTY_CODES_COLLECTION = "loyalty_codes"
export const LOYALTY_TRANSACTIONS_COLLECTION = "loyalty_transactions"
export const CLINIC_CONTENT_QUOTAS_COLLECTION = "clinic_content_quotas"
export const CLINIC_CONTENT_USAGE_COLLECTION = "clinic_content_usage"
export const CLINIC_CONTENT_PACK_REQUESTS_COLLECTION = "clinic_content_pack_requests"
export const CLINIC_CONTENT_SETTINGS_COLLECTION = "clinic_content_settings"
export const FILES_COLLECTION = "files"
export const MEDICAL_HISTORY_COLLECTION = "medical_history"
export const ASSESSMENTS_COLLECTION = "patient_assessments"
export const CHAT_CONVERSATIONS_COLLECTION = "chat_conversations"
export const CHAT_MESSAGES_COLLECTION = "chat_messages"
export const POSTS_COLLECTION = "posts"
export const POST_LIKES_COLLECTION = "post_likes"
export const POST_COMMENTS_COLLECTION = "post_comments"
export const AI_CHAT_CONVERSATIONS_COLLECTION = "ai_chat_conversations"
export const AI_CHAT_MESSAGES_COLLECTION = "ai_chat_messages"
export const TELEGRAM_USERS_COLLECTION = "telegram_users"
export const STORIES_COLLECTION = "stories"
export const STORY_VIEWS_COLLECTION = "story_views"
export const HOME_VISITS_COLLECTION = "home_visits"
/** Platform-owned service categories (shared by all clinics). */
export const SERVICE_CATEGORIES_COLLECTION = "service_categories"
/** Single-doc settings for the public marketing site (selected clinics, etc.). */
export const LANDING_SETTINGS_COLLECTION = "landing_settings"
/** Patient in-app notification inbox. */
export const PATIENT_NOTIFICATIONS_COLLECTION = "patient_notifications"
