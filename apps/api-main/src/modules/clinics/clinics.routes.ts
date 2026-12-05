import { Elysia } from "elysia"
import {
  createClinicBodySchema,
  loginClinicOwnerBodySchema,
  changePlanBodySchema,
  createBranchBodySchema,
  createDoctorBodySchema,
  updateDoctorBodySchema,
  loginDoctorBodySchema,
  updateDoctorByDoctorBodySchema,
  updateDoctorScheduleBodySchema,
  createServiceBodySchema,
  updateServiceBodySchema,
  updateClinicInfoBodySchema,
  adminUpdateClinicBodySchema,
  adminUpdateOwnerBodySchema,
  addOwnerBodySchema,
  updateClinicSettingsBodySchema,
  setHomeVisitBodySchema,
} from "./clinics.model"
import {
  createClinic,
  loginClinicOwner,
  loginDoctor,
  getClinics,
  getClinicDetails,
  stopClinic,
  activateClinic,
  permanentlyDeleteClinic,
  changeClinicPlan,
  adminUpdateClinic,
  adminUpdateClinicOwner,
  addBranch,
  updateBranch,
  setBranchStatus,
  deleteBranch,
  addDoctor,
  updateDoctor,
  setDoctorStatus,
  deleteDoctor,
  resolveClinicIdForOwner,
  updateMyClinicInfo,
  addOwnerToMyClinic,
  setOwnerStatus,
  removeOwner,
  getMyDoctorProfile,
  updateMyDoctorProfile,
  updateMyDoctorSchedule,
  createDoctorTelegramLink,
  unlinkDoctorTelegram,
  setDoctorNotifyLang,
  getMyOwnerTelegram,
  createOwnerTelegramLink,
  unlinkOwnerTelegram,
  setOwnerNotifyLang,
  addService,
  updateService,
  setServiceStatus,
  deleteService,
  runPlanLimitsMigration,
  publicSearchServices,
  publicUnifiedSearch,
  publicGetServiceFilters,
  publicGetServiceById,
  publicGetClinicServices,
  publicGetClinicDetails,
  publicListClinics,
  getMyClinicReviews,
  publicDoctorSlotsBySpecialty,
  getMyClinicSettings,
  updateMyClinicSettings,
  setDoctorHomeVisit,
  setAllDoctorsHomeVisit,
} from "./clinics.service"
import { requireAuth } from "@/common/middleware/auth"
import { badRequest, forbidden, unauthorized } from "@/common/errors"

function isPlatformAdmin(role?: string) {
  return role === "SUPER_ADMIN_SHIFO" || role === "admin"
}

/**
 * Clinics routes under /v1/clinics
 * - POST /v1/clinics/create - Create a new clinic (protected - platform admin only)
 * - POST /v1/clinics/login - Login clinic owner (PUBLIC)
 * - GET /v1/clinics - Get all clinics (protected - platform admin only)
 * - GET /v1/clinics/:id - Get single clinic details (protected - platform admin only)
 */
export const clinicsRoutes = new Elysia({ prefix: "/clinics" })
  // Login clinic owner endpoint (PUBLIC - must come BEFORE requireAuth)
  .post("/login", async ({ body, request, set }) => {
    try {
      const parsed = loginClinicOwnerBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? null
      const result = await loginClinicOwner(parsed.data, ip)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Doctor login (PUBLIC)
  .post("/doctors/login", async ({ body, request, set }) => {
    try {
      const parsed = loginDoctorBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const ip = request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? null
      const result = await loginDoctor(parsed.data, ip)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Public (patient-facing) service search and detail - no auth required
  .get("/public/services/search", async ({ query, set }) => {
    try {
      const q = (query.q as string)?.trim() ?? ""
      const limit = Math.min(parseInt((query.limit as string) || "15", 10) || 15, 30)
      const result = await publicUnifiedSearch(q, limit)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/services/filters", async ({ set }) => {
    try {
      const data = await publicGetServiceFilters()
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/services", async ({ query, set }) => {
    try {
      const page = parseInt((query.page as string) || "1", 10) || 1
      const limit = Math.min(parseInt((query.limit as string) || "20", 10) || 20, 50)
      const filters = {
        q: (query.q as string)?.trim() || undefined,
        categoryId: (query.categoryId as string) || undefined,
        minPrice: query.minPrice != null ? Number(query.minPrice) : undefined,
        maxPrice: query.maxPrice != null ? Number(query.maxPrice) : undefined,
        durationMin: query.durationMin != null ? Number(query.durationMin) : undefined,
        clinicId: (query.clinicId as string) || undefined,
      }
      const result = await publicSearchServices(filters, page, limit)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/services/:serviceId", async ({ params, set }) => {
    try {
      const result = await publicGetServiceById(params.serviceId)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/clinics", async ({ query, set }) => {
    try {
      const limit = Math.min(parseInt((query.limit as string) || "100", 10) || 100, 200)
      const q = typeof query.q === "string" ? query.q : undefined
      const data = await publicListClinics(limit, q)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/clinics/:clinicId/services", async ({ params, set }) => {
    try {
      const services = await publicGetClinicServices(params.clinicId)
      set.status = 200
      return { success: true, data: { services } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/clinics/:clinicId", async ({ params, set }) => {
    try {
      const data = await publicGetClinicDetails(params.clinicId)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/public/doctors/slots-by-specialty", async ({ query, set }) => {
    try {
      const specialty = ((query.specialty as string) ?? "").trim()
      const date = ((query.date as string) ?? "").trim()
      const limit = Math.min(20, Math.max(1, parseInt((query.limit as string) || "5", 10) || 5))
      if (!specialty || !date) {
        set.status = 400
        return { success: false, error: "specialty and date are required" }
      }
      const data = await publicDoctorSlotsBySpecialty(specialty, date, limit)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Protected routes (require auth: platform admin or clinic owner or doctor)
  .use(requireAuth)
  // Doctor: get my profile (branch + services read-only)
  .get("/doctors/me", async ({ auth, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    try {
      const result = await getMyDoctorProfile(auth)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Doctor: update my profile
  .patch("/doctors/me", async ({ auth, body, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    try {
      const parsed = updateDoctorByDoctorBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      await updateMyDoctorProfile(auth, parsed.data)
      set.status = 200
      return { success: true, data: { message: "Profile updated successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Doctor: update my schedule
  .patch("/doctors/me/schedule", async ({ auth, body, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    try {
      const parsed = updateDoctorScheduleBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      await updateMyDoctorSchedule(auth, parsed.data)
      set.status = 200
      return { success: true, data: { message: "Schedule updated successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .post("/doctors/me/telegram/link", async ({ auth, body, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    const lang = (body as { lang?: string } | null)?.lang === "ru" ? "ru" : "uz"
    try {
      const data = await createDoctorTelegramLink(auth, lang)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .delete("/doctors/me/telegram", async ({ auth, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    try {
      const data = await unlinkDoctorTelegram(auth)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .patch("/doctors/me/telegram/lang", async ({ auth, body, set }) => {
    if (auth.role !== "doctor") {
      set.status = 403
      return { success: false, error: "Forbidden: doctor only" }
    }
    const lang = (body as { lang?: string } | null)?.lang === "ru" ? "ru" : "uz"
    try {
      const data = await setDoctorNotifyLang(auth, lang)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .get("/my-clinic/telegram", async ({ auth, set }) => {
    try {
      const data = await getMyOwnerTelegram(auth)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .post("/my-clinic/telegram/link", async ({ auth, body, set }) => {
    const lang = (body as { lang?: string } | null)?.lang === "ru" ? "ru" : "uz"
    try {
      const data = await createOwnerTelegramLink(auth, lang)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .delete("/my-clinic/telegram", async ({ auth, set }) => {
    try {
      const data = await unlinkOwnerTelegram(auth)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  .patch("/my-clinic/telegram/lang", async ({ auth, body, set }) => {
    const lang = (body as { lang?: string } | null)?.lang === "ru" ? "ru" : "uz"
    try {
      const data = await setOwnerNotifyLang(auth, lang)
      set.status = 200
      return { success: true, data }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: get my clinic (clinicId from JWT or resolved by owner id)
  .get("/my-clinic", async ({ auth, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const result = await getClinicDetails(clinicId)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: get my clinic reviews with patient details (optional serviceId/doctorId filter)
  .get("/my-clinic/reviews", async ({ auth, query, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const skip = Math.max(0, parseInt((query.skip as string) || "0", 10))
      const limit = Math.min(50, Math.max(1, parseInt((query.limit as string) || "10", 10)))
      const serviceId = (query.serviceId as string) || undefined
      const doctorId = (query.doctorId as string) || undefined
      const result = await getMyClinicReviews(auth, skip, limit, serviceId, doctorId)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: update my clinic info (branding, contacts, description)
  .patch("/my-clinic", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = updateClinicInfoBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await updateMyClinicInfo(auth, parsed.data)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: add admin (super_admin) to my clinic
  .post("/my-clinic/owners", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = addOwnerBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await addOwnerToMyClinic(auth, parsed.data)
      set.status = 201
      return { success: true, ...result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: set admin (owner) active/inactive
  .patch("/my-clinic/owners/:ownerId/status", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const isActive = (body as { isActive?: boolean })?.isActive ?? false
      const result = await setOwnerStatus(auth, params.ownerId, isActive)
      set.status = 200
      return { success: true, ...result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: remove admin (cannot remove role "owner" or last owner)
  .delete("/my-clinic/owners/:ownerId", async ({ auth, params, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const result = await removeOwner(auth, params.ownerId)
      set.status = 200
      return { success: true, ...result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: add branch to my clinic
  .post("/my-clinic/branches", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = createBranchBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await addBranch(clinicId, parsed.data)
      set.status = 201
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: update branch
  .patch("/my-clinic/branches/:branchId", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = createBranchBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      await updateBranch(clinicId, params.branchId, parsed.data)
      set.status = 200
      return { success: true, data: { message: "Branch updated successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: set branch inactive/active
  .patch("/my-clinic/branches/:branchId/status", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const isActive = (body as { isActive?: boolean })?.isActive === true
      await setBranchStatus(clinicId, params.branchId, isActive)
      set.status = 200
      return { success: true, data: { message: isActive ? "Branch activated" : "Branch set inactive" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: delete branch
  .delete("/my-clinic/branches/:branchId", async ({ auth, params, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      await deleteBranch(clinicId, params.branchId)
      set.status = 200
      return { success: true, data: { message: "Branch deleted successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: add doctor
  .post("/my-clinic/doctors", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = createDoctorBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await addDoctor(clinicId, parsed.data)
      set.status = 201
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: update doctor
  .patch("/my-clinic/doctors/:doctorId", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = updateDoctorBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      await updateDoctor(clinicId, params.doctorId, parsed.data)
      set.status = 200
      return { success: true, data: { message: "Doctor updated successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: set doctor active/inactive
  .patch("/my-clinic/doctors/:doctorId/status", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const isActive = (body as { isActive?: boolean })?.isActive === true
      await setDoctorStatus(clinicId, params.doctorId, isActive)
      set.status = 200
      return { success: true, data: { message: isActive ? "Doctor activated" : "Doctor set inactive" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: allow/deny home visits for every doctor at once
  .patch("/my-clinic/doctors/home-visit", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) throw forbidden("Forbidden: clinic owner only")
    const parsed = setHomeVisitBodySchema.safeParse(body ?? {})
    if (!parsed.success) throw badRequest("enabled (boolean) is required", "VALIDATION_ERROR")
    const result = await setAllDoctorsHomeVisit(clinicId, parsed.data.enabled)
    set.status = 200
    return { success: true, data: result }
  })
  // Clinic owner: allow/deny home visits for one doctor
  .patch("/my-clinic/doctors/:doctorId/home-visit", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) throw forbidden("Forbidden: clinic owner only")
    const parsed = setHomeVisitBodySchema.safeParse(body ?? {})
    if (!parsed.success) throw badRequest("enabled (boolean) is required", "VALIDATION_ERROR")
    const result = await setDoctorHomeVisit(clinicId, params.doctorId, parsed.data.enabled)
    set.status = 200
    return { success: true, data: result }
  })
  // Clinic owner: feature switches (reviews / booking)
  .get("/my-clinic/settings", async ({ auth, set }) => {
    const result = await getMyClinicSettings(auth)
    set.status = 200
    return { success: true, data: result }
  })
  .patch("/my-clinic/settings", async ({ auth, body, set }) => {
    const parsed = updateClinicSettingsBodySchema.safeParse(body ?? {})
    if (!parsed.success) throw badRequest("reviewsEnabled or bookingEnabled (boolean) is required", "VALIDATION_ERROR")
    const result = await updateMyClinicSettings(auth, parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // Clinic owner: delete doctor
  .delete("/my-clinic/doctors/:doctorId", async ({ auth, params, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      await deleteDoctor(clinicId, params.doctorId)
      set.status = 200
      return { success: true, data: { message: "Doctor deleted successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic-owned category CRUD removed — categories are platform-global via /v1/service-categories
  // Clinic owner: add service (requires branch, doctor, platform category)
  .post("/my-clinic/services", async ({ auth, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = createServiceBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await addService(clinicId, parsed.data)
      set.status = 201
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: update service
  .patch("/my-clinic/services/:serviceId", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const parsed = updateServiceBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      await updateService(clinicId, params.serviceId, parsed.data)
      set.status = 200
      return { success: true, data: { message: "Service updated successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: set service active/inactive
  .patch("/my-clinic/services/:serviceId/status", async ({ auth, params, body, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      const isActive = (body as { isActive?: boolean })?.isActive === true
      await setServiceStatus(clinicId, params.serviceId, isActive)
      set.status = 200
      return { success: true, data: { message: isActive ? "Service activated" : "Service set inactive" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Clinic owner: delete service
  .delete("/my-clinic/services/:serviceId", async ({ auth, params, set }) => {
    const clinicId = await resolveClinicIdForOwner(auth)
    if (!clinicId) {
      set.status = 403
      return { success: false, error: "Forbidden: clinic owner only" }
    }
    try {
      await deleteService(clinicId, params.serviceId)
      set.status = 200
      return { success: true, data: { message: "Service deleted successfully" } }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Create clinic endpoint (platform admin only)
  .post("/create", async ({ body, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const parsed = createClinicBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await createClinic(parsed.data)
      set.status = 201
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Get all clinics endpoint (protected — platform admin)
  .get("/", async ({ query, set, auth }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const page = parseInt(query.page as string) || 1
    const limit = parseInt(query.limit as string) || 100
    const search = query.search as string | undefined
    const result = await getClinics(page, limit, search)
    set.status = 200
    return { success: true, data: result }
  })
  // Get single clinic details endpoint (protected — platform admin)
  .get("/:id", async ({ params, set, auth }) => {
    if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
    const result = await getClinicDetails(params.id)
    set.status = 200
    return { success: true, data: result }
  })
  // Platform admin: update clinic core fields
  .patch("/:id", async ({ params, body, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const parsed = adminUpdateClinicBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await adminUpdateClinic(params.id, parsed.data)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Platform admin: update clinic owner username / password / display name
  .patch("/:id/owners/:ownerId", async ({ params, body, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const parsed = adminUpdateOwnerBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await adminUpdateClinicOwner(params.id, params.ownerId, parsed.data)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Stop clinic (soft delete) endpoint (protected)
  .patch("/:id/stop", async ({ params, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const result = await stopClinic(params.id)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Activate clinic endpoint (protected)
  .patch("/:id/activate", async ({ params, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const result = await activateClinic(params.id)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Delete clinic permanently endpoint (protected)
  .delete("/:id", async ({ params, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const result = await permanentlyDeleteClinic(params.id)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Change clinic plan endpoint (protected)
  .patch("/:id/plan", async ({ params, body, set, auth }) => {
    try {
      if (!isPlatformAdmin(auth.role)) throw unauthorized("Admin only")
      const parsed = changePlanBodySchema.safeParse(body ?? {})
      if (!parsed.success) {
        set.status = 400
        return {
          success: false,
          error: "Validation failed",
          code: "VALIDATION_ERROR",
          details: parsed.error.flatten().fieldErrors,
        }
      }
      const result = await changeClinicPlan(params.id, parsed.data)
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      if (error.statusCode) {
        set.status = error.statusCode
        return { success: false, error: error.message, code: error.code }
      }
      set.status = 500
      return { success: false, error: "Internal server error" }
    }
  })
  // Migration: update all clinics with latest plan limits (run once)
  .post("/migrate-plan-limits", async ({ set }) => {
    try {
      const result = await runPlanLimitsMigration()
      set.status = 200
      return { success: true, data: result }
    } catch (error: any) {
      set.status = 500
      return { success: false, error: error.message || "Migration failed" }
    }
  })