import { useQuery } from '@tanstack/react-query'
import { getNextUpcoming, getPublicClinics, searchServices } from '@/lib/api'
import {
  MOCK_CLINICS,
  MOCK_NEXT_BOOKING,
  MOCK_NEXT_PILL,
  MOCK_RECENT,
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
  recent: MockRecent[]
  fromMock: boolean
}

function mapClinic(raw: Record<string, unknown>, index: number): MockClinic {
  const fallback = MOCK_CLINICS[index % MOCK_CLINICS.length]
  const tags = Array.isArray(raw.tags)
    ? (raw.tags as string[]).map(String)
    : Array.isArray(raw.category)
      ? (raw.category as string[]).map(String).slice(0, 3)
      : fallback.tags
  return {
    id: String(raw._id || raw.id || ''),
    name: String(raw.clinicDisplayName || raw.name || 'Klinika'),
    city: String((raw.location as { city?: string } | undefined)?.city || 'Toshkent'),
    category: Array.isArray(raw.category) ? String(raw.category[0] || '') : String(raw.category || fallback.category),
    rating: Number(raw.ratingAvg || raw.rating || fallback.rating),
    reviews: Number(raw.reviewsCount || fallback.reviews),
    logoUrl: String(raw.logoUrl || raw.avatarUrl || fallback.logoUrl),
    coverUrl: String(raw.coverUrl || raw.bannerUrl || raw.logoUrl || fallback.coverUrl),
    branchesCount: Number(raw.branchesCount || 1),
    distanceKm: Number(raw.distanceKm ?? fallback.distanceKm),
    isOpen: typeof raw.isOpen === 'boolean' ? raw.isOpen : fallback.isOpen,
    tags: tags.length ? tags : fallback.tags,
    phone: String((raw.contacts as { phone?: string } | undefined)?.phone || fallback.phone || ''),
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
      .map((c, i) => mapClinic(c, i))
      .filter((c) => c.id)
    const services = (serviceList as Record<string, unknown>[]).map(mapService).filter((s) => s.id)

    const nextBooking: MockBooking | null = next
      ? {
          id: String((next as { _id?: string })._id || 'next'),
          serviceTitle: String(
            (next as { serviceTitle?: string }).serviceTitle ||
              (next as { patientName?: string }).patientName ||
              'Bron'
          ),
          doctorName: String((next as { doctorName?: string }).doctorName || 'Shifokor'),
          clinicName: String((next as { clinicDisplayName?: string }).clinicDisplayName || ''),
          scheduledDate: String((next as { scheduledDate?: string }).scheduledDate || ''),
          scheduledTime: String((next as { scheduledTime?: string }).scheduledTime || ''),
          status: 'Tasdiqlangan',
          priceUzs: Number((next as { price?: number }).price || 0),
        }
      : null

    if (clinics.length === 0 && services.length === 0) {
      return {
        clinics: MOCK_CLINICS,
        services: MOCK_SERVICES,
        nextBooking: nextBooking || MOCK_NEXT_BOOKING,
        nextPill: MOCK_NEXT_PILL,
        recent: MOCK_RECENT,
        fromMock: true,
      }
    }

    return {
      clinics: clinics.length ? clinics : MOCK_CLINICS,
      services: services.length ? services : MOCK_SERVICES,
      nextBooking,
      nextPill: MOCK_NEXT_PILL,
      recent: MOCK_RECENT,
      fromMock: clinics.length === 0 || services.length === 0,
    }
  } catch {
    return {
      clinics: MOCK_CLINICS,
      services: MOCK_SERVICES,
      nextBooking: MOCK_NEXT_BOOKING,
      nextPill: MOCK_NEXT_PILL,
      recent: MOCK_RECENT,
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
