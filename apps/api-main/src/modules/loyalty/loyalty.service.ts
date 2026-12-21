import { ObjectId, type Collection } from "mongodb"
import { randomInt } from "node:crypto"
import {
  getDb,
  CLINICS_COLLECTION,
  PATIENTS_COLLECTION,
  LOYALTY_PROGRAMS_COLLECTION,
  LOYALTY_CODES_COLLECTION,
  LOYALTY_TRANSACTIONS_COLLECTION,
} from "@/db/mongo"
import { env } from "@/env"
import { badRequest, forbidden, notFound, AppError } from "@/common/errors"
import { toObjectId } from "@/common/utils/id"
import { logger } from "@/common/logger"
import { createPatientNotification } from "@/modules/notifications/notifications.service"
import { markArrivedByVisitQr } from "@/modules/bookings/bookings.service"
import {
  CODE_TTL_MS,
  PIN_LOCK_MS,
  PIN_MAX_FAILS,
  computeBenefit,
  isProgramLive,
  type CodeMode,
  type LoyaltyCodeDoc,
  type LoyaltyProgramDoc,
  type LoyaltyTransactionDoc,
  type PartnerType,
  type RedeemedBy,
  type UpsertProgramBody,
  type ClinicProgramBody,
} from "./loyalty.model"

const PHARMACIES_COLLECTION = "pharmacies"
/** No I, O, 0, 1 — easy to read aloud / type at the till. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const MAX_CODES_PER_HOUR = 10

const programs = (): Collection<LoyaltyProgramDoc> => getDb().collection(LOYALTY_PROGRAMS_COLLECTION)
const codes = (): Collection<LoyaltyCodeDoc> => getDb().collection(LOYALTY_CODES_COLLECTION)
const txs = (): Collection<LoyaltyTransactionDoc> => getDb().collection(LOYALTY_TRANSACTIONS_COLLECTION)

type PartnerInfo = { id: string; type: PartnerType; name: string; city: string | null; photoUrl: string | null; active: boolean }

// ---------------------------------------------------------------- partners

async function loadPartners(type: PartnerType, ids?: ObjectId[]): Promise<Map<string, PartnerInfo>> {
  const filter: Record<string, unknown> = { deletedAt: { $in: [null, undefined] } }
  if (ids) filter._id = { $in: ids }
  const out = new Map<string, PartnerInfo>()
  if (type === "clinic") {
    const rows = await getDb()
      .collection(CLINICS_COLLECTION)
      .find(filter, { projection: { clinicDisplayName: 1, status: 1, branding: 1, branches: 1 } })
      .toArray()
    for (const r of rows) {
      const branch = Array.isArray(r.branches) ? r.branches[0] : null
      out.set(r._id.toHexString(), {
        id: r._id.toHexString(),
        type,
        name: String(r.clinicDisplayName ?? "Klinika"),
        city: branch?.address?.city ?? null,
        photoUrl: r.branding?.coverUrl ?? r.branding?.logoUrl ?? null,
        active: r.status === "active",
      })
    }
  } else {
    const rows = await getDb()
      .collection(PHARMACIES_COLLECTION)
      .find(filter, { projection: { name: 1, isActive: 1, address: 1, photoUrl: 1 } })
      .toArray()
    for (const r of rows) {
      out.set(r._id.toHexString(), {
        id: r._id.toHexString(),
        type,
        name: String(r.name ?? "Dorixona"),
        city: r.address?.city ?? null,
        photoUrl: r.photoUrl ?? null,
        active: r.isActive !== false,
      })
    }
  }
  return out
}

async function getPartner(type: PartnerType, id: ObjectId): Promise<PartnerInfo> {
  const map = await loadPartners(type, [id])
  const p = map.get(id.toHexString())
  if (!p) throw notFound(type === "clinic" ? "Clinic not found" : "Pharmacy not found")
  return p
}

function mapProgramPublic(p: LoyaltyProgramDoc, partner?: PartnerInfo) {
  return {
    partnerType: p.partnerType,
    partnerId: p.partnerId.toHexString(),
    partnerName: partner?.name ?? null,
    partnerCity: partner?.city ?? null,
    partnerPhotoUrl: partner?.photoUrl ?? null,
    mode: p.mode,
    percent: p.percent,
    endsAt: p.endsAt?.toISOString() ?? null,
    maxBenefitPerRedemption: p.maxBenefitPerRedemption,
  }
}

// ---------------------------------------------------------------- public

/** Live programs, for badges on clinic / pharmacy cards in the apps. */
export async function listLivePrograms(partnerType?: PartnerType) {
  const now = new Date()
  const filter: Record<string, unknown> = {
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gt: now } }] },
    ],
  }
  if (partnerType) filter.partnerType = partnerType
  const rows = await programs().find(filter).limit(500).toArray()
  const clinicMap = await loadPartners("clinic", rows.filter((r) => r.partnerType === "clinic").map((r) => r.partnerId))
  const pharmacyMap = await loadPartners("pharmacy", rows.filter((r) => r.partnerType === "pharmacy").map((r) => r.partnerId))
  return rows
    .map((r) => {
      const partner = (r.partnerType === "clinic" ? clinicMap : pharmacyMap).get(r.partnerId.toHexString())
      return partner?.active ? mapProgramPublic(r, partner) : null
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
}

// ---------------------------------------------------------------- patient

function generateCode(): string {
  let s = ""
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
  return s
}

export async function issueCode(patientIdStr: string, partnerType: PartnerType, partnerIdStr: string) {
  const patientId = toObjectId(patientIdStr, "patientId")
  const partnerId = toObjectId(partnerIdStr, "partnerId")
  const found = await programs().findOne({ partnerType, partnerId })
  const program = found && isProgramLive(found) ? found : null
  // A clinic without an offer still gets a QR: it just confirms the visit at reception.
  if (!program && partnerType !== "clinic") throw badRequest("This partner has no active QR offer", "LOYALTY_NOT_ACTIVE")
  const partner = await getPartner(partnerType, partnerId)
  if (!partner.active) throw badRequest("Partner is not active", "LOYALTY_NOT_ACTIVE")
  const mode: CodeMode = program ? program.mode : "visit"
  const percent = program ? program.percent : 0

  const now = new Date()
  // Reuse a still-valid unused code for the same partner (re-opening the screen must not spam codes).
  const existing = await codes().findOne({
    patientId,
    partnerType,
    partnerId,
    programId: program?._id ?? null,
    usedAt: null,
    expiresAt: { $gt: new Date(now.getTime() + 60_000) },
  })
  if (existing && existing.mode === mode && existing.percent === percent) {
    return mapCode(existing, partner, program)
  }

  const recent = await codes().countDocuments({ patientId, createdAt: { $gt: new Date(now.getTime() - 3600_000) } })
  if (recent >= MAX_CODES_PER_HOUR) {
    throw new AppError("Too many QR codes requested, try again later", 429, "LOYALTY_RATE_LIMIT")
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const doc: LoyaltyCodeDoc = {
      _id: new ObjectId(),
      code: generateCode(),
      programId: program?._id ?? null,
      patientId,
      partnerType,
      partnerId,
      mode,
      percent,
      expiresAt: new Date(now.getTime() + CODE_TTL_MS),
      usedAt: null,
      createdAt: now,
    }
    try {
      await codes().insertOne(doc)
      return mapCode(doc, partner, program)
    } catch (e: unknown) {
      if ((e as { code?: number })?.code !== 11000) throw e // retry only on duplicate code
    }
  }
  throw new AppError("Could not issue code", 500, "LOYALTY_CODE_FAILED")
}

function mapCode(c: LoyaltyCodeDoc, partner: PartnerInfo, program: LoyaltyProgramDoc | null) {
  return {
    code: c.code,
    expiresAt: c.expiresAt.toISOString(),
    mode: c.mode,
    percent: c.percent,
    maxBenefitPerRedemption: program?.maxBenefitPerRedemption ?? null,
    partnerType: c.partnerType,
    partnerId: c.partnerId.toHexString(),
    partnerName: partner.name,
  }
}

export async function getPatientLoyalty(patientIdStr: string) {
  const patientId = toObjectId(patientIdStr, "patientId")
  const [totals] = await txs()
    .aggregate<{ cashback: number; discount: number; count: number }>([
      { $match: { patientId } },
      {
        $group: {
          _id: null,
          cashback: { $sum: { $cond: [{ $eq: ["$mode", "cashback"] }, "$benefitAmount", 0] } },
          discount: { $sum: { $cond: [{ $eq: ["$mode", "discount"] }, "$benefitAmount", 0] } },
          count: { $sum: 1 },
        },
      },
    ])
    .toArray()
  const history = await txs().find({ patientId }).sort({ createdAt: -1 }).limit(30).toArray()
  return {
    cashbackBalance: totals?.cashback ?? 0,
    totalDiscount: totals?.discount ?? 0,
    redemptions: totals?.count ?? 0,
    history: history.map((t) => ({
      id: t._id.toHexString(),
      partnerType: t.partnerType,
      partnerName: t.partnerName,
      mode: t.mode,
      percent: t.percent,
      purchaseAmount: t.purchaseAmount,
      benefitAmount: t.benefitAmount,
      createdAt: t.createdAt.toISOString(),
    })),
  }
}

// ---------------------------------------------------------------- redemption

async function findUsableCode(code: string) {
  const doc = await codes().findOne({ code })
  if (!doc) throw notFound("QR code not found", "LOYALTY_CODE_NOT_FOUND")
  if (doc.usedAt) throw badRequest("QR code already used", "LOYALTY_CODE_USED")
  if (doc.expiresAt <= new Date()) throw badRequest("QR code expired", "LOYALTY_CODE_EXPIRED")
  if (doc.mode === "visit" || !doc.programId) return { doc, program: null }
  const program = await programs().findOne({ _id: doc.programId })
  if (!program || !isProgramLive(program)) throw badRequest("Offer is no longer active", "LOYALTY_NOT_ACTIVE")
  return { doc, program }
}

function requireProgram(program: LoyaltyProgramDoc | null): LoyaltyProgramDoc {
  if (!program) throw badRequest("This QR only confirms a visit — scan it in the clinic panel", "LOYALTY_VISIT_ONLY")
  return program
}

async function verifyCashierPin(program: LoyaltyProgramDoc, pin: string) {
  const now = new Date()
  if (!program.cashierPinHash) throw forbidden("Cashier PIN is not set for this partner", "LOYALTY_PIN_NOT_SET")
  if (program.pinLockedUntil && program.pinLockedUntil > now) {
    throw new AppError("Too many wrong PIN attempts, try again later", 429, "LOYALTY_PIN_LOCKED")
  }
  const ok = await Bun.password.verify(pin, program.cashierPinHash)
  if (!ok) {
    const fails = (program.pinFailCount ?? 0) + 1
    await programs().updateOne(
      { _id: program._id },
      fails >= PIN_MAX_FAILS
        ? { $set: { pinFailCount: 0, pinLockedUntil: new Date(now.getTime() + PIN_LOCK_MS) } }
        : { $set: { pinFailCount: fails } }
    )
    throw forbidden("Wrong PIN", "LOYALTY_PIN_WRONG")
  }
  if (program.pinFailCount) await programs().updateOne({ _id: program._id }, { $set: { pinFailCount: 0, pinLockedUntil: null } })
}

/** Cashier checks a code (partner, percent) before entering the amount. */
export async function cashierLookup(code: string, pin: string) {
  const { doc, program: p } = await findUsableCode(code)
  const program = requireProgram(p)
  await verifyCashierPin(program, pin)
  const partner = await getPartner(doc.partnerType, doc.partnerId)
  return { ...mapCode(doc, partner, program) }
}

export async function cashierRedeem(code: string, amount: number, pin: string) {
  const { program } = await findUsableCode(code)
  await verifyCashierPin(requireProgram(program), pin)
  return redeem(code, amount, { kind: "cashier_pin" })
}

/** Clinic owner/admin/doctor (clinic-web) redeems a code issued for their own clinic. */
export async function staffRedeem(auth: { sub: string; role: string; clinicId?: string }, code: string, amount?: number) {
  const isAdmin = auth.role === "SUPER_ADMIN_SHIFO" || auth.role === "admin"
  const { doc } = await findUsableCode(code)
  if (!isAdmin) {
    if (!auth.clinicId || doc.partnerType !== "clinic" || doc.partnerId.toHexString() !== auth.clinicId) {
      throw forbidden("This QR code belongs to another partner", "LOYALTY_WRONG_PARTNER")
    }
  }
  if (doc.mode !== "visit" && !amount) throw badRequest("Enter the purchase amount", "LOYALTY_AMOUNT_REQUIRED")
  const result = await redeem(
    code,
    doc.mode === "visit" ? 0 : (amount as number),
    isAdmin ? { kind: "admin", userId: auth.sub } : { kind: "clinic_user", userId: auth.sub, role: auth.role }
  )
  // Showing the QR at reception = the patient has arrived for today's confirmed booking.
  let arrivedBookingId: string | null = null
  if (doc.partnerType === "clinic") {
    arrivedBookingId = await markArrivedByVisitQr(doc.partnerId, doc.patientId, auth.sub).catch((e) => {
      logger.warn("loyalty: mark arrived failed", { error: String(e) })
      return null
    })
  }
  return { ...result, arrivedBookingId }
}

async function redeem(code: string, amount: number, by: RedeemedBy) {
  const { doc, program } = await findUsableCode(code)

  if (program) {
    const dayStart = new Date()
    dayStart.setHours(0, 0, 0, 0)
    const today = await txs().countDocuments({ patientId: doc.patientId, programId: program._id, createdAt: { $gte: dayStart } })
    if (today >= program.maxPerPatientPerDay) {
      throw badRequest("Daily limit for this patient is reached", "LOYALTY_DAILY_LIMIT")
    }
  }

  // Claim the code atomically: only one till can win.
  const now = new Date()
  const claimed = await codes().findOneAndUpdate(
    { _id: doc._id, usedAt: null, expiresAt: { $gt: now } },
    { $set: { usedAt: now } },
    { returnDocument: "after" }
  )
  if (!claimed) throw badRequest("QR code already used", "LOYALTY_CODE_USED")

  const partner = await getPartner(doc.partnerType, doc.partnerId)
  // Benefit uses the terms shown to the patient when the code was issued.
  const benefitAmount = program
    ? computeBenefit({ percent: doc.percent, maxBenefitPerRedemption: program.maxBenefitPerRedemption }, amount)
    : 0
  const tx: LoyaltyTransactionDoc = {
    _id: new ObjectId(),
    programId: program?._id ?? null,
    codeId: doc._id,
    patientId: doc.patientId,
    partnerType: doc.partnerType,
    partnerId: doc.partnerId,
    partnerName: partner.name,
    mode: doc.mode,
    percent: doc.percent,
    purchaseAmount: amount,
    benefitAmount,
    redeemedBy: by,
    createdAt: now,
  }
  await txs().insertOne(tx)
  void notifyPatient(tx).catch((e) => logger.warn("loyalty notify failed", { error: String(e) }))

  return {
    id: tx._id.toHexString(),
    partnerName: tx.partnerName,
    mode: tx.mode,
    percent: tx.percent,
    purchaseAmount: tx.purchaseAmount,
    benefitAmount: tx.benefitAmount,
    /** What the cashier should charge. */
    payAmount: tx.mode === "discount" ? tx.purchaseAmount - tx.benefitAmount : tx.purchaseAmount,
  }
}

function fmt(n: number) {
  return n.toLocaleString("ru-RU").replace(/\u00a0/g, " ")
}

async function notifyPatient(tx: LoyaltyTransactionDoc) {
  const title = tx.mode === "discount" ? "Chegirma qo‘llandi" : tx.mode === "cashback" ? "Keshbek tushdi" : "Tashrif tasdiqlandi"
  const body =
    tx.mode === "discount"
      ? `${tx.partnerName}: ${fmt(tx.benefitAmount)} so‘m tejadingiz (${tx.percent}% chegirma).`
      : tx.mode === "cashback"
        ? `${tx.partnerName}: balansingizga ${fmt(tx.benefitAmount)} so‘m keshbek tushdi (${tx.percent}%).`
        : `${tx.partnerName}: QR kodingiz qabulxonada tasdiqlandi. Sog‘ bo‘ling!`
  await createPatientNotification({
    patientId: tx.patientId,
    kind: "clinic",
    title,
    body,
    href: "/loyalty",
    dedupeKey: `loyalty:${tx._id.toHexString()}`,
  })

  // Telegram message through the patient bot, only when its token is configured explicitly.
  const token = env.TELEGRAM_WEBAPP_BOT_TOKEN
  if (!token) return
  const patient = await getDb()
    .collection(PATIENTS_COLLECTION)
    .findOne({ _id: tx.patientId }, { projection: { telegramChatId: 1 } })
  const chatId = patient?.telegramChatId
  if (!chatId) return
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: `🎁 ${title}\n${body}` }),
  })
}

// ---------------------------------------------------------------- admin (console)

export async function adminListPrograms() {
  const [rows, stats] = await Promise.all([
    programs().find({}).sort({ updatedAt: -1 }).toArray(),
    txs()
      .aggregate<{ _id: ObjectId; count: number; purchase: number; benefit: number; last: Date }>([
        { $match: { programId: { $ne: null } } },
        {
          $group: {
            _id: "$programId",
            count: { $sum: 1 },
            purchase: { $sum: "$purchaseAmount" },
            benefit: { $sum: "$benefitAmount" },
            last: { $max: "$createdAt" },
          },
        },
      ])
      .toArray(),
  ])
  const statMap = new Map(stats.map((s) => [s._id.toHexString(), s]))
  const clinicMap = await loadPartners("clinic", rows.filter((r) => r.partnerType === "clinic").map((r) => r.partnerId))
  const pharmacyMap = await loadPartners("pharmacy", rows.filter((r) => r.partnerType === "pharmacy").map((r) => r.partnerId))
  return rows.map((r) => {
    const partner = (r.partnerType === "clinic" ? clinicMap : pharmacyMap).get(r.partnerId.toHexString())
    const s = statMap.get(r._id.toHexString())
    return {
      id: r._id.toHexString(),
      partnerType: r.partnerType,
      partnerId: r.partnerId.toHexString(),
      partnerName: partner?.name ?? "—",
      partnerActive: partner?.active ?? false,
      mode: r.mode,
      percent: r.percent,
      isActive: r.isActive,
      live: isProgramLive(r) && (partner?.active ?? false),
      startsAt: r.startsAt?.toISOString() ?? null,
      endsAt: r.endsAt?.toISOString() ?? null,
      maxPerPatientPerDay: r.maxPerPatientPerDay,
      maxBenefitPerRedemption: r.maxBenefitPerRedemption,
      hasCashierPin: Boolean(r.cashierPinHash),
      pinLocked: Boolean(r.pinLockedUntil && r.pinLockedUntil > new Date()),
      adminNote: r.adminNote,
      clinicLocked: r.clinicLocked === true,
      lastEditedBy: r.lastEditedBy ?? "admin",
      updatedAt: r.updatedAt.toISOString(),
      stats: {
        redemptions: s?.count ?? 0,
        purchaseTotal: s?.purchase ?? 0,
        benefitTotal: s?.benefit ?? 0,
        lastAt: s?.last?.toISOString() ?? null,
      },
    }
  })
}

/** Clinics + pharmacies an admin can attach a program to. */
export async function adminListPartners() {
  const [c, p] = await Promise.all([loadPartners("clinic"), loadPartners("pharmacy")])
  return [...c.values(), ...p.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export async function adminUpsertProgram(
  adminId: string,
  partnerType: PartnerType,
  partnerIdStr: string,
  body: UpsertProgramBody
) {
  const partnerId = toObjectId(partnerIdStr, "partnerId")
  await getPartner(partnerType, partnerId)
  const now = new Date()
  const set: Partial<LoyaltyProgramDoc> = {
    mode: body.mode,
    percent: body.percent,
    isActive: body.isActive,
    startsAt: body.startsAt ? new Date(body.startsAt) : null,
    endsAt: body.endsAt ? new Date(body.endsAt) : null,
    maxPerPatientPerDay: body.maxPerPatientPerDay,
    maxBenefitPerRedemption: body.maxBenefitPerRedemption ?? null,
    adminNote: body.adminNote ?? null,
    ...(body.clinicLocked !== undefined ? { clinicLocked: body.clinicLocked } : {}),
    lastEditedBy: "admin",
    updatedBy: toObjectId(adminId, "adminId"),
    updatedAt: now,
  }
  if (body.cashierPin !== undefined) {
    set.cashierPinHash = body.cashierPin ? await Bun.password.hash(body.cashierPin) : null
    set.pinFailCount = 0
    set.pinLockedUntil = null
  }
  await programs().updateOne(
    { partnerType, partnerId },
    {
      $set: set,
      $setOnInsert: {
        _id: new ObjectId(),
        partnerType,
        partnerId,
        createdAt: now,
        ...(body.cashierPin === undefined ? { cashierPinHash: null, pinFailCount: 0, pinLockedUntil: null } : {}),
      },
    },
    { upsert: true }
  )
  const all = await adminListPrograms()
  return all.find((p) => p.partnerType === partnerType && p.partnerId === partnerIdStr) ?? null
}

export async function adminListTransactions(limit = 100) {
  const rows = await txs().find({}).sort({ createdAt: -1 }).limit(Math.min(500, Math.max(1, limit))).toArray()
  return rows.map((t) => ({
    id: t._id.toHexString(),
    partnerType: t.partnerType,
    partnerName: t.partnerName,
    patientId: t.patientId.toHexString(),
    mode: t.mode,
    percent: t.percent,
    purchaseAmount: t.purchaseAmount,
    benefitAmount: t.benefitAmount,
    redeemedBy: t.redeemedBy.kind,
    createdAt: t.createdAt.toISOString(),
  }))
}

// ---------------------------------------------------------------- clinic panel (self-service)

type ClinicAuth = { sub: string; role: string; clinicId?: string }
const CLINIC_MANAGER_ROLES = new Set(["clinic_owner", "clinic_admin", "clinic_super_admin"])

function ownClinicId(auth: ClinicAuth): ObjectId {
  if (!CLINIC_MANAGER_ROLES.has(auth.role) || !auth.clinicId) throw forbidden("Clinic owner or admin only")
  return toObjectId(auth.clinicId, "clinicId")
}

function mapClinicProgram(p: LoyaltyProgramDoc | null) {
  if (!p) return null
  return {
    mode: p.mode,
    percent: p.percent,
    isActive: p.isActive,
    live: isProgramLive(p),
    startsAt: p.startsAt?.toISOString() ?? null,
    endsAt: p.endsAt?.toISOString() ?? null,
    maxPerPatientPerDay: p.maxPerPatientPerDay,
    maxBenefitPerRedemption: p.maxBenefitPerRedemption,
    hasCashierPin: Boolean(p.cashierPinHash),
    clinicLocked: p.clinicLocked === true,
    lastEditedBy: p.lastEditedBy ?? "admin",
    updatedAt: p.updatedAt.toISOString(),
  }
}

export async function clinicGetProgram(auth: ClinicAuth) {
  const clinicId = ownClinicId(auth)
  const p = await programs().findOne({ partnerType: "clinic", partnerId: clinicId })
  const [stats, recent] = await Promise.all([
    p
      ? txs()
          .aggregate<{ count: number; purchase: number; benefit: number }>([
            { $match: { programId: p._id } },
            { $group: { _id: null, count: { $sum: 1 }, purchase: { $sum: "$purchaseAmount" }, benefit: { $sum: "$benefitAmount" } } },
          ])
          .toArray()
      : Promise.resolve([]),
    p ? txs().find({ programId: p._id }).sort({ createdAt: -1 }).limit(20).toArray() : Promise.resolve([]),
  ])
  const s = stats[0]
  return {
    program: mapClinicProgram(p),
    stats: { redemptions: s?.count ?? 0, purchaseTotal: s?.purchase ?? 0, benefitTotal: s?.benefit ?? 0 },
    recent: recent.map((t) => ({
      id: t._id.toHexString(),
      mode: t.mode,
      percent: t.percent,
      purchaseAmount: t.purchaseAmount,
      benefitAmount: t.benefitAmount,
      createdAt: t.createdAt.toISOString(),
    })),
  }
}

export async function clinicUpsertProgram(auth: ClinicAuth, body: ClinicProgramBody) {
  const clinicId = ownClinicId(auth)
  const existing = await programs().findOne({ partnerType: "clinic", partnerId: clinicId })
  if (existing?.clinicLocked) {
    throw forbidden("ShifoYo'l admin has locked this offer. Contact support to change it.", "LOYALTY_LOCKED")
  }
  const now = new Date()
  const set: Partial<LoyaltyProgramDoc> = {
    mode: body.mode,
    percent: body.percent,
    isActive: body.isActive,
    startsAt: body.startsAt ? new Date(body.startsAt) : null,
    endsAt: body.endsAt ? new Date(body.endsAt) : null,
    lastEditedBy: "clinic",
    updatedBy: toObjectId(auth.sub),
    updatedAt: now,
  }
  if (body.cashierPin !== undefined) {
    set.cashierPinHash = body.cashierPin ? await Bun.password.hash(body.cashierPin) : null
    set.pinFailCount = 0
    set.pinLockedUntil = null
  }
  await programs().updateOne(
    { partnerType: "clinic", partnerId: clinicId },
    {
      $set: set,
      $setOnInsert: {
        _id: new ObjectId(),
        partnerType: "clinic",
        partnerId: clinicId,
        maxPerPatientPerDay: 1,
        maxBenefitPerRedemption: null,
        adminNote: null,
        clinicLocked: false,
        createdAt: now,
        ...(body.cashierPin === undefined ? { cashierPinHash: null, pinFailCount: 0, pinLockedUntil: null } : {}),
      },
    },
    { upsert: true }
  )
  return clinicGetProgram(auth)
}
