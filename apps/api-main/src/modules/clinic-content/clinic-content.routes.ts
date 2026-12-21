import { Elysia } from "elysia"
import type { ZodTypeAny, infer as ZInfer } from "zod"
import { requireAuth } from "@/common/middleware/auth"
import { badRequest, unauthorized } from "@/common/errors"
import {
  clinicPostBodySchema,
  clinicQuotaBodySchema,
  clinicStoryBodySchema,
  decideBodySchema,
  packRequestBodySchema,
  settingsBodySchema,
} from "./clinic-content.model"
import {
  adminDecidePack,
  adminListItems,
  adminOverview,
  adminUpdateClinicQuota,
  createClinicPost,
  createClinicStory,
  deleteClinicItem,
  getClinicOverview,
  requestPack,
  saveSettings,
} from "./clinic-content.service"

function parse<S extends ZodTypeAny>(schema: S, input: unknown): ZInfer<S> {
  const r = schema.safeParse(input ?? {})
  if (!r.success) {
    const first = r.error.issues[0]
    throw badRequest(first ? `${first.path.join(".") || "body"}: ${first.message}` : "Validation failed", "VALIDATION")
  }
  return r.data
}

function isPlatformAdmin(role?: string) {
  return role === "SUPER_ADMIN_SHIFO" || role === "admin"
}

export const clinicContentRoutes = new Elysia({ prefix: "/clinic-content" })
  .use(requireAuth)
  // ---- clinic panel (owner / admin of the clinic in the token)
  .get("/me", async ({ auth }) => ({ success: true, data: await getClinicOverview(auth) }))
  .post("/me/posts", async ({ auth, body, set }) => {
    const b = parse(clinicPostBodySchema, body)
    set.status = 201
    return { success: true, data: await createClinicPost(auth, b) }
  })
  .post("/me/stories", async ({ auth, body, set }) => {
    const b = parse(clinicStoryBodySchema, body)
    set.status = 201
    return { success: true, data: await createClinicStory(auth, b) }
  })
  .delete("/me/posts/:id", async ({ auth, params }) => ({
    success: true,
    data: await deleteClinicItem(auth, "post", params.id),
  }))
  .delete("/me/stories/:id", async ({ auth, params }) => ({
    success: true,
    data: await deleteClinicItem(auth, "story", params.id),
  }))
  .post("/me/pack-requests", async ({ auth, body, set }) => {
    const b = parse(packRequestBodySchema, body)
    set.status = 201
    return { success: true, data: await requestPack(auth, b.packSize, b.note) }
  })
  // ---- console (platform admin)
  .get("/admin/overview", async ({ auth }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    return { success: true, data: await adminOverview() }
  })
  .get("/admin/items", async ({ auth, query }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const limit = parseInt((query.limit as string) || "60", 10) || 60
    return { success: true, data: { items: await adminListItems(limit) } }
  })
  .put("/admin/settings", async ({ auth, body }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const b = parse(settingsBodySchema, body)
    return { success: true, data: await saveSettings(auth.sub, { ...b, paymentNote: b.paymentNote ?? null }) }
  })
  .put("/admin/clinics/:clinicId", async ({ auth, params, body }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const b = parse(clinicQuotaBodySchema, body)
    return { success: true, data: await adminUpdateClinicQuota(params.clinicId, b) }
  })
  .post("/admin/pack-requests/:id/approve", async ({ auth, params, body }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const b = parse(decideBodySchema, body)
    return { success: true, data: await adminDecidePack(auth.sub, params.id, true, b.adminNote) }
  })
  .post("/admin/pack-requests/:id/reject", async ({ auth, params, body }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const b = parse(decideBodySchema, body)
    return { success: true, data: await adminDecidePack(auth.sub, params.id, false, b.adminNote) }
  })
