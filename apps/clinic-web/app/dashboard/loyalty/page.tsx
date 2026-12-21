'use client'

import { useState } from 'react'
import { useLanguage } from '@/contexts/language-context'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Loader2 } from '@/components/icons'
import { LoyaltyOfferForm, loyaltyApi, type ClinicLoyaltyData } from '@/components/loyalty/LoyaltyOfferForm'
import { cn } from '@/lib/utils'

const som = (n: number) => `${n.toLocaleString('ru-RU').replace(/,/g, ' ')} so‘m`

export default function ClinicLoyaltyPage() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const L = (u: string, r: string) => (uz ? u : r)
  const [data, setData] = useState<ClinicLoyaltyData | null>(null)

  const [code, setCode] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null)

  const redeem = async () => {
    setResult(null)
    const c = code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    const a = Number(amount.replace(/\D/g, ''))
    if (c.length !== 8) return setResult({ ok: false, text: L('Kod 8 belgidan iborat', 'Код из 8 символов') })
    setBusy(true)
    try {
      const r = await loyaltyApi<{ benefitAmount?: number; mode?: string; payAmount?: number; arrivedBookingId?: string | null }>(
        '/staff/redeem',
        { method: 'POST', body: JSON.stringify({ code: c, ...(a ? { amount: a } : {}) }) }
      )
      const arrived = r.arrivedBookingId ? ` · ${L('bron «keldi» deb belgilandi', 'запись отмечена «пришёл»')}` : ''
      setResult({
        ok: true,
        text:
          r.mode === 'visit'
            ? `${L('Tashrif tasdiqlandi', 'Визит подтверждён')}${arrived}`
            : `${L('Tasdiqlandi', 'Подтверждено')}: ${r.mode === 'cashback' ? L('keshbek', 'кэшбэк') : L('chegirma', 'скидка')} ${som(r.benefitAmount ?? 0)}${
                r.payAmount != null ? ` · ${L('to‘lov', 'к оплате')} ${som(r.payAmount)}` : ''
              }${arrived}`,
      })
      setCode('')
      setAmount('')
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : 'Error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={L('Chegirma va keshbek', 'Скидки и кэшбэк')}
        subtitle={L('QR orqali ShifoYo‘l bemorlariga taklif', 'Предложение пациентам ShifoYo‘l по QR')}
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <LoyaltyOfferForm onLoaded={setData} />

        <div className="space-y-5">
          <Card>
            <CardContent className="space-y-3 p-5">
              <p className="text-lg font-semibold">{L('QR kodni tasdiqlash', 'Подтвердить QR-код')}</p>
              <p className="text-sm text-muted-foreground">
                {L(
                  'Bemor ko‘rsatgan 8 belgili kodni kiriting. Chegirma yoki keshbek bo‘lsa — xizmat summasini ham. Chegirmasiz QR uchun summa shart emas.',
                  'Введите 8-значный код пациента. При скидке или кэшбэке — и сумму услуги. Для QR без скидки сумма не нужна.'
                )}
              </p>
              <Input placeholder="ABCD-2345" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 9))} />
              <Input
                inputMode="numeric"
                placeholder={L('Summa, so‘m (chegirma/keshbek uchun)', 'Сумма, сум (для скидки/кэшбэка)')}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
              />
              <Button className="w-full" onClick={redeem} disabled={busy}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {L('Tasdiqlash', 'Подтвердить')}
              </Button>
              {result ? (
                <p className={cn('text-sm', result.ok ? 'text-emerald-700' : 'text-red-600')}>{result.text}</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="grid grid-cols-3 gap-3 p-5 text-center">
              <div>
                <p className="text-2xl font-bold">{data?.stats.redemptions ?? 0}</p>
                <p className="text-xs text-muted-foreground">{L('foydalanish', 'использований')}</p>
              </div>
              <div>
                <p className="text-sm font-bold">{som(data?.stats.purchaseTotal ?? 0)}</p>
                <p className="text-xs text-muted-foreground">{L('savdo', 'продажи')}</p>
              </div>
              <div>
                <p className="text-sm font-bold">{som(data?.stats.benefitTotal ?? 0)}</p>
                <p className="text-xs text-muted-foreground">{L('berildi', 'выдано')}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {data?.recent.length ? (
        <Card>
          <CardContent className="divide-y p-0">
            {data.recent.map((t) => (
              <div key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="font-medium">{som(t.purchaseAmount)}</span>
                <span className="text-muted-foreground">
                  {t.mode === 'visit'
                    ? L('QR tashrif', 'QR-визит')
                    : `${t.mode === 'cashback' ? L('keshbek', 'кэшбэк') : L('chegirma', 'скидка')} ${t.percent}% · ${som(t.benefitAmount)}`}
                </span>
                <span className="ml-auto text-muted-foreground">
                  {new Date(t.createdAt).toLocaleString(uz ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
