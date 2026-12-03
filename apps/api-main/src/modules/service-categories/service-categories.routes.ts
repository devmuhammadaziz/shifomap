import { Elysia } from "elysia"
import { requireAuth } from "@/common/middleware/auth"
import { badRequest, unauthorized } from "@/common/errors"
import {
  createServiceCategoryBodySchema,
  updateServiceCategoryBodySchema,
} from "./service-categories.model"
import {
  createAdminServiceCategory,
  deleteAdminServiceCategory,
  listAdminServiceCategories,
  listPublicServiceCategories,
  updateAdminServiceCategory,
} from "./service-categories.service"

function isAdmin(role?: string) {
  return role === "SUPER_ADMIN_SHIFO" || role === "admin"
}

/** Public list — clinics + mobile pick from these when creating/filtering services */
export const serviceCategoriesPublicRoutes = new Elysia({ prefix: "/service-categories" }).get(
  "/",
  async ({ set }) => {
    const items = await listPublicServiceCategories()
    set.status = 200
    return { success: true, data: { items } }
  }
)

/** Platform admin CRUD */
export const serviceCategoriesAdminRoutes = new Elysia({ prefix: "/service-categories/admin" })
  .use(requireAuth)
  .get("/", async ({ auth, set }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const items = await listAdminServiceCategories()
    set.status = 200
    return { success: true, data: { items } }
  })
  .post("/", async ({ auth, body, set }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const parsed = createServiceCategoryBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      throw badRequest("Validation failed", "VALIDATION_ERROR")
    }
    const item = await createAdminServiceCategory(parsed.data)
    set.status = 201
    return { success: true, data: { item } }
  })
  .patch("/:id", async ({ auth, params, body, set }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const parsed = updateServiceCategoryBodySchema.safeParse(body ?? {})
    if (!parsed.success) {
      throw badRequest("Validation failed", "VALIDATION_ERROR")
    }
    const item = await updateAdminServiceCategory(params.id, parsed.data)
    set.status = 200
    return { success: true, data: { item } }
  })
  .delete("/:id", async ({ auth, params, set }) => {
    if (!isAdmin(auth.role)) throw unauthorized("Admin only")
    const result = await deleteAdminServiceCategory(params.id)
    set.status = 200
    return { success: true, data: result }
  })

export const serviceCategoriesRoutes = new Elysia()
  .use(serviceCategoriesPublicRoutes)
  .use(serviceCategoriesAdminRoutes)
