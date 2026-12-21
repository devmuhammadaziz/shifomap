import { ObjectId, type Collection } from "mongodb"
import {
  getDb,
  CLINICS_COLLECTION,
  POSTS_COLLECTION,
  STORIES_COLLECTION,
  CLINIC_CONTENT_QUOTAS_COLLECTION,
  CLINIC_CONTENT_USAGE_COLLECTION,
  CLINIC_CONTENT_PACK_REQUESTS_COLLECTION,
  CLINIC_CONTENT_SETTINGS_COLLECTION,
} from "@/db/mongo"
import { AppError, badRequest, forbidden, notFound } from "@/common/errors"
import { toObjectId } from "@/common/utils/id"
import {
  CLINIC_CONTENT_SETTINGS_KEY,
  DEFAULT_SETTINGS,
  nextMonthStart,
  tashkentMonth,
  type ClinicContentPackRequestDoc,
  type ClinicContentQuotaDoc,
  type ClinicContentSettingsDoc,
  type ClinicContentUsageDoc,
  type QuotaSource,
} from "./clinic-content.model"

const settingsCol = (): Collection<ClinicContentSettingsDoc> => getDb().collection(CLINIC_CONTENT_SETTINGS_COLLECTION)
const quotasCol = (): Collection<ClinicContentQuotaDoc> => getDb().collection(CLINIC_CONTENT_QUOTAS_COLLECTION)
const usageCol = (): Collection<ClinicContentUsageDoc> => getDb().collection(CLINIC_CONTENT_USAGE_COLLECTION)
const requestsCol = (): Collection<ClinicContentPackRequestDoc> =>
  getDb().collection(CLINIC_CONTENT_PACK_REQUESTS_COLLECTION)

/** Shape shared with posts / stories collections (extra fields are optional there). */
type ClinicAuthored = {
  clinicId?: ObjectId | null
  clinicName?: string | null
  quotaSource?: QuotaSource | null
}

// ---------------------------------------------------------------- settings

export async function getSettings(): Promise<ClinicContentSettingsDoc> {
  const doc = await settingsCol().findOne({ _id: CLINIC_CONTENT_SETTINGS_KEY })
  return doc ?? { _id: CLINIC_CONTENT_SETTINGS_KEY, ...DEFAULT_SETTINGS, updatedAt: new Date(0), updatedBy: null }
}

export async function saveSettings(
  adminId: string,
  body: Omit<ClinicContentSettingsDoc, "_id" | "updatedAt" | "updatedBy">
) {
  const packs = [...body.packs].sort((a, b) => a.size - b.size)
  await settingsCol().updateOne(
    { _id: CLINIC_CONTENT_SETTINGS_KEY },
    {
      $set: {
        baseMonthlyLimit: body.baseMonthlyLimit,
        packs,
        currency: body.currency.toUpperCase(),
        storyHours: body.storyHours,
        paymentNote: body.paymentNote ?? null,
        updatedAt: new Date(),
        updatedBy: toObjectId(adminId, "adminId"),
      },
    },
    { upsert: true }
  )
  return publicSettings(await getSettings())
}

function publicSettings(s: ClinicContentSettingsDoc) {
  return {
    baseMonthlyLimit: s.baseMonthlyLimit,
    packs: s.packs,
    currency: s.currency,
    storyHours: s.storyHours,
    paymentNote: s.paymentNote,
  }
}

// ---------------------------------------------------------------- quota

async function getClinic(clinicId: ObjectId) {
  const c = await getDb()
    .collection(CLINICS_COLLECTION)
    .findOne({ _id: clinicId, deletedAt: null }, { projection: { clinicDisplayName: 1, status: 1, branding: 1 } })
  if (!c) throw notFound("Clinic not found")
  return {
    id: clinicId,
    name: String(c.clinicDisplayName ?? "Klinika"),
    active: c.status === "active",
    logoUrl: (c.branding?.logoUrl as string | null) ?? null,
  }
}

export async function getQuota(clinicId: ObjectId, settings?: ClinicContentSettingsDoc) {
  const s = settings ?? (await getSettings())
  const month = tashkentMonth()
  const [q, u] = await Promise.all([quotasCol().findOne({ clinicId }), usageCol().findOne({ clinicId, month })])
  const limit = q?.monthlyLimit ?? s.baseMonthlyLimit
  const used = u?.used ?? 0
  const extraCredits = q?.extraCredits ?? 0
  return {
    month,
    limit,
    used,
    remainingMonthly: Math.max(0, limit - used),
    extraCredits,
    remainingTotal: Math.max(0, limit - used) + extraCredits,
    customLimit: q?.monthlyLimit ?? null,
    resetsAt: nextMonthStart().toISOString(),
  }
}

/**
 * Reserve one slot: monthly first, then paid extra credits. Atomic per counter so two
 * parallel uploads cannot both take the last slot.
 */
async function consumeSlot(clinicId: ObjectId): Promise<QuotaSource> {
  const s = await getSettings()
  const month = tashkentMonth()
  const q = await quotasCol().findOne({ clinicId })
  const limit = q?.monthlyLimit ?? s.baseMonthlyLimit

  await usageCol().updateOne(
    { clinicId, month },
    { $setOnInsert: { _id: new ObjectId(), clinicId, month, used: 0 } },
    { upsert: true }
  )
  const monthly = await usageCol().findOneAndUpdate(
    { clinicId, month, used: { $lt: limit } },
    { $inc: { used: 1 } },
    { returnDocument: "after" }
  )
  if (monthly) return "monthly"

  const extra = await quotasCol().findOneAndUpdate(
    { clinicId, extraCredits: { $gt: 0 } },
    { $inc: { extraCredits: -1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" }
  )
  if (extra) return "extra"

  throw new AppError(
    "Monthly post limit reached. Request an extra pack to publish more.",
    403,
    "CONTENT_QUOTA_EXCEEDED"
  )
}

/** Give a slot back only when the insert itself failed. */
async function releaseSlot(clinicId: ObjectId, source: QuotaSource) {
  if (source === "monthly") {
    await usageCol().updateOne({ clinicId, month: tashkentMonth(), used: { $gt: 0 } }, { $inc: { used: -1 } })
  } else if (source === "extra") {
    await quotasCol().updateOne({ clinicId }, { $inc: { extraCredits: 1 } })
  }
}

// ---------------------------------------------------------------- clinic side

type ClinicAuth = { sub: string; role: string; clinicId?: string }

export const CLINIC_CONTENT_ROLES = new Set(["clinic_owner", "clinic_admin", "clinic_super_admin"])

function requireClinic(auth: ClinicAuth): ObjectId {
  if (!CLINIC_CONTENT_ROLES.has(auth.role) || !auth.clinicId) throw forbidden("Clinic owner or admin only")
  return toObjectId(auth.clinicId, "clinicId")
}

function mapItem(kind: "post" | "story", d: Record<string, unknown>) {
  const created = d.createdAt as Date
  return {
    id: (d._id as ObjectId).toHexString(),
    kind,
    title: kind === "story" ? (d.title as string) : null,
    caption: kind === "post" ? (d.caption as string) : null,
    imageUrl: kind === "story" ? (d.imageUrl as string) : ((d.imageUrls as string[] | undefined)?.[0] ?? ""),
    imageUrls: kind === "post" ? ((d.imageUrls as string[]) ?? []) : [d.imageUrl as string],
    likesCount: kind === "post" ? Number(d.likesCount ?? 0) : null,
    commentsCount: kind === "post" ? Number(d.commentsCount ?? 0) : null,
    expiresAt: kind === "story" && d.expiresAt ? (d.expiresAt as Date).toISOString() : null,
    isActive: kind === "story" ? d.isActive !== false : true,
    quotaSource: (d.quotaSource as QuotaSource | null) ?? null,
    clinicId: d.clinicId ? (d.clinicId as ObjectId).toHexString() : null,
    clinicName: (d.clinicName as string | null) ?? null,
    createdAt: created.toISOString(),
  }
}

async function listClinicItems(clinicId: ObjectId | null, limit: number) {
  const filter: Record<string, unknown> = { deletedAt: null, clinicId: clinicId ?? { $exists: true, $ne: null } }
  const [posts, stories] = await Promise.all([
    getDb().collection(POSTS_COLLECTION).find(filter).sort({ createdAt: -1 }).limit(limit).toArray(),
    getDb().collection(STORIES_COLLECTION).find(filter).sort({ createdAt: -1 }).limit(limit).toArray(),
  ])
  return [...posts.map((p) => mapItem("post", p)), ...stories.map((s) => mapItem("story", s))]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit)
}

function mapRequest(r: ClinicContentPackRequestDoc) {
  return {
    id: r._id.toHexString(),
    clinicId: r.clinicId.toHexString(),
    clinicName: r.clinicName,
    packSize: r.packSize,
    price: r.price,
    currency: r.currency,
    status: r.status,
    clinicNote: r.clinicNote,
    adminNote: r.adminNote,
    createdAt: r.createdAt.toISOString(),
    decidedAt: r.decidedAt?.toISOString() ?? null,
  }
}

export async function getClinicOverview(auth: ClinicAuth) {
  const clinicId = requireClinic(auth)
  const settings = await getSettings()
  const [quota, items, requests] = await Promise.all([
    getQuota(clinicId, settings),
    listClinicItems(clinicId, 60),
    requestsCol().find({ clinicId }).sort({ createdAt: -1 }).limit(20).toArray(),
  ])
  return { quota, settings: publicSettings(settings), items, requests: requests.map(mapRequest) }
}

export async function createClinicPost(
  auth: ClinicAuth,
  body: { imageUrls: string[]; caption: string; tags: string[] }
) {
  const clinicId = requireClinic(auth)
  const clinic = await getClinic(clinicId)
  if (!clinic.active) throw forbidden("Clinic is not active")
  const source = await consumeSlot(clinicId)
  const now = new Date()
  const doc = {
    _id: new ObjectId(),
    imageUrls: body.imageUrls,
    caption: body.caption,
    tags: body.tags,
    likesCount: 0,
    commentsCount: 0,
    createdBy: toObjectId(auth.sub),
    clinicId,
    clinicName: clinic.name,
    clinicLogoUrl: clinic.logoUrl,
    quotaSource: source,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  try {
    await getDb().collection(POSTS_COLLECTION).insertOne(doc)
  } catch (e) {
    await releaseSlot(clinicId, source)
    throw e
  }
  return { item: mapItem("post", doc), quota: await getQuota(clinicId) }
}

export async function createClinicStory(
  auth: ClinicAuth,
  body: { title: string; imageUrl: string; durationHours?: number }
) {
  const clinicId = requireClinic(auth)
  const clinic = await getClinic(clinicId)
  if (!clinic.active) throw forbidden("Clinic is not active")
  const settings = await getSettings()
  const source = await consumeSlot(clinicId)
  const now = new Date()
  const hours = body.durationHours ?? settings.storyHours
  const doc = {
    _id: new ObjectId(),
    title: body.title,
    imageUrl: body.imageUrl,
    order: 100,
    isActive: true,
    expiresAt: new Date(now.getTime() + hours * 3600_000),
    createdBy: toObjectId(auth.sub),
    clinicId,
    clinicName: clinic.name,
    clinicLogoUrl: clinic.logoUrl,
    quotaSource: source,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  }
  try {
    await getDb().collection(STORIES_COLLECTION).insertOne(doc)
  } catch (e) {
    await releaseSlot(clinicId, source)
    throw e
  }
  return { item: mapItem("story", doc), quota: await getQuota(clinicId) }
}

export async function deleteClinicItem(auth: ClinicAuth, kind: "post" | "story", id: string) {
  const clinicId = requireClinic(auth)
  const col = getDb().collection(kind === "post" ? POSTS_COLLECTION : STORIES_COLLECTION)
  const res = await col.updateOne(
    { _id: toObjectId(id), clinicId, deletedAt: null },
    { $set: { deletedAt: new Date(), updatedAt: new Date(), ...(kind === "story" ? { isActive: false } : {}) } }
  )
  if (!res.matchedCount) throw notFound("Not found")
  return { deleted: true }
}

export async function requestPack(auth: ClinicAuth, packSize: number, note: string | null | undefined) {
  const clinicId = requireClinic(auth)
  const settings = await getSettings()
  const pack = settings.packs.find((p) => p.size === packSize)
  if (!pack) throw badRequest("Unknown pack size", "CONTENT_PACK_UNKNOWN")
  const pending = await requestsCol().countDocuments({ clinicId, status: "pending" })
  if (pending >= 3) throw badRequest("You already have pending requests", "CONTENT_PACK_PENDING")
  const clinic = await getClinic(clinicId)
  const doc: ClinicContentPackRequestDoc = {
    _id: new ObjectId(),
    clinicId,
    clinicName: clinic.name,
    packSize,
    price: pack.price,
    currency: settings.currency,
    status: "pending",
    clinicNote: note ?? null,
    adminNote: null,
    requestedBy: toObjectId(auth.sub),
    createdAt: new Date(),
    decidedAt: null,
    decidedBy: null,
  }
  await requestsCol().insertOne(doc)
  return mapRequest(doc)
}

// ---------------------------------------------------------------- admin (console)

export async function adminOverview() {
  const settings = await getSettings()
  const month = tashkentMonth()
  const clinics = await getDb()
    .collection(CLINICS_COLLECTION)
    .find({ deletedAt: null }, { projection: { clinicDisplayName: 1, status: 1 } })
    .sort({ clinicDisplayName: 1 })
    .toArray()
  const [quotas, usage, pending, lastPosts, lastStories] = await Promise.all([
    quotasCol().find({}).toArray(),
    usageCol().find({ month }).toArray(),
    requestsCol().find({}).sort({ createdAt: -1 }).limit(100).toArray(),
    getDb()
      .collection(POSTS_COLLECTION)
      .aggregate<{ _id: ObjectId; last: Date; total: number }>([
        { $match: { clinicId: { $exists: true, $ne: null } } },
        { $group: { _id: "$clinicId", last: { $max: "$createdAt" }, total: { $sum: 1 } } },
      ])
      .toArray(),
    getDb()
      .collection(STORIES_COLLECTION)
      .aggregate<{ _id: ObjectId; last: Date; total: number }>([
        { $match: { clinicId: { $exists: true, $ne: null } } },
        { $group: { _id: "$clinicId", last: { $max: "$createdAt" }, total: { $sum: 1 } } },
      ])
      .toArray(),
  ])
  const qMap = new Map(quotas.map((q) => [q.clinicId.toHexString(), q]))
  const uMap = new Map(usage.map((u) => [u.clinicId.toHexString(), u]))
  const pMap = new Map(lastPosts.map((x) => [x._id.toHexString(), x]))
  const sMap = new Map(lastStories.map((x) => [x._id.toHexString(), x]))

  return {
    month,
    settings: publicSettings(settings),
    clinics: clinics.map((c) => {
      const id = c._id.toHexString()
      const q = qMap.get(id)
      const limit = q?.monthlyLimit ?? settings.baseMonthlyLimit
      const used = uMap.get(id)?.used ?? 0
      const p = pMap.get(id)
      const s = sMap.get(id)
      const last = [p?.last, s?.last].filter(Boolean).sort().pop() as Date | undefined
      return {
        clinicId: id,
        clinicName: String(c.clinicDisplayName ?? "—"),
        active: c.status === "active",
        limit,
        customLimit: q?.monthlyLimit ?? null,
        used,
        extraCredits: q?.extraCredits ?? 0,
        postsTotal: p?.total ?? 0,
        storiesTotal: s?.total ?? 0,
        lastAt: last ? last.toISOString() : null,
      }
    }),
    requests: pending.map(mapRequest),
  }
}

export async function adminListItems(limit = 60) {
  return listClinicItems(null, Math.min(200, Math.max(1, limit)))
}

export async function adminUpdateClinicQuota(
  clinicIdStr: string,
  body: { monthlyLimit?: number | null; extraCreditsDelta?: number }
) {
  const clinicId = toObjectId(clinicIdStr, "clinicId")
  await getClinic(clinicId)
  const set: Record<string, unknown> = { updatedAt: new Date() }
  if (body.monthlyLimit !== undefined) set.monthlyLimit = body.monthlyLimit
  await quotasCol().updateOne(
    { clinicId },
    {
      $set: set,
      $setOnInsert: {
        _id: new ObjectId(),
        clinicId,
        ...(body.monthlyLimit === undefined ? { monthlyLimit: null } : {}),
        ...(body.extraCreditsDelta ? {} : { extraCredits: 0 }),
      },
      ...(body.extraCreditsDelta ? { $inc: { extraCredits: body.extraCreditsDelta } } : {}),
    },
    { upsert: true }
  )
  // Never let manual corrections push credits below zero.
  await quotasCol().updateOne({ clinicId, extraCredits: { $lt: 0 } }, { $set: { extraCredits: 0 } })
  return getQuota(clinicId)
}

export async function adminDecidePack(adminId: string, id: string, approve: boolean, adminNote?: string | null) {
  const now = new Date()
  const req = await requestsCol().findOneAndUpdate(
    { _id: toObjectId(id), status: "pending" },
    {
      $set: {
        status: approve ? "approved" : "rejected",
        adminNote: adminNote ?? null,
        decidedAt: now,
        decidedBy: toObjectId(adminId, "adminId"),
      },
    },
    { returnDocument: "after" }
  )
  if (!req) throw badRequest("Request not found or already decided", "CONTENT_PACK_DECIDED")
  if (approve) {
    await quotasCol().updateOne(
      { clinicId: req.clinicId },
      {
        $inc: { extraCredits: req.packSize },
        $set: { updatedAt: now },
        $setOnInsert: { _id: new ObjectId(), clinicId: req.clinicId, monthlyLimit: null },
      },
      { upsert: true }
    )
  }
  return mapRequest(req)
}
