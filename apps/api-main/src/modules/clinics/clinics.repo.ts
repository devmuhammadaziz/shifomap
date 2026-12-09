import { ObjectId } from "mongodb"
import { getDb, CLINICS_COLLECTION, REVIEWS_COLLECTION, SERVICE_CATEGORIES_COLLECTION } from "@/db/mongo"
import type { ClinicDoc, ClinicOwner, ClinicBranch, ClinicDoctor, ClinicCategory, ClinicService } from "./clinics.model"
import { toObjectId } from "@/common/utils/id"
import { badRequest, conflict, notFound } from "@/common/errors"
import { getDualLangSearchPattern } from "@/common/utils/transliterate"

import {
  STANDARD_PLAN_LIMITS,
  buildStandardPlan,
  type BillingMode,
} from "./plan.constants"

export interface InsertClinicInput {
  clinicDisplayName: string
  clinicUniqueName: string
  billingMode: BillingMode
  trialDays?: number
  owner: {
    userName: string
    displayName: string
    passwordHash: string
  }
}

/** @deprecated use STANDARD_PLAN_LIMITS — kept for older call sites */
export const PLAN_LIMITS = {
  starter: STANDARD_PLAN_LIMITS,
  pro: STANDARD_PLAN_LIMITS,
  standard: STANDARD_PLAN_LIMITS,
} as const

/**
 * Migrate all existing clinics to the single standard plan limits
 */
export async function migratePlanLimits(): Promise<{ updated: number }> {
  const db = getDb()
  const now = new Date()

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateMany(
    { deletedAt: null },
    {
      $set: {
        "plan.type": "standard",
        "plan.limits": STANDARD_PLAN_LIMITS,
        "plan.priceMonthly": 350_000,
        "plan.currency": "UZS",
        updatedAt: now,
      },
    }
  )

  return { updated: result.modifiedCount }
}

/**
 * Insert a new clinic with initial owner
 */
export async function insertClinic(input: InsertClinicInput): Promise<ClinicDoc> {
  const db = getDb()
  const now = new Date()

  const owner: ClinicOwner = {
    _id: new ObjectId(),
    adminId: new ObjectId(),
    role: "owner",
    userName: input.owner.userName.toLowerCase(),
    displayName: input.owner.displayName,
    security: {
      passwordHash: input.owner.passwordHash,
      passwordUpdatedAt: now,
      lastLoginAt: null,
      lastLoginIP: null,
    },
    addedAt: now,
    removedAt: null,
    isActive: true,
  }

  const doc: Omit<ClinicDoc, "_id"> = {
    clinicDisplayName: input.clinicDisplayName,
    clinicUniqueName: input.clinicUniqueName.toLowerCase(),
    status: "active",
    category: [],
    branding: {
      logoUrl: null,
      coverUrl: null,
    },
    contacts: {
      phone: null,
      email: null,
      telegram: null,
    },
    description: {
      short: null,
      full: null,
    },
    plan: buildStandardPlan({
      billingMode: input.billingMode,
      trialDays: input.trialDays,
      startedAt: now,
    }),
    ranking: {
      score: 0,
      boosted: false,
      updatedAt: now,
    },
    rating: {
      avg: 0,
      count: 0,
    },
    owners: [owner],
    branches: [],
    services: [],
    doctors: [],
    categories: [],
    stats: {
      branchesCount: 0,
      servicesCount: 0,
      doctorsCount: 0,
      adminsCount: 1,
      bookingsTotal: 0,
      completedBookings: 0,
      updatedAt: now,
    },
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).insertOne(doc as ClinicDoc)
  const inserted = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: result.insertedId })

  if (!inserted) throw badRequest("Insert failed")
  return inserted
}

/**
 * Find clinic by unique name
 */
export async function findClinicByUniqueName(uniqueName: string): Promise<ClinicDoc | null> {
  const db = getDb()
  return db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .findOne({ clinicUniqueName: uniqueName.toLowerCase(), deletedAt: null })
}

/**
 * Find clinic owner by username (across all clinics)
 */
export async function findClinicOwnerByUsername(
  username: string
): Promise<{ clinic: ClinicDoc; owner: ClinicOwner } | null> {
  const db = getDb()
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({
    "owners.userName": username.toLowerCase(),
    "owners.isActive": true,
    deletedAt: null,
  })

  if (!clinic) return null

  const owner = clinic.owners.find((o) => o.userName.toLowerCase() === username.toLowerCase() && o.isActive)

  if (!owner) return null

  return { clinic, owner }
}

/**
 * Find clinic ID by owner ID (for clinic owner JWT that may not have clinicId)
 */
export async function findClinicIdByOwnerId(ownerId: string): Promise<string | null> {
  const db = getDb()
  let id: ObjectId
  try {
    id = toObjectId(ownerId)
  } catch {
    return null
  }
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({
    "owners._id": id,
    "owners.isActive": true,
    deletedAt: null,
  })
  return clinic ? clinic._id.toHexString() : null
}

/**
 * Update owner last login
 */
export async function updateOwnerLastLogin(
  clinicId: ObjectId,
  ownerId: ObjectId,
  ip: string | null
): Promise<void> {
  const db = getDb()
  const now = new Date()

  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: clinicId, "owners._id": ownerId },
    {
      $set: {
        "owners.$.security.lastLoginAt": now,
        "owners.$.security.lastLoginIP": ip ?? null,
        updatedAt: now,
      },
    }
  )
}

export interface AddOwnerInput {
  userName: string
  displayName: string
  passwordHash: string
  role: "admin" | "super_admin"
}

/**
 * Add an owner (admin/super_admin) to a clinic. Checks maxAdmins limit and unique userName.
 */
export async function addOwnerToClinic(
  clinicId: string,
  input: AddOwnerInput
): Promise<ClinicOwner> {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()

  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: id })
  if (!clinic) throw notFound("Clinic not found")

  const currentCount = clinic.owners?.length ?? 0
  const maxAdmins = clinic.plan?.limits?.maxAdmins ?? 1
  if (currentCount >= maxAdmins) {
    throw badRequest(`Plan limit: max ${maxAdmins} admin(s) allowed`)
  }

  const userNameLower = input.userName.toLowerCase()
  const existing = await findClinicOwnerByUsername(userNameLower)
  if (existing) throw conflict("Username already exists")

  const owner: ClinicOwner = {
    _id: new ObjectId(),
    adminId: new ObjectId(),
    role: input.role,
    userName: userNameLower,
    displayName: input.displayName,
    security: {
      passwordHash: input.passwordHash,
      passwordUpdatedAt: now,
      lastLoginAt: null,
      lastLoginIP: null,
    },
    addedAt: now,
    removedAt: null,
    isActive: true,
  }

  const newCount = currentCount + 1
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: id },
    {
      $push: { owners: owner },
      $set: {
        "stats.adminsCount": newCount,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )

  return owner
}

/**
 * Set owner (admin) active/inactive in a clinic
 */
export async function setOwnerStatusInClinic(
  clinicId: string,
  ownerId: string,
  isActive: boolean
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const oId = toObjectId(ownerId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "owners._id": oId },
    {
      $set: {
        "owners.$.isActive": isActive,
        "owners.$.removedAt": isActive ? null : now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Remove an owner (admin/super_admin only, not owner) from a clinic. Cannot remove the last owner or role "owner".
 */
export async function removeOwnerFromClinic(clinicId: string, ownerId: string): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const oId = toObjectId(ownerId)
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) return false
  const target = (clinic.owners ?? []).find((o) => o._id.equals(oId))
  if (!target) return false
  if (target.role === "owner") return false
  const newOwners = (clinic.owners ?? []).filter((o) => !o._id.equals(oId))
  if (newOwners.length === 0) return false
  if (newOwners.length === clinic.owners?.length) return false
  const now = new Date()
  const newCount = newOwners.length
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $set: {
        owners: newOwners,
        "stats.adminsCount": newCount,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Get all clinics (paginated) - including inactive with optional search
 */
export async function getAllClinics(skip: number = 0, limit: number = 100, search?: string): Promise<ClinicDoc[]> {
  const db = getDb()

  // Build search filter if search query is provided
  const searchFilter = search ? {
    $or: [
      { clinicDisplayName: { $regex: search, $options: "i" } },
      { clinicUniqueName: { $regex: search, $options: "i" } },
      { "owners.displayName": { $regex: search, $options: "i" } },
      { "owners.userName": { $regex: search, $options: "i" } },
    ]
  } : {}

  return db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .find(searchFilter) // Show all clinics including inactive with search
    .sort({ status: 1, createdAt: -1 }) // Sort by status (active first) then by creation date
    .skip(skip)
    .limit(limit)
    .toArray()
}

/**
 * Count all clinics (including inactive) with optional search
 */
export async function countClinics(search?: string): Promise<number> {
  const db = getDb()

  // Build search filter if search query is provided
  const searchFilter = search ? {
    $or: [
      { clinicDisplayName: { $regex: search, $options: "i" } },
      { clinicUniqueName: { $regex: search, $options: "i" } },
      { "owners.displayName": { $regex: search, $options: "i" } },
      { "owners.userName": { $regex: search, $options: "i" } },
    ]
  } : {}

  return db.collection<ClinicDoc>(CLINICS_COLLECTION).countDocuments(searchFilter)
}

/**
 * Find clinic by ID (including inactive)
 */
export async function findClinicById(clinicId: ObjectId): Promise<ClinicDoc | null> {
  const db = getDb()
  return db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: clinicId })
}

/** Minimal clinic fields for public list (active only) */
export interface ClinicDocPublicListProjection {
  _id: ObjectId
  clinicDisplayName: string
  branding: { logoUrl: string | null; coverUrl: string | null }
  stats: { servicesCount: number; branchesCount: number }
  category: string[]
  categories?: ClinicCategory[]
  services?: Array<{ categoryId: ObjectId; isActive?: boolean }>
  description: { short: string | null; full: string | null }
  rating: { avg: number; count: number }
  settings?: ClinicDoc["settings"]
  branches?: Array<{
    _id: import('mongodb').ObjectId
    name: string
    address: { city: string; street: string; geo: { lat: number; lng: number } }
    workingHours?: Array<{ day: number; from: string; to: string }>
    isActive: boolean
  }>
}

/**
 * Find active clinics for public list (no auth)
 */
export async function findActiveClinicsForPublic(limit: number = 100): Promise<ClinicDocPublicListProjection[]> {
  const db = getDb()
  return db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .find(
      { status: "active", deletedAt: null },
      {
        projection: {
          _id: 1,
          clinicDisplayName: 1,
          "branding.logoUrl": 1,
          "branding.coverUrl": 1,
          "stats.servicesCount": 1,
          "stats.branchesCount": 1,
          category: 1,
          categories: 1,
          "services.categoryId": 1,
          "services.isActive": 1,
          "description.short": 1,
          "description.full": 1,
          "rating.avg": 1,
          "rating.count": 1,
          settings: 1,
          branches: 1,
        },
      }
    )
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray() as Promise<ClinicDocPublicListProjection[]>
}

/**
 * Search active clinics for public (no auth)
 */
export async function searchClinicsPublic(q: string, limit: number = 10): Promise<ClinicDocPublicListProjection[]> {
  const db = getDb()
  const searchPattern = getDualLangSearchPattern(q)

  return db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .find(
      {
        status: "active",
        deletedAt: null,
        $or: [
          { clinicDisplayName: { $regex: searchPattern, $options: "i" } },
          { clinicUniqueName: { $regex: searchPattern, $options: "i" } },
          { "description.short": { $regex: searchPattern, $options: "i" } },
          { "branches.address.city": { $regex: searchPattern, $options: "i" } },
          { "branches.address.street": { $regex: searchPattern, $options: "i" } },
          { "branches.name": { $regex: searchPattern, $options: "i" } },
        ],
      },
      {
        projection: {
          _id: 1,
          clinicDisplayName: 1,
          "branding.logoUrl": 1,
          "branding.coverUrl": 1,
          "stats.servicesCount": 1,
          "stats.branchesCount": 1,
          category: 1,
          categories: 1,
          "services.categoryId": 1,
          "services.isActive": 1,
          "description.short": 1,
          "description.full": 1,
          "rating.avg": 1,
          "rating.count": 1,
          settings: 1,
          branches: 1,
        },
      }
    )
    .sort({ "rating.avg": -1, clinicDisplayName: 1 })
    .limit(limit)
    .toArray() as Promise<ClinicDocPublicListProjection[]>
}

/**
 * Platform admin: update clinic display/unique name, ranking, contacts, description
 */
export async function adminUpdateClinicFields(
  clinicId: string,
  input: {
    clinicDisplayName?: string
    clinicUniqueName?: string
    rankingScore?: number
    contacts?: { phone?: string | null; email?: string | null; telegram?: string | null }
    description?: { short?: string | null; full?: string | null }
  }
): Promise<boolean> {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()
  const set: Record<string, unknown> = { updatedAt: now }

  if (input.clinicDisplayName !== undefined) set.clinicDisplayName = input.clinicDisplayName
  if (input.clinicUniqueName !== undefined) set.clinicUniqueName = input.clinicUniqueName.toLowerCase()
  if (input.rankingScore !== undefined) {
    set["ranking.score"] = input.rankingScore
    set["ranking.updatedAt"] = now
  }
  if (input.contacts !== undefined) {
    if (input.contacts.phone !== undefined) set["contacts.phone"] = input.contacts.phone
    if (input.contacts.email !== undefined) {
      set["contacts.email"] = input.contacts.email === "" ? null : input.contacts.email
    }
    if (input.contacts.telegram !== undefined) set["contacts.telegram"] = input.contacts.telegram
  }
  if (input.description !== undefined) {
    if (input.description.short !== undefined) set["description.short"] = input.description.short
    if (input.description.full !== undefined) set["description.full"] = input.description.full
  }

  if (Object.keys(set).length <= 1) return true
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne({ _id: id }, { $set: set })
  return result.matchedCount > 0
}

/**
 * Platform admin: update owner display name / username / password hash
 */
export async function updateOwnerCredentialsInClinic(
  clinicId: string,
  ownerId: string,
  input: {
    displayName?: string
    userName?: string
    passwordHash?: string
  }
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const oId = toObjectId(ownerId)
  const now = new Date()
  const set: Record<string, unknown> = { updatedAt: now }

  if (input.displayName !== undefined) set["owners.$.displayName"] = input.displayName
  if (input.userName !== undefined) set["owners.$.userName"] = input.userName.toLowerCase()
  if (input.passwordHash !== undefined) {
    set["owners.$.security.passwordHash"] = input.passwordHash
    set["owners.$.security.passwordUpdatedAt"] = now
  }

  if (Object.keys(set).length <= 1) return true
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "owners._id": oId },
    { $set: set }
  )
  return result.matchedCount > 0
}

/**
 * Update clinic info (branding, contacts, description)
 */
export async function updateClinicInfo(
  clinicId: string,
  input: {
    branding?: { logoUrl?: string | null; coverUrl?: string | null }
    contacts?: { phone?: string | null; email?: string | null; telegram?: string | null }
    description?: { short?: string | null; full?: string | null }
  }
): Promise<boolean> {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()
  const set: Record<string, unknown> = { updatedAt: now }

  if (input.branding !== undefined) {
    if (input.branding.logoUrl !== undefined) set["branding.logoUrl"] = input.branding.logoUrl
    if (input.branding.coverUrl !== undefined) set["branding.coverUrl"] = input.branding.coverUrl
  }
  if (input.contacts !== undefined) {
    if (input.contacts.phone !== undefined) set["contacts.phone"] = input.contacts.phone
    if (input.contacts.email !== undefined) set["contacts.email"] = input.contacts.email
    if (input.contacts.telegram !== undefined) set["contacts.telegram"] = input.contacts.telegram
  }
  if (input.description !== undefined) {
    if (input.description.short !== undefined) set["description.short"] = input.description.short
    if (input.description.full !== undefined) set["description.full"] = input.description.full
  }

  if (Object.keys(set).length <= 1) return true // only updatedAt
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: id },
    { $set: set }
  )
  return result.modifiedCount > 0
}

/**
 * Update clinic status (for soft delete/stop)
 */
export async function updateClinicStatus(clinicId: string, status: "active" | "inactive") {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()

  const update: any = {
    status,
    updatedAt: now,
  }

  // Set deletedAt when making inactive, unset when making active
  if (status === "inactive") {
    update.deletedAt = now
  } else {
    update.deletedAt = null
  }

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: id },
    { $set: update }
  )

  return result.modifiedCount > 0
}

/**
 * Delete clinic permanently
 */
export async function deleteClinicPermanently(clinicId: string) {
  const db = getDb()
  const id = toObjectId(clinicId)

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).deleteOne({ _id: id })
  return result.deletedCount > 0
}

/**
 * Set / renew clinic subscription (single standard plan).
 */
export async function updateClinicPlan(
  clinicId: string,
  opts: { billingMode: BillingMode; trialDays?: number; currentExpiresAt?: Date | null }
) {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()
  const plan = buildStandardPlan({
    billingMode: opts.billingMode,
    trialDays: opts.trialDays,
    startedAt: now,
    currentExpiresAt: opts.billingMode === "paid" ? opts.currentExpiresAt : null,
  })

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: id },
    {
      $set: {
        plan,
        updatedAt: now,
      },
    }
  )

  return result.modifiedCount > 0
}

export interface AddBranchInput {
  name: string
  phone: string
  address: {
    city: string
    street: string
    geo: { lat: number; lng: number }
  }
  workingHours: Array<{ day: number; from: string; to: string }>
}

/**
 * Add a branch to a clinic (and bump stats.branchesCount)
 */
export async function addBranchToClinic(clinicId: string, input: AddBranchInput): Promise<ClinicBranch> {
  const db = getDb()
  const id = toObjectId(clinicId)
  const now = new Date()
  const branchId = new ObjectId()

  const branch: ClinicBranch = {
    _id: branchId,
    name: input.name,
    phone: input.phone,
    address: input.address,
    workingHours: input.workingHours,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }

  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: id })
  if (!clinic) throw notFound("Clinic not found")
  const newCount = (clinic.branches?.length ?? 0) + 1

  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: id },
    {
      $push: { branches: branch },
      $set: {
        "stats.branchesCount": newCount,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )

  return branch
}

/**
 * Update a branch by clinic id and branch id
 */
export async function updateBranchInClinic(
  clinicId: string,
  branchId: string,
  input: AddBranchInput
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const bId = toObjectId(branchId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "branches._id": bId },
    {
      $set: {
        "branches.$.name": input.name,
        "branches.$.phone": input.phone,
        "branches.$.address": input.address,
        "branches.$.workingHours": input.workingHours,
        "branches.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Set branch active/inactive by clinic id and branch id
 */
export async function setBranchStatusInClinic(
  clinicId: string,
  branchId: string,
  isActive: boolean
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const bId = toObjectId(branchId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "branches._id": bId },
    {
      $set: {
        "branches.$.isActive": isActive,
        "branches.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Remove a branch from clinic (and update stats.branchesCount)
 */
export async function removeBranchFromClinic(clinicId: string, branchId: string): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const bId = toObjectId(branchId)
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) return false
  const newBranches = (clinic.branches ?? []).filter((b) => !b._id.equals(bId))
  if (newBranches.length === clinic.branches?.length) return false
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $set: {
        branches: newBranches,
        "stats.branchesCount": newBranches.length,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

// --- Doctors ---

export interface AddDoctorInput {
  fullName: string
  username: string
  passwordHash: string
  specialty: string
  bio: string
  branchId: string
  avatarUrl?: string | null
}

/**
 * Update doctor last login
 */
export async function updateDoctorLastLogin(
  clinicId: ObjectId,
  doctorId: ObjectId,
  ip: string | null
): Promise<void> {
  const db = getDb()
  const now = new Date()
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: clinicId, "doctors._id": doctorId },
    {
      $set: {
        "doctors.$.security.lastLoginAt": now,
        "doctors.$.security.lastLoginIP": ip ?? null,
        updatedAt: now,
      },
    }
  )
}

/**
 * Find clinic and doctor by doctor username (across all clinics, for login)
 */
export async function findClinicDoctorByUsername(
  username: string
): Promise<{ clinic: ClinicDoc; doctor: ClinicDoctor } | null> {
  const db = getDb()
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({
    "doctors.username": username.toLowerCase(),
    deletedAt: null,
  })
  if (!clinic) return null
  const doctor = (clinic.doctors ?? []).find((d) => d.username.toLowerCase() === username.toLowerCase())
  if (!doctor) return null
  return { clinic, doctor }
}

/**
 * Add a doctor to a clinic (requires existing branch; updates stats.doctorsCount)
 */
export async function addDoctorToClinic(clinicId: string, input: AddDoctorInput): Promise<ClinicDoctor> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const branchId = toObjectId(input.branchId)
  const now = new Date()
  const doctorId = new ObjectId()

  const doctor: ClinicDoctor = {
    _id: doctorId,
    fullName: input.fullName,
    username: input.username.toLowerCase(),
    security: {
      passwordHash: input.passwordHash,
      passwordUpdatedAt: now,
      lastLoginAt: null,
      lastLoginIP: null,
    },
    specialty: input.specialty,
    bio: input.bio,
    avatarUrl: input.avatarUrl ?? null,
    serviceIds: [],
    branchIds: [branchId],
    isActive: true,
    homeVisitEnabled: false,
    schedule: { timezone: "Asia/Tashkent", weekly: [] },
    createdAt: now,
    updatedAt: now,
  }

  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) throw notFound("Clinic not found")
  const branchExists = (clinic.branches ?? []).some((b) => b._id.equals(branchId))
  if (!branchExists) throw notFound("Branch not found")
  const newCount = (clinic.doctors?.length ?? 0) + 1

  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $push: { doctors: doctor },
      $set: {
        "stats.doctorsCount": newCount,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return doctor
}

/**
 * Update a doctor in a clinic
 */
export async function updateDoctorInClinic(
  clinicId: string,
  doctorId: string,
  input: Partial<{
    fullName: string
    username: string
    passwordHash: string
    specialty: string
    bio: string
    branchId: string
    avatarUrl: string | null
  }>
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const dId = toObjectId(doctorId)
  const now = new Date()
  const set: Record<string, unknown> = {
    "doctors.$.updatedAt": now,
  }
  if (input.fullName != null) set["doctors.$.fullName"] = input.fullName
  if (input.username != null) set["doctors.$.username"] = input.username.toLowerCase()
  if (input.passwordHash != null) {
    set["doctors.$.security.passwordHash"] = input.passwordHash
    set["doctors.$.security.passwordUpdatedAt"] = now
  }
  if (input.specialty != null) set["doctors.$.specialty"] = input.specialty
  if (input.bio != null) set["doctors.$.bio"] = input.bio
  if (input.branchId != null) set["doctors.$.branchIds"] = [toObjectId(input.branchId)]
  if (input.avatarUrl !== undefined) set["doctors.$.avatarUrl"] = input.avatarUrl

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "doctors._id": dId },
    { $set: set }
  )
  return result.modifiedCount > 0
}

export async function setOwnerTelegramFields(
  clinicId: string,
  ownerId: string,
  fields: {
    telegramChatId?: number | null
    telegramUsername?: string | null
    notifyLang?: "uz" | "ru"
    telegramLinkedAt?: Date | null
    telegramLinkCode?: string | null
    telegramLinkExpiresAt?: Date | null
  }
): Promise<boolean> {
  const db = getDb()
  const set: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) set[`owners.$.${key}`] = value
  }
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: toObjectId(clinicId), "owners._id": toObjectId(ownerId) },
    { $set: set }
  )
  return result.matchedCount > 0
}

export async function setDoctorTelegramFields(
  clinicId: string,
  doctorId: string,
  fields: {
    telegramChatId?: number | null
    telegramUsername?: string | null
    notifyLang?: "uz" | "ru"
    telegramLinkedAt?: Date | null
    telegramLinkCode?: string | null
    telegramLinkExpiresAt?: Date | null
  }
): Promise<boolean> {
  const db = getDb()
  const now = new Date()
  const set: Record<string, unknown> = {
    "doctors.$.updatedAt": now,
  }
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) set[`doctors.$.${key}`] = value
  }
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: toObjectId(clinicId), "doctors._id": toObjectId(doctorId) },
    { $set: set }
  )
  return result.matchedCount > 0
}

/**
 * Set doctor active/inactive
 */
export async function setDoctorStatusInClinic(
  clinicId: string,
  doctorId: string,
  isActive: boolean
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const dId = toObjectId(doctorId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "doctors._id": dId },
    {
      $set: {
        "doctors.$.isActive": isActive,
        "doctors.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Update a doctor's schedule in a clinic
 */
export async function updateDoctorScheduleInClinic(
  clinicId: string,
  doctorId: string,
  schedule: { timezone: string; weekly: Array<{ day: number; from: string; to: string; lunchFrom?: string; lunchTo?: string }> }
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const dId = toObjectId(doctorId)
  const now = new Date()
  const weekly = schedule.weekly.map((w) => ({
    day: w.day,
    from: w.from,
    to: w.to,
    ...(w.lunchFrom != null && w.lunchTo != null ? { lunchFrom: w.lunchFrom, lunchTo: w.lunchTo } : {}),
  }))
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "doctors._id": dId },
    {
      $set: {
        "doctors.$.schedule": { timezone: schedule.timezone, weekly },
        "doctors.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Remove a doctor from clinic (updates stats.doctorsCount)
 */
export async function removeDoctorFromClinic(clinicId: string, doctorId: string): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const dId = toObjectId(doctorId)
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) return false
  const newDoctors = (clinic.doctors ?? []).filter((d) => !d._id.equals(dId))
  if (newDoctors.length === clinic.doctors?.length) return false
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $set: {
        doctors: newDoctors,
        "stats.doctorsCount": newDoctors.length,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

// --- Categories ---

/**
 * Add a category to a clinic
 */
export async function addCategoryToClinic(clinicId: string, name: string): Promise<ClinicCategory> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const now = new Date()
  const categoryId = new ObjectId()
  const category: ClinicCategory = {
    _id: categoryId,
    name,
    createdAt: now,
    updatedAt: now,
  }
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) throw notFound("Clinic not found")
  const currentCategories = clinic.categories ?? []
  const updated = [...currentCategories, category]
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    { $set: { categories: updated, updatedAt: now } }
  )
  return category
}

/**
 * Update a category in a clinic
 */
export async function updateCategoryInClinic(
  clinicId: string,
  categoryId: string,
  name: string
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const catId = toObjectId(categoryId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "categories._id": catId },
    {
      $set: {
        "categories.$.name": name,
        "categories.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Remove a category from a clinic
 */
export async function removeCategoryFromClinic(clinicId: string, categoryId: string): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const catId = toObjectId(categoryId)
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) return false
  const current = clinic.categories ?? []
  const updated = current.filter((c) => !c._id.equals(catId))
  if (updated.length === current.length) return false
  const now = new Date()
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    { $set: { categories: updated, updatedAt: now } }
  )
  return true
}

// --- Services --- (doctor serviceIds sync helpers)

/**
 * Add a service ID to the serviceIds array of the given doctors
 */
export async function addServiceIdToDoctors(
  clinicId: string,
  doctorIds: ObjectId[],
  serviceId: ObjectId
): Promise<void> {
  if (doctorIds.length === 0) return
  const db = getDb()
  const cId = toObjectId(clinicId)
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    { $addToSet: { "doctors.$[d].serviceIds": serviceId } },
    { arrayFilters: [{ "d._id": { $in: doctorIds } }] }
  )
}

/**
 * Remove a service ID from the serviceIds array of the given doctors
 */
export async function removeServiceIdFromDoctors(
  clinicId: string,
  doctorIds: ObjectId[],
  serviceId: ObjectId
): Promise<void> {
  if (doctorIds.length === 0) return
  const db = getDb()
  const cId = toObjectId(clinicId)
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    { $pull: { "doctors.$[d].serviceIds": serviceId } },
    { arrayFilters: [{ "d._id": { $in: doctorIds } }] }
  )
}

export interface AddServiceInput {
  title: string
  description: string
  serviceImage: string | null
  categoryId: string
  durationMin: number
  price: { amount?: number; minAmount?: number; maxAmount?: number; currency: string }
  branchIds: string[]
  doctorIds: string[]
}

/**
 * Add a service to a clinic (updates stats.servicesCount)
 */
export async function addServiceToClinic(clinicId: string, input: AddServiceInput): Promise<ClinicService> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const now = new Date()
  const serviceId = new ObjectId()
  const service: ClinicService = {
    _id: serviceId,
    title: input.title,
    description: input.description,
    serviceImage: input.serviceImage,
    categoryId: toObjectId(input.categoryId),
    durationMin: input.durationMin,
    price: input.price,
    branchIds: input.branchIds.map((id) => toObjectId(id)),
    doctorIds: input.doctorIds.map((id) => toObjectId(id)),
    isActive: true,
    createdAt: now,
    updatedAt: now,
  }
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) throw notFound("Clinic not found")
  const currentServices = clinic.services ?? []
  const newCount = currentServices.length + 1
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $push: { services: service },
      $set: { "stats.servicesCount": newCount, "stats.updatedAt": now, updatedAt: now },
    }
  )
  const doctorObjectIds = input.doctorIds.map((id) => toObjectId(id))
  await addServiceIdToDoctors(clinicId, doctorObjectIds, serviceId)
  return service
}

/**
 * Update a service in a clinic. When doctorIds change, syncs doctor.serviceIds.
 */
export async function updateServiceInClinic(
  clinicId: string,
  serviceId: string,
  input: Partial<AddServiceInput>
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const sId = toObjectId(serviceId)
  const now = new Date()

  if (input.doctorIds != null) {
    const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
    if (clinic) {
      const service = (clinic.services ?? []).find((s) => s._id.equals(sId))
      const oldDoctorIds = service?.doctorIds ?? []
      const newDoctorIds = input.doctorIds.map((id) => toObjectId(id))
      const added = newDoctorIds.filter((n) => !oldDoctorIds.some((o) => o.equals(n)))
      const removed = oldDoctorIds.filter((o) => !newDoctorIds.some((n) => n.equals(o)))
      await removeServiceIdFromDoctors(clinicId, removed, sId)
      await addServiceIdToDoctors(clinicId, added, sId)
    }
  }

  const set: Record<string, unknown> = { "services.$.updatedAt": now }
  if (input.title != null) set["services.$.title"] = input.title
  if (input.description != null) set["services.$.description"] = input.description
  if (input.serviceImage !== undefined) set["services.$.serviceImage"] = input.serviceImage
  if (input.categoryId != null) set["services.$.categoryId"] = toObjectId(input.categoryId)
  if (input.durationMin != null) set["services.$.durationMin"] = input.durationMin
  if (input.price != null) set["services.$.price"] = input.price
  if (input.branchIds != null) set["services.$.branchIds"] = input.branchIds.map((id) => toObjectId(id))
  if (input.doctorIds != null) set["services.$.doctorIds"] = input.doctorIds.map((id) => toObjectId(id))
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "services._id": sId },
    { $set: set }
  )
  return result.modifiedCount > 0
}

/**
 * Set service active/inactive
 */
export async function setServiceStatusInClinic(
  clinicId: string,
  serviceId: string,
  isActive: boolean
): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const sId = toObjectId(serviceId)
  const now = new Date()
  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId, "services._id": sId },
    {
      $set: {
        "services.$.isActive": isActive,
        "services.$.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  return result.modifiedCount > 0
}

/**
 * Remove a service from a clinic (updates stats.servicesCount and doctor.serviceIds)
 */
export async function removeServiceFromClinic(clinicId: string, serviceId: string): Promise<boolean> {
  const db = getDb()
  const cId = toObjectId(clinicId)
  const sId = toObjectId(serviceId)
  const clinic = await db.collection<ClinicDoc>(CLINICS_COLLECTION).findOne({ _id: cId })
  if (!clinic) return false
  const current = clinic.services ?? []
  const service = current.find((s) => s._id.equals(sId))
  const doctorIds = service?.doctorIds ?? []
  const updated = current.filter((s) => !s._id.equals(sId))
  if (updated.length === current.length) return false
  const now = new Date()
  await db.collection<ClinicDoc>(CLINICS_COLLECTION).updateOne(
    { _id: cId },
    {
      $set: {
        services: updated,
        "stats.servicesCount": updated.length,
        "stats.updatedAt": now,
        updatedAt: now,
      },
    }
  )
  await removeServiceIdFromDoctors(clinicId, doctorIds, sId)
  return true
}

// --- Public (patient-facing) service search and list ---

export interface PublicServiceFilters {
  q?: string
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  durationMin?: number
  clinicId?: string
}

export interface PublicServiceItem {
  _id: string
  clinicId: string
  clinicDisplayName: string
  title: string
  description: string
  serviceImage: string | null
  categoryId: string
  categoryName: string
  durationMin: number
  price: { amount?: number; minAmount?: number; maxAmount?: number; currency: string }
  isActive: boolean
  rating?: { avg: number; count: number }
  /** Clinic-level switches: hide ratings/reviews and booking in the app when false. */
  reviewsEnabled?: boolean
  bookingEnabled?: boolean
}

/**
 * Search/list services across active clinics (for patient app). Uses aggregation.
 */
export async function searchServicesPublic(
  filters: PublicServiceFilters,
  skip: number = 0,
  limit: number = 20
): Promise<{ services: PublicServiceItem[]; total: number }> {
  const db = getDb()
  const matchClinic: Record<string, unknown> = { status: "active", deletedAt: null }
  if (filters.clinicId) {
    try {
      matchClinic._id = toObjectId(filters.clinicId)
    } catch {
      return { services: [], total: 0 }
    }
  }

  const matchService: any = { "services.isActive": true }
  const andFilters: any[] = []

  if (filters.q && filters.q.trim()) {
    const searchPattern = getDualLangSearchPattern(filters.q)
    andFilters.push({ "services.title": { $regex: searchPattern, $options: "i" } })
  }

  if (filters.categoryId) {
    try {
      const catId = toObjectId(filters.categoryId)
      andFilters.push({ "services.categoryId": catId })
    } catch {
      // invalid id
    }
  }

  if (filters.durationMin != null && filters.durationMin > 0) {
    andFilters.push({ "services.durationMin": { $lte: filters.durationMin } })
  }

  if (filters.minPrice != null && filters.minPrice >= 0) {
    andFilters.push({
      $or: [
        { "services.price.amount": { $gte: filters.minPrice } },
        { "services.price.maxAmount": { $gte: filters.minPrice } },
      ],
    })
  }

  if (filters.maxPrice != null && filters.maxPrice >= 0) {
    andFilters.push({
      $or: [
        { "services.price.amount": { $lte: filters.maxPrice } },
        { "services.price.minAmount": { $lte: filters.maxPrice } },
      ],
    })
  }

  if (andFilters.length > 0) {
    matchService["$and"] = andFilters
  }

  const facetPipeline: object[] = [
    { $match: matchClinic },
    { $unwind: "$services" },
    { $match: matchService },
  ]

  // Resolve category name from platform service_categories (fallback: legacy clinic.categories)
  const withCategory = [
    ...facetPipeline,
    {
      $lookup: {
        from: SERVICE_CATEGORIES_COLLECTION,
        localField: "services.categoryId",
        foreignField: "_id",
        as: "_globalCat",
      },
    },
    {
      $addFields: {
        categoryObj: {
          $ifNull: [
            { $arrayElemAt: ["$_globalCat", 0] },
            {
              $arrayElemAt: [
                {
                  $filter: {
                    input: { $ifNull: ["$categories", []] },
                    as: "c",
                    cond: { $eq: ["$$c._id", "$services.categoryId"] },
                  },
                },
                0,
              ],
            },
          ],
        },
      },
    },
    { $addFields: { "services.categoryName": { $ifNull: ["$categoryObj.name", ""] } } },
  ]

  const countPipeline = [
    ...withCategory,
    { $count: "total" },
  ]
  const dataPipeline = [
    ...withCategory,
    { $skip: skip },
    { $limit: limit },
    {
      $lookup: {
        from: REVIEWS_COLLECTION,
        let: { cId: "$_id", sId: "$services._id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$clinicId", "$$cId"] },
                  { $eq: ["$serviceId", "$$sId"] },
                ],
              },
            },
          },
          {
            $group: {
              _id: null,
              avg: { $avg: "$stars" },
              count: { $sum: 1 },
            },
          },
        ],
        as: "ratingAgg",
      },
    },
    {
      $project: {
        _id: "$services._id",
        clinicId: { $toString: "$_id" },
        clinicDisplayName: 1,
        title: "$services.title",
        description: "$services.description",
        serviceImage: "$services.serviceImage",
        categoryId: { $toString: "$services.categoryId" },
        categoryName: "$services.categoryName",
        durationMin: "$services.durationMin",
        price: "$services.price",
        isActive: "$services.isActive",
        reviewsEnabled: { $ne: ["$settings.reviewsEnabled", false] },
        bookingEnabled: { $ne: ["$settings.bookingEnabled", false] },
        rating: {
          $let: {
            vars: { r: { $arrayElemAt: ["$ratingAgg", 0] } },
            in: {
              $cond: [
                { $ne: ["$$r", null] },
                {
                  avg: { $round: ["$$r.avg", 1] },
                  count: "$$r.count",
                },
                { avg: 0, count: 0 },
              ],
            },
          },
        },
      },
    },
  ]

  const [countResult, docs] = await Promise.all([
    db.collection<ClinicDoc>(CLINICS_COLLECTION).aggregate(countPipeline).toArray(),
    db.collection<ClinicDoc>(CLINICS_COLLECTION).aggregate(dataPipeline).toArray(),
  ])

  const total = (countResult[0] as { total?: number } | undefined)?.total ?? 0
  const services: PublicServiceItem[] = (docs as any[]).map((d) => ({
    _id: d._id.toHexString(),
    clinicId: d.clinicId,
    clinicDisplayName: d.clinicDisplayName,
    title: d.title,
    description: d.description,
    serviceImage: d.serviceImage ?? null,
    categoryId: d.categoryId,
    categoryName: d.categoryName ?? "",
    durationMin: d.durationMin,
    price: d.price,
    isActive: d.isActive,
    reviewsEnabled: d.reviewsEnabled !== false,
    bookingEnabled: d.bookingEnabled !== false,
    rating:
      d.reviewsEnabled === false
        ? { avg: 0, count: 0 }
        : d.rating
          ? { avg: Number(d.rating.avg), count: Number(d.rating.count) }
          : undefined,
  }))
  return { services, total }
}

/**
 * Get filter options: platform categories + min/max price/duration from active services.
 */
export async function getServiceFilterOptionsPublic(): Promise<{
  categories: { _id: string; name: string }[]
  minPrice: number | null
  maxPrice: number | null
  minDuration: number | null
  maxDuration: number | null
}> {
  const db = getDb()

  const { ensureServiceCategoriesReady } = await import(
    "@/modules/service-categories/service-categories.repo"
  )
  await ensureServiceCategoriesReady()

  const globalCats = await db
    .collection(SERVICE_CATEGORIES_COLLECTION)
    .find({ deletedAt: null, isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .project({ name: 1 })
    .toArray()

  const categories = globalCats.map((c) => ({
    _id: c._id.toHexString(),
    name: (c as { name?: string }).name ?? "",
  }))

  const pipeline = [
    { $match: { status: "active", deletedAt: null } },
    { $unwind: "$services" },
    { $match: { "services.isActive": true } },
    {
      $facet: {
        priceRange: [
          {
            $group: {
              _id: null,
              amounts: {
                $push: [
                  "$services.price.amount",
                  "$services.price.minAmount",
                  "$services.price.maxAmount",
                ],
              },
            },
          },
          {
            $project: {
              allAmounts: {
                $reduce: {
                  input: "$amounts",
                  initialValue: [],
                  in: {
                    $concatArrays: [
                      "$$value",
                      {
                        $filter: {
                          input: "$$this",
                          as: "a",
                          cond: { $and: [{ $ne: ["$$a", null] }, { $gte: ["$$a", 0] }] },
                        },
                      },
                    ],
                  },
                },
              },
            },
          },
          {
            $project: {
              minPrice: { $min: "$allAmounts" },
              maxPrice: { $max: "$allAmounts" },
            },
          },
        ],
        durationRange: [
          {
            $group: {
              _id: null,
              minD: { $min: "$services.durationMin" },
              maxD: { $max: "$services.durationMin" },
            },
          },
        ],
      },
    },
  ]

  const result = await db.collection<ClinicDoc>(CLINICS_COLLECTION).aggregate(pipeline).toArray()
  const facet = (result[0] as any)?.facet ?? result[0]
  if (!facet) {
    return { categories, minPrice: null, maxPrice: null, minDuration: null, maxDuration: null }
  }

  const pr = facet.priceRange?.[0]
  const dr = facet.durationRange?.[0]
  const minPrice = pr?.minPrice != null ? Number(pr.minPrice) : null
  const maxPrice = pr?.maxPrice != null ? Number(pr.maxPrice) : null
  const minDuration = dr?.minD != null ? Number(dr.minD) : null
  const maxDuration = dr?.maxD != null ? Number(dr.maxD) : null

  return { categories, minPrice, maxPrice, minDuration, maxDuration }
}

/**
 * Get single service by id (across all clinics) for public detail page. Returns service + clinic info.
 */
export async function getServiceByIdPublic(serviceId: string): Promise<{
  service: PublicServiceItem & {
    branchIds: string[]
    doctorIds: string[]
    branchNames: string[]
    doctorNames: string[]
    doctors: Array<{ id: string; name: string; avatarUrl?: string | null; specialty?: string }>
  }
  clinic: { _id: string; clinicDisplayName: string; clinicUniqueName: string; reviewsEnabled: boolean; bookingEnabled: boolean }
} | null> {
  const db = getDb()
  let sId: ObjectId
  try {
    sId = toObjectId(serviceId)
  } catch {
    return null
  }

  const docs = await db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .aggregate([
      { $match: { status: "active", deletedAt: null, "services._id": sId, "services.isActive": true } },
      { $unwind: "$services" },
      { $match: { "services._id": sId } },
      {
        $lookup: {
          from: SERVICE_CATEGORIES_COLLECTION,
          localField: "services.categoryId",
          foreignField: "_id",
          as: "_globalCat",
        },
      },
      {
        $addFields: {
          categoryObj: {
            $ifNull: [
              { $arrayElemAt: ["$_globalCat", 0] },
              {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: { $ifNull: ["$categories", []] },
                      as: "c",
                      cond: { $eq: ["$$c._id", "$services.categoryId"] },
                    },
                  },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $addFields: {
          branchNames: {
            $map: {
              input: { $filter: { input: { $ifNull: ["$branches", []] }, as: "b", cond: { $in: ["$$b._id", "$services.branchIds"] } } },
              as: "b",
              in: "$$b.name",
            },
          },
          // Keep id+name together so clients never zip parallel arrays by index
          // (doctorIds order ≠ filtered clinic.doctors order).
          doctorsForService: {
            $map: {
              input: {
                $filter: {
                  input: { $ifNull: ["$doctors", []] },
                  as: "d",
                  cond: {
                    $and: [
                      { $ne: ["$$d.isActive", false] },
                      { $in: ["$$d._id", { $ifNull: ["$services.doctorIds", []] }] },
                    ],
                  },
                },
              },
              as: "d",
              in: {
                id: { $toString: "$$d._id" },
                name: "$$d.fullName",
                avatarUrl: "$$d.avatarUrl",
                specialty: "$$d.specialty",
              },
            },
          },
        },
      },
      { $limit: 1 },
      {
        $project: {
          clinicId: { $toString: "$_id" },
          clinicDisplayName: 1,
          clinicUniqueName: 1,
          service: "$services",
          categoryName: "$categoryObj.name",
          branchNames: 1,
          doctorsForService: 1,
          reviewsEnabled: { $ne: ["$settings.reviewsEnabled", false] },
          bookingEnabled: { $ne: ["$settings.bookingEnabled", false] },
        },
      },
    ])
    .toArray()

  const d = docs[0] as any
  if (!d) return null

  const svc = d.service
  const doctorsForService: Array<{
    id: string
    name: string
    avatarUrl?: string | null
    specialty?: string
  }> = Array.isArray(d.doctorsForService) ? d.doctorsForService : []
  return {
    service: {
      _id: svc._id.toHexString(),
      clinicId: d.clinicId,
      clinicDisplayName: d.clinicDisplayName,
      title: svc.title,
      description: svc.description,
      serviceImage: svc.serviceImage ?? null,
      categoryId: svc.categoryId.toHexString(),
      categoryName: d.categoryName ?? "",
      durationMin: svc.durationMin,
      price: svc.price,
      isActive: svc.isActive,
      branchIds: (svc.branchIds ?? []).map((id: ObjectId) => id.toHexString()),
      doctorIds: doctorsForService.map((doc) => doc.id),
      branchNames: d.branchNames ?? [],
      doctorNames: doctorsForService.map((doc) => doc.name),
      doctors: doctorsForService,
      reviewsEnabled: d.reviewsEnabled !== false,
      bookingEnabled: d.bookingEnabled !== false,
    },
    clinic: {
      _id: d.clinicId,
      clinicDisplayName: d.clinicDisplayName,
      clinicUniqueName: d.clinicUniqueName,
      reviewsEnabled: d.reviewsEnabled !== false,
      bookingEnabled: d.bookingEnabled !== false,
    },
  }
}

/**
 * Get all active services for one clinic (for clinic detail page).
 */
export async function getClinicServicesPublic(clinicId: string): Promise<PublicServiceItem[]> {
  const db = getDb()
  let cId: ObjectId
  try {
    cId = toObjectId(clinicId)
  } catch {
    return []
  }

  const docs = await db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .aggregate([
      { $match: { _id: cId, status: "active", deletedAt: null } },
      { $unwind: "$services" },
      { $match: { "services.isActive": true } },
      {
        $lookup: {
          from: SERVICE_CATEGORIES_COLLECTION,
          localField: "services.categoryId",
          foreignField: "_id",
          as: "_globalCat",
        },
      },
      {
        $addFields: {
          categoryObj: {
            $ifNull: [
              { $arrayElemAt: ["$_globalCat", 0] },
              {
                $arrayElemAt: [
                  {
                    $filter: {
                      input: { $ifNull: ["$categories", []] },
                      as: "c",
                      cond: { $eq: ["$$c._id", "$services.categoryId"] },
                    },
                  },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $project: {
          _id: "$services._id",
          clinicId: { $toString: "$_id" },
          clinicDisplayName: 1,
          title: "$services.title",
          description: "$services.description",
          serviceImage: "$services.serviceImage",
          categoryId: { $toString: "$services.categoryId" },
          categoryName: "$categoryObj.name",
          durationMin: "$services.durationMin",
          price: "$services.price",
          isActive: "$services.isActive",
          reviewsEnabled: { $ne: ["$settings.reviewsEnabled", false] },
          bookingEnabled: { $ne: ["$settings.bookingEnabled", false] },
        },
      },
    ])
    .toArray()

  return (docs as any[]).map((d) => ({
    _id: d._id.toHexString(),
    clinicId: d.clinicId,
    clinicDisplayName: d.clinicDisplayName,
    title: d.title,
    description: d.description,
    serviceImage: d.serviceImage ?? null,
    categoryId: d.categoryId,
    categoryName: d.categoryName ?? "",
    durationMin: d.durationMin,
    price: d.price,
    isActive: d.isActive,
    reviewsEnabled: d.reviewsEnabled !== false,
    bookingEnabled: d.bookingEnabled !== false,
  }))
}
