import { Elysia } from "elysia"
import { ObjectId } from "mongodb"
import { requirePatientAuth } from "@/common/middleware/auth"
import { badRequest } from "@/common/errors"
import {
  clearPatientNotifications,
  deletePatientNotification,
  getUnreadNotificationCount,
  listPatientNotifications,
  markAllPatientNotificationsRead,
  markPatientNotificationRead,
} from "./notifications.service"

export const notificationsPatientRoutes = new Elysia({ prefix: "/patients/me/notifications" })
  .use(requirePatientAuth)
  .get("/", async ({ set, auth, query }) => {
    const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || "50"), 10) || 50))
    const data = await listPatientNotifications(auth.sub, limit)
    set.status = 200
    return { success: true, data }
  })
  .get("/unread-count", async ({ set, auth }) => {
    const unreadCount = await getUnreadNotificationCount(auth.sub)
    set.status = 200
    return { success: true, data: { unreadCount } }
  })
  .post("/read-all", async ({ set, auth }) => {
    const data = await markAllPatientNotificationsRead(auth.sub)
    set.status = 200
    return { success: true, data }
  })
  .delete("/", async ({ set, auth }) => {
    const data = await clearPatientNotifications(auth.sub)
    set.status = 200
    return { success: true, data }
  })
  .post("/:id/read", async ({ set, auth, params }) => {
    if (!ObjectId.isValid(params.id)) throw badRequest("Invalid id")
    const data = await markPatientNotificationRead(auth.sub, params.id)
    set.status = 200
    return { success: true, data }
  })
  .delete("/:id", async ({ set, auth, params }) => {
    if (!ObjectId.isValid(params.id)) throw badRequest("Invalid id")
    const data = await deletePatientNotification(auth.sub, params.id)
    set.status = 200
    return { success: true, data }
  })
