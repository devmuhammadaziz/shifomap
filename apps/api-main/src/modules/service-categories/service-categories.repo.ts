import { ObjectId } from "mongodb"
import { getDb, SERVICE_CATEGORIES_COLLECTION, CLINICS_COLLECTION } from "@/db/mongo"
import { toObjectId } from "@/common/utils/id"
import type { ClinicCategory, ClinicDoc } from "@/modules/clinics/clinics.model"
import {
  DEFAULT_SERVICE_CATEGORIES,
  toNameKey,
  type ServiceCategoryDoc,
} from "./service-categories.model"

let migratePromise: Promise<void> | null = null

export async function findServiceCategoryById(id: string): Promise<ServiceCategoryDoc | null> {
  if (!ObjectId.isValid(id)) return null
  const db = getDb()
  return db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
    _id: toObjectId(id),
    deletedAt: null,
  })
}

export async function findActiveServiceCategoryById(id: string): Promise<ServiceCategoryDoc | null> {
  const doc = await findServiceCategoryById(id)
  if (!doc || !doc.isActive) return null
  return doc
}

export async function listServiceCategories(opts?: {
  includeInactive?: boolean
}): Promise<ServiceCategoryDoc[]> {
  await ensureServiceCategoriesReady()
  const db = getDb()
  const filter: Record<string, unknown> = { deletedAt: null }
  if (!opts?.includeInactive) filter.isActive = true
  return db
    .collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION)
    .find(filter)
    .sort({ sortOrder: 1, name: 1 })
    .toArray()
}

export async function createServiceCategory(input: {
  name: string
  sortOrder?: number
  isActive?: boolean
}): Promise<ServiceCategoryDoc> {
  const db = getDb()
  const now = new Date()
  const name = input.name.trim()
  const nameKey = toNameKey(name)
  const existing = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
    nameKey,
    deletedAt: null,
  })
  if (existing) {
    const err = new Error("Category with this name already exists") as Error & { code?: string }
    err.code = "DUPLICATE"
    throw err
  }
  const count = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).countDocuments({
    deletedAt: null,
  })
  const doc: ServiceCategoryDoc = {
    _id: new ObjectId(),
    name,
    nameKey,
    sortOrder: input.sortOrder ?? count,
    isActive: input.isActive !== false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).insertOne(doc)
  return doc
}

export async function updateServiceCategory(
  id: string,
  patch: { name?: string; sortOrder?: number; isActive?: boolean }
): Promise<ServiceCategoryDoc | null> {
  if (!ObjectId.isValid(id)) return null
  const db = getDb()
  const _id = toObjectId(id)
  const existing = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
    _id,
    deletedAt: null,
  })
  if (!existing) return null

  const set: Partial<ServiceCategoryDoc> = { updatedAt: new Date() }
  if (patch.name !== undefined) {
    const name = patch.name.trim()
    const nameKey = toNameKey(name)
    const clash = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
      nameKey,
      deletedAt: null,
      _id: { $ne: _id },
    })
    if (clash) {
      const err = new Error("Category with this name already exists") as Error & { code?: string }
      err.code = "DUPLICATE"
      throw err
    }
    set.name = name
    set.nameKey = nameKey
  }
  if (patch.sortOrder !== undefined) set.sortOrder = patch.sortOrder
  if (patch.isActive !== undefined) set.isActive = patch.isActive

  await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).updateOne({ _id }, { $set: set })
  return db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({ _id })
}

export async function softDeleteServiceCategory(id: string): Promise<boolean> {
  if (!ObjectId.isValid(id)) return false
  const db = getDb()
  const res = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).updateOne(
    { _id: toObjectId(id), deletedAt: null },
    { $set: { deletedAt: new Date(), updatedAt: new Date(), isActive: false } }
  )
  return res.matchedCount > 0
}

async function upsertByName(name: string, sortOrder: number): Promise<ServiceCategoryDoc> {
  const db = getDb()
  const nameKey = toNameKey(name)
  const existing = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
    nameKey,
    deletedAt: null,
  })
  if (existing) return existing
  const now = new Date()
  const doc: ServiceCategoryDoc = {
    _id: new ObjectId(),
    name: name.trim(),
    nameKey,
    sortOrder,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  try {
    await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).insertOne(doc)
    return doc
  } catch {
    const again = await db.collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION).findOne({
      nameKey,
      deletedAt: null,
    })
    if (again) return again
    throw new Error("Failed to upsert service category")
  }
}

/**
 * Seed defaults, harvest clinic-local category names, remap service.categoryId → global ids.
 */
export async function ensureServiceCategoriesReady(): Promise<void> {
  if (!migratePromise) {
    migratePromise = runMigration().catch((err) => {
      migratePromise = null
      throw err
    })
  }
  await migratePromise
}

async function runMigration(): Promise<void> {
  const db = getDb()

  for (let i = 0; i < DEFAULT_SERVICE_CATEGORIES.length; i++) {
    await upsertByName(DEFAULT_SERVICE_CATEGORIES[i], i)
  }

  const clinics = await db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .find(
      { deletedAt: null },
      { projection: { categories: 1, services: 1 } }
    )
    .toArray()

  const extraNames = new Set<string>()
  for (const clinic of clinics) {
    for (const cat of clinic.categories ?? []) {
      if (cat?.name?.trim()) extraNames.add(cat.name.trim())
    }
  }

  let sortBase = DEFAULT_SERVICE_CATEGORIES.length
  for (const name of extraNames) {
    await upsertByName(name, sortBase++)
  }

  const allGlobal = await db
    .collection<ServiceCategoryDoc>(SERVICE_CATEGORIES_COLLECTION)
    .find({ deletedAt: null })
    .toArray()
  const byKey = new Map(allGlobal.map((c) => [c.nameKey, c]))

  for (const clinic of clinics) {
    const localCats = clinic.categories ?? []
    if (!localCats.length && !(clinic.services ?? []).length) continue

    const localToGlobal = new Map<string, ObjectId>()
    for (const cat of localCats as ClinicCategory[]) {
      const global = byKey.get(toNameKey(cat.name))
      if (global) localToGlobal.set(cat._id.toHexString(), global._id)
    }

    const services = clinic.services ?? []
    let changed = false
    const nextServices = services.map((svc) => {
      const localId = svc.categoryId?.toHexString?.() ?? String(svc.categoryId)
      const mapped = localToGlobal.get(localId)
      if (!mapped) return svc
      if (svc.categoryId?.equals?.(mapped)) return svc
      changed = true
      return { ...svc, categoryId: mapped }
    })

    if (changed || localCats.length > 0) {
      await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
        { _id: clinic._id },
        {
          $set: {
            ...(changed ? { services: nextServices } : {}),
            categories: [],
            updatedAt: new Date(),
          },
        }
      )
    }
  }
}
