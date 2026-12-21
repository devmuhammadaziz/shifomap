import { Elysia } from "elysia"
import type { ZodTypeAny, infer as ZInfer } from "zod"
import { requireAuth, requirePatientAuth } from "@/common/middleware/auth"
import { badRequest, unauthorized } from "@/common/errors"
import {
  PARTNER_TYPES,
  cashierLookupBodySchema,
  cashierRedeemBodySchema,
  issueCodeBodySchema,
  partnerParamsSchema,
  staffRedeemBodySchema,
  upsertProgramBodySchema,
  clinicProgramBodySchema,
  quoteQuerySchema,
  type PartnerType,
} from "./loyalty.model"
import {
  adminListPartners,
  adminListPrograms,
  adminListTransactions,
  adminUpsertProgram,
  clinicGetProgram,
  clinicUpsertProgram,
  cashierLookup,
  cashierRedeem,
  getPatientLoyalty,
  issueCode,
  listLivePrograms,
  staffRedeem,
} from "./loyalty.service"
import { quoteForPartner } from "./loyalty.quote"
import { toObjectId } from "@/common/utils/id"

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

const CLINIC_STAFF_ROLES = new Set(["clinic_owner", "clinic_admin", "clinic_super_admin", "doctor"])

/** Public: live offers for badges. */
export const loyaltyPublicRoutes = new Elysia({ prefix: "/loyalty" })
  .get("/public", async ({ query }) => {
    const t = query.partnerType as string | undefined
    const partnerType = t && (PARTNER_TYPES as readonly string[]).includes(t) ? (t as PartnerType) : undefined
    return { success: true, data: { items: await listLivePrograms(partnerType) } }
  })
  /** Price breakdown with the live offer — booking screen and online payment use the same numbers. */
  .get("/quote", async ({ query }) => {
    const q = parse(quoteQuerySchema, query)
    return { success: true, data: await quoteForPartner(q.partnerType, toObjectId(q.partnerId), q.amount) }
  })
  // Cashier page (/kassa): partner PIN instead of an account. PIN attempts are rate-limited per partner.
  .post("/cashier/lookup", async ({ body }) => {
    const b = parse(cashierLookupBodySchema, body)
    return { success: true, data: await cashierLookup(b.code, b.pin) }
  })
  .post("/cashier/redeem", async ({ body }) => {
    const b = parse(cashierRedeemBodySchema, body)
    return { success: true, data: await cashierRedeem(b.code, b.amount, b.pin) }
  })

/** Patient (mini-app / mobile). */
export const loyaltyPatientRoutes = new Elysia({ prefix: "/loyalty" })
  .use(requirePatientAuth)
  .post("/codes", async ({ auth, body, set }) => {
    const b = parse(issueCodeBodySchema, body)
    set.status = 201
    return { success: true, data: await issueCode(auth.sub, b.partnerType, b.partnerId) }
  })
  .get("/me", async ({ auth }) => ({ success: true, data: await getPatientLoyalty(auth.sub) }))

/** Clinic staff (clinic-web) and platform admins redeem with their own session. */
export const loyaltyStaffRoutes = new Elysia({ prefix: "/loyalty" })
  .use(requireAuth)
  .post("/staff/redeem", async ({ auth, body }) => {
    if (!CLINIC_STAFF_ROLES.has(auth.role) && !isPlatformAdmin(auth.role)) throw unauthorized("Clinic staff only")
    const b = parse(staffRedeemBodySchema, body)
    return { success: true, data: await staffRedeem(auth, b.code, b.amount) }
  })
  // ---- clinic panel: the clinic manages its own offer (unless admin locked it)
  .get("/clinic/program", async ({ auth }) => ({ success: true, data: await clinicGetProgram(auth) }))
  .put("/clinic/program", async ({ auth, body }) => {
    const b = parse(clinicProgramBodySchema, body)
    return { success: true, data: await clinicUpsertProgram(auth, b) }
  })
  // ---- console (platform admin only)
  .get("/admin/programs", async ({ auth }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    return { success: true, data: { items: await adminListPrograms() } }
  })
  .get("/admin/partners", async ({ auth }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    return { success: true, data: { items: await adminListPartners() } }
  })
  .put("/admin/programs/:partnerType/:partnerId", async ({ auth, params, body }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const p = parse(partnerParamsSchema, params)
    const b = parse(upsertProgramBodySchema, body)
    return { success: true, data: await adminUpsertProgram(auth.sub, p.partnerType, p.partnerId, b) }
  })
  .get("/admin/transactions", async ({ auth, query }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const limit = parseInt((query.limit as string) || "100", 10) || 100
    return { success: true, data: { items: await adminListTransactions(limit) } }
  })
