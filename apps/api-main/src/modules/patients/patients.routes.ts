import { Elysia } from "elysia"
import {
  authGoogleBodySchema,
  authPhoneBodySchema,
  authPhonePasswordBodySchema,
  authTelegramBotBodySchema,
  updateTelegramBotProfileBodySchema,
  authTelegramWebappBodySchema,
  createTelegramLoginCodeBodySchema,
  authTelegramLoginCodeBodySchema,
  completeProfileBodySchema,
  updatePatientBodySchema,
  changePatientPasswordBodySchema,
  registerExpoPushTokenBodySchema,
} from "./patients.model"
import {
  authGoogle,
  authPhone,
  authPhonePassword,
  authTelegramBot,
  updateProfileFromTelegramBot,
  authTelegramWebapp,
  createTelegramLoginCode,
  authTelegramLoginCode,
  assertTelegramBotSecret,
  getMe,
  completeProfile,
  updateMe,
  changePatientPassword,
  deleteMe,
  registerPatientExpoPushToken,
  refreshPatientSession,
} from "./patients.service"
import { AUTH_ERROR_CODES, requirePatientAuth } from "@/common/middleware/auth"
import { unauthorized } from "@/common/errors"
import { logger } from "@/common/logger"

export const patientsRoutes = new Elysia({ prefix: "/patients" })
  // POST /v1/patients/auth/google - Google OAuth (body: { idToken })
  .post("/auth/google", async ({ body, set }) => {
    const parsed = authGoogleBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await authGoogle(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/auth/phone - Phone auth (body: { phone }, optional header X-Preferred-Language: uz|ru|en)
  .post("/auth/phone", async ({ body, request, set }) => {
    logger.info("[patients] POST /auth/phone received", { body: body ?? {} })
    const parsed = authPhoneBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      logger.warn("[patients] POST /auth/phone validation failed", {
        errors: parsed.error.flatten().fieldErrors,
      })
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const lang = (request.headers.get("x-preferred-language") ?? "uz") as "uz" | "ru" | "en"
    logger.info("[patients] POST /auth/phone calling authPhone", {
      phone: parsed.data.phone,
      preferredLanguage: lang,
    })
    try {
      const result = await authPhone(parsed.data, lang)
      logger.info("[patients] POST /auth/phone success", {
        patientId: result.patient._id,
        needsProfile: result.needsProfile,
      })
      set.status = 200
      return { success: true, data: result }
    } catch (err) {
      logger.error("[patients] POST /auth/phone error", {
        err: err instanceof Error ? err.message : String(err),
      })
      throw err
    }
  })
  // POST /v1/patients/auth/phone-password - Phone + password (login or signup; one field sets or verifies password)
  .post("/auth/phone-password", async ({ body, request, set }) => {
    const parsed = authPhonePasswordBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const lang = (request.headers.get("x-preferred-language") ?? "uz") as "uz" | "ru" | "en"
    try {
      const result = await authPhonePassword(parsed.data, lang)
      set.status = 200
      return { success: true, data: result }
    } catch (err) {
      logger.error("[patients] POST /auth/phone-password error", {
        err: err instanceof Error ? err.message : String(err),
      })
      throw err
    }
  })
  // POST /v1/patients/auth/refresh - Bearer token (may be expired within grace window) → new token
  .post("/auth/refresh", async ({ request, set }) => {
    const header = request.headers.get("authorization") ?? ""
    const token = /^Bearer\s+(.+)$/i.exec(header.trim())?.[1]?.trim()
    if (!token) {
      throw unauthorized("Missing or invalid Authorization header", AUTH_ERROR_CODES.missing)
    }
    const result = await refreshPatientSession(token)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/auth/telegram-bot — telegram-bot upsert (X-Bot-Secret)
  .post("/auth/telegram-bot", async ({ body, request, set }) => {
    assertTelegramBotSecret(request.headers.get("x-bot-secret"))
    const parsed = authTelegramBotBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await authTelegramBot(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // PATCH /v1/patients/auth/telegram-bot/profile — bot settings sync → patient
  .patch("/auth/telegram-bot/profile", async ({ body, request, set }) => {
    assertTelegramBotSecret(request.headers.get("x-bot-secret"))
    const parsed = updateTelegramBotProfileBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await updateProfileFromTelegramBot(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/auth/telegram-webapp — Mini App initData → patient JWT
  .post("/auth/telegram-webapp", async ({ body, set }) => {
    const parsed = authTelegramWebappBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await authTelegramWebapp(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/auth/telegram-login-code/create — bot mints one-time Mini App code
  .post("/auth/telegram-login-code/create", async ({ body, request, set }) => {
    assertTelegramBotSecret(request.headers.get("x-bot-secret"))
    const parsed = createTelegramLoginCodeBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await createTelegramLoginCode(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/auth/telegram-login-code — Mini App exchanges code → JWT
  .post("/auth/telegram-login-code", async ({ body, set }) => {
    const parsed = authTelegramLoginCodeBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await authTelegramLoginCode(parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  .use(requirePatientAuth)
  // POST /v1/patients/me/complete - Complete profile after phone signup (body: fullName, gender, age)
  .post("/me/complete", async ({ body, auth, set }) => {
    const parsed = completeProfileBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await completeProfile(auth.sub, parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // GET /v1/patients/me
  .get("/me", async ({ auth, set }) => {
    const result = await getMe(auth.sub)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/me/push-token — register Expo Push token (doctor chat, etc.)
  .post("/me/push-token", async ({ body, auth, set }) => {
    const parsed = registerExpoPushTokenBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    await registerPatientExpoPushToken(auth.sub, parsed.data.expoPushToken)
    set.status = 200
    return { success: true }
  })
  // PATCH /v1/patients/me
  .patch("/me", async ({ body, auth, set }) => {
    const parsed = updatePatientBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await updateMe(auth.sub, parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // POST /v1/patients/me/change-password
  .post("/me/change-password", async ({ body, auth, set }) => {
    const parsed = changePatientPasswordBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      set.status = 400
      return {
        success: false,
        error: "Validation failed",
        code: "VALIDATION_ERROR",
        details: parsed.error.flatten().fieldErrors,
      }
    }
    const result = await changePatientPassword(auth.sub, parsed.data)
    set.status = 200
    return { success: true, data: result }
  })
  // DELETE /v1/patients/me
  .delete("/me", async ({ auth, set }) => {
    const result = await deleteMe(auth.sub)
    set.status = 200
    return result
  })
