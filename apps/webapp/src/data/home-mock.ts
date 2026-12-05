/** Realistic Uzbek mock data (UZS). Used when API is empty / offline. */

export type MockClinic = {
  id: string
  name: string
  city: string
  /** First branch street, if any */
  street: string
  category: string
  /** null when reviews are off or there are no reviews yet */
  rating: number | null
  reviews: number
  reviewsEnabled: boolean
  logoUrl: string
  coverUrl: string
  branchesCount: number
  servicesCount: number
  /** null when we don't have a real computed distance */
  distanceKm: number | null
  isOpen: boolean | null
  /** Today's hours from a branch, e.g. "09:00–18:00" */
  todayHours: string | null
  descriptionShort: string
  bookingEnabled: boolean
  tags: string[]
  phone?: string
}

export type MockService = {
  id: string
  title: string
  clinicName: string
  priceUzs: number
  durationMin: number
  imageUrl: string
}

export type MockBooking = {
  id: string
  serviceTitle: string
  doctorName: string
  clinicName: string
  scheduledDate: string
  scheduledTime: string
  status: 'Tasdiqlangan' | 'Kutilmoqda'
  priceUzs: number
  /** Prefer this when set — supports range labels like "700 000 – 1 000 000 UZS" */
  priceLabel?: string
}

export type MockPill = {
  id: string
  name: string
  dose: string
  nextAt: string
}

export type MockRecent = {
  id: string
  title: string
  caption: string
  path: string
  kind: 'clinic' | 'doctor' | 'service'
}

const COVER_A = 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?w=800&q=80'
const COVER_B = 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=800&q=80'
const COVER_C = 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=800&q=80'
const COVER_D = 'https://images.unsplash.com/photo-1586773862415-b7f4e8d0bf8f?w=800&q=80'

export const MOCK_CLINICS: MockClinic[] = [
  {
    id: 'c1',
    name: 'Medion Klinikasi',
    city: 'Toshkent',
    street: 'Sebzor koʻchasi 12',
    category: 'Ko‘p tarmoqli',
    rating: 4.8,
    reviews: 312,
    reviewsEnabled: true,
    logoUrl: COVER_A,
    coverUrl: COVER_A,
    branchesCount: 4,
    servicesCount: 48,
    distanceKm: null,
    isOpen: true,
    todayHours: '09:00–18:00',
    descriptionShort: 'Koʻp tarmoqli tibbiy markaz',
    bookingEnabled: true,
    tags: ['Terapiya', 'Lab', 'MRT'],
    phone: '+998 71 200 00 11',
  },
  {
    id: 'c2',
    name: 'Akfa Medline',
    city: 'Toshkent',
    street: 'Olmazor tumani',
    category: 'Diagnostika',
    rating: 4.7,
    reviews: 198,
    reviewsEnabled: true,
    logoUrl: COVER_B,
    coverUrl: COVER_B,
    branchesCount: 3,
    servicesCount: 62,
    distanceKm: null,
    isOpen: true,
    todayHours: '08:00–20:00',
    descriptionShort: 'Zamonaviy diagnostika',
    bookingEnabled: true,
    tags: ['Kardiologiya', 'UZI', 'Qon tahlili'],
    phone: '+998 71 203 00 00',
  },
  {
    id: 'c3',
    name: 'Samarkand Premium',
    city: 'Samarqand',
    street: 'Registon yoʻli 5',
    category: 'Stomatologiya',
    rating: null,
    reviews: 0,
    reviewsEnabled: false,
    logoUrl: COVER_C,
    coverUrl: COVER_C,
    branchesCount: 2,
    servicesCount: 18,
    distanceKm: null,
    isOpen: false,
    todayHours: '10:00–17:00',
    descriptionShort: 'Stomatologiya klinikasi',
    bookingEnabled: true,
    tags: ['Stomatologiya', 'Implant'],
    phone: '+998 66 233 45 67',
  },
  {
    id: 'c4',
    name: "Shifo Yo'li Markazi",
    city: 'Toshkent',
    street: 'Yunusobod 4',
    category: 'Terapiya',
    rating: 4.6,
    reviews: 154,
    reviewsEnabled: true,
    logoUrl: COVER_D,
    coverUrl: COVER_D,
    branchesCount: 5,
    servicesCount: 35,
    distanceKm: null,
    isOpen: true,
    todayHours: '09:00–19:00',
    descriptionShort: 'Oilaviy tibbiyot',
    bookingEnabled: true,
    tags: ['Pediatriya', 'Terapiya', 'Uyga chaqirish'],
    phone: '+998 90 123 45 67',
  },
  {
    id: 'c5',
    name: 'Neo Dent',
    city: 'Toshkent',
    street: 'Chilonzor 9',
    category: 'Stomatologiya',
    rating: 4.5,
    reviews: 67,
    reviewsEnabled: true,
    logoUrl: COVER_C,
    coverUrl: COVER_C,
    branchesCount: 1,
    servicesCount: 22,
    distanceKm: null,
    isOpen: true,
    todayHours: '09:00–18:00',
    descriptionShort: 'Zamonaviy stomatologiya',
    bookingEnabled: true,
    tags: ['Ortodontiya', 'Estetika'],
    phone: '+998 71 150 50 50',
  },
]


export const MOCK_SERVICES: MockService[] = [
  {
    id: 's1',
    title: 'Umumiy terapevt ko‘rigi',
    clinicName: 'Medion Klinikasi',
    priceUzs: 150_000,
    durationMin: 30,
    imageUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400&q=80',
  },
  {
    id: 's2',
    title: 'Kardiolog konsultatsiyasi',
    clinicName: 'Akfa Medline',
    priceUzs: 280_000,
    durationMin: 40,
    imageUrl: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=400&q=80',
  },
  {
    id: 's3',
    title: 'Qon tahlili (to‘liq)',
    clinicName: 'Akfa Medline',
    priceUzs: 95_000,
    durationMin: 15,
    imageUrl: 'https://images.unsplash.com/photo-1579154204601-01588f351e67?w=400&q=80',
  },
  {
    id: 's4',
    title: 'Tish tozalash (ultratovush)',
    clinicName: 'Samarkand Premium',
    priceUzs: 320_000,
    durationMin: 45,
    imageUrl: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=400&q=80',
  },
  {
    id: 's5',
    title: 'Pediatr ko‘rigi',
    clinicName: "Shifo Yo'li Markazi",
    priceUzs: 180_000,
    durationMin: 30,
    imageUrl: 'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=400&q=80',
  },
  {
    id: 's6',
    title: 'MRT — bosh miya',
    clinicName: 'Akfa Medline',
    priceUzs: 750_000,
    durationMin: 60,
    imageUrl: 'https://images.unsplash.com/photo-1516549655169-df83a0774514?w=400&q=80',
  },
]

export const MOCK_NEXT_BOOKING: MockBooking = {
  id: 'b1',
  serviceTitle: 'Kardiolog konsultatsiyasi',
  doctorName: 'Dr. Nodira Karimova',
  clinicName: 'Akfa Medline',
  scheduledDate: '2026-12-08',
  scheduledTime: '10:30',
  status: 'Tasdiqlangan',
  priceUzs: 280_000,
}

export const MOCK_NEXT_PILL: MockPill = {
  id: 'p1',
  name: 'Amoksitsillin 500mg',
  dose: '1 kapsulа',
  nextAt: '14:00',
}

export const MOCK_RECENT: MockRecent[] = [
  {
    id: 'r1',
    title: 'Dr. Nodira Karimova',
    caption: 'Kardiolog · Akfa Medline',
    path: '/doctor/d1',
    kind: 'doctor',
  },
  {
    id: 'r2',
    title: 'Medion Klinikasi',
    caption: '1.2 km · Hozir ochiq',
    path: '/clinic/c1',
    kind: 'clinic',
  },
  {
    id: 'r3',
    title: 'Umumiy terapevt ko‘rigi',
    caption: '150 000 UZS · 30 daqiqa',
    path: '/service/s1',
    kind: 'service',
  },
]

export function formatUzs(amount: number): string {
  return `${amount.toLocaleString('uz-UZ')} UZS`
}

export function formatDateUz(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return ''
  const [y, m, d] = iso.slice(0, 10).split('-')
  if (!y || !m || !d) return ''
  return `${d}.${m}.${y}`
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

/** Caption bits for clinic rows — city, branches, open. No fake distance/category. */
export function clinicMetaParts(c: MockClinic): string[] {
  const parts: string[] = []
  if (c.city) parts.push(c.city)
  if (c.branchesCount > 0) parts.push(`${c.branchesCount} filial`)
  if (c.isOpen === true) parts.push('ochiq')
  return parts
}

export function clinicShowsRating(c: MockClinic): boolean {
  return (
    c.reviewsEnabled !== false &&
    typeof c.rating === 'number' &&
    c.rating > 0 &&
    c.reviews > 0
  )
}
