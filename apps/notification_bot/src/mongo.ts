import { MongoClient, type Db } from "mongodb"
import { env } from "./env.js"

let client: MongoClient | null = null
let db: Db | null = null

export async function connectMongo(): Promise<Db> {
  if (db) return db
  client = new MongoClient(env.MONGODB_URI)
  await client.connect()
  db = client.db(env.MONGODB_DB_NAME)
  await db.collection("doctor_notify_log").createIndex(
    { doctorId: 1, kind: 1, refId: 1 },
    { unique: true }
  )
  await db.collection("notify_bot_users").createIndex({ chatId: 1 }, { unique: true })
  await db.collection("notify_broadcasts").createIndex({ status: 1, createdAt: 1 })
  return db
}

export function getDb(): Db {
  if (!db) throw new Error("MongoDB not connected")
  return db
}
