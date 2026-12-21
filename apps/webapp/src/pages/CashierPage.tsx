import { useEffect, useRef, useState } from 'react'
import { ScanBarcode, TickCircle } from 'iconsax-react'
import { Button, Card, Input } from '@/components/ui'
import { cashierLookup, cashierRedeem, formatSom, offerLabel, type LoyaltyCode, type RedeemResult } from '@/lib/loyalty'
import { getApiErrorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'

/**
 * /kassa — partner cashier screen (no patient login). The cashier enters the partner PIN
 * that ShifoYo'l admins set in the console, scans or types the patient's code, then the amount.
 */
const PIN_KEY = 'sy_kassa_pin'

type BarcodeDetectorLike = { detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>> }
declare global {
  interface Window {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike
  }
}

function normalizeCode(raw: string) {
  return raw.replace(/^SHIFOYOL:/i, '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

function errText(e: unknown) {
  return e instanceof Error && !('isAxiosError' in e) ? e.message : getApiErrorMessage(e)
}

export function CashierPage() {
  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_KEY) || '')
  const [code, setCode] = useState('')
  const [amount, setAmount] = useState('')
  const [checked, setChecked] = useState<LoyaltyCode | null>(null)
  const [result, setResult] = useState<RedeemResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [scanning, setScanning] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const canScan = typeof window !== 'undefined' && Boolean(window.BarcodeDetector)

  useEffect(() => {
    if (!scanning) return
    let stream: MediaStream | null = null
    let stop = false
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!videoRef.current) return
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        while (!stop && detector && videoRef.current) {
          const found = await detector.detect(videoRef.current).catch(() => [])
          if (found[0]?.rawValue) {
            setCode(normalizeCode(found[0].rawValue))
            setScanning(false)
            break
          }
          await new Promise((r) => setTimeout(r, 300))
        }
      } catch {
        setError('Kamerani ochib bo‘lmadi — kodni qo‘lda kiriting')
        setScanning(false)
      }
    })()
    return () => {
      stop = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [scanning])

  const reset = () => {
    setCode('')
    setAmount('')
    setChecked(null)
    setResult(null)
    setError(null)
  }

  const check = async () => {
    setBusy(true)
    setError(null)
    try {
      const c = await cashierLookup(normalizeCode(code), pin)
      sessionStorage.setItem(PIN_KEY, pin)
      setChecked(c)
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const redeem = async () => {
    const n = Number(amount.replace(/\s/g, ''))
    if (!Number.isFinite(n) || n <= 0) return setError('Xarid summasini kiriting')
    setBusy(true)
    setError(null)
    try {
      setResult(await cashierRedeem(normalizeCode(code), Math.round(n), pin))
    } catch (e) {
      setError(errText(e))
    } finally {
      setBusy(false)
    }
  }

  const benefitPreview = (() => {
    const n = Number(amount.replace(/\s/g, ''))
    if (!checked || !n) return null
    const raw = Math.floor((n * checked.percent) / 100)
    return checked.maxBenefitPerRedemption ? Math.min(raw, checked.maxBenefitPerRedemption) : raw
  })()

  return (
    <div className="mx-auto min-h-screen max-w-md space-y-4 bg-canvas px-4 py-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-grad-brand">
          <ScanBarcode size={22} color="#fff" variant="Bold" />
        </span>
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight text-text-1">ShifoYo‘l kassa</h1>
          <p className="text-[13px] text-text-3">QR chegirma va keshbekni tasdiqlash</p>
        </div>
      </div>

      {result ? (
        <Card className="space-y-3 text-center">
          <TickCircle size={56} color="var(--ok)" variant="Bulk" className="mx-auto" />
          <p className="text-[18px] font-extrabold text-text-1">Tasdiqlandi</p>
          <p className="text-[14px] text-text-2">{result.partnerName} · {offerLabel(result)}</p>
          <div className="space-y-1 rounded-[16px] bg-surface-muted p-4 text-left text-[14px]">
            <p className="flex justify-between"><span>Xarid</span><b>{formatSom(result.purchaseAmount)}</b></p>
            <p className="flex justify-between">
              <span>{result.mode === 'discount' ? 'Chegirma' : 'Bemorga keshbek'}</span>
              <b>{formatSom(result.benefitAmount)}</b>
            </p>
            <p className="flex justify-between border-t border-border pt-2 text-[16px]">
              <span>To‘lov</span>
              <b>{formatSom(result.payAmount)}</b>
            </p>
          </div>
          <Button className="w-full" onClick={reset}>Keyingi mijoz</Button>
        </Card>
      ) : (
        <Card className="space-y-3">
          <label className="block space-y-1 text-[13px] font-semibold text-text-2">
            Kassa PIN
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="off"
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
            />
          </label>

          <label className="block space-y-1 text-[13px] font-semibold text-text-2">
            Mijoz kodi
            <div className="flex gap-2">
              <Input
                className="font-mono uppercase tracking-[0.15em]"
                placeholder="ABCD-2345"
                value={code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code}
                onChange={(e) => {
                  setCode(normalizeCode(e.target.value))
                  setChecked(null)
                }}
              />
              {canScan ? (
                <Button variant="soft" onClick={() => setScanning((s) => !s)} aria-label="QR skanerlash">
                  <ScanBarcode size={20} color="currentColor" variant="Linear" />
                </Button>
              ) : null}
            </div>
          </label>

          {scanning ? <video ref={videoRef} className="aspect-square w-full rounded-[16px] bg-black object-cover" muted playsInline /> : null}

          {checked ? (
            <>
              <div
                className={cn(
                  'rounded-[16px] p-3 text-[14px] font-semibold',
                  checked.mode === 'cashback' ? 'bg-[#ECFDF5] text-[#047857]' : 'bg-[#FFF1F2] text-[#BE123C]'
                )}
              >
                {checked.partnerName}: {offerLabel(checked)}
                {checked.maxBenefitPerRedemption ? ` (maks. ${formatSom(checked.maxBenefitPerRedemption)})` : ''}
              </div>
              <label className="block space-y-1 text-[13px] font-semibold text-text-2">
                Xarid summasi (so‘m)
                <Input inputMode="numeric" placeholder="150 000" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d\s]/g, ''))} />
              </label>
              {benefitPreview != null ? (
                <p className="text-[13px] text-text-2">
                  {checked.mode === 'discount' ? 'Chegirma' : 'Keshbek'}: <b>{formatSom(benefitPreview)}</b>
                </p>
              ) : null}
              <Button className="w-full" loading={busy} onClick={redeem}>Tasdiqlash</Button>
            </>
          ) : (
            <Button className="w-full" loading={busy} disabled={pin.length < 4 || code.length !== 8} onClick={check}>
              Kodni tekshirish
            </Button>
          )}

          {error ? <p className="rounded-[12px] bg-err-bg px-3 py-2 text-[13px] font-semibold text-err">{error}</p> : null}
        </Card>
      )}

      <p className="text-center text-[12px] text-text-3">
        PIN kodni ShifoYo‘l jamoasi beradi. Har bir QR bir marta ishlaydi va 10 daqiqa amal qiladi.
      </p>
    </div>
  )
}
