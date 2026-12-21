'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/contexts/language-context'
import { useAuthStore } from '@/store/auth-store'
import { getApiUrl } from '@/lib/api'
import {
  fetchMyClinic,
  getClinicAuthHeaders,
  markOnboardingDone,
  type ClinicOnboardingData,
} from '@/lib/clinic-onboarding'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { UserAvatar } from '@/components/user-avatar'
import { Stagger } from '@/components/motion/page-motion'
import { Activity, ArrowRight, Loader2 } from '@/components/icons'
import { cn } from '@/lib/utils'
import { formatUzPhone, uzPhoneOrNull } from '@/lib/uz-phone'
import { LoyaltyOfferForm } from '@/components/loyalty/LoyaltyOfferForm'

type Props = {
  clinic: ClinicOnboardingData
  onComplete: () => void
}

const STEPS = 6

function GuideCard({
  title,
  body,
  tint,
  mark,
}: {
  title: string
  body: string
  tint?: boolean
  mark?: string
}) {
  return (
    <div
      className={cn(
        'rounded-3xl border px-6 py-7 text-center',
        tint ? 'border-blue-100 bg-blue-50' : 'border-slate-200 bg-white'
      )}
    >
      {mark ? (
        <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-blue-700 text-sm font-semibold text-white">
          {mark}
        </div>
      ) : null}
      <p className="text-base font-semibold text-slate-900">{title}</p>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">{body}</p>
    </div>
  )
}

export function ClinicOnboardingWizard({ clinic: initialClinic, onComplete }: Props) {
  const { t } = useLanguage()
  const router = useRouter()
  const o = t.onboarding
  const user = useAuthStore((s) => s.user)
  const name = user?.displayName || user?.userName || ''
  const [step, setStep] = useState(0)
  const [clinic, setClinic] = useState(initialClinic)
  const [phone, setPhone] = useState(formatUzPhone(initialClinic.contacts?.phone ?? ''))
  const [shortDesc, setShortDesc] = useState(initialClinic.description?.short ?? '')
  const [branchName, setBranchName] = useState('')
  const [city, setCity] = useState('')
  const [street, setStreet] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const finish = () => {
    markOnboardingDone(clinic._id)
    onComplete()
  }

  const openStep = (href: string) => {
    markOnboardingDone(clinic._id)
    router.push(href)
    onComplete()
  }

  const saveProfile = async () => {
    const nextPhone = uzPhoneOrNull(phone)
    const nextShort = shortDesc.trim()
    if (!nextPhone && !nextShort) return true
    const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
      method: 'PATCH',
      headers: getClinicAuthHeaders(),
      body: JSON.stringify({
        contacts: {
          phone: nextPhone || null,
          email: clinic.contacts?.email ?? null,
          telegram: clinic.contacts?.telegram ?? null,
        },
        description: {
          short: nextShort || null,
          full: clinic.description?.full ?? null,
        },
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) {
      setError(json.error || o.errorGeneric)
      return false
    }
    const next = await fetchMyClinic()
    if (next) setClinic(next)
    return true
  }

  const saveBranch = async () => {
    const nameValue = branchName.trim()
    const nextCity = city.trim()
    const nextStreet = street.trim()
    if (!nameValue && !nextCity && !nextStreet) return true
    if (!nameValue || !nextCity || !nextStreet) return true
    const branchPhone = uzPhoneOrNull(phone) || uzPhoneOrNull(clinic.contacts?.phone ?? '') || ''
    if (!branchPhone) return true
    const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/branches`, {
      method: 'POST',
      headers: getClinicAuthHeaders(),
      body: JSON.stringify({
        name: nameValue,
        phone: branchPhone,
        address: {
          city: nextCity,
          street: nextStreet,
          geo: { lat: 41.311081, lng: 69.240562 },
        },
        workingHours: [1, 2, 3, 4, 5].map((day) => ({ day, from: '09:00', to: '18:00' })),
      }),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok || !json.success) {
      setError(json.error || o.errorGeneric)
      return false
    }
    const next = await fetchMyClinic()
    if (next) setClinic(next)
    return true
  }

  const goNext = async () => {
    setError('')
    setSaving(true)
    try {
      if (step === 3) {
        const ok = await saveProfile()
        if (!ok) return
      }
      if (step === 4 && (clinic.branches?.length ?? 0) === 0) {
        const ok = await saveBranch()
        if (!ok) return
      }
      if (step >= STEPS - 1) {
        finish()
        return
      }
      setStep((s) => s + 1)
    } catch {
      setError(o.errorNetwork)
    } finally {
      setSaving(false)
    }
  }

  const copy =
    step === 0
      ? { title: o.welcomeHeadline, body: o.welcomeBody }
      : step === 1
        ? { title: o.mapTitle, body: o.mapBody }
        : step === 2
          ? { title: o.flowTitle, body: o.flowBody }
          : step === 3
            ? { title: o.profileTitle, body: o.profileBody }
            : step === 4
              ? { title: o.branchTitle, body: o.branchBody }
              : { title: o.readyTitle, body: o.readyBody }

  return (
    <div className="fixed inset-0 z-[200] flex h-screen flex-col overflow-hidden bg-white text-slate-900">
      <header className="flex items-center justify-between px-6 py-6 sm:px-10">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-white">
            <Activity size={16} color="currentColor" variant="Bold" />
          </div>
          <span className="text-sm font-bold tracking-tight">ShifoYo&apos;l</span>
        </div>
        {name ? (
          <div className="flex items-center gap-2">
            <UserAvatar name={name} className="h-8 w-8" textClassName="text-xs" />
            <span className="hidden text-sm font-medium text-slate-700 sm:inline">{name}</span>
          </div>
        ) : null}
      </header>

      <main className="flex flex-1 flex-col items-center overflow-y-auto px-6 pb-8 pt-4 sm:pt-8">
        <div key={step} className="sy-reveal flex w-full max-w-3xl flex-col items-center">
        <h1 className="max-w-xl text-center text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl sm:leading-tight">
          {copy.title}
        </h1>
        <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-slate-500">{copy.body}</p>

        <div className="mt-10 w-full">
          {step === 0 ? (
            <Stagger className="grid gap-4 sm:grid-cols-3" step={70}>
              <GuideCard tint title={o.welcomeCard1Title} body={o.welcomeCard1Body} />
              <GuideCard title={o.welcomeCard2Title} body={o.welcomeCard2Body} />
              <GuideCard tint title={o.welcomeCard3Title} body={o.welcomeCard3Body} />
            </Stagger>
          ) : null}

          {step === 1 ? (
            <Stagger className="grid gap-4 sm:grid-cols-2" step={70}>
              <GuideCard tint title={t.sidebar.bookings} body={o.mapBookings} />
              <GuideCard title={t.sidebar.clinic} body={o.mapClinic} />
              <GuideCard title={t.sidebar.accounts} body={o.mapAccounts} />
              <GuideCard tint title={t.dashboard.settingsTitle} body={o.mapSettings} />
            </Stagger>
          ) : null}

          {step === 2 ? (
            <Stagger className="grid gap-4 sm:grid-cols-3" step={70}>
              <GuideCard tint mark="1" title={o.welcomeCard1Title} body={o.flow1} />
              <GuideCard mark="2" title={o.welcomeCard2Title} body={o.flow2} />
              <GuideCard tint mark="3" title={o.welcomeCard3Title} body={o.flow3} />
            </Stagger>
          ) : null}

          {step === 3 ? (
            <div className="mx-auto max-w-md rounded-3xl border border-blue-100 bg-blue-50 px-6 py-7">
              <p className="text-center text-xs text-slate-500">{o.leaveEmpty}</p>
              <div className="mt-4 space-y-4">
                <div>
                  <Label htmlFor="onb-phone">{o.phone}</Label>
                  <Input
                    id="onb-phone"
                    className="mt-1.5 bg-white"
                    value={phone}
                    inputMode="tel"
                    autoComplete="tel"
                    onChange={(e) => setPhone(formatUzPhone(e.target.value, phone))}
                    placeholder="+998 99 999 99 99"
                  />
                </div>
                <div>
                  <Label htmlFor="onb-short">{o.shortDescription}</Label>
                  <Input
                    id="onb-short"
                    className="mt-1.5 bg-white"
                    value={shortDesc}
                    onChange={(e) => setShortDesc(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white px-6 py-7">
              {(clinic.branches?.length ?? 0) > 0 ? (
                <p className="text-center text-sm text-slate-600">
                  {o.branchExists}{' '}
                  <span className="font-medium text-slate-900">{clinic.branches?.[0]?.name}</span>
                </p>
              ) : (
                <>
                  <p className="text-center text-xs text-slate-500">{o.leaveEmpty}</p>
                  <div className="mt-4 space-y-4">
                    <div>
                      <Label htmlFor="onb-branch">{o.branchName}</Label>
                      <Input
                        id="onb-branch"
                        className="mt-1.5"
                        value={branchName}
                        onChange={(e) => setBranchName(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="onb-city">{o.city}</Label>
                        <Input id="onb-city" className="mt-1.5" value={city} onChange={(e) => setCity(e.target.value)} />
                      </div>
                      <div>
                        <Label htmlFor="onb-street">{o.street}</Label>
                        <Input
                          id="onb-street"
                          className="mt-1.5"
                          value={street}
                          onChange={(e) => setStreet(e.target.value)}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="onb-branch-phone">{o.branchPhone}</Label>
                      <Input
                        id="onb-branch-phone"
                        className="mt-1.5"
                        value={phone}
                        inputMode="tel"
                        autoComplete="tel"
                        onChange={(e) => setPhone(formatUzPhone(e.target.value, phone))}
                        placeholder="+998 99 999 99 99"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {step === 5 ? (
            <Stagger className="grid gap-4 sm:grid-cols-3" step={70}>
              {(
                [
                  { href: '/dashboard/clinic?tab=branches', title: o.ready1Title, body: o.ready1Body },
                  { href: '/dashboard/accounts?tab=doctors', title: o.ready2Title, body: o.ready2Body },
                  { href: '/dashboard/clinic?tab=services', title: o.ready3Title, body: o.ready3Body },
                ] as const
              ).map((item, index) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => openStep(item.href)}
                  className="group flex flex-col rounded-3xl border border-slate-200 bg-white px-5 py-6 text-left transition hover:-translate-y-0.5 hover:border-blue-700 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-700 text-sm font-semibold text-white">
                      {index + 1}
                    </span>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-blue-700">
                      {o.readyOpen}
                      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" size={16} />
                    </span>
                  </div>
                  <p className="mt-5 text-lg font-semibold text-slate-900">{item.title.replace(/^\d+\.\s*/, '')}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.body}</p>
                </button>
              ))}
            </Stagger>
          ) : null}

          {/* Optional: QR discount / cashback opt-in during registration */}
          {step === 5 ? (
            <div className="mt-6 w-full">
              <LoyaltyOfferForm compact />
            </div>
          ) : null}
        </div>

        {error ? <p className="mt-4 text-center text-sm text-red-600">{error}</p> : null}
        </div>
      </main>

      <footer className="flex shrink-0 flex-col items-center border-t border-slate-100 bg-white px-6 py-5">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: STEPS }).map((_, i) => (
            <span
              key={i}
              className={cn('h-1.5 rounded-full', i === step ? 'w-6 bg-blue-700' : 'w-1.5 bg-slate-200')}
            />
          ))}
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void goNext()}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-blue-700 px-8 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {step === STEPS - 1 ? o.openCabinet : o.next}
        </button>
        <div className="mt-3 flex items-center gap-4">
          {step > 0 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setError('')
                setStep((s) => Math.max(0, s - 1))
              }}
              className="text-sm text-slate-400 hover:text-slate-700"
            >
              {o.back}
            </button>
          ) : null}
          <button type="button" onClick={finish} className="text-sm text-slate-400 hover:text-slate-700">
            {o.tourSkip}
          </button>
        </div>
      </footer>
    </div>
  )
}
