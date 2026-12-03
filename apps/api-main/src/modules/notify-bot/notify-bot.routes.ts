import { Elysia } from "elysia"
import { requireAuth } from "@/common/middleware/auth"
import { unauthorized, badRequest } from "@/common/errors"
import { getDb } from "@/db/mongo"

function isAdmin(role?: string) {
  return role === "SUPER_ADMIN_SHIFO" || role === "admin"
}

export const notifyBotRoutes = new Elysia({ prefix: "/notify-bot" })
  .use(requireAuth)
  .get("/users", async ({ auth }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const rows = await getDb()
      .collection("notify_bot_users")
      .find({})
      .sort({ linkedAt: -1 })
      .limit(500)
      .toArray()
    return {
      success: true,
      data: {
        items: rows.map((row) => ({
          chatId: row.chatId ?? null,
          username: row.username ?? null,
          role: row.role ?? null,
          fullName: row.fullName ?? null,
          lang: row.lang ?? "uz",
          clinicName: row.clinicName ?? null,
          active: row.active !== false,
          linkedAt: row.linkedAt ? new Date(row.linkedAt).toISOString() : null,
        })),
      },
    }
  })
  .get("/broadcasts", async ({ auth }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const rows = await getDb()
      .collection("notify_broadcasts")
      .find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .toArray()
    return {
      success: true,
      data: {
        items: rows.map((row) => ({
          _id: row._id.toHexString(),
          html: String(row.html ?? ""),
          status: row.status ?? "pending",
          sentCount: row.sentCount ?? 0,
          failedCount: row.failedCount ?? 0,
          audience: row.audience ?? 0,
          createdAt: row.createdAt ? new Date(row.createdAt).toISOString() : null,
          finishedAt: row.finishedAt ? new Date(row.finishedAt).toISOString() : null,
        })),
      },
    }
  })
  .post("/broadcasts", async ({ auth, body }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const html = String((body as { html?: string } | null)?.html ?? "").trim()
    if (!html) throw badRequest("Message is empty")
    if (html.length > 8000) throw badRequest("Message is too long")
    const audience = await getDb().collection("notify_bot_users").countDocuments({ active: true })
    const now = new Date()
    const result = await getDb().collection("notify_broadcasts").insertOne({
      html,
      status: "pending",
      sentCount: 0,
      failedCount: 0,
      audience,
      createdBy: auth.sub,
      createdAt: now,
      finishedAt: null,
    })
    return {
      success: true,
      data: { id: result.insertedId.toHexString(), audience },
    }
  })
