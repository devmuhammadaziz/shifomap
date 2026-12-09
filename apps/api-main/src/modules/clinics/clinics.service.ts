import {
  insertClinic,
  findClinicByUniqueName,
  findClinicOwnerByUsername,
  updateOwnerLastLogin,
  addOwnerToClinic,
  setOwnerStatusInClinic,
  removeOwnerFromClinic,
  getAllClinics,
  countClinics,
  findClinicById,
  findActiveClinicsForPublic,
  findClinicIdByOwnerId,
  updateClinicInfo,
  adminUpdateClinicFields,
  updateOwnerCredentialsInClinic,
  updateClinicStatus,
  deleteClinicPermanently,
  updateClinicPlan,
  addBranchToClinic,
  updateBranchInClinic,
  setBranchStatusInClinic,
  removeBranchFromClinic,
  addDoctorToClinic,
  updateDoctorInClinic,
  setDoctorStatusInClinic,
  removeDoctorFromClinic,
  findClinicDoctorByUsername,
  updateDoctorLastLogin,
  updateDoctorScheduleInClinic,
  setDoctorTelegramFields,
  setOwnerTelegramFields,
  addServiceToClinic,
  updateServiceInClinic,
  setServiceStatusInClinic,
  removeServiceFromClinic,
  migratePlanLimits,
  searchServicesPublic,
  getServiceFilterOptionsPublic,
  getServiceByIdPublic,
  getClinicServicesPublic,
  searchClinicsPublic,
} from "./clinics.repo"
import type { PublicServiceFilters, ClinicDocPublicListProjection } from "./clinics.repo"
import { listReviewsWithPatientDetails, getRatingForTarget } from "@/modules/reviews/reviews.repo"
import type {
  ClinicService,
  CreateClinicBody,
  LoginClinicOwnerBody,
  ChangePlanBody,
  AddOwnerBody,
  CreateBranchBody,
  CreateDoctorBody,
  UpdateDoctorBody,
  LoginDoctorBody,
  UpdateDoctorByDoctorBody,
  UpdateDoctorScheduleBody,
  CreateServiceBody,
  UpdateServiceBody,
  UpdateClinicInfoBody,
  AdminUpdateClinicBody,
  AdminUpdateOwnerBody,
  ClinicCategory,
} from "./clinics.model"
import { mapDocToPublicClinic, mapDocToDetailedClinic, getClinicFeatures } from "./clinics.model"
import type { UpdateClinicSettingsBody } from "./clinics.model"
import { badRequest, conflict, notFound, unauthorized } from "@/common/errors"
import { toObjectId } from "@/common/utils/id"
import { signToken } from "@/common/middleware/auth"
import { env } from "@/env"
import { randomBytes } from "crypto"
import { ObjectId } from "mongodb"
import { getDb, CLINICS_COLLECTION } from "@/db/mongo"
import type { ClinicDoc } from "./clinics.model"
import { filterSlotsAgainstBusy, getSlotsForDoctorAndDate } from "./clinic-slots.util"
import { getDoctorBusyIntervals } from "@/modules/bookings/bookings.service"
import { listPublicServiceCategories, assertActiveServiceCategory } from "@/modules/service-categories/service-categories.service"
import { ensureServiceCategoriesReady } from "@/modules/service-categories/service-categories.repo"

/**
 * Create a new clinic with owner
 */
export async function createClinic(body: CreateClinicBody) {
  // Check if clinic unique name already exists
  const existingClinic = await findClinicByUniqueName(body.clinicUniqueName)
  if (existingClinic) {
    throw conflict("Clinic unique name already exists")
  }

  // Check if owner username already exists
  const existingOwner = await findClinicOwnerByUsername(body.ownerUserName)
  if (existingOwner) {
    throw conflict("Owner username already exists")
  }

  // Hash owner password
  const passwordHash = await hashPassword(body.ownerPassword)

  // Create clinic with owner — single standard plan + optional free trial
  const clinic = await insertClinic({
    clinicDisplayName: body.clinicDisplayName,
    clinicUniqueName: body.clinicUniqueName,
    billingMode: body.isFreeTrial ? "trial" : "paid",
    trialDays: body.isFreeTrial ? body.trialDays : undefined,
    owner: {
      userName: body.ownerUserName,
      displayName: body.ownerDisplayName,
      passwordHash,
    },
  })

  return mapDocToPublicClinic(clinic)
}

/**
 * Login clinic owner and return JWT token
 */
export async function loginClinicOwner(body: LoginClinicOwnerBody, clientIP?: string | null) {
  // Find owner by username
  const result = await findClinicOwnerByUsername(body.username)
  if (!result) {
    throw unauthorized("Invalid username or password")
  }

  const { clinic, owner } = result

  // Verify password
  const validPassword = await verifyPassword(body.password, owner.security.passwordHash)
  if (!validPassword) {
    throw unauthorized("Invalid username or password")
  }

  // Check if owner is active
  if (!owner.isActive) {
    throw unauthorized("Account is not active")
  }

  // Check if clinic is active
  if (clinic.status !== "active") {
    throw unauthorized("Clinic is not active")
  }

  // Update last login
  await updateOwnerLastLogin(clinic._id, owner._id, clientIP ?? null)

  // Generate JWT token (include clinicId for clinic-owner API)
  const token = await signToken({
    sub: owner._id.toHexString(),
    username: owner.userName,
    role: `clinic_${owner.role}`,
    clinicId: clinic._id.toHexString(),
  })

  return {
    token,
    owner: {
      _id: owner._id.toHexString(),
      userName: owner.userName,
      displayName: owner.displayName,
      role: owner.role,
      clinicId: clinic._id.toHexString(),
      clinicDisplayName: clinic.clinicDisplayName,
    },
    expiresIn: env.JWT_EXPIRES_IN,
  }
}

/**
 * Get all clinics with pagination and optional search
 */
export async function getClinics(page: number = 1, limit: number = 100, search?: string) {
  const skip = (page - 1) * limit
  const [clinics, total] = await Promise.all([
    getAllClinics(skip, limit, search),
    countClinics(search)
  ])

  return {
    clinics: clinics.map(mapDocToPublicClinic),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

/**
 * Get single clinic by ID with all details
 */
export async function getClinicDetails(clinicId: string) {
  if (!ObjectId.isValid(clinicId)) {
    throw notFound("Clinic not found")
  }

  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const detailed = mapDocToDetailedClinic(clinic)
  // Platform categories replace clinic-owned categories for clinic-web consumers
  const globalCats = await listPublicServiceCategories()
  return {
    ...detailed,
    categories: globalCats.map((c) => ({
      _id: c._id,
      name: c.name,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    })),
  }
}

/**
 * Update my clinic info (branding, contacts, description) - clinic owner only
 */
export async function updateMyClinicInfo(
  auth: { role?: string; clinicId?: string; sub: string },
  body: UpdateClinicInfoBody
) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) {
    throw unauthorized("Clinic owner only")
  }

  const updates: Parameters<typeof updateClinicInfo>[1] = {}
  if (body.branding !== undefined) updates.branding = body.branding
  if (body.contacts !== undefined) updates.contacts = body.contacts
  if (body.description !== undefined) updates.description = body.description

  if (Object.keys(updates).length === 0) {
    return { message: "No updates" }
  }

  await updateClinicInfo(clinicId, updates)
  return { message: "Clinic info updated successfully" }
}

// Hash password using Bun's bcrypt implementation
async function hashPassword(plain: string): Promise<string> {
  return Bun.password.hash(plain, { algorithm: "bcrypt", cost: 10 })
}

// Verify password using Bun's bcrypt implementation
async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return Bun.password.verify(plain, hash, "bcrypt")
}

/**
 * Stop clinic (soft delete - make inactive)
 */
export async function stopClinic(clinicId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const success = await updateClinicStatus(clinicId, "inactive")
  if (!success) {
    throw badRequest("Failed to stop clinic")
  }

  return { message: "Clinic stopped successfully" }
}

/**
 * Activate clinic
 */
export async function activateClinic(clinicId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const success = await updateClinicStatus(clinicId, "active")
  if (!success) {
    throw badRequest("Failed to activate clinic")
  }

  return { message: "Clinic activated successfully" }
}

/**
 * Delete clinic permanently
 */
export async function permanentlyDeleteClinic(clinicId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const success = await deleteClinicPermanently(clinicId)
  if (!success) {
    throw badRequest("Failed to delete clinic")
  }

  return { message: "Clinic deleted permanently" }
}

/**
 * Renew / set clinic subscription (console). Single 350 000 UZS / 30 days plan.
 */
export async function changeClinicPlan(clinicId: string, body: ChangePlanBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const success = await updateClinicPlan(clinicId, {
    billingMode: body.billingMode,
    trialDays: body.trialDays,
    currentExpiresAt: clinic.plan.expiresAt,
  })
  if (!success) {
    throw badRequest("Failed to update clinic subscription")
  }

  const updated = await findClinicById(toObjectId(clinicId))
  return {
    message: "Clinic subscription updated successfully",
    plan: updated ? mapDocToPublicClinic(updated).plan : body.billingMode,
  }
}

/**
 * Platform admin: update clinic core info
 */
export async function adminUpdateClinic(clinicId: string, body: AdminUpdateClinicBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  if (body.clinicUniqueName) {
    const existing = await findClinicByUniqueName(body.clinicUniqueName)
    if (existing && existing._id.toHexString() !== clinicId) {
      throw conflict("Clinic unique name already exists")
    }
  }

  const ok = await adminUpdateClinicFields(clinicId, {
    clinicDisplayName: body.clinicDisplayName,
    clinicUniqueName: body.clinicUniqueName,
    rankingScore: body.rankingScore,
    contacts: body.contacts
      ? {
          phone: body.contacts.phone ?? undefined,
          email: body.contacts.email === "" ? null : body.contacts.email ?? undefined,
          telegram: body.contacts.telegram ?? undefined,
        }
      : undefined,
    description: body.description,
  })

  if (!ok) {
    throw badRequest("Failed to update clinic")
  }

  return { message: "Clinic updated successfully" }
}

/**
 * Platform admin: update clinic owner username / display name / password
 */
export async function adminUpdateClinicOwner(
  clinicId: string,
  ownerId: string,
  body: AdminUpdateOwnerBody
) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }

  const owner = (clinic.owners ?? []).find((o) => o._id.toHexString() === ownerId)
  if (!owner) {
    throw notFound("Owner not found")
  }

  if (body.userName) {
    const existing = await findClinicOwnerByUsername(body.userName)
    if (existing && existing.owner._id.toHexString() !== ownerId) {
      throw conflict("Owner username already exists")
    }
  }

  const passwordHash = body.password ? await hashPassword(body.password) : undefined
  const ok = await updateOwnerCredentialsInClinic(clinicId, ownerId, {
    displayName: body.displayName,
    userName: body.userName,
    passwordHash,
  })

  if (!ok) {
    throw badRequest("Failed to update owner")
  }

  return {
    message: "Owner updated successfully",
    owner: {
      _id: ownerId,
      displayName: body.displayName ?? owner.displayName,
      userName: (body.userName ?? owner.userName).toLowerCase(),
      passwordUpdated: Boolean(body.password),
    },
  }
}

/**
 * Resolve clinic ID for clinic owner (from JWT clinicId or by owner id)
 */
export async function resolveClinicIdForOwner(auth: { role?: string; clinicId?: string; sub: string }): Promise<string | null> {
  if (!auth.role?.startsWith("clinic_")) return null
  if (auth.clinicId) return auth.clinicId
  return findClinicIdByOwnerId(auth.sub)
}

/**
 * Add admin (owner with role super_admin) to my clinic. Checks plan maxAdmins limit.
 */
export async function addOwnerToMyClinic(auth: { sub: string; role?: string; clinicId?: string }, body: AddOwnerBody) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const passwordHash = await hashPassword(body.password)
  const owner = await addOwnerToClinic(clinicId, {
    userName: body.userName,
    displayName: body.displayName,
    passwordHash,
    role: "super_admin",
  })
  return {
    message: "Admin added successfully",
    owner: {
      _id: owner._id.toHexString(),
      role: owner.role,
      userName: owner.userName,
      displayName: owner.displayName,
      addedAt: owner.addedAt.toISOString(),
      isActive: owner.isActive,
    },
  }
}

/**
 * Set owner (admin) active/inactive (for clinic owner)
 */
export async function setOwnerStatus(auth: { sub: string; role?: string; clinicId?: string }, ownerId: string, isActive: boolean) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasOwner = clinic.owners?.some((o) => o._id.toHexString() === ownerId)
  if (!hasOwner) throw notFound("Owner not found")
  const success = await setOwnerStatusInClinic(clinicId, ownerId, isActive)
  if (!success) throw badRequest("Failed to update owner status")
  return { message: isActive ? "Admin activated" : "Admin set inactive" }
}

/**
 * Remove owner (admin/super_admin only) from clinic (for clinic owner). Cannot remove role "owner" or the last owner.
 */
export async function removeOwner(auth: { sub: string; role?: string; clinicId?: string }, ownerId: string) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const target = clinic.owners?.find((o) => o._id.toHexString() === ownerId)
  if (!target) throw notFound("Owner not found")
  if (target.role === "owner") throw conflict("Cannot remove the clinic owner")
  const success = await removeOwnerFromClinic(clinicId, ownerId)
  if (!success) throw badRequest("Failed to remove owner")
  return { message: "Admin removed successfully" }
}

/**
 * Add branch to clinic (for clinic owner). Checks plan limits.
 */
export async function addBranch(clinicId: string, body: CreateBranchBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }
  const currentBranchCount = clinic.branches?.length ?? 0
  const maxBranches = clinic.plan.limits.maxBranches
  if (currentBranchCount >= maxBranches) {
    throw conflict(`Branch limit reached. Your ${clinic.plan.type} plan allows up to ${maxBranches} branch(es). Upgrade to add more.`)
  }
  const branch = await addBranchToClinic(clinicId, body)
  return {
    message: "Branch created successfully",
    branch: {
      ...branch,
      _id: branch._id.toHexString(),
      createdAt: branch.createdAt.toISOString(),
      updatedAt: branch.updatedAt.toISOString(),
    },
  }
}

/**
 * Update branch (for clinic owner)
 */
export async function updateBranch(clinicId: string, branchId: string, body: CreateBranchBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasBranch = clinic.branches?.some((b) => b._id.toHexString() === branchId)
  if (!hasBranch) throw notFound("Branch not found")
  const success = await updateBranchInClinic(clinicId, branchId, body)
  if (!success) throw badRequest("Failed to update branch")
  return { message: "Branch updated successfully" }
}

/**
 * Set branch active/inactive (for clinic owner)
 */
export async function setBranchStatus(clinicId: string, branchId: string, isActive: boolean) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasBranch = clinic.branches?.some((b) => b._id.toHexString() === branchId)
  if (!hasBranch) throw notFound("Branch not found")
  const success = await setBranchStatusInClinic(clinicId, branchId, isActive)
  if (!success) throw badRequest("Failed to update branch status")
  return { message: isActive ? "Branch activated" : "Branch set inactive" }
}

/**
 * Delete branch (for clinic owner)
 */
export async function deleteBranch(clinicId: string, branchId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const success = await removeBranchFromClinic(clinicId, branchId)
  if (!success) throw notFound("Branch not found")
  return { message: "Branch deleted successfully" }
}

// --- Doctors ---

/**
 * Add doctor to clinic (clinic owner). Requires at least one branch.
 */
export async function addDoctor(clinicId: string, body: CreateDoctorBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  if (!clinic.branches?.length) throw conflict("Cannot create a doctor without an existing branch. Create a branch first.")
  const existingDoctor = await findClinicDoctorByUsername(body.username)
  if (existingDoctor) throw conflict("Doctor username already exists")
  const hasBranch = clinic.branches.some((b) => b._id.toHexString() === body.branchId)
  if (!hasBranch) throw notFound("Branch not found")
  const passwordHash = await hashPassword(body.password)
  const doctor = await addDoctorToClinic(clinicId, {
    fullName: body.fullName,
    username: body.username,
    passwordHash,
    specialty: body.specialty,
    bio: body.bio ?? "",
    branchId: body.branchId,
    avatarUrl: body.avatarUrl ?? null,
  })
  return {
    message: "Doctor created successfully",
    doctor: {
      _id: doctor._id.toHexString(),
      fullName: doctor.fullName,
      username: doctor.username,
      specialty: doctor.specialty,
      bio: doctor.bio,
      avatarUrl: doctor.avatarUrl,
      serviceIds: (doctor.serviceIds ?? []).map((id) => id.toHexString()),
      branchIds: doctor.branchIds.map((id) => id.toHexString()),
      isActive: doctor.isActive,
      createdAt: doctor.createdAt.toISOString(),
      updatedAt: doctor.updatedAt.toISOString(),
    },
  }
}

/**
 * Update doctor (clinic owner)
 */
export async function updateDoctor(clinicId: string, doctorId: string, body: UpdateDoctorBody) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const doctor = clinic.doctors?.find((d) => d._id.toHexString() === doctorId)
  if (!doctor) throw notFound("Doctor not found")
  if (body.username != null && body.username !== doctor.username) {
    const existing = await findClinicDoctorByUsername(body.username)
    if (existing) throw conflict("Doctor username already exists")
  }
  const updates: Parameters<typeof updateDoctorInClinic>[2] = {}
  if (body.fullName != null) updates.fullName = body.fullName
  if (body.username != null) updates.username = body.username
  if (body.specialty != null) updates.specialty = body.specialty
  if (body.bio != null) updates.bio = body.bio
  if (body.branchId != null) updates.branchId = body.branchId
  if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl
  if (body.password != null) updates.passwordHash = await hashPassword(body.password)
  const success = await updateDoctorInClinic(clinicId, doctorId, updates)
  if (!success) throw badRequest("Failed to update doctor")
  return { message: "Doctor updated successfully" }
}

/**
 * Set doctor active/inactive (clinic owner)
 */
export async function setDoctorStatus(clinicId: string, doctorId: string, isActive: boolean) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasDoctor = clinic.doctors?.some((d) => d._id.toHexString() === doctorId)
  if (!hasDoctor) throw notFound("Doctor not found")
  const success = await setDoctorStatusInClinic(clinicId, doctorId, isActive)
  if (!success) throw badRequest("Failed to update doctor status")
  return { message: isActive ? "Doctor activated" : "Doctor set inactive" }
}

/** Clinic feature switches (reviews / booking) for the owner dashboard. */
export async function getMyClinicSettings(auth: { role?: string; clinicId?: string; sub: string }) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const doctors = clinic.doctors ?? []
  return {
    ...getClinicFeatures(clinic),
    homeVisit: {
      enabledCount: doctors.filter((d) => d.homeVisitEnabled === true).length,
      totalDoctors: doctors.length,
    },
  }
}

export async function updateMyClinicSettings(
  auth: { role?: string; clinicId?: string; sub: string },
  body: UpdateClinicSettingsBody
) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const $set: Record<string, unknown> = { updatedAt: new Date() }
  if (body.reviewsEnabled !== undefined) $set["settings.reviewsEnabled"] = body.reviewsEnabled
  if (body.bookingEnabled !== undefined) $set["settings.bookingEnabled"] = body.bookingEnabled
  const res = await getDb()
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .updateOne({ _id: toObjectId(clinicId), deletedAt: null }, { $set })
  if (res.matchedCount === 0) throw notFound("Clinic not found")
  return getMyClinicSettings(auth)
}

/** Allow/deny calling one doctor to a patient's home (clinic admin decision, not the doctor's). */
export async function setDoctorHomeVisit(clinicId: string, doctorId: string, enabled: boolean) {
  const res = await getDb()
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .updateOne(
      { _id: toObjectId(clinicId), "doctors._id": toObjectId(doctorId, "doctorId") },
      { $set: { "doctors.$.homeVisitEnabled": enabled, "doctors.$.updatedAt": new Date(), updatedAt: new Date() } }
    )
  if (res.matchedCount === 0) throw notFound("Doctor not found")
  return { doctorId, homeVisitEnabled: enabled }
}

export async function setAllDoctorsHomeVisit(clinicId: string, enabled: boolean) {
  const now = new Date()
  const res = await getDb()
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .updateOne(
      { _id: toObjectId(clinicId) },
      { $set: { "doctors.$[].homeVisitEnabled": enabled, "doctors.$[].updatedAt": now, updatedAt: now } }
    )
  if (res.matchedCount === 0) throw notFound("Clinic not found")
  return { homeVisitEnabled: enabled }
}

/**
 * Delete doctor (clinic owner)
 */
export async function deleteDoctor(clinicId: string, doctorId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const success = await removeDoctorFromClinic(clinicId, doctorId)
  if (!success) throw notFound("Doctor not found")
  return { message: "Doctor deleted successfully" }
}

/**
 * Login doctor (public). Returns JWT with role doctor and clinicId.
 */
export async function loginDoctor(body: LoginDoctorBody, clientIP?: string | null) {
  const result = await findClinicDoctorByUsername(body.username)
  if (!result) throw unauthorized("Invalid username or password")
  const { clinic, doctor } = result
  const valid = await verifyPassword(body.password, doctor.security.passwordHash)
  if (!valid) throw unauthorized("Invalid username or password")
  if (!doctor.isActive) throw unauthorized("Account is not active")
  if (clinic.status !== "active") throw unauthorized("Clinic is not active")
  await updateDoctorLastLogin(clinic._id, doctor._id, clientIP ?? null)
  const token = await signToken({
    sub: doctor._id.toHexString(),
    username: doctor.username,
    role: "doctor",
    clinicId: clinic._id.toHexString(),
  })
  return {
    token,
    doctor: {
      _id: doctor._id.toHexString(),
      fullName: doctor.fullName,
      displayName: doctor.fullName,
      username: doctor.username,
      clinicId: clinic._id.toHexString(),
      clinicDisplayName: clinic.clinicDisplayName,
      role: "doctor",
      avatarUrl: doctor.avatarUrl ?? null,
    },
    expiresIn: env.JWT_EXPIRES_IN,
  }
}

/**
 * Get current doctor profile (for doctor role). Returns doctor + branch + services (read-only).
 */
export async function getMyDoctorProfile(auth: { role?: string; clinicId?: string; sub: string }) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const doctor = clinic.doctors?.find((d) => d._id.toHexString() === auth.sub)
  if (!doctor) throw notFound("Doctor not found")
  const branchIds = doctor.branchIds ?? []
  const serviceIds = doctor.serviceIds ?? []
  const branches = (clinic.branches ?? []).filter((b) => branchIds.some((id) => id.equals(b._id)))
  const services = (clinic.services ?? []).filter((s) => serviceIds.some((id) => id.equals(s._id)))
  return {
    doctor: {
      _id: doctor._id.toHexString(),
      fullName: doctor.fullName,
      username: doctor.username,
      specialty: doctor.specialty,
      bio: doctor.bio,
      avatarUrl: doctor.avatarUrl,
      branchIds: doctor.branchIds.map((id) => id.toHexString()),
      serviceIds: (doctor.serviceIds ?? []).map((id) => id.toHexString()),
      isActive: doctor.isActive,
      schedule: doctor.schedule,
      lastLoginAt: doctor.security.lastLoginAt?.toISOString() ?? null,
      createdAt: doctor.createdAt.toISOString(),
      updatedAt: doctor.updatedAt.toISOString(),
      telegram: {
        linked: typeof doctor.telegramChatId === "number",
        username: doctor.telegramUsername ?? null,
        lang: doctor.notifyLang === "ru" ? "ru" : "uz",
      },
    },
    branch: branches[0]
      ? {
        _id: branches[0]._id.toHexString(),
        name: branches[0].name,
        phone: branches[0].phone,
        address: branches[0].address,
        workingHours: branches[0].workingHours,
        isActive: branches[0].isActive,
      }
      : null,
    services: services.map((s) => ({
      _id: s._id.toHexString(),
      title: s.title,
      description: s.description,
      categoryId: s.categoryId.toHexString(),
      durationMin: s.durationMin,
      price: s.price,
    })),
  }
}

/**
 * One-time Telegram deep link. The notification bot consumes the code on /start.
 */
export async function createDoctorTelegramLink(
  auth: { role?: string; clinicId?: string; sub: string },
  lang: "uz" | "ru"
) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const username = env.NOTIFY_BOT_USERNAME
  if (!username) throw badRequest("Notification bot is not configured")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const doctor = clinic.doctors?.find((d) => d._id.toHexString() === auth.sub)
  if (!doctor) throw notFound("Doctor not found")
  const code = randomBytes(4).toString("hex")
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
  const ok = await setDoctorTelegramFields(auth.clinicId, auth.sub, {
    notifyLang: lang,
    telegramLinkCode: code,
    telegramLinkExpiresAt: expiresAt,
  })
  if (!ok) throw badRequest("Failed to create link")
  return {
    code,
    url: `https://t.me/${username}?start=${code}`,
    expiresAt: expiresAt.toISOString(),
    botUsername: username,
  }
}

export async function unlinkDoctorTelegram(auth: { role?: string; clinicId?: string; sub: string }) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  const doctor = clinic?.doctors?.find((d) => d._id.toHexString() === auth.sub)
  const ok = await setDoctorTelegramFields(auth.clinicId, auth.sub, {
    telegramChatId: null,
    telegramUsername: null,
    telegramLinkedAt: null,
    telegramLinkCode: null,
    telegramLinkExpiresAt: null,
  })
  if (!ok) throw badRequest("Failed to unlink")
  await deactivateNotifyUser(doctor?.telegramChatId)
  return { linked: false }
}

export async function setDoctorNotifyLang(
  auth: { role?: string; clinicId?: string; sub: string },
  lang: "uz" | "ru"
) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  await setDoctorTelegramFields(auth.clinicId, auth.sub, { notifyLang: lang })
  return { lang }
}

function isClinicStaff(role?: string) {
  return role === "clinic_owner" || role === "clinic_admin" || role === "clinic_super_admin"
}

async function deactivateNotifyUser(chatId: number | null | undefined) {
  if (typeof chatId !== "number") return
  await getDb().collection("notify_bot_users").updateOne(
    { chatId },
    { $set: { active: false, updatedAt: new Date() } }
  )
}

export async function getMyOwnerTelegram(auth: { role?: string; clinicId?: string; sub: string }) {
  if (!isClinicStaff(auth.role) || !auth.clinicId) throw unauthorized("Clinic access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const owner = clinic.owners?.find((o) => o._id.toHexString() === auth.sub && !o.removedAt)
  if (!owner) throw notFound("Owner not found")
  return {
    linked: typeof owner.telegramChatId === "number",
    username: owner.telegramUsername ?? null,
    lang: owner.notifyLang === "ru" ? "ru" : "uz",
  }
}

export async function createOwnerTelegramLink(
  auth: { role?: string; clinicId?: string; sub: string },
  lang: "uz" | "ru"
) {
  if (!isClinicStaff(auth.role) || !auth.clinicId) throw unauthorized("Clinic access only")
  const username = env.NOTIFY_BOT_USERNAME
  if (!username) throw badRequest("Notification bot is not configured")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const owner = clinic.owners?.find((o) => o._id.toHexString() === auth.sub && !o.removedAt && o.isActive)
  if (!owner) throw notFound("Owner not found")
  const code = randomBytes(4).toString("hex")
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000)
  const ok = await setOwnerTelegramFields(auth.clinicId, auth.sub, {
    notifyLang: lang,
    telegramLinkCode: code,
    telegramLinkExpiresAt: expiresAt,
  })
  if (!ok) throw badRequest("Failed to create link")
  return {
    code,
    url: `https://t.me/${username}?start=${code}`,
    expiresAt: expiresAt.toISOString(),
    botUsername: username,
  }
}

export async function unlinkOwnerTelegram(auth: { role?: string; clinicId?: string; sub: string }) {
  if (!isClinicStaff(auth.role) || !auth.clinicId) throw unauthorized("Clinic access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  const owner = clinic?.owners?.find((o) => o._id.toHexString() === auth.sub)
  const ok = await setOwnerTelegramFields(auth.clinicId, auth.sub, {
    telegramChatId: null,
    telegramUsername: null,
    telegramLinkedAt: null,
    telegramLinkCode: null,
    telegramLinkExpiresAt: null,
  })
  if (!ok) throw badRequest("Failed to unlink")
  await deactivateNotifyUser(owner?.telegramChatId)
  return { linked: false }
}

export async function setOwnerNotifyLang(
  auth: { role?: string; clinicId?: string; sub: string },
  lang: "uz" | "ru"
) {
  if (!isClinicStaff(auth.role) || !auth.clinicId) throw unauthorized("Clinic access only")
  await setOwnerTelegramFields(auth.clinicId, auth.sub, { notifyLang: lang })
  return { lang }
}

/**
 * Update current doctor profile (for doctor role).
 */
export async function updateMyDoctorProfile(auth: { role?: string; clinicId?: string; sub: string }, body: UpdateDoctorByDoctorBody) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const doctor = clinic.doctors?.find((d) => d._id.toHexString() === auth.sub)
  if (!doctor) throw notFound("Doctor not found")
  if (body.username != null && body.username !== doctor.username) {
    const existing = await findClinicDoctorByUsername(body.username)
    if (existing && existing.doctor._id.toHexString() !== auth.sub) throw conflict("Username already exists")
  }
  const updates: Parameters<typeof updateDoctorInClinic>[2] = {}
  if (body.fullName != null) updates.fullName = body.fullName
  if (body.username != null) updates.username = body.username
  if (body.specialty != null) updates.specialty = body.specialty
  if (body.bio != null) updates.bio = body.bio
  if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl
  if (body.password != null) updates.passwordHash = await hashPassword(body.password)
  const success = await updateDoctorInClinic(auth.clinicId, auth.sub, updates)
  if (!success) throw badRequest("Failed to update profile")
  return { message: "Profile updated successfully" }
}

/**
 * Update current doctor schedule (for doctor role).
 */
export async function updateMyDoctorSchedule(auth: { role?: string; clinicId?: string; sub: string }, body: UpdateDoctorScheduleBody) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinic = await findClinicById(toObjectId(auth.clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasDoctor = clinic.doctors?.some((d) => d._id.toHexString() === auth.sub)
  if (!hasDoctor) throw notFound("Doctor not found")
  const success = await updateDoctorScheduleInClinic(auth.clinicId, auth.sub, body)
  if (!success) throw badRequest("Failed to update schedule")
  return { message: "Schedule updated successfully" }
}

// --- Services ---

/**
 * Add service (clinic owner). Requires at least one branch, one doctor, and a platform category. Checks plan limits.
 */
export async function addService(clinicId: string, body: CreateServiceBody) {
  await ensureServiceCategoriesReady()
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  if (!clinic.branches?.length) throw conflict("Cannot create a service without an existing branch. Create a branch first.")
  if (!clinic.doctors?.length) throw conflict("Cannot create a service without an existing doctor. Create a doctor first.")
  const currentServiceCount = clinic.services?.length ?? 0
  const maxServices = clinic.plan.limits.maxServices
  if (currentServiceCount >= maxServices) {
    throw conflict(`Service limit reached. Your ${clinic.plan.type} plan allows up to ${maxServices} service(s). Upgrade to add more.`)
  }
  await assertActiveServiceCategory(body.categoryId)
  for (const bid of body.branchIds) {
    const hasBranch = clinic.branches.some((b) => b._id.toHexString() === bid)
    if (!hasBranch) throw notFound(`Branch not found: ${bid}`)
  }
  for (const did of body.doctorIds) {
    const hasDoctor = clinic.doctors.some((d) => d._id.toHexString() === did)
    if (!hasDoctor) throw notFound(`Doctor not found: ${did}`)
  }
  const price = {
    ...body.price,
    currency: body.price.currency ?? "UZS",
  }
  const service = await addServiceToClinic(clinicId, {
    title: body.title,
    description: body.description ?? "",
    serviceImage: body.serviceImage ?? null,
    categoryId: body.categoryId,
    durationMin: body.durationMin,
    price,
    branchIds: body.branchIds,
    doctorIds: body.doctorIds,
  })
  return {
    message: "Service created successfully",
    service: mapServiceToResponse(service),
  }
}

/**
 * Update service (clinic owner)
 */
export async function updateService(clinicId: string, serviceId: string, body: UpdateServiceBody) {
  await ensureServiceCategoriesReady()
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const existing = (clinic.services ?? []).find((s) => s._id.toHexString() === serviceId)
  if (!existing) throw notFound("Service not found")
  if (body.categoryId != null) {
    await assertActiveServiceCategory(body.categoryId)
  }
  if (body.branchIds != null && body.branchIds.length > 0) {
    for (const bid of body.branchIds) {
      const hasBranch = clinic.branches?.some((b) => b._id.toHexString() === bid)
      if (!hasBranch) throw notFound(`Branch not found: ${bid}`)
    }
  }
  if (body.doctorIds != null && body.doctorIds.length > 0) {
    for (const did of body.doctorIds) {
      const hasDoctor = clinic.doctors?.some((d) => d._id.toHexString() === did)
      if (!hasDoctor) throw notFound(`Doctor not found: ${did}`)
    }
  }
  const updates: Parameters<typeof updateServiceInClinic>[2] = {}
  if (body.title != null) updates.title = body.title
  if (body.description != null) updates.description = body.description
  if (body.serviceImage !== undefined) updates.serviceImage = body.serviceImage ?? null
  if (body.categoryId != null) updates.categoryId = body.categoryId
  if (body.durationMin != null) updates.durationMin = body.durationMin
  if (body.price != null) updates.price = { ...body.price, currency: body.price.currency ?? "UZS" }
  if (body.branchIds != null) updates.branchIds = body.branchIds
  if (body.doctorIds != null) updates.doctorIds = body.doctorIds
  const success = await updateServiceInClinic(clinicId, serviceId, updates)
  if (!success) throw badRequest("Failed to update service")
  return { message: "Service updated successfully" }
}

/**
 * Set service active/inactive (clinic owner)
 */
export async function setServiceStatus(clinicId: string, serviceId: string, isActive: boolean) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const hasService = (clinic.services ?? []).some((s) => s._id.toHexString() === serviceId)
  if (!hasService) throw notFound("Service not found")
  const success = await setServiceStatusInClinic(clinicId, serviceId, isActive)
  if (!success) throw badRequest("Failed to update service status")
  return { message: isActive ? "Service activated" : "Service set inactive" }
}

/**
 * Delete service (clinic owner)
 */
export async function deleteService(clinicId: string, serviceId: string) {
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) throw notFound("Clinic not found")
  const success = await removeServiceFromClinic(clinicId, serviceId)
  if (!success) throw notFound("Service not found")
  return { message: "Service deleted successfully" }
}

function mapServiceToResponse(service: ClinicService) {
  return {
    _id: service._id.toHexString(),
    title: service.title,
    description: service.description,
    serviceImage: service.serviceImage,
    categoryId: service.categoryId.toHexString(),
    durationMin: service.durationMin,
    price: service.price,
    branchIds: (service.branchIds ?? []).map((id) => id.toHexString()),
    doctorIds: (service.doctorIds ?? []).map((id) => id.toHexString()),
    isActive: service.isActive,
    createdAt: service.createdAt.toISOString(),
    updatedAt: service.updatedAt.toISOString(),
  }
}


/**
 * Run migration to update all clinics with the latest plan limits
 */
export async function runPlanLimitsMigration() {
  const result = await migratePlanLimits()
  return { message: `Successfully updated ${result.updated} clinic(s) with new plan limits` }
}

// --- Public (patient-facing) services ---

export async function publicSearchServices(
  filters: PublicServiceFilters,
  page: number = 1,
  limit: number = 20
) {
  const skip = (page - 1) * limit
  const { services, total } = await searchServicesPublic(filters, skip, limit)
  return {
    services,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

async function globalCategoryNameMap(): Promise<Map<string, string>> {
  const cats = await listPublicServiceCategories()
  return new Map(cats.map((c) => [c._id, c.name]))
}

/** Unified search results (Services + Clinics separately) */
export async function publicUnifiedSearch(q: string, limit: number = 15) {
  const [serviceRes, clinicDocs, catMap] = await Promise.all([
    searchServicesPublic({ q }, 0, limit),
    searchClinicsPublic(q, 10),
    globalCategoryNameMap(),
  ])

  const clinics: PublicClinicListItem[] = clinicDocs.map((d) => toPublicClinicListItem(d, catMap))

  return {
    services: serviceRes.services,
    clinics,
  }
}

export async function publicGetServiceFilters() {
  return getServiceFilterOptionsPublic()
}

export async function publicGetServiceById(serviceId: string) {
  const result = await getServiceByIdPublic(serviceId)
  if (!result) throw notFound("Service not found")

  // Attach active discount, if any. We import lazily to avoid a circular
  // import between clinics ↔ discounts modules.
  try {
    const { findActiveDiscountForService } = await import("@/modules/discounts/discounts.repo")
    const { ObjectId: ObjId } = await import("mongodb")
    const sId = new ObjId(serviceId)
    const discount = await findActiveDiscountForService(sId)
    if (discount) {
      const pct =
        discount.originalAmount > 0
          ? Math.max(
              0,
              Math.min(
                100,
                Math.round((1 - discount.discountedAmount / discount.originalAmount) * 100),
              ),
            )
          : 0
      ;(result as any).activeDiscount = {
        _id: discount._id.toHexString(),
        originalAmount: discount.originalAmount,
        discountedAmount: discount.discountedAmount,
        currency: discount.currency,
        expiresAt: discount.expiresAt.toISOString(),
        percentOff: pct,
        title: discount.title,
        posterUrl: discount.posterUrl,
      }
    } else {
      ;(result as any).activeDiscount = null
    }
  } catch {
    ;(result as any).activeDiscount = null
  }

  return result
}

export async function publicGetClinicServices(clinicId: string) {
  return getClinicServicesPublic(clinicId)
}

/** Public list item for clinics (home / all-clinics) */
export interface PublicClinicListItem {
  id: string
  clinicDisplayName: string
  logoUrl: string | null
  coverUrl: string | null
  servicesCount: number
  branchesCount: number
  categories: string[] | ClinicCategory[]
  descriptionShort: string | null
  rating: { avg: number; count: number }
  reviewsEnabled: boolean
  bookingEnabled: boolean
  branches: Array<{
    id: string
    name: string
    address: { city: string; street: string; geo: { lat: number; lng: number } }
    workingHours: Array<{ day: number; from: string; to: string }>
  }>
}

/** Public rating: hidden (zeroed) when the clinic turned reviews off, so it never leaks to any client. */
export function publicClinicRating(d: Pick<ClinicDoc, "rating" | "settings">): { avg: number; count: number } {
  if (!getClinicFeatures(d).reviewsEnabled || !d.rating) return { avg: 0, count: 0 }
  return { avg: d.rating.avg, count: d.rating.count }
}

function toPublicClinicListItem(
  d: ClinicDocPublicListProjection,
  globalCatNames?: Map<string, string>
): PublicClinicListItem {
  const features = getClinicFeatures(d)
  let categories: string[] | ClinicCategory[] =
    Array.isArray(d.categories) && d.categories.length > 0
      ? d.categories
      : Array.isArray(d.category)
        ? d.category
        : []

  if (globalCatNames && d.services?.length) {
    const names: string[] = []
    const seen = new Set<string>()
    for (const svc of d.services) {
      if (svc.isActive === false) continue
      const id = svc.categoryId?.toHexString?.()
      if (!id || seen.has(id)) continue
      const name = globalCatNames.get(id)
      if (name) {
        seen.add(id)
        names.push(name)
      }
    }
    if (names.length) categories = names
  }

  return {
    id: d._id.toHexString(),
    clinicDisplayName: d.clinicDisplayName,
    logoUrl: d.branding?.logoUrl ?? null,
    coverUrl: d.branding?.coverUrl ?? null,
    servicesCount: d.stats?.servicesCount ?? 0,
    branchesCount: d.stats?.branchesCount ?? 0,
    categories,
    descriptionShort: d.description?.short ?? null,
    rating: publicClinicRating(d),
    reviewsEnabled: features.reviewsEnabled,
    bookingEnabled: features.bookingEnabled,
    branches: (d.branches ?? [])
      .filter((b) => b.isActive)
      .map((b) => ({
        id: b._id.toHexString(),
        name: b.name,
        address: b.address,
        workingHours: b.workingHours ?? [],
      })),
  }
}

/**
 * List active clinics for patient app (public, no auth).
 * Optional `q` filters by name, city, street, branch name.
 */
export async function publicListClinics(
  limit: number = 100,
  q?: string
): Promise<PublicClinicListItem[]> {
  const query = q?.trim()
  const [docs, catMap] = await Promise.all([
    query ? searchClinicsPublic(query, limit) : findActiveClinicsForPublic(limit),
    globalCategoryNameMap(),
  ])
  return docs.map((d) => toPublicClinicListItem(d, catMap))
}

/**
 * Get clinic details for patient app (public, active clinics only)
 */
export async function publicGetClinicDetails(clinicId: string) {
  if (!ObjectId.isValid(clinicId)) {
    throw notFound("Clinic not found")
  }
  const clinic = await findClinicById(toObjectId(clinicId))
  if (!clinic) {
    throw notFound("Clinic not found")
  }
  if (clinic.status !== "active" || clinic.deletedAt) {
    throw notFound("Clinic not found")
  }
  const detailed = mapDocToDetailedClinic(clinic)
  const globalCats = await listPublicServiceCategories()
  const byId = new Map(globalCats.map((c) => [c._id, c]))
  const used = new Map<string, { _id: string; name: string; createdAt: string; updatedAt: string }>()
  for (const svc of clinic.services ?? []) {
    if (svc.isActive === false) continue
    const id = svc.categoryId?.toHexString?.()
    if (!id || used.has(id)) continue
    const g = byId.get(id)
    if (g) {
      used.set(id, {
        _id: g._id,
        name: g.name,
        createdAt: g.createdAt,
        updatedAt: g.updatedAt,
      })
    }
  }
  const categories =
    used.size > 0
      ? Array.from(used.values())
      : (Array.isArray(clinic.category) ? clinic.category : []).map((name, i) => ({
          _id: `tag-${i}`,
          name: String(name),
          createdAt: new Date(0).toISOString(),
          updatedAt: new Date(0).toISOString(),
        }))

  return {
    ...detailed,
    categories,
    rating: publicClinicRating(clinic),
    // Inactive doctors can't be booked or called home either.
    doctors: detailed.doctors.map((d) => ({
      ...d,
      homeVisitEnabled: d.isActive !== false && d.homeVisitEnabled,
    })),
  }
}

/**
 * Get my clinic's reviews with patient details (clinic owner only).
 * Optional serviceId/doctorId filter for service-level or doctor-level reviews.
 */
export async function getMyClinicReviews(
  auth: { role?: string; clinicId?: string; sub: string },
  skip: number,
  limit: number,
  serviceId?: string | null,
  doctorId?: string | null
) {
  const clinicId = await resolveClinicIdForOwner(auth)
  if (!clinicId) throw unauthorized("Clinic owner only")
  const filter = { clinicId, serviceId: serviceId ?? undefined, doctorId: doctorId ?? undefined }
  const data = await listReviewsWithPatientDetails(filter, skip, limit)
  const rating = await getRatingForTarget(filter)
  return { ...data, rating }
}

function specialtyMatches(doctorSpec: string, needle: string): boolean {
  const a = (doctorSpec ?? "").trim().toLowerCase()
  const b = needle.trim().toLowerCase()
  if (!b || !a) return false
  if (a.includes(b) || b.includes(a)) return true
  return b.split(/\s+/).some((w) => w.length >= 2 && a.includes(w))
}

/** Public: up to `maxSlots` bookable time rows for doctors whose specialty matches (for AI / home). */
export async function publicDoctorSlotsBySpecialty(specialty: string, date: string, maxSlots: number) {
  const cap = Math.min(Math.max(maxSlots, 1), 20)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw badRequest("Invalid date")
  }
  const db = getDb()
  const clinics = await db
    .collection<ClinicDoc>(CLINICS_COLLECTION)
    .find({ status: "active", deletedAt: null, "settings.bookingEnabled": { $ne: false } })
    .limit(60)
    .toArray()

  const slots: Array<{
    clinicId: string
    clinicName: string
    doctorId: string
    doctorName: string
    serviceId: string
    date: string
    time: string
  }> = []

  for (const clinic of clinics) {
    if (slots.length >= cap) break
    const clinicName = clinic.clinicDisplayName ?? "Clinic"
    for (const doctor of clinic.doctors ?? []) {
      if (slots.length >= cap) break
      if (doctor.isActive === false) continue
      if (!specialtyMatches(doctor.specialty ?? "", specialty)) continue
      const service = (clinic.services ?? []).find(
        (s) => s.isActive !== false && (doctor.serviceIds ?? []).some((id) => id.equals(s._id))
      )
      if (!service) continue
      const allSlots = getSlotsForDoctorAndDate(doctor.schedule, service.durationMin, date)
      const busy = await getDoctorBusyIntervals(clinic, doctor._id, date)
      const free = filterSlotsAgainstBusy(allSlots, service.durationMin, busy)
      for (const time of free) {
        if (slots.length >= cap) break
        slots.push({
          clinicId: clinic._id.toHexString(),
          clinicName,
          doctorId: doctor._id.toHexString(),
          doctorName: doctor.fullName,
          serviceId: service._id.toHexString(),
          date,
          time,
        })
      }
    }
  }
  return { slots }
}
