import { ObjectId } from "mongodb"
import { findClinicById } from "@/modules/clinics/clinics.repo"
import type { ClinicDoc } from "@/modules/clinics/clinics.model"
import { getClinicFeatures } from "@/modules/clinics/clinics.model"
import {
  insertBooking,
  findBookingsByUserId,
  findBookingById,
  findNextUpcomingByUserId,
  updateBookingCancel,
  findBookingByIdForClinic,
  findBookingsByClinicId,
  findBookingsByDoctorId,
  updateBookingStatusByClinic,
  findDoctorBookingsOnDate,
} from "./bookings.repo"
import type { BookingDoc, BookingStatus } from "./bookings.model"
import type { CreateBookingBody } from "./bookings.model"
import { findPatientsByIds } from "@/modules/patients/patients.repo"
import { notifyBookingEvent } from "@/modules/notifications/notifications.service"
import { badRequest, forbidden, notFound, unauthorized } from "@/common/errors"
import { toObjectId } from "@/common/utils/id"
import { quoteForPartner } from "@/modules/loyalty/loyalty.quote"
import { getDb, BOOKINGS_COLLECTION } from "@/db/mongo"
import {
  makeBusyInterval,
  slotConflictsWithBusy,
  type BusyInterval,
} from "@/modules/clinics/clinic-slots.util"

function getClinicDisplayNames(clinic: ClinicDoc | null, booking: BookingDoc) {
  if (!clinic) return { clinicDisplayName: "", serviceTitle: "", doctorName: null as string | null, branchName: null as string | null }
  const service = clinic.services?.find((s) => s._id.equals(booking.serviceId))
  const doctor = booking.doctorId ? clinic.doctors?.find((d) => d._id.equals(booking.doctorId)) : null
  const branch = booking.branchId ? clinic.branches?.find((b) => b._id.equals(booking.branchId)) : null
  return {
    clinicDisplayName: clinic.clinicDisplayName,
    serviceTitle: service?.title ?? "",
    doctorName: doctor ? doctor.fullName : null,
    branchName: branch ? branch.name : null,
  }
}

function serviceDurationMin(clinic: ClinicDoc, serviceId: ObjectId): number {
  const service = (clinic.services ?? []).find((s) => s._id.equals(serviceId))
  const raw = Number(service?.durationMin)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 30
}

/** Doctor busy windows for a date across ALL services (duration-aware). */
export async function getDoctorBusyIntervals(
  clinic: ClinicDoc,
  doctorId: ObjectId,
  scheduledDate: string
): Promise<BusyInterval[]> {
  const rows = await findDoctorBookingsOnDate(clinic._id, doctorId, scheduledDate)
  return rows.map((row) =>
    makeBusyInterval(row.scheduledTime, serviceDurationMin(clinic, row.serviceId))
  )
}

export async function createBooking(userId: string, body: CreateBookingBody) {
  const clinicId = toObjectId(body.clinicId)
  const serviceId = toObjectId(body.serviceId)
  const branchId = body.branchId ? toObjectId(body.branchId) : null
  const doctorId = body.doctorId ? toObjectId(body.doctorId) : null
  const userIdObj = toObjectId(userId)

  const clinic = await findClinicById(clinicId)
  if (!clinic || clinic.status !== "active" || clinic.deletedAt) throw notFound("Clinic not found")
  if (!getClinicFeatures(clinic).bookingEnabled) {
    throw forbidden("This clinic is not accepting online bookings", "BOOKING_DISABLED")
  }
  const service = (clinic.services ?? []).find((s) => s._id.equals(serviceId))
  if (!service) throw badRequest("Service not found in this clinic")

  const date = new Date(body.scheduledDate + "T00:00:00")
  const [hours, minutes] = body.scheduledTime.split(":").map(Number)
  date.setHours(hours, minutes, 0, 0)
  const scheduledAt = date

  // Doctor-based conflict: any overlapping appointment (any service) blocks this slot
  if (doctorId) {
    const durationMin = serviceDurationMin(clinic, serviceId)
    const busy = await getDoctorBusyIntervals(clinic, doctorId, body.scheduledDate)
    if (slotConflictsWithBusy(body.scheduledTime, durationMin, busy)) {
      throw badRequest(
        "This doctor is already booked for overlapping time. Please select a different time."
      )
    }
  }

  // Snapshot the clinic's offer so the patient pays exactly what was shown (online or at the till).
  const basePrice = service.price?.amount ?? service.price?.minAmount ?? 0
  const loyalty = basePrice > 0
    ? await quoteForPartner("clinic", clinicId, basePrice).catch(() => null)
    : null

  const doc = await insertBooking({
    clinicId,
    branchId,
    serviceId,
    doctorId,
    userId: userIdObj,
    scheduledAt,
    scheduledDate: body.scheduledDate,
    scheduledTime: body.scheduledTime,
    status: "pending",
    consultationPrice: service.price ?? null,
    price: null,
    loyalty: loyalty && loyalty.mode !== "none" ? loyalty : null,
    cancel: { by: null, reason: null, cancelledAt: null },
    statusHistory: [{ type: "created", at: scheduledAt, by: null }],
  })

  const names = getClinicDisplayNames(clinic, doc)
  void notifyBookingEvent({
    patientId: userIdObj,
    bookingId: doc._id,
    status: "created",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime,
  })

  return mapBookingToPublic(doc, clinic)
}

export async function getBookedSlots(clinicId: string, doctorId: string, date: string) {
  const cId = toObjectId(clinicId)
  const dId = toObjectId(doctorId)
  const clinic = await findClinicById(cId)
  if (!clinic) {
    return { bookedTimes: [] as string[], busyIntervals: [] as BusyInterval[] }
  }
  const busyIntervals = await getDoctorBusyIntervals(clinic, dId, date)
  return {
    bookedTimes: busyIntervals.map((b) => b.start),
    busyIntervals: busyIntervals.map((b) => ({
      start: b.start,
      end: b.end,
      durationMin: b.durationMin,
    })),
  }
}

export async function getClinicBookings(auth: { role?: string; clinicId?: string; sub: string }, options?: { status?: BookingDoc["status"] }) {
  if (!auth.role?.startsWith("clinic_") || !auth.clinicId) throw unauthorized("Clinic admin access only")
  const clinicId = toObjectId(auth.clinicId)
  const list = await findBookingsByClinicId(clinicId, { status: options?.status, limit: 500 })
  const clinic = await findClinicById(clinicId)
  return list.map((b) => {
    const names = getClinicDisplayNames(clinic ?? null, b)
    return { ...mapBookingToPublic(b, clinic), ...names }
  })
}

export async function getDoctorTodayBookings(auth: { role?: string; clinicId?: string; sub: string }) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinicId = toObjectId(auth.clinicId)
  const doctorId = toObjectId(auth.sub)
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  const list = await findBookingsByDoctorId(clinicId, doctorId, { from: start, to: end, limit: 200 })
  const clinic = await findClinicById(clinicId)
  return list.map((b) => {
    const names = getClinicDisplayNames(clinic ?? null, b)
    return { ...mapBookingToPublic(b, clinic), ...names }
  })
}

export async function getDoctorBookings(auth: { role?: string; clinicId?: string; sub: string }) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinicId = toObjectId(auth.clinicId)
  const doctorId = toObjectId(auth.sub)
  const list = await findBookingsByDoctorId(clinicId, doctorId, { limit: 500 })
  const clinic = await findClinicById(clinicId)
  const patients = await findPatientsByIds(list.map((b) => b.userId))
  const patientMap = new Map(patients.map((p) => [p._id.toHexString(), p]))
  return list
    .sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime())
    .map((b) => {
      const names = getClinicDisplayNames(clinic ?? null, b)
      const patient = patientMap.get(b.userId.toHexString())
      return {
        ...mapBookingToPublic(b, clinic),
        ...names,
        patientName: patient?.fullName ?? null,
        patientPhone: patient?.contacts?.phone ?? null,
      }
    })
}

export async function getClinicBookingById(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string) {
  if (!auth.clinicId) throw unauthorized("Clinic access only")
  if (!(auth.role === "doctor" || auth.role?.startsWith("clinic_"))) throw unauthorized("Clinic admin or doctor only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const doc = await findBookingByIdForClinic(id, clinicId)
  if (!doc) throw notFound("Booking not found")
  if (auth.role === "doctor") {
    if (!doc.doctorId || doc.doctorId.toHexString() !== auth.sub) throw unauthorized("This booking is not assigned to you")
  }
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, doc)
  const patients = await findPatientsByIds([doc.userId])
  const patient = patients[0] ?? null
  return {
    ...mapBookingToPublic(doc, clinic),
    ...names,
    patientName: patient?.fullName ?? null,
    patientPhone: patient?.contacts?.phone ?? null,
  }
}

function assertNotCancelled(doc: BookingDoc) {
  if (doc.status === "cancelled") throw badRequest("Booking is cancelled")
}

export async function clinicConfirmBooking(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string) {
  if (!auth.clinicId) throw unauthorized("Clinic access only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const current = await findBookingByIdForClinic(id, clinicId)
  if (!current) throw notFound("Booking not found")
  assertNotCancelled(current)
  if (current.status !== "pending") throw badRequest("Only pending bookings can be confirmed")
  if (auth.role === "doctor") {
    if (!current.doctorId || current.doctorId.toHexString() !== auth.sub) throw unauthorized("This booking is not assigned to you")
  } else if (!auth.role?.startsWith("clinic_")) {
    throw unauthorized("Clinic admin or doctor only")
  }
  const actor = { role: auth.role === "doctor" ? ("doctor" as const) : ("clinic" as const), id: toObjectId(auth.sub) }
  const updated = await updateBookingStatusByClinic(id, clinicId, "confirmed", actor)
  if (!updated) throw badRequest("Failed to confirm booking")
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "confirmed",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return { ...mapBookingToPublic(updated, clinic), ...names }
}

/**
 * The patient showed their clinic QR at reception: mark today's pending/confirmed
 * booking at this clinic as arrived. Returns the booking id, or null if there is none.
 */
export async function markArrivedByVisitQr(clinicId: ObjectId, patientId: ObjectId, actorId: string): Promise<string | null> {
  const today = dateKey(new Date())
  const booking = await getDb()
    .collection<BookingDoc>(BOOKINGS_COLLECTION)
    .find({ clinicId, userId: patientId, scheduledDate: today, deletedAt: null, status: { $in: ["pending", "confirmed"] } })
    .sort({ scheduledAt: 1 })
    .limit(1)
    .next()
  if (!booking) return null
  const updated = await updateBookingStatusByClinic(booking._id, clinicId, "patient_arrived", {
    role: "clinic",
    id: toObjectId(actorId),
  })
  if (!updated) return null
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "patient_arrived",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return updated._id.toHexString()
}

export async function clinicMarkArrived(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string) {
  if (!auth.role?.startsWith("clinic_") || !auth.clinicId) throw unauthorized("Clinic admin access only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const current = await findBookingByIdForClinic(id, clinicId)
  if (!current) throw notFound("Booking not found")
  assertNotCancelled(current)
  if (current.status !== "confirmed") throw badRequest("Patient can be marked arrived only after confirmation")
  const actor = { role: "clinic" as const, id: toObjectId(auth.sub) }
  const updated = await updateBookingStatusByClinic(id, clinicId, "patient_arrived", actor)
  if (!updated) throw badRequest("Failed to update booking")
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "patient_arrived",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return { ...mapBookingToPublic(updated, clinic), ...names }
}

export async function doctorStartConsultation(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const current = await findBookingByIdForClinic(id, clinicId)
  if (!current) throw notFound("Booking not found")
  assertNotCancelled(current)
  if (!current.doctorId || current.doctorId.toHexString() !== auth.sub) throw unauthorized("This booking is not assigned to you")
  if (current.status !== "patient_arrived" && current.status !== "confirmed") {
    throw badRequest("Doctor can start only after booking is confirmed")
  }
  const actor = { role: "doctor" as const, id: toObjectId(auth.sub) }
  const updated = await updateBookingStatusByClinic(id, clinicId, "in_progress", actor)
  if (!updated) throw badRequest("Failed to update booking")
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "in_progress",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return { ...mapBookingToPublic(updated, clinic), ...names }
}

export async function doctorFinishConsultation(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const current = await findBookingByIdForClinic(id, clinicId)
  if (!current) throw notFound("Booking not found")
  assertNotCancelled(current)
  if (!current.doctorId || current.doctorId.toHexString() !== auth.sub) throw unauthorized("This booking is not assigned to you")
  if (current.status !== "in_progress") throw badRequest("Booking cannot be completed unless consultation started")
  const actor = { role: "doctor" as const, id: toObjectId(auth.sub) }
  const updated = await updateBookingStatusByClinic(id, clinicId, "completed", actor)
  if (!updated) throw badRequest("Failed to update booking")
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "completed",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return { ...mapBookingToPublic(updated, clinic), ...names }
}

export async function clinicCancelBooking(auth: { role?: string; clinicId?: string; sub: string }, bookingId: string, reason: string | null) {
  if (!auth.clinicId) throw unauthorized("Clinic access only")
  const clinicId = toObjectId(auth.clinicId)
  const id = toObjectId(bookingId)
  const current = await findBookingByIdForClinic(id, clinicId)
  if (!current) throw notFound("Booking not found")
  assertNotCancelled(current)
  if (current.status === "completed") throw badRequest("Completed booking cannot be cancelled")
  if (auth.role === "doctor") {
    if (!current.doctorId || current.doctorId.toHexString() !== auth.sub) throw unauthorized("This booking is not assigned to you")
  } else if (!auth.role?.startsWith("clinic_")) {
    throw unauthorized("Clinic admin or doctor only")
  }
  const actor = { role: auth.role === "doctor" ? ("doctor" as const) : ("clinic" as const), id: toObjectId(auth.sub) }
  const updated = await updateBookingStatusByClinic(id, clinicId, "cancelled", actor, { cancelReason: reason ?? null })
  if (!updated) throw badRequest("Failed to cancel booking")
  const clinic = await findClinicById(clinicId)
  const names = getClinicDisplayNames(clinic ?? null, updated)
  void notifyBookingEvent({
    patientId: updated.userId,
    bookingId: updated._id,
    status: "cancelled",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: updated.scheduledDate,
    scheduledTime: updated.scheduledTime,
  })
  return { ...mapBookingToPublic(updated, clinic), ...names }
}

export async function getMyBookings(userId: string, status?: BookingDoc["status"]) {
  const userIdObj = toObjectId(userId)
  const list = await findBookingsByUserId(userIdObj, { status, limit: 200 })
  const clinicIds = [...new Set(list.map((b) => b.clinicId.toHexString()))]
  const clinics = new Map<string, ClinicDoc | null>()
  for (const id of clinicIds) {
    const clinic = await findClinicById(toObjectId(id))
    clinics.set(id, clinic)
  }
  return list.map((b) => {
    const clinic = clinics.get(b.clinicId.toHexString()) ?? null
    const names = getClinicDisplayNames(clinic, b)
    return { ...mapBookingToPublic(b, clinic), ...names }
  })
}

export async function getBookingById(bookingId: string, userId: string) {
  const id = toObjectId(bookingId)
  const userIdObj = toObjectId(userId)
  const doc = await findBookingById(id, userIdObj)
  if (!doc) throw notFound("Booking not found")
  const clinic = await findClinicById(doc.clinicId)
  const names = getClinicDisplayNames(clinic ?? null, doc)
  return { ...mapBookingToPublic(doc, clinic ?? undefined), ...names }
}

export async function getNextUpcoming(userId: string) {
  const userIdObj = toObjectId(userId)
  const doc = await findNextUpcomingByUserId(userIdObj)
  if (!doc) return null
  const clinic = await findClinicById(doc.clinicId)
  const names = getClinicDisplayNames(clinic ?? null, doc)
  return { ...mapBookingToPublic(doc, clinic ?? undefined), ...names }
}

export async function cancelBookingByPatient(bookingId: string, userId: string, reason: string | null) {
  const id = toObjectId(bookingId)
  const userIdObj = toObjectId(userId)
  const doc = await updateBookingCancel(id, userIdObj, reason)
  if (!doc) throw notFound("Booking not found or cannot be cancelled")
  const clinic = await findClinicById(doc.clinicId)
  const names = getClinicDisplayNames(clinic ?? null, doc)
  void notifyBookingEvent({
    patientId: userIdObj,
    bookingId: doc._id,
    status: "cancelled",
    clinicName: names.clinicDisplayName,
    serviceTitle: names.serviceTitle,
    doctorName: names.doctorName,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime,
  })
  return { ...mapBookingToPublic(doc, clinic ?? undefined), ...names }
}

function mapBookingToPublic(doc: BookingDoc, clinic?: ClinicDoc | null) {
  const service = clinic?.services?.find((s) => s._id.toString() === doc.serviceId?.toString())
  return {
    _id: doc._id?.toString(),
    clinicId: doc.clinicId?.toString(),
    branchId: doc.branchId?.toString() ?? null,
    serviceId: doc.serviceId?.toString(),
    doctorId: doc.doctorId?.toString() ?? null,
    userId: doc.userId?.toString(),
    scheduledAt: doc.scheduledAt ? new Date(doc.scheduledAt).toISOString() : null,
    scheduledDate: doc.scheduledDate,
    scheduledTime: doc.scheduledTime,
    status: doc.status,
    consultationPrice: doc.consultationPrice ?? (service?.price ?? null),
    price: doc.price,
    loyalty: doc.loyalty ?? null,
    cancel: {
      by: doc.cancel?.by ?? null,
      reason: doc.cancel?.reason ?? null,
      cancelledAt: doc.cancel?.cancelledAt ? new Date(doc.cancel.cancelledAt).toISOString() : null,
    },
    statusHistory: (doc.statusHistory ?? []).map((e) => ({
      type: e.type,
      at: e.at ? new Date(e.at).toISOString() : null,
      by: e.by ? { role: e.by.role, id: e.by.id?.toString() } : null,
    })),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    serviceTitle: service?.title,
    durationMin: service?.durationMin,
  }
}

function dateKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

function priceAmount(p: BookingDoc["consultationPrice"]): number {
  if (!p) return 0
  if (typeof p.amount === "number") return p.amount
  if (typeof p.minAmount === "number" && typeof p.maxAmount === "number") {
    return Math.round((p.minAmount + p.maxAmount) / 2)
  }
  if (typeof p.minAmount === "number") return p.minAmount
  if (typeof p.maxAmount === "number") return p.maxAmount
  return 0
}

export type DashboardRangeKey = "7d" | "30d" | "60d" | "90d" | "365d" | "all"

const DASHBOARD_RANGES = new Set<string>(["7d", "30d", "60d", "90d", "365d", "all"])

export function normalizeDashboardRange(raw?: string | null): DashboardRangeKey {
  if (raw && DASHBOARD_RANGES.has(raw)) return raw as DashboardRangeKey
  return "30d"
}

function resolveRangeWindow(range: DashboardRangeKey, now = new Date()) {
  const end = new Date(now)
  end.setHours(23, 59, 59, 999)
  if (range === "all") {
    return {
      start: null as Date | null,
      end,
      days: null as number | null,
      prevStart: null as Date | null,
      prevEnd: null as Date | null,
    }
  }
  const daysMap: Record<Exclude<DashboardRangeKey, "all">, number> = {
    "7d": 7,
    "30d": 30,
    "60d": 60,
    "90d": 90,
    "365d": 365,
  }
  const days = daysMap[range]
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (days - 1))
  const prevEnd = new Date(start.getTime() - 1)
  const prevStart = new Date(prevEnd)
  prevStart.setHours(0, 0, 0, 0)
  prevStart.setDate(prevStart.getDate() - (days - 1))
  return { start, end, days, prevStart, prevEnd }
}

function inWindow(d: Date, start: Date | null, end: Date) {
  if (start && d < start) return false
  return d <= end
}

const UZ_MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"]
const UZ_MONTHS_FULL = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
]

function buildPeriodOverlay(
  list: BookingDoc[],
  clinic: Awaited<ReturnType<typeof findClinicById>>,
  range: DashboardRangeKey
) {
  const now = new Date()
  const { start, end, days, prevStart, prevEnd } = resolveRangeWindow(range, now)
  const pctDelta = (curr: number, prev: number) => {
    if (prev > 0) return Math.round(((curr - prev) / prev) * 100)
    if (curr > 0) return 100
    return 0
  }

  let activeCount = 0
  let prevActiveCount = 0
  let pendingCount = 0
  let prevPendingCount = 0
  let periodRevenue = 0
  let prevPeriodRevenue = 0
  const statusBreakdown: Record<BookingStatus, number> = {
    pending: 0,
    confirmed: 0,
    patient_arrived: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  }
  const statusRevenue: Record<BookingStatus, number> = {
    pending: 0,
    confirmed: 0,
    patient_arrived: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  }

  const periodBookings: BookingDoc[] = []

  for (const b of list) {
    const at = b.scheduledAt
    const inCurr = inWindow(at, start, end)
    const inPrev =
      prevStart && prevEnd ? at >= prevStart && at <= prevEnd : false

    if (inCurr) {
      periodBookings.push(b)
      statusBreakdown[b.status] = (statusBreakdown[b.status] ?? 0) + 1
      const price = priceAmount(b.consultationPrice)
      statusRevenue[b.status] += price
      if (b.status !== "cancelled") activeCount++
      if (b.status === "pending") pendingCount++
      if (b.status === "completed") periodRevenue += price
    }
    if (inPrev) {
      if (b.status !== "cancelled") prevActiveCount++
      if (b.status === "pending") prevPendingCount++
      if (b.status === "completed") prevPeriodRevenue += priceAmount(b.consultationPrice)
    }
  }

  // Revenue series buckets
  type SeriesPoint = { key: string; label: string; full: string; daromad: number }
  const seriesMap = new Map<string, SeriesPoint>()

  const pushPoint = (key: string, label: string, full: string) => {
    if (!seriesMap.has(key)) seriesMap.set(key, { key, label, full, daromad: 0 })
  }

  if (range === "all" || (days != null && days > 90)) {
    // Monthly buckets for last 12 months (or all months present)
    const monthsBack = range === "all" ? 12 : Math.min(12, Math.ceil((days ?? 365) / 30))
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      pushPoint(key, UZ_MONTHS[d.getMonth()], UZ_MONTHS_FULL[d.getMonth()])
    }
    for (const b of list) {
      if (b.status !== "completed") continue
      if (!inWindow(b.scheduledAt, start, end)) continue
      const d = b.scheduledAt
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
      const point = seriesMap.get(key)
      if (point) point.daromad += priceAmount(b.consultationPrice)
    }
  } else if (days != null && days > 31) {
    // Weekly buckets
    const weekCount = Math.ceil(days / 7)
    for (let i = weekCount - 1; i >= 0; i--) {
      const d = new Date(now)
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i * 7)
      const key = dateKey(d)
      pushPoint(key, `${d.getDate()}.${d.getMonth() + 1}`, `${d.getDate()} ${UZ_MONTHS_FULL[d.getMonth()]}`)
    }
    const keys = Array.from(seriesMap.keys())
    for (const b of list) {
      if (b.status !== "completed") continue
      if (!inWindow(b.scheduledAt, start, end)) continue
      // find nearest week bucket <= date
      let matched: string | null = null
      for (const k of keys) {
        if (dateKey(b.scheduledAt) >= k) matched = k
      }
      if (matched) {
        const point = seriesMap.get(matched)
        if (point) point.daromad += priceAmount(b.consultationPrice)
      }
    }
  } else {
    // Daily buckets
    const n = days ?? 30
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(now)
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() - i)
      const key = dateKey(d)
      pushPoint(key, `${d.getDate()}.${d.getMonth() + 1}`, `${d.getDate()} ${UZ_MONTHS_FULL[d.getMonth()]}`)
    }
    for (const b of list) {
      if (b.status !== "completed") continue
      if (!inWindow(b.scheduledAt, start, end)) continue
      const key = dateKey(b.scheduledAt)
      const point = seriesMap.get(key)
      if (point) point.daromad += priceAmount(b.consultationPrice)
    }
  }

  const revenueSeries = Array.from(seriesMap.values())

  // Stage pipeline (Yangi / Tasdiqlangan / Bemor keldi / Amal talab)
  const stageDefs: Array<{ key: BookingStatus | "action"; label: string; statuses: BookingStatus[] }> = [
    { key: "pending", label: "Yangi", statuses: ["pending"] },
    { key: "confirmed", label: "Tasdiqlangan", statuses: ["confirmed"] },
    { key: "patient_arrived", label: "Bemor keldi", statuses: ["patient_arrived"] },
    { key: "action", label: "Amal talab etiladi", statuses: ["in_progress", "pending"] },
  ]
  // Fix action stage to only in_progress for clarity
  stageDefs[3] = { key: "action", label: "Amal talab etiladi", statuses: ["in_progress"] }

  const stageTotal = Math.max(
    1,
    statusBreakdown.pending +
      statusBreakdown.confirmed +
      statusBreakdown.patient_arrived +
      statusBreakdown.in_progress
  )

  const stages = stageDefs.map((s) => {
    const count = s.statuses.reduce((acc, st) => acc + (statusBreakdown[st] ?? 0), 0)
    const amount = s.statuses.reduce((acc, st) => acc + (statusRevenue[st] ?? 0), 0)
    const pct = Math.round((count / stageTotal) * 100)
    return { label: s.label, count, amount, pct }
  })

  const recentSorted = [...periodBookings].sort(
    (a, b) => (b.createdAt?.getTime() ?? b.scheduledAt.getTime()) - (a.createdAt?.getTime() ?? a.scheduledAt.getTime())
  )
  const tableDocs = recentSorted.slice(0, 20)

  return {
    range,
    rangeStart: start?.toISOString() ?? null,
    rangeEnd: end.toISOString(),
    periodActiveCount: activeCount,
    periodActiveTrendPct: pctDelta(activeCount, prevActiveCount),
    periodPendingCount: pendingCount,
    periodPendingTrendPct: pctDelta(pendingCount, prevPendingCount),
    periodRevenue,
    periodAvgRevenue: activeCount > 0 ? Math.round(periodRevenue / Math.max(1, statusBreakdown.completed || 1)) : 0,
    periodRevenueTrendPct: pctDelta(periodRevenue, prevPeriodRevenue),
    revenueSeries,
    stages,
    periodStatusBreakdown: Object.entries(statusBreakdown).map(([status, count]) => ({
      status: status as BookingStatus,
      count,
    })),
    tableDocs,
    clinic,
  }
}

export async function getClinicDashboardStats(
  auth: { role?: string; clinicId?: string; sub: string },
  rangeRaw?: string
) {
  if (!auth.role?.startsWith("clinic_") || !auth.clinicId) throw unauthorized("Clinic admin access only")
  const clinicId = toObjectId(auth.clinicId)
  const clinic = await findClinicById(clinicId)
  if (!clinic) throw notFound("Clinic not found")
  const range = normalizeDashboardRange(rangeRaw)

  const list = await findBookingsByClinicId(clinicId, { limit: 2000 })
  const period = buildPeriodOverlay(list, clinic, range)

  const now = new Date()
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const tomorrowStart = new Date(todayStart)
  tomorrowStart.setDate(tomorrowStart.getDate() + 1)

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1)

  // Stat counts
  let todayCount = 0
  let yesterdayCount = 0
  let upcomingCount = 0
  let pendingCount = 0
  let pendingCreatedToday = 0
  let pendingCreatedYesterday = 0
  let completedCount = 0
  let cancelledCount = 0
  let monthRevenue = 0
  let prevMonthRevenue = 0
  let nextScheduled: {
    scheduledAt: string
    scheduledDate: string
    scheduledTime: string
    patientName: string | null
    serviceTitle: string
  } | null = null

  const yesterdayStart = new Date(todayStart)
  yesterdayStart.setDate(yesterdayStart.getDate() - 1)
  const statusBreakdown: Record<BookingStatus, number> = {
    pending: 0,
    confirmed: 0,
    patient_arrived: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  }

  // Weekly series (last 7 days, including today)
  const weeklyMap = new Map<string, number>()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart)
    d.setDate(d.getDate() - i)
    weeklyMap.set(dateKey(d), 0)
  }
  const weekStart = new Date(todayStart)
  weekStart.setDate(weekStart.getDate() - 6)

  // Top services / doctors aggregation
  const serviceCounts = new Map<string, number>()
  const doctorCounts = new Map<string, number>()

  const upcomingCandidates: typeof list = []

  for (const b of list) {
    statusBreakdown[b.status] = (statusBreakdown[b.status] ?? 0) + 1
    if (b.scheduledAt >= todayStart && b.scheduledAt < tomorrowStart && b.status !== "cancelled") {
      todayCount++
    }
    if (b.scheduledAt >= yesterdayStart && b.scheduledAt < todayStart && b.status !== "cancelled") {
      yesterdayCount++
    }
    if (b.scheduledAt >= now && b.status !== "cancelled" && b.status !== "completed") {
      upcomingCount++
      upcomingCandidates.push(b)
    }
    if (b.status === "pending") {
      pendingCount++
      if (b.createdAt && b.createdAt >= todayStart) pendingCreatedToday++
      else if (b.createdAt && b.createdAt >= yesterdayStart && b.createdAt < todayStart) {
        pendingCreatedYesterday++
      }
    }
    if (b.status === "completed") completedCount++
    if (b.status === "cancelled") cancelledCount++

    if (b.status === "completed") {
      if (b.scheduledAt >= monthStart) monthRevenue += priceAmount(b.consultationPrice)
      else if (b.scheduledAt >= prevMonthStart && b.scheduledAt < prevMonthEnd) {
        prevMonthRevenue += priceAmount(b.consultationPrice)
      }
    }

    if (b.scheduledAt >= weekStart && b.scheduledAt < tomorrowStart) {
      const k = dateKey(b.scheduledAt)
      weeklyMap.set(k, (weeklyMap.get(k) ?? 0) + 1)
    }

    const sId = b.serviceId?.toHexString()
    if (sId) serviceCounts.set(sId, (serviceCounts.get(sId) ?? 0) + 1)
    const dId = b.doctorId?.toHexString()
    if (dId) doctorCounts.set(dId, (doctorCounts.get(dId) ?? 0) + 1)
  }

  upcomingCandidates.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
  const nextDoc = upcomingCandidates[0] ?? null

  const weeklySeries = Array.from(weeklyMap.entries()).map(([date, count]) => ({ date, count }))

  const topServices = Array.from(serviceCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => {
      const svc = clinic.services?.find((s) => s._id.toHexString() === id)
      return { serviceId: id, title: svc?.title ?? "—", count }
    })

  const topDoctors = Array.from(doctorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => {
      const doc = clinic.doctors?.find((d) => d._id.toHexString() === id)
      return { doctorId: id, name: doc?.fullName ?? "—", count }
    })

  // Recent bookings for period table (up to 20) + classic recent 5
  const recentDocs = [...list]
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
    .slice(0, 5)
  const patientIdSet = new Set([
    ...recentDocs.map((d) => d.userId.toHexString()),
    ...period.tableDocs.map((d) => d.userId.toHexString()),
  ])
  if (nextDoc) patientIdSet.add(nextDoc.userId.toHexString())
  const patients = await findPatientsByIds([...patientIdSet].map((id) => toObjectId(id)))
  const patientMap = new Map(patients.map((p) => [p._id.toHexString(), p]))

  if (nextDoc) {
    const svc = clinic.services?.find((s) => s._id.equals(nextDoc.serviceId))
    const patient = patientMap.get(nextDoc.userId.toHexString())
    nextScheduled = {
      scheduledAt: nextDoc.scheduledAt.toISOString(),
      scheduledDate: nextDoc.scheduledDate,
      scheduledTime: nextDoc.scheduledTime,
      patientName: patient?.fullName ?? null,
      serviceTitle: svc?.title ?? "—",
    }
  }

  const mapBookingRow = (b: BookingDoc) => {
    const svc = clinic.services?.find((s) => s._id.equals(b.serviceId))
    const doctor = b.doctorId ? clinic.doctors?.find((d) => d._id.equals(b.doctorId!)) : null
    const patient = patientMap.get(b.userId.toHexString())
    const branch = b.branchId
      ? clinic.branches?.find((br) => br._id.equals(b.branchId!))
      : null
    return {
      _id: b._id.toHexString(),
      scheduledAt: b.scheduledAt.toISOString(),
      scheduledDate: b.scheduledDate,
      scheduledTime: b.scheduledTime,
      status: b.status,
      serviceTitle: svc?.title ?? "—",
      doctorName: doctor?.fullName ?? null,
      branchName: branch?.name ?? null,
      patientName: patient?.fullName ?? null,
      patientPhone: patient?.contacts?.phone ?? null,
      consultationPrice: b.consultationPrice ?? svc?.price ?? null,
      createdAt: b.createdAt?.toISOString() ?? null,
    }
  }

  const recentBookings = recentDocs.map(mapBookingRow)
  const periodBookings = period.tableDocs.map(mapBookingRow)

  const pctDelta = (curr: number, prev: number) => {
    if (prev > 0) return Math.round(((curr - prev) / prev) * 100)
    if (curr > 0) return 100
    return 0
  }

  const todayTrendPct = pctDelta(todayCount, yesterdayCount)
  const pendingTrendPct = pctDelta(pendingCreatedToday, pendingCreatedYesterday)
  const revenueGrowthPct = pctDelta(monthRevenue, prevMonthRevenue)

  return {
    todayCount,
    yesterdayCount,
    todayTrendPct,
    upcomingCount,
    pendingCount,
    pendingTrendPct,
    completedCount,
    cancelledCount,
    totalBookings: list.length,
    monthRevenue,
    prevMonthRevenue,
    revenueCurrency: "UZS",
    revenueGrowthPct,
    nextScheduled,
    weeklySeries,
    statusBreakdown: Object.entries(statusBreakdown).map(([status, count]) => ({
      status: status as BookingStatus,
      count,
    })),
    topServices,
    topDoctors,
    recentBookings,
    // Range-aware fields for clinic-web dashboard date filter
    range: period.range,
    rangeStart: period.rangeStart,
    rangeEnd: period.rangeEnd,
    periodActiveCount: period.periodActiveCount,
    periodActiveTrendPct: period.periodActiveTrendPct,
    periodPendingCount: period.periodPendingCount,
    periodPendingTrendPct: period.periodPendingTrendPct,
    periodRevenue: period.periodRevenue,
    periodAvgRevenue: period.periodAvgRevenue,
    periodRevenueTrendPct: period.periodRevenueTrendPct,
    revenueSeries: period.revenueSeries,
    stages: period.stages,
    periodBookings,
    rating: clinic.rating ?? { avg: 0, count: 0 },
    servicesCount: clinic.stats?.servicesCount ?? clinic.services?.length ?? 0,
    doctorsCount: clinic.stats?.doctorsCount ?? clinic.doctors?.length ?? 0,
    branchesCount: clinic.stats?.branchesCount ?? clinic.branches?.length ?? 0,
  }
}

/**
 * Doctor dashboard stats (same shape, scoped to doctor bookings)
 */
export async function getDoctorDashboardStats(
  auth: { role?: string; clinicId?: string; sub: string },
  rangeRaw?: string
) {
  if (auth.role !== "doctor" || !auth.clinicId) throw unauthorized("Doctor access only")
  const clinicId = toObjectId(auth.clinicId)
  const doctorId = toObjectId(auth.sub)
  const clinic = await findClinicById(clinicId)
  if (!clinic) throw notFound("Clinic not found")
  const range = normalizeDashboardRange(rangeRaw)

  const list = await findBookingsByDoctorId(clinicId, doctorId, { limit: 1000 })
  const period = buildPeriodOverlay(list, clinic, range)

  const now = new Date()
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const tomorrowStart = new Date(todayStart)
  tomorrowStart.setDate(tomorrowStart.getDate() + 1)
  const yesterdayStart = new Date(todayStart)
  yesterdayStart.setDate(yesterdayStart.getDate() - 1)
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 1)
  const weekStart = new Date(todayStart)
  weekStart.setDate(weekStart.getDate() - 6)

  let todayCount = 0
  let yesterdayCount = 0
  let upcomingCount = 0
  let pendingCount = 0
  let pendingCreatedToday = 0
  let pendingCreatedYesterday = 0
  let monthRevenue = 0
  let prevMonthRevenue = 0
  let nextScheduled: {
    scheduledAt: string
    scheduledDate: string
    scheduledTime: string
    patientName: string | null
    serviceTitle: string
  } | null = null

  const statusBreakdown: Record<BookingStatus, number> = {
    pending: 0,
    confirmed: 0,
    patient_arrived: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  }
  const weeklyMap = new Map<string, number>()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart)
    d.setDate(d.getDate() - i)
    weeklyMap.set(dateKey(d), 0)
  }

  const upcomingCandidates: typeof list = []
  for (const b of list) {
    statusBreakdown[b.status] = (statusBreakdown[b.status] ?? 0) + 1
    if (b.scheduledAt >= todayStart && b.scheduledAt < tomorrowStart && b.status !== "cancelled") todayCount++
    if (b.scheduledAt >= yesterdayStart && b.scheduledAt < todayStart && b.status !== "cancelled") yesterdayCount++
    if (b.scheduledAt >= now && b.status !== "cancelled" && b.status !== "completed") {
      upcomingCount++
      upcomingCandidates.push(b)
    }
    if (b.status === "pending") {
      pendingCount++
      if (b.createdAt && b.createdAt >= todayStart) pendingCreatedToday++
      else if (b.createdAt && b.createdAt >= yesterdayStart && b.createdAt < todayStart) pendingCreatedYesterday++
    }
    if (b.status === "completed") {
      if (b.scheduledAt >= monthStart) monthRevenue += priceAmount(b.consultationPrice)
      else if (b.scheduledAt >= prevMonthStart && b.scheduledAt < prevMonthEnd) {
        prevMonthRevenue += priceAmount(b.consultationPrice)
      }
    }
    if (b.scheduledAt >= weekStart && b.scheduledAt < tomorrowStart) {
      const k = dateKey(b.scheduledAt)
      weeklyMap.set(k, (weeklyMap.get(k) ?? 0) + 1)
    }
  }

  upcomingCandidates.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
  const nextDoc = upcomingCandidates[0] ?? null

  const weeklySeries = Array.from(weeklyMap.entries()).map(([date, count]) => ({ date, count }))

  const recentDocs = [...list]
    .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
    .slice(0, 5)
  const patientIdSet = new Set([
    ...recentDocs.map((d) => d.userId.toHexString()),
    ...period.tableDocs.map((d) => d.userId.toHexString()),
  ])
  if (nextDoc) patientIdSet.add(nextDoc.userId.toHexString())
  const patients = await findPatientsByIds([...patientIdSet].map((id) => toObjectId(id)))
  const patientMap = new Map(patients.map((p) => [p._id.toHexString(), p]))

  if (nextDoc) {
    const svc = clinic.services?.find((s) => s._id.equals(nextDoc.serviceId))
    nextScheduled = {
      scheduledAt: nextDoc.scheduledAt.toISOString(),
      scheduledDate: nextDoc.scheduledDate,
      scheduledTime: nextDoc.scheduledTime,
      patientName: patientMap.get(nextDoc.userId.toHexString())?.fullName ?? null,
      serviceTitle: svc?.title ?? "—",
    }
  }

  const recentBookings = recentDocs.map((b) => {
    const svc = clinic.services?.find((s) => s._id.equals(b.serviceId))
    const patient = patientMap.get(b.userId.toHexString())
    return {
      _id: b._id.toHexString(),
      scheduledAt: b.scheduledAt.toISOString(),
      scheduledDate: b.scheduledDate,
      scheduledTime: b.scheduledTime,
      status: b.status,
      serviceTitle: svc?.title ?? "—",
      doctorName: clinic.doctors?.find((d) => d._id.equals(doctorId))?.fullName ?? null,
      patientName: patient?.fullName ?? null,
      patientPhone: patient?.contacts?.phone ?? null,
      consultationPrice: b.consultationPrice ?? svc?.price ?? null,
      createdAt: b.createdAt?.toISOString() ?? null,
    }
  })

  const periodBookings = period.tableDocs.map((b) => {
    const svc = clinic.services?.find((s) => s._id.equals(b.serviceId))
    const patient = patientMap.get(b.userId.toHexString())
    const branch = b.branchId ? clinic.branches?.find((br) => br._id.equals(b.branchId!)) : null
    return {
      _id: b._id.toHexString(),
      scheduledAt: b.scheduledAt.toISOString(),
      scheduledDate: b.scheduledDate,
      scheduledTime: b.scheduledTime,
      status: b.status,
      serviceTitle: svc?.title ?? "—",
      doctorName: clinic.doctors?.find((d) => d._id.equals(doctorId))?.fullName ?? null,
      branchName: branch?.name ?? null,
      patientName: patient?.fullName ?? null,
      patientPhone: patient?.contacts?.phone ?? null,
      consultationPrice: b.consultationPrice ?? svc?.price ?? null,
      createdAt: b.createdAt?.toISOString() ?? null,
    }
  })

  const pctDelta = (curr: number, prev: number) => {
    if (prev > 0) return Math.round(((curr - prev) / prev) * 100)
    if (curr > 0) return 100
    return 0
  }

  return {
    todayCount,
    yesterdayCount,
    todayTrendPct: pctDelta(todayCount, yesterdayCount),
    upcomingCount,
    pendingCount,
    pendingTrendPct: pctDelta(pendingCreatedToday, pendingCreatedYesterday),
    completedCount: statusBreakdown.completed,
    cancelledCount: statusBreakdown.cancelled,
    totalBookings: list.length,
    monthRevenue,
    prevMonthRevenue,
    revenueCurrency: "UZS",
    revenueGrowthPct: pctDelta(monthRevenue, prevMonthRevenue),
    nextScheduled,
    weeklySeries,
    statusBreakdown: Object.entries(statusBreakdown).map(([status, count]) => ({
      status: status as BookingStatus,
      count,
    })),
    topServices: [],
    topDoctors: [],
    recentBookings,
    range: period.range,
    rangeStart: period.rangeStart,
    rangeEnd: period.rangeEnd,
    periodActiveCount: period.periodActiveCount,
    periodActiveTrendPct: period.periodActiveTrendPct,
    periodPendingCount: period.periodPendingCount,
    periodPendingTrendPct: period.periodPendingTrendPct,
    periodRevenue: period.periodRevenue,
    periodAvgRevenue: period.periodAvgRevenue,
    periodRevenueTrendPct: period.periodRevenueTrendPct,
    revenueSeries: period.revenueSeries,
    stages: period.stages,
    periodBookings,
    rating: clinic.rating ?? { avg: 0, count: 0 },
    servicesCount: 0,
    doctorsCount: 0,
    branchesCount: 0,
  }
}
