import { ObjectId } from "mongodb"
import { z } from "zod"

export interface ServiceCategoryDoc {
  _id: ObjectId
  name: string
  /** Lowercase trimmed name for uniqueness */
  nameKey: string
  sortOrder: number
  isActive: boolean
  createdAt: Date
  updatedAt: Date
  deletedAt: Date | null
}

export const DEFAULT_SERVICE_CATEGORIES = [
  "Poliklinika (shifokor qabul)",
  "Diagnostika",
  "Laboratoriya",
  "Jarrohlik (operatsiyalar)",
  "Statsionar (yotib davolanish)",
  "Fizioterapiya va reabilitatsiya",
  "Stomatologiya",
  "Dermatokosmetologiya",
] as const

export const createServiceCategoryBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
})
export type CreateServiceCategoryBody = z.infer<typeof createServiceCategoryBodySchema>

export const updateServiceCategoryBodySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
})
export type UpdateServiceCategoryBody = z.infer<typeof updateServiceCategoryBodySchema>

export function toNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ")
}

export function mapServiceCategory(doc: ServiceCategoryDoc) {
  return {
    _id: doc._id.toHexString(),
    name: doc.name,
    sortOrder: doc.sortOrder,
    isActive: doc.isActive,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}
