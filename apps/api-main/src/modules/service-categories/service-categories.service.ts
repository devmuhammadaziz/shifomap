import { badRequest, conflict, notFound } from "@/common/errors"
import {
  createServiceCategory,
  ensureServiceCategoriesReady,
  findServiceCategoryById,
  listServiceCategories,
  softDeleteServiceCategory,
  updateServiceCategory,
} from "./service-categories.repo"
import {
  mapServiceCategory,
  type CreateServiceCategoryBody,
  type UpdateServiceCategoryBody,
} from "./service-categories.model"

export async function listPublicServiceCategories() {
  await ensureServiceCategoriesReady()
  const docs = await listServiceCategories({ includeInactive: false })
  return docs.map(mapServiceCategory)
}

export async function listAdminServiceCategories() {
  await ensureServiceCategoriesReady()
  const docs = await listServiceCategories({ includeInactive: true })
  return docs.map(mapServiceCategory)
}

export async function createAdminServiceCategory(body: CreateServiceCategoryBody) {
  try {
    const doc = await createServiceCategory({
      name: body.name,
      sortOrder: body.sortOrder,
      isActive: body.isActive,
    })
    return mapServiceCategory(doc)
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "DUPLICATE") {
      throw conflict("Category with this name already exists")
    }
    throw e
  }
}

export async function updateAdminServiceCategory(id: string, body: UpdateServiceCategoryBody) {
  try {
    const doc = await updateServiceCategory(id, body)
    if (!doc) throw notFound("Category not found")
    return mapServiceCategory(doc)
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === "DUPLICATE") {
      throw conflict("Category with this name already exists")
    }
    throw e
  }
}

export async function deleteAdminServiceCategory(id: string) {
  const ok = await softDeleteServiceCategory(id)
  if (!ok) throw notFound("Category not found")
  return { message: "Category deleted successfully" }
}

export async function assertActiveServiceCategory(categoryId: string) {
  const doc = await findServiceCategoryById(categoryId)
  if (!doc || doc.deletedAt) throw notFound("Category not found")
  if (!doc.isActive) throw badRequest("Category is inactive")
  return doc
}
