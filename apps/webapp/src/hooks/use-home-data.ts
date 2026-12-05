import { useQuery } from '@tanstack/react-query'
import {
  getNextUpcoming,
  getPublicClinics,
  listCustomReminders,
  searchServices,
} from '@/lib/api'
import { formatBookingPrice } from '@/lib/booking-price'
import {
  MOCK_SERVICES,
  type MockBooking,
  type MockClinic,
  type MockPill,
  type MockRecent,
  type MockService,
} from '@/data/home-mock'

export type HomeData = {
  clinics: MockClinic[]
  services: MockService[]
  nextBooking: MockBooking | null
  nextPill: MockPill | null
  /** Active pill doses scheduled for today (Asia/Tashkent weekday). */
  todaysPillCount: number
  recent: MockRecent[]
  fromMock: boolean
}

function isoWeekdayTashkent(d = new Date()) {
  const wd = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tashkent',
    weekday: 'short',
  }).format(d)
  const map: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  }
  return map[wd] ?? ((d.getDay() + 6) % 7) + 1
}

async function countTodaysPills(): Promise<number> {
  try {
    const list = await listCustomReminders()
    const today = isoWeekdayTashkent()
    return list.filter((r) => {
      if (r.isActive === false) return false
      const days = r.daysOfWeek?.length ? r.daysOfWeek : [1, 2, 3, 4, 5, 6, 7]
      return days.includes(today)
    }).length
  } catch {
    return 0
  }
}

function categoryList(raw: Record<string, unknown>): string[] {
  const cats = raw.categories ?? raw.category
  if (!Array.isArray(cats)) return []
  return cats
    .map((c) => {
      if (typeof c === 'string') return c
      if (c && typeof c === 'object' && 'name' in c) return String((c as { name?: string }).name || '')
      return ''
    })
    .filter(Boolean)
}

type BranchHours = { day: number; from: string; to: string }
type BranchLike = {
  address?: { city?: string; street?: string }
  workingHours?: BranchHours[]
}

function tashkentNowParts() {
  const nowParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tashkent',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date())
  const get = (t: string) => nowParts.find((p) => p.type === t)?.value || ''
  // ISO weekday: Mon=1 … Sun=7 (matches branch.workingHours.day)
  const wdMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  }
  const day = wdMap[get('weekday')]
  let hour = get('hour')
  if (hour === '24') hour = '00'
  return { day, nowHm: `${hour}:${get('minute')}` }
}

function cityFromBranches(raw: Record<string, unknown>): string {
  const branches = raw.branches
  if (!Array.isArray(branches) || !branches.length) return ''
  const first = branches[0] as BranchLike
  return String(first?.address?.city || '')
}

function streetFromBranches(raw: Record<string, unknown>): string {
  const branches = raw.branches
  if (!Array.isArray(branches) || !branches.length) return ''
  const first = branches[0] as BranchLike
  return String(first?.address?.street || '')
}

function todayHoursFromBranches(raw: Record<string, unknown>): string | null {
  const branches = raw.branches
  if (!Array.isArray(branches) || !branches.length) return null
  const { day } = tashkentNowParts()
  if (day === undefined) return null
  for (const b of branches as BranchLike[]) {
    const hours = b.workingHours
    if (!Array.isArray(hours) || !hours.length) continue
    const today = hours.find((h) => Number(h.day) === day)
    if (today?.from && today?.to) return `${today.from}–${today.to}`
  }
  return null
}

/** True if any active branch is open right now (Asia/Tashkent). */
function isClinicOpenNow(raw: Record<string, unknown>): boolean | null {
  if (typeof raw.isOpen === 'boolean') return raw.isOpen
  const branches = raw.branches
  if (!Array.isArray(branches) || !branches.length) return null

  const { day, nowHm } = tashkentNowParts()
  if (day === undefined) return null

  let sawHours = false
  for (const b of branches as BranchLike[]) {
    const hours = b.workingHours
    if (!Array.isArray(hours) || !hours.length) continue
    sawHours = true
    const today = hours.find((h) => Number(h.day) === day)
    if (!today?.from || !today?.to) continue
    const to = today.to === '24:00' ? '23:59' : today.to
    if (today.from <= nowHm && nowHm <= to) return true
  }
  return sawHours ? false : null
}

function mapClinic(raw: Record<string, unknown>): MockClinic {
  const cats = categoryList(raw)

  const reviewsEnabled = raw.reviewsEnabled !== false
  const ratingRaw = raw.rating
  let avg = 0
  let count = 0
  if (ratingRaw && typeof ratingRaw === 'object') {
    avg = Number((ratingRaw as { avg?: number }).avg || 0)
    count = Number((ratingRaw as { count?: number }).count || 0)
  } else if (typeof ratingRaw === 'number') {
    avg = ratingRaw
    count = Number(raw.reviewsCount || 0)
  } else if (typeof raw.ratingAvg === 'number') {
    avg = Number(raw.ratingAvg)
    count = Number(raw.reviewsCount || 0)
  }

  const showRating = reviewsEnabled && count > 0 && avg > 0
  const distance =
    typeof raw.distanceKm === 'number' && Number.isFinite(raw.distanceKm)
      ? Number(raw.distanceKm)
      : null

  const city =
    cityFromBranches(raw) ||
    String((raw.location as { city?: string } | undefined)?.city || '')

  const branchLen = Array.isArray(raw.branches) ? raw.branches.length : 0
  const desc =
    String(raw.descriptionShort || '') ||
    String((raw.description as { short?: string } | undefined)?.short || '')

  return {
    id: String(raw._id || raw.id || ''),
    name: String(raw.clinicDisplayName || raw.name || 'Klinika'),
    city,
    street: streetFromBranches(raw),
    category: cats[0] || '',
    rating: showRating ? avg : null,
    reviews: showRating ? count : 0,
    reviewsEnabled,
    logoUrl: String(raw.logoUrl || raw.avatarUrl || ''),
    coverUrl: String(raw.coverUrl || raw.bannerUrl || raw.logoUrl || ''),
    branchesCount: Number(raw.branchesCount || branchLen || 0),
    servicesCount: Number(raw.servicesCount || 0),
    distanceKm: distance,
    isOpen: isClinicOpenNow(raw),
    todayHours: todayHoursFromBranches(raw),
    descriptionShort: desc,
    bookingEnabled: raw.bookingEnabled !== false,
    tags: [],
    phone: String((raw.contacts as { phone?: string } | undefined)?.phone || ''),
  }
}

function mapService(raw: Record<string, unknown>): MockService {
  const price = raw.price as { amount?: number; minAmount?: number } | undefined
  return {
    id: String(raw._id || raw.id || ''),
    title: String(raw.title || 'Xizmat'),
    clinicName: String(raw.clinicDisplayName || ''),
    priceUzs: Number(price?.amount ?? price?.minAmount ?? 0),
    durationMin: Number(raw.durationMinutes || 30),
    imageUrl: String(raw.serviceImage || MOCK_SERVICES[0].imageUrl),
  }
}

async function fetchHomeData(): Promise<HomeData> {
  try {
    const [clinicsRes, servicesRes, next] = await Promise.all([
      getPublicClinics({ limit: 8 }),
      searchServices({ limit: 8 }),
      getNextUpcoming().catch(() => null),
    ])

    const clinicList = Array.isArray(clinicsRes)
      ? clinicsRes
      : (clinicsRes as { items?: unknown[]; clinics?: unknown[] })?.items ||
        (clinicsRes as { clinics?: unknown[] })?.clinics ||
        []
    const serviceList = Array.isArray(servicesRes)
      ? servicesRes
      : (servicesRes as { items?: unknown[]; services?: unknown[] })?.items ||
        (servicesRes as { services?: unknown[] })?.services ||
        []

    const clinics = (clinicList as Record<string, unknown>[])
      .map((c) => mapClinic(c))
      .filter((c) => c.id)
    const services = (serviceList as Record<string, unknown>[]).map(mapService).filter((s) => s.id)

    const scheduledDate = String((next as { scheduledDate?: string } | null)?.scheduledDate || '')
    const scheduledTime = String((next as { scheduledTime?: string } | null)?.scheduledTime || '')
    const hasValidNext =
      Boolean(next) &&
      /^\d{4}-\d{2}-\d{2}$/.test(scheduledDate) &&
      /^\d{2}:\d{2}/.test(scheduledTime)

    const nextBooking: MockBooking | null = hasValidNext
      ? {
          id: String((next as { _id?: string })._id || 'next'),
          serviceTitle: String(
            (next as { serviceTitle?: string }).serviceTitle ||
              (next as { patientName?: string }).patientName ||
              'Bron'
          ),
          doctorName: String((next as { doctorName?: string }).doctorName || 'Shifokor'),
          clinicName: String((next as { clinicDisplayName?: string }).clinicDisplayName || ''),
          scheduledDate,
          scheduledTime: scheduledTime.slice(0, 5),
          status: 'Tasdiqlangan',
          priceUzs: Number((next as { price?: number }).price || 0),
          priceLabel: formatBookingPrice(
            (next as { consultationPrice?: { amount?: number; minAmount?: number; maxAmount?: number } | null })
              .consultationPrice,
            (next as { price?: number | null }).price ?? null
          ),
        }
      : null

    const todaysPillCount = await countTodaysPills()

    return {
      clinics,
      services,
      nextBooking,
      nextPill: null,
      todaysPillCount,
      recent: [],
      fromMock: false,
    }
  } catch {
    return {
      clinics: [],
      services: [],
      nextBooking: null,
      nextPill: null,
      todaysPillCount: 0,
      recent: [],
      fromMock: true,
    }
  }
}

export function useHomeData() {
  return useQuery({
    queryKey: ['home'],
    queryFn: fetchHomeData,
  })
}

export { mapClinic }
