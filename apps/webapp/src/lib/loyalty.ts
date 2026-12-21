import { api, getPublicClinics } from '@/lib/api'

/** QR loyalty: partner-funded % discount or % cashback, configured in console. */
export type PartnerType = 'clinic' | 'pharmacy'
export type LoyaltyMode = 'discount' | 'cashback'
/** 'visit' = clinic without an offer: the QR only confirms the visit at reception. */
export type CodeMode = LoyaltyMode | 'visit'

/** Same numbers the API stores on a booking; online payment charges `payableAmount`. */
export type LoyaltyQuote = {
  mode: LoyaltyMode | 'none'
  percent: number
  originalAmount: number
  discountAmount: number
  payableAmount: number
  cashbackAmount: number
}

export function computeQuote(
  offer: { mode: LoyaltyMode; percent: number; maxBenefitPerRedemption: number | null } | null | undefined,
  amount: number
): LoyaltyQuote {
  const originalAmount = Math.max(0, Math.floor(amount))
  if (!offer || originalAmount <= 0) {
    return { mode: 'none', percent: 0, originalAmount, discountAmount: 0, payableAmount: originalAmount, cashbackAmount: 0 }
  }
  const raw = Math.floor((originalAmount * offer.percent) / 100)
  const benefit = offer.maxBenefitPerRedemption ? Math.min(raw, offer.maxBenefitPerRedemption) : raw
  return offer.mode === 'discount'
    ? { mode: 'discount', percent: offer.percent, originalAmount, discountAmount: benefit, payableAmount: originalAmount - benefit, cashbackAmount: 0 }
    : { mode: 'cashback', percent: offer.percent, originalAmount, discountAmount: 0, payableAmount: originalAmount, cashbackAmount: benefit }
}

export type LoyaltyOffer = {
  partnerType: PartnerType
  partnerId: string
  partnerName: string | null
  partnerCity: string | null
  partnerPhotoUrl: string | null
  mode: LoyaltyMode
  percent: number
  endsAt: string | null
  maxBenefitPerRedemption: number | null
}

export type LoyaltyCode = {
  code: string
  expiresAt: string
  mode: CodeMode
  percent: number
  maxBenefitPerRedemption: number | null
  partnerType: PartnerType
  partnerId: string
  partnerName: string
}

export type LoyaltyHistoryItem = {
  id: string
  partnerType: PartnerType
  partnerName: string
  mode: CodeMode
  percent: number
  purchaseAmount: number
  benefitAmount: number
  createdAt: string
}

export type MyLoyalty = {
  cashbackBalance: number
  totalDiscount: number
  redemptions: number
  history: LoyaltyHistoryItem[]
}

export type RedeemResult = {
  id: string
  partnerName: string
  mode: CodeMode
  percent: number
  purchaseAmount: number
  benefitAmount: number
  payAmount: number
}

export function offerLabel(o: { mode: CodeMode; percent: number }, lang: 'uz' | 'ru' = 'uz') {
  if (o.mode === 'visit') return lang === 'ru' ? 'QR для визита' : 'Tashrif QR'
  if (lang === 'ru') return o.mode === 'discount' ? `Скидка ${o.percent}%` : `Кешбэк ${o.percent}%`
  return o.mode === 'discount' ? `${o.percent}% chegirma` : `${o.percent}% keshbek`
}

export function formatSom(n: number) {
  return `${Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} so‘m`
}

/**
 * Local design preview only (`pnpm dev` + VITE_DEV_PREVIEW=1): the loyalty API is not
 * deployed yet, so serve clearly-labelled demo data. Never used in production builds.
 */
const DEV_MOCK = import.meta.env.DEV && import.meta.env.VITE_DEV_PREVIEW === '1'

const mockState = {
  codes: new Map<string, LoyaltyCode>(),
  history: [
    {
      id: 'h1',
      partnerType: 'pharmacy' as const,
      partnerName: 'Demo dorixona №1',
      mode: 'cashback' as const,
      percent: 3,
      purchaseAmount: 184000,
      benefitAmount: 5520,
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
    {
      id: 'h2',
      partnerType: 'clinic' as const,
      partnerName: 'Demo klinika',
      mode: 'discount' as const,
      percent: 10,
      purchaseAmount: 250000,
      benefitAmount: 25000,
      createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    },
  ] as LoyaltyHistoryItem[],
}

async function mockOffers(): Promise<LoyaltyOffer[]> {
  const clinics = await getPublicClinics({ limit: 6 }).catch(() => null)
  type C = { _id?: string; id?: string; clinicDisplayName?: string; name?: string; coverUrl?: string | null }
  const raw = clinics as C[] | { items?: C[] } | null
  const list: C[] = Array.isArray(raw) ? raw : raw?.items ?? []
  const clinicOffers: LoyaltyOffer[] = list.slice(0, 3).map((c, i) => ({
    partnerType: 'clinic',
    partnerId: String(c._id ?? c.id),
    partnerName: c.clinicDisplayName ?? c.name ?? 'Klinika',
    partnerCity: 'Toshkent',
    partnerPhotoUrl: c.coverUrl ?? null,
    mode: i === 1 ? 'cashback' : 'discount',
    percent: [10, 5, 7][i] ?? 5,
    endsAt: null,
    maxBenefitPerRedemption: null,
  }))
  const pharmacyOffers: LoyaltyOffer[] = [1, 2, 3].map((n) => ({
    partnerType: 'pharmacy',
    partnerId: `demo-pharmacy-${n}`,
    partnerName: `Demo dorixona №${n}`,
    partnerCity: 'Toshkent',
    partnerPhotoUrl: null,
    mode: n === 2 ? 'discount' : 'cashback',
    percent: [3, 5, 2][n - 1],
    endsAt: null,
    maxBenefitPerRedemption: 50000,
  }))
  return [...clinicOffers, ...pharmacyOffers]
}

function mockCode(): string {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 8 }, () => a[Math.floor(Math.random() * a.length)]).join('')
}

// ------------------------------------------------------------------ API

export async function listLoyaltyOffers(partnerType?: PartnerType): Promise<LoyaltyOffer[]> {
  if (DEV_MOCK) {
    const all = await mockOffers()
    return partnerType ? all.filter((o) => o.partnerType === partnerType) : all
  }
  const { data } = await api.get<{ success: boolean; data: { items: LoyaltyOffer[] } }>('/loyalty/public', {
    params: partnerType ? { partnerType } : undefined,
  })
  return data.data?.items ?? []
}

export async function issueLoyaltyCode(partnerType: PartnerType, partnerId: string): Promise<LoyaltyCode> {
  if (DEV_MOCK) {
    const key = `${partnerType}:${partnerId}`
    const existing = mockState.codes.get(key)
    if (existing && new Date(existing.expiresAt).getTime() - Date.now() > 60_000) return existing
    const offer = (await mockOffers()).find((o) => o.partnerType === partnerType && o.partnerId === partnerId)
    if (!offer && partnerType !== 'clinic') throw new Error('Bu hamkorda faol QR taklif yo‘q')
    const code: LoyaltyCode = {
      code: mockCode(),
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      mode: offer ? offer.mode : 'visit',
      percent: offer ? offer.percent : 0,
      maxBenefitPerRedemption: offer?.maxBenefitPerRedemption ?? null,
      partnerType,
      partnerId,
      partnerName: offer?.partnerName ?? 'Klinika',
    }
    mockState.codes.set(key, code)
    return code
  }
  const { data } = await api.post<{ success: boolean; data: LoyaltyCode }>('/loyalty/codes', { partnerType, partnerId })
  return data.data
}

export async function getMyLoyalty(): Promise<MyLoyalty> {
  if (DEV_MOCK) {
    const h = mockState.history
    return {
      cashbackBalance: h.filter((x) => x.mode === 'cashback').reduce((a, x) => a + x.benefitAmount, 0),
      totalDiscount: h.filter((x) => x.mode === 'discount').reduce((a, x) => a + x.benefitAmount, 0),
      redemptions: h.length,
      history: h,
    }
  }
  const { data } = await api.get<{ success: boolean; data: MyLoyalty }>('/loyalty/me')
  return data.data
}

export async function cashierLookup(code: string, pin: string): Promise<LoyaltyCode> {
  if (DEV_MOCK) {
    const found = [...mockState.codes.values()].find((c) => c.code === code.toUpperCase())
    if (!found) throw new Error('QR kod topilmadi')
    if (found.mode === 'visit') throw new Error('Bu QR faqat tashrifni tasdiqlaydi — klinika panelida skanerlang')
    if (pin !== '1234') throw new Error('PIN noto‘g‘ri (demo PIN: 1234)')
    return found
  }
  const { data } = await api.post<{ success: boolean; data: LoyaltyCode }>('/loyalty/cashier/lookup', { code, pin })
  return data.data
}

export async function cashierRedeem(code: string, amount: number, pin: string): Promise<RedeemResult> {
  if (DEV_MOCK) {
    const c = await cashierLookup(code, pin)
    const raw = Math.floor((amount * c.percent) / 100)
    const benefit = c.maxBenefitPerRedemption ? Math.min(raw, c.maxBenefitPerRedemption) : raw
    mockState.codes.delete(`${c.partnerType}:${c.partnerId}`)
    mockState.history.unshift({
      id: `h${Date.now()}`,
      partnerType: c.partnerType,
      partnerName: c.partnerName,
      mode: c.mode,
      percent: c.percent,
      purchaseAmount: amount,
      benefitAmount: benefit,
      createdAt: new Date().toISOString(),
    })
    return {
      id: 'mock',
      partnerName: c.partnerName,
      mode: c.mode,
      percent: c.percent,
      purchaseAmount: amount,
      benefitAmount: benefit,
      payAmount: c.mode === 'discount' ? amount - benefit : amount,
    }
  }
  const { data } = await api.post<{ success: boolean; data: RedeemResult }>('/loyalty/cashier/redeem', { code, amount, pin })
  return data.data
}
