'use client'

import { useCallback, useEffect, useState } from 'react'
import { getApiUrl } from '@/lib/api'
import { getClinicAuthHeaders } from '@/lib/clinic-onboarding'
import { useLanguage } from '@/contexts/language-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Loader2 } from '@/components/icons'
import { cn } from '@/lib/utils'

export type ClinicProgram = {
  mode: 'discount' | 'cashback'
  percent: number
  isActive: boolean
  live: boolean
  startsAt: string | null
  endsAt: string | null
  maxPerPatientPerDay: number
  maxBenefitPerRedemption: number | null
  hasCashierPin: boolean
  clinicLocked: boolean
  lastEditedBy: 'admin' | 'clinic'
  updatedAt: string
}
export type ClinicLoyaltyData = {
  program: ClinicProgram | null
  stats: { redemptions: number; purchaseTotal: number; benefitTotal: number }
  recent: { id: string; mode: string; percent: number; purchaseAmount: number; benefitAmount: number; createdAt: string }[]
}

export async function loyaltyApi<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiUrl()}/v1/loyalty${path}`, { ...init, headers: getClinicAuthHeaders(true) })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) throw new Error(json?.error || 'Request failed')
  return json.data as T
}

/** yyyy-mm-dd in Tashkent for an ISO date. */
const toDay = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + 5 * 3600_000).toISOString().slice(0, 10) : ''
const fromDay = (d: string, end: boolean) => (d ? new Date(`${d}T${end ? '23:59:59' : '00:00:00'}+05:00`).toISOString() : null)

/**
 * Clinic self-service QR offer: on/off, discount or cashback, %, period.
 * Used on the dashboard page and inside the registration wizard.
 */
export function LoyaltyOfferForm({
  compact = false,
  onLoaded,
}: {
  compact?: boolean
  onLoaded?: (d: ClinicLoyaltyData) => void
}) {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const L = (u: string, r: string) => (uz ? u : r)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [program, setProgram] = useState<ClinicProgram | null>(null)
  const [isActive, setIsActive] = useState(false)
  const [mode, setMode] = useState<'discount' | 'cashback'>('discount')
  const [percent, setPercent] = useState(10)
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [pin, setPin] = useState('')

  const apply = useCallback(
    (d: ClinicLoyaltyData) => {
      const p = d.program
      setProgram(p)
      if (p) {
        setIsActive(p.isActive)
        setMode(p.mode)
        setPercent(p.percent)
        setStart(toDay(p.startsAt))
        setEnd(toDay(p.endsAt))
      }
      onLoaded?.(d)
    },
    [onLoaded]
  )

  useEffect(() => {
    loyaltyApi<ClinicLoyaltyData>('/clinic/program')
      .then(apply)
      .catch(() => setMsg({ ok: false, text: L('Yuklab bo‘lmadi', 'Не удалось загрузить') }))
      .finally(() => setLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const locked = program?.clinicLocked === true

  const save = async (nextActive = isActive) => {
    setMsg(null)
    if (!Number.isInteger(percent) || percent < 1 || percent > 50) {
      setMsg({ ok: false, text: L('Foiz 1–50 oralig‘ida bo‘lsin', 'Процент от 1 до 50') })
      return
    }
    if (start && end && start > end) {
      setMsg({ ok: false, text: L('Tugash sanasi boshlanishdan keyin bo‘lsin', 'Дата окончания должна быть позже начала') })
      return
    }
    if (pin && !/^\d{4,8}$/.test(pin)) {
      setMsg({ ok: false, text: L('PIN 4–8 ta raqam', 'PIN — 4–8 цифр') })
      return
    }
    setSaving(true)
    try {
      const d = await loyaltyApi<ClinicLoyaltyData>('/clinic/program', {
        method: 'PUT',
        body: JSON.stringify({
          mode,
          percent,
          isActive: nextActive,
          startsAt: fromDay(start, false),
          endsAt: fromDay(end, true),
          ...(pin ? { cashierPin: pin } : {}),
        }),
      })
      setPin('')
      apply(d)
      setMsg({
        ok: true,
        text: nextActive
          ? L('Saqlandi — admin console’da ham shunday ko‘rinadi', 'Сохранено — так же видно в админ-консоли')
          : L('Saqlandi — chegirmasiz, QR faqat tashrifni tasdiqlaydi', 'Сохранено — без скидки, QR только подтверждает визит'),
      })
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Error' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> {L('Yuklanmoqda…', 'Загрузка…')}
      </div>
    )
  }

  const statusText = !program
    ? L('Faqat QR (chegirmasiz)', 'Только QR (без скидки)')
    : program.live
      ? L('Faol — bemorlar ko‘rmoqda', 'Активно — пациенты видят')
      : program.isActive
        ? L('Yoqilgan, lekin muddat tashqarisida', 'Включено, но вне периода')
        : L('Faqat QR (chegirmasiz)', 'Только QR (без скидки)')

  return (
    <div className={cn('rounded-3xl border border-slate-200 bg-white text-left', compact ? 'p-5' : 'p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-lg font-semibold text-slate-900">{L('QR chegirma yoki keshbek', 'QR-скидка или кэшбэк')}</p>
          <p className="mt-1 text-sm text-slate-500">
            {L(
              'Bemor qabulxonada QR ko‘rsatadi. Uchta yo‘ldan birini tanlang. Bu sozlama admin console bilan bir xil.',
              'Пациент показывает QR на ресепшене. Выберите один из трёх вариантов. Настройка совпадает с админ-консолью.'
            )}
          </p>
          {program ? (
            <p className="mt-1 text-xs text-slate-400">
              {L('Oxirgi o‘zgartirgan', 'Последнее изменение')}: {program.lastEditedBy === 'admin' ? 'ShifoYo‘l admin' : L('klinika', 'клиника')} ·{' '}
              {new Date(program.updatedAt).toLocaleString(uz ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' })}
            </p>
          ) : null}
        </div>
        <span
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold',
            program?.live ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
          )}
        >
          {statusText}
        </span>
      </div>

      {locked ? (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {L(
            'Bu taklifni ShifoYo‘l administratori boshqarmoqda. O‘zgartirish uchun qo‘llab-quvvatlashga yozing.',
            'Этим предложением управляет администратор ShifoYo‘l. Для изменений напишите в поддержку.'
          )}
        </div>
      ) : null}

      <fieldset disabled={locked || saving} className="mt-5 space-y-5 disabled:opacity-70">
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ['discount', L('% chegirma', '% скидка'), L('Narx kassada va onlayn to‘lovda darhol kamayadi', 'Цена ниже сразу — на кассе и при онлайн-оплате')],
              ['cashback', L('% keshbek', '% кэшбэк'), L('Tashrifdan keyin bemor balansiga qaytadi', 'После визита возвращается на баланс пациента')],
              ['visit', L('Faqat QR', 'Только QR'), L('Chegirmasiz: bemor QR ko‘rsatib kiradi, tashrif tasdiqlanadi', 'Без скидки: пациент показывает QR, визит подтверждается')],
            ] as const
          ).map(([id, title, sub]) => {
            const selected = id === 'visit' ? !isActive : isActive && mode === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'visit') setIsActive(false)
                  else {
                    setIsActive(true)
                    setMode(id)
                  }
                }}
                className={cn(
                  'rounded-2xl border-2 p-4 text-left transition',
                  selected ? 'border-blue-700 bg-blue-50' : 'border-slate-200 hover:border-slate-300'
                )}
              >
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="mt-1 text-xs text-slate-500">{sub}</p>
              </button>
            )
          })}
        </div>

        {isActive ? (
        <>
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">{L('Foiz', 'Процент')}</p>
          <div className="flex flex-wrap items-center gap-2">
            {[5, 10, 15, 20].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setPercent(v)}
                className={cn(
                  'h-10 rounded-full px-4 text-sm font-semibold',
                  percent === v ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                )}
              >
                {v}%
              </button>
            ))}
            <div className="flex items-center gap-1">
              <Input
                inputMode="numeric"
                className="h-10 w-20 text-center"
                value={String(percent)}
                onChange={(e) => setPercent(Math.min(50, Number(e.target.value.replace(/\D/g, '')) || 0))}
              />
              <span className="text-sm text-slate-500">% (1–50)</span>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-slate-700">
            {L('Boshlanish (ixtiyoriy)', 'Начало (необязательно)')}
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-slate-700">
            {L('Tugash (ixtiyoriy)', 'Окончание (необязательно)')}
            <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>

        </>
        ) : null}

        {!compact && isActive ? (
          <label className="block space-y-1 text-sm font-medium text-slate-700">
            {L('Kassir PIN (/kassa sahifasi uchun, ixtiyoriy)', 'PIN кассира (для страницы /kassa, необязательно)')}
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              placeholder={program?.hasCashierPin ? L('O‘rnatilgan — yangisini kiriting', 'Установлен — введите новый') : '4–8'}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
            />
          </label>
        ) : null}

        <p className="text-xs text-slate-500">
          {L(
            'Chegirma/keshbek sizning hisobingizdan beriladi. ShifoYo‘l faqat QR kod va hisobni yuritadi. Istalgan vaqtda o‘chirishingiz mumkin.',
            'Скидку/кэшбэк предоставляете вы. ShifoYo‘l выдаёт QR и ведёт учёт. Можно выключить в любой момент.'
          )}
        </p>

        <Button type="button" onClick={() => save()} disabled={locked || saving} className="w-full sm:w-auto">
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {L('Saqlash', 'Сохранить')}
        </Button>
      </fieldset>

      {msg ? <p className={cn('mt-3 text-sm', msg.ok ? 'text-emerald-700' : 'text-red-600')}>{msg.text}</p> : null}
    </div>
  )
}
