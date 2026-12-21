import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { Building, Hospital, ScanBarcode, Wallet3, TicketDiscount, Refresh } from 'iconsax-react'
import { InnerPageHeader } from '@/components/shell'
import { Button, Card, EmptyState, ErrorState, Skeleton, SegmentedControl } from '@/components/ui'
import { OfferBadge, useLoyaltyOffers } from '@/components/loyalty'
import {
  formatSom,
  getMyLoyalty,
  issueLoyaltyCode,
  offerLabel,
  type LoyaltyCode,
  type PartnerType,
} from '@/lib/loyalty'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'

function haptic(kind: 'success' | 'light' = 'light') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(kind === 'success' ? 'medium' : 'light')
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------------ /loyalty

export function LoyaltyPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'all' | PartnerType>('all')
  const offers = useLoyaltyOffers()
  const me = useQuery({ queryKey: ['loyalty-me'], queryFn: getMyLoyalty, retry: 0 })

  const list = useMemo(
    () => offers.offers.filter((o) => tab === 'all' || o.partnerType === tab),
    [offers.offers, tab]
  )

  return (
    <div className="pb-8">
      <InnerPageHeader title="Chegirma va keshbek" />
      <div className="space-y-5 px-4 pt-2">
        <section className="relative overflow-hidden rounded-[24px] bg-grad-brand p-5 text-white shadow-[var(--shadow-cta)]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-white/75">Keshbek balansim</p>
          {me.isLoading ? (
            <Skeleton className="mt-2 h-9 w-40 bg-white/20" />
          ) : (
            <p className="mt-1 text-[32px] font-extrabold leading-tight">{formatSom(me.data?.cashbackBalance ?? 0)}</p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-[14px] bg-white/15 px-3 py-2">
              <p className="text-white/75">Chegirmada tejadim</p>
              <p className="mt-0.5 font-bold">{formatSom(me.data?.totalDiscount ?? 0)}</p>
            </div>
            <div className="rounded-[14px] bg-white/15 px-3 py-2">
              <p className="text-white/75">QR ishlatildi</p>
              <p className="mt-0.5 font-bold">{me.data?.redemptions ?? 0} marta</p>
            </div>
          </div>
          <Wallet3 size={120} color="rgba(255,255,255,0.12)" variant="Bulk" className="pointer-events-none absolute -right-6 -top-4" />
        </section>

        <Card className="flex items-start gap-3 bg-[color:var(--brand-50)]">
          <ScanBarcode size={22} color="var(--brand-600)" variant="Bulk" className="mt-0.5 shrink-0" />
          <p className="text-[13px] font-medium leading-relaxed text-text-2">
            Hamkorni tanlang, QR oling va kassada ko‘rsating. Har bir QR <b>bir marta</b> ishlaydi va <b>10 daqiqa</b> amal qiladi.
          </p>
        </Card>

        <SegmentedControl
          value={tab}
          onChange={(v) => setTab(v as 'all' | PartnerType)}
          items={[
            { id: 'all', label: 'Barchasi' },
            { id: 'clinic', label: 'Klinikalar' },
            { id: 'pharmacy', label: 'Dorixonalar' },
          ]}
        />

        {offers.isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[76px] w-full rounded-[20px]" />
            ))}
          </div>
        ) : offers.isError ? (
          <ErrorState title="Takliflarni yuklab bo‘lmadi" onRetry={() => offers.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState title="Hozircha takliflar yo‘q" caption="Tez orada hamkor klinika va dorixonalar qo‘shiladi." />
        ) : (
          <div className="overflow-hidden rounded-[20px] border border-border bg-surface shadow-[var(--shadow-card)]">
            {list.map((o, idx) => {
              const Icon = o.partnerType === 'clinic' ? Building : Hospital
              return (
                <button
                  key={`${o.partnerType}:${o.partnerId}`}
                  type="button"
                  onClick={() => navigate(`/loyalty/qr/${o.partnerType}/${o.partnerId}`)}
                  className={cn(
                    'flex w-full min-h-[72px] items-center gap-3 px-4 py-3 text-left transition active:bg-surface-muted sy-ring',
                    idx > 0 && 'border-t border-border'
                  )}
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px] bg-brand-50">
                    {o.partnerPhotoUrl ? (
                      <img src={o.partnerPhotoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Icon size={22} color="var(--brand-600)" variant="Bulk" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-text-1">{o.partnerName}</span>
                    <span className="mt-0.5 block truncate text-[12px] font-medium text-text-3">
                      {o.partnerType === 'clinic' ? 'Klinika' : 'Dorixona'}
                      {o.partnerCity ? ` · ${o.partnerCity}` : ''}
                    </span>
                  </span>
                  <OfferBadge offer={o} />
                </button>
              )
            })}
          </div>
        )}

        <section>
          <p className="mb-2 text-overline">Tarix</p>
          {me.data?.history?.length ? (
            <Card className="overflow-hidden p-0">
              {me.data.history.map((h, idx) => (
                <div key={h.id} className={cn('flex items-center gap-3 px-4 py-3', idx > 0 && 'border-t border-border')}>
                  <span
                    className={cn(
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]',
                      h.mode === 'cashback' ? 'bg-[#ECFDF5]' : 'bg-[#FFF1F2]'
                    )}
                  >
                    {h.mode === 'cashback' ? (
                      <Wallet3 size={20} color="#059669" variant="Bulk" />
                    ) : (
                      <TicketDiscount size={20} color="#E11D48" variant="Bulk" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-text-1">{h.partnerName}</p>
                    <p className="text-[12px] text-text-3">
                      {new Date(h.createdAt).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' })} ·{' '}
                      {h.mode === 'visit' ? 'QR tasdiqlandi' : formatSom(h.purchaseAmount)}
                    </p>
                  </div>
                  <p className={cn('text-[14px] font-bold', h.mode === 'cashback' ? 'text-[#047857]' : h.mode === 'visit' ? 'text-[color:var(--blue)]' : 'text-[#BE123C]')}>
                    {h.mode === 'visit' ? 'Tashrif' : `+${formatSom(h.benefitAmount)}`}
                  </p>
                </div>
              ))}
            </Card>
          ) : (
            <p className="rounded-[16px] bg-surface-muted px-4 py-6 text-center text-[13px] text-text-3">
              QR hali ishlatilmagan
            </p>
          )}
        </section>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ /loyalty/qr/:type/:id

function useCountdown(iso: string | undefined) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])
  const left = iso ? Math.max(0, new Date(iso).getTime() - now) : 0
  const mm = String(Math.floor(left / 60000)).padStart(2, '0')
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0')
  return { left, label: `${mm}:${ss}` }
}

export function LoyaltyQrPage() {
  const { type, id } = useParams<{ type: PartnerType; id: string }>()
  const navigate = useNavigate()
  const [code, setCode] = useState<LoyaltyCode | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [qrSrc, setQrSrc] = useState<string | null>(null)
  const { left, label } = useCountdown(code?.expiresAt)

  const load = async () => {
    if (!type || !id) return
    setLoading(true)
    setError(null)
    try {
      const c = await issueLoyaltyCode(type, id)
      setCode(c)
      haptic('success')
    } catch (e) {
      setError(e instanceof Error && !('isAxiosError' in e) ? e.message : getApiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, id])

  useEffect(() => {
    if (!code) return
    // The QR holds only the short code; the till types or scans it on /kassa.
    QRCode.toDataURL(`SHIFOYOL:${code.code}`, { margin: 1, width: 560, errorCorrectionLevel: 'M', color: { dark: '#0F172A', light: '#FFFFFF' } })
      .then(setQrSrc)
      .catch(() => setQrSrc(null))
  }, [code])

  // Keep the screen bright & awake-ish inside Telegram while showing the code.
  useEffect(() => {
    try {
      window.Telegram?.WebApp?.expand?.()
    } catch {
      /* ignore */
    }
  }, [])

  const expired = Boolean(code) && left === 0
  const cashback = code?.mode === 'cashback'
  const visit = code?.mode === 'visit'

  return (
    <div className="pb-8">
      <InnerPageHeader title="QR kod" />
      <div className="space-y-4 px-4 pt-2">
        {loading ? (
          <Skeleton className="mx-auto aspect-square w-full max-w-[320px] rounded-[28px]" />
        ) : error ? (
          <ErrorState title={error} onRetry={load} />
        ) : code ? (
          <>
            <div className="text-center">
              <p className="text-[13px] font-semibold text-text-3">{code.partnerType === 'clinic' ? 'Klinika' : 'Dorixona'}</p>
              <h2 className="mt-0.5 text-[22px] font-extrabold tracking-tight text-text-1">{code.partnerName}</h2>
              <span
                className={cn(
                  'mt-2 inline-flex rounded-full px-3 py-1 text-[14px] font-extrabold',
                  visit
                    ? 'bg-[color:var(--brand-50)] text-[color:var(--blue)]'
                    : cashback
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : 'bg-[#FFF1F2] text-[#BE123C]'
                )}
              >
                {offerLabel(code)}
              </span>
            </div>

            <div
              className={cn(
                'relative mx-auto w-full max-w-[320px] rounded-[28px] border border-border bg-white p-5 shadow-[var(--shadow-float)]',
                expired && 'opacity-40 grayscale'
              )}
            >
              {qrSrc ? <img src={qrSrc} alt={`QR ${code.code}`} className="aspect-square w-full" /> : <Skeleton className="aspect-square w-full" />}
              <p className="mt-3 text-center font-mono text-[26px] font-extrabold tracking-[0.18em] text-text-1">
                {code.code.slice(0, 4)}-{code.code.slice(4)}
              </p>
            </div>

            <p className={cn('text-center text-[14px] font-semibold', expired ? 'text-err' : 'text-text-2')}>
              {expired ? 'QR muddati tugadi' : `Amal qiladi: ${label}`}
            </p>

            {expired ? (
              <Button className="w-full" onClick={load}>
                <Refresh size={18} color="#fff" variant="Linear" /> Yangi QR olish
              </Button>
            ) : (
              visit ? (
              <Card className="space-y-2 text-[13px] leading-relaxed text-text-2">
                <p>1. Qabulxonada ushbu QR yoki kodni ko‘rsating.</p>
                <p>2. Xodim uni skanerlaydi — tashrifingiz tasdiqlanadi, navbat kutmaysiz.</p>
                <p>3. Bu klinikada hozircha chegirma yoki keshbek yo‘q, to‘lov odatdagidek.</p>
              </Card>
              ) : (
              <Card className="space-y-2 text-[13px] leading-relaxed text-text-2">
                <p>1. Kassirga ushbu QR yoki kodni ko‘rsating.</p>
                <p>2. Kassir xarid summasini kiritadi.</p>
                <p>
                  3.{' '}
                  {cashback
                    ? `Summaning ${code.percent}% keshbek balansingizga tushadi.`
                    : `${code.percent}% chegirma darhol hisoblanadi.`}
                  {code.maxBenefitPerRedemption ? ` (ko‘pi bilan ${formatSom(code.maxBenefitPerRedemption)})` : ''}
                </p>
                {!cashback ? <p>Onlayn to‘lovda ham shu chegirma bilan hisoblanadi.</p> : null}
              </Card>
              )
            )}

            <Button variant="secondary" className="w-full" onClick={() => navigate('/loyalty')}>
              Barcha takliflar
            </Button>
          </>
        ) : null}
      </div>
    </div>
  )
}
