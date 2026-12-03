'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Cookies from 'js-cookie'
import { useLanguage } from '@/contexts/language-context'
import { useAuthStore } from '@/store/auth-store'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import { uploadClinicImage } from '@/lib/clinic-onboarding'
import { Briefcase, Building2, Clock, MapPin, MessageSquare, Phone, User } from '@/components/icons'
import { cn } from '@/lib/utils'

const DAY_LABELS = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba']

function authHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

interface DoctorProfile {
  fullName: string
  username: string
  specialty: string
  bio: string
  avatarUrl: string | null
  schedule: {
    timezone: string
    weekly: Array<{ day: number; from: string; to: string; lunchFrom?: string; lunchTo?: string }>
  }
}

interface BranchInfo {
  _id: string
  name: string
  phone: string
  address: { city: string; street: string }
  isActive: boolean
}

interface ServiceInfo {
  _id: string
  title: string
  description?: string
  durationMin?: number
  price?: { amount?: number; minAmount?: number; maxAmount?: number; currency?: string }
}

type DayRow = {
  day: number
  from: string
  to: string
  lunchFrom: string
  lunchTo: string
  enabled: boolean
}

type TabId = 'profile' | 'schedule' | 'branch' | 'telegram'

type TelegramState = { linked: boolean; username: string | null; lang: 'uz' | 'ru' }

function money(price?: ServiceInfo['price']) {
  if (!price) return '—'
  const c = price.currency || 'UZS'
  const fmt = (n: number) => Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')
  if (typeof price.amount === 'number') return `${fmt(price.amount)} ${c}`
  if (typeof price.minAmount === 'number' && typeof price.maxAmount === 'number') {
    return `${fmt(price.minAmount)} – ${fmt(price.maxAmount)} ${c}`
  }
  if (typeof price.minAmount === 'number') return `${fmt(price.minAmount)} ${c}`
  return c
}

const field =
  'h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-700'

export function DoctorSettingsTabs() {
  const { t, language } = useLanguage()
  const updateUser = useAuthStore((s) => s.updateUser)
  const { toast } = useToast()
  const ds = t.doctorSettings
  const [tab, setTab] = useState<TabId>('profile')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const [branch, setBranch] = useState<BranchInfo | null>(null)
  const [services, setServices] = useState<ServiceInfo[]>([])
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [bio, setBio] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [password, setPassword] = useState('')
  const [timezone, setTimezone] = useState('Asia/Tashkent')
  const [weekly, setWeekly] = useState<DayRow[]>([])
  const [telegram, setTelegram] = useState<TelegramState>({ linked: false, username: null, lang: 'uz' })
  const [linkUrl, setLinkUrl] = useState('')
  const [linking, setLinking] = useState(false)
  const lang = language === 'ru' ? 'ru' : 'uz'

  const fetchProfile = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/doctors/me`, { headers: authHeaders() })
      const json = await res.json()
      if (!res.ok || !json?.success) return
      const d = json.data.doctor as DoctorProfile
      setBranch(json.data.branch ?? null)
      setServices(json.data.services ?? [])
      setFullName(d.fullName ?? '')
      setUsername(d.username ?? '')
      setSpecialty(d.specialty ?? '')
      setBio(d.bio ?? '')
      setAvatarUrl(d.avatarUrl ?? '')
      setTimezone(d.schedule?.timezone ?? 'Asia/Tashkent')
      const tg = (d as DoctorProfile & { telegram?: TelegramState }).telegram
      if (tg) setTelegram({ linked: !!tg.linked, username: tg.username ?? null, lang: tg.lang === 'ru' ? 'ru' : 'uz' })
      const list = d.schedule?.weekly ?? []
      setWeekly(
        [1, 2, 3, 4, 5, 6, 7].map((day) => {
          const w = list.find((x) => x.day === day)
          return w
            ? {
                day,
                from: w.from,
                to: w.to,
                lunchFrom: w.lunchFrom ?? '12:00',
                lunchTo: w.lunchTo ?? '13:00',
                enabled: true,
              }
            : { day, from: '09:00', to: '18:00', lunchFrom: '12:00', lunchTo: '13:00', enabled: false }
        })
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  useEffect(() => {
    if (!linkUrl || telegram.linked) return
    const id = setInterval(() => {
      void fetchProfile()
    }, 4000)
    return () => clearInterval(id)
  }, [linkUrl, telegram.linked, fetchProfile])

  useEffect(() => {
    if (!telegram.linked || telegram.lang === lang) return
    fetch(`${getApiUrl()}/v1/clinics/doctors/me/telegram/lang`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ lang }),
    }).catch(() => {})
  }, [telegram.linked, telegram.lang, lang])

  const onPickAvatar = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast('Faqat rasm yuklang', 'error')
      return
    }
    if (file.size > 15 * 1024 * 1024) {
      toast('Rasm 15MB dan katta', 'error')
      return
    }
    setUploading(true)
    try {
      const url = await uploadClinicImage(file)
      setAvatarUrl(url)
      updateUser({ avatarUrl: url })
      toast('Rasm muvaffaqiyatli yuklandi')
    } catch (e) {
      toast((e as Error).message || 'Yuklab bo‘lmadi', 'error')
    } finally {
      setUploading(false)
    }
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const body: Record<string, string | null> = {
        fullName: fullName.trim(),
        username: username.trim(),
        specialty: specialty.trim(),
        bio: bio.trim(),
        avatarUrl: avatarUrl.trim() || null,
      }
      if (password.trim()) body.password = password.trim()
      const res = await fetch(`${getApiUrl()}/v1/clinics/doctors/me`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok) {
        toast(json.error || 'Saqlab bo‘lmadi', 'error')
        return
      }
      toast(ds.profileUpdatedSuccess)
      updateUser({
        displayName: fullName.trim(),
        userName: username.trim(),
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim() || null,
      })
      setPassword('')
    } catch {
      toast('Tarmoq xatosi', 'error')
    } finally {
      setSaving(false)
    }
  }

  const saveSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const weeklyPayload = weekly
        .filter((w) => w.enabled)
        .map((w) => ({
          day: w.day,
          from: w.from,
          to: w.to,
          lunchFrom: w.lunchFrom,
          lunchTo: w.lunchTo,
        }))
      const res = await fetch(`${getApiUrl()}/v1/clinics/doctors/me/schedule`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ timezone, weekly: weeklyPayload }),
      })
      const json = await res.json()
      if (!res.ok) {
        toast(json.error || 'Jadval saqlanmadi', 'error')
        return
      }
      toast(ds.scheduleUpdatedSuccess)
    } catch {
      toast('Tarmoq xatosi', 'error')
    } finally {
      setSaving(false)
    }
  }

  const setDay = (index: number, patch: Partial<DayRow>) => {
    setWeekly((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  const tabs: { id: TabId; label: string; icon: typeof User }[] = [
    { id: 'profile', label: ds.profile, icon: User },
    { id: 'schedule', label: ds.schedule, icon: Clock },
    { id: 'branch', label: ds.branchAndServices, icon: Building2 },
    { id: 'telegram', label: 'Telegram', icon: MessageSquare },
  ]

  const connectTelegram = async () => {
    setLinking(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/doctors/me/telegram/link`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ lang }),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast(json?.error || (lang === 'ru' ? 'Не удалось создать ссылку' : 'Havola yaratilmadi'), 'error')
        return
      }
      setLinkUrl(json.data.url)
      window.open(json.data.url, '_blank', 'noopener,noreferrer')
    } catch {
      toast(lang === 'ru' ? 'Сеть недоступна' : 'Tarmoq xatosi', 'error')
    } finally {
      setLinking(false)
    }
  }

  const disconnectTelegram = async () => {
    setLinking(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/doctors/me/telegram`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast(json?.error || 'Error', 'error')
        return
      }
      setTelegram({ linked: false, username: null, lang })
      setLinkUrl('')
      toast(lang === 'ru' ? 'Telegram отключён' : 'Telegram uzildi')
    } finally {
      setLinking(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-40 animate-pulse rounded bg-zinc-100" />
        <div className="h-48 animate-pulse rounded-xl bg-zinc-100" />
      </div>
    )
  }

  const initial = (fullName || 'S').charAt(0).toUpperCase()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">{ds.title}</h1>
        <p className="mt-0.5 text-sm text-zinc-500">{ds.subtitle}</p>
      </div>

      <div className="flex items-center gap-0 overflow-x-auto border-b border-zinc-200">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors',
              tab === item.id
                ? 'border-zinc-900 font-medium text-zinc-900'
                : 'border-transparent text-zinc-500 hover:text-zinc-700'
            )}
          >
            <item.icon className="h-4 w-4" size={16} variant="Linear" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <form onSubmit={saveProfile} className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-2">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-blue-100"
                disabled={uploading}
              >
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-2xl font-semibold text-blue-700">
                    {initial}
                  </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-zinc-900/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" aria-hidden>
                    <path
                      d="M4 8.5h2.2l1.2-2h9.2l1.2 2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <circle cx="12" cy="13.2" r="3" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                </span>
              </button>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-zinc-900">{fullName || '—'}</p>
                <p className="truncate text-sm text-zinc-500">{specialty || '—'}</p>
                <p className="mt-0.5 truncate text-xs text-zinc-400">@{username || '—'}</p>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void onPickAvatar(file)
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="mt-4 inline-flex h-9 items-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
            >
              {uploading ? 'Yuklanmoqda…' : 'Rasm yuklash'}
            </button>
            <p className="mt-2 text-xs text-zinc-400">JPG, PNG yoki WEBP. 15MB gacha.</p>
          </div>

          <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-3">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-zinc-500">{t.doctors.fullName}</span>
                <input className={field} value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-zinc-500">{t.doctors.username}</span>
                <input className={field} value={username} onChange={(e) => setUsername(e.target.value)} required />
              </label>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-500">{t.doctors.specialty}</span>
              <input className={field} value={specialty} onChange={(e) => setSpecialty(e.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-500">{t.doctors.bio}</span>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-700"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-500">
                {t.doctors.password}{' '}
                <span className="font-normal text-zinc-400">({t.doctors.passwordOptionalHint})</span>
              </span>
              <input
                type="password"
                className={field}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={password ? 8 : undefined}
              />
            </label>
            <div className="flex justify-end border-t border-zinc-100 pt-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? 'Saqlanmoqda…' : t.doctors.save}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {tab === 'schedule' ? (
        <form onSubmit={saveSchedule} className="rounded-xl border border-zinc-200 bg-white">
          <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-900">{ds.workingHours}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{ds.slotNote}</p>
            </div>
            <label className="flex items-center gap-2">
              <span className="text-xs text-zinc-500">{ds.timezone}</span>
              <input
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="h-9 w-44 rounded-lg border border-zinc-200 px-3 text-sm outline-none focus:border-blue-700"
              />
            </label>
          </div>
          <div className="divide-y divide-zinc-100">
            {weekly.map((w, index) => (
              <div key={w.day} className="flex flex-col gap-3 px-5 py-3.5 lg:flex-row lg:items-center">
                <button
                  type="button"
                  onClick={() => setDay(index, { enabled: !w.enabled })}
                  className="flex w-40 items-center gap-2.5 text-left"
                >
                  <span
                    className={cn(
                      'relative h-5 w-9 shrink-0 rounded-full transition-colors',
                      w.enabled ? 'bg-blue-700' : 'bg-zinc-200'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
                        w.enabled ? 'left-4' : 'left-0.5'
                      )}
                    />
                  </span>
                  <span className={cn('text-sm font-medium', w.enabled ? 'text-zinc-900' : 'text-zinc-400')}>
                    {DAY_LABELS[w.day - 1]}
                  </span>
                </button>
                {w.enabled ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      value={w.from}
                      onChange={(e) => setDay(index, { from: e.target.value })}
                      className="h-9 rounded-lg border border-zinc-200 px-2 text-sm outline-none focus:border-blue-700"
                    />
                    <span className="text-zinc-300">–</span>
                    <input
                      type="time"
                      value={w.to}
                      onChange={(e) => setDay(index, { to: e.target.value })}
                      className="h-9 rounded-lg border border-zinc-200 px-2 text-sm outline-none focus:border-blue-700"
                    />
                    <span className="ml-2 text-xs text-zinc-400">{ds.lunchTime}</span>
                    <input
                      type="time"
                      value={w.lunchFrom}
                      onChange={(e) => setDay(index, { lunchFrom: e.target.value })}
                      className="h-9 rounded-lg border border-zinc-200 px-2 text-sm outline-none focus:border-blue-700"
                    />
                    <span className="text-zinc-300">–</span>
                    <input
                      type="time"
                      value={w.lunchTo}
                      onChange={(e) => setDay(index, { lunchTo: e.target.value })}
                      className="h-9 rounded-lg border border-zinc-200 px-2 text-sm outline-none focus:border-blue-700"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-zinc-400">{ds.closed}</span>
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end border-t border-zinc-100 px-5 py-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Saqlanmoqda…' : t.doctors.save}
            </button>
          </div>
        </form>
      ) : null}

      {tab === 'branch' ? (
        <div className="space-y-4">
          <p className="text-xs text-zinc-500">{ds.readOnlyNote}</p>
          {branch ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                    <Building2 className="h-5 w-5" size={20} variant="Bold" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">{branch.name}</p>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-500">
                      <MapPin className="h-3.5 w-3.5" size={14} variant="Linear" />
                      {branch.address.street}, {branch.address.city}
                    </p>
                    {branch.phone ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500">
                        <Phone className="h-3.5 w-3.5" size={14} variant="Linear" />
                        {branch.phone}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                    branch.isActive
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-500'
                  )}
                >
                  {branch.isActive ? t.doctors.active : t.doctors.inactive}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-500">
              {ds.noBranch}
            </div>
          )}

          <div>
            <p className="mb-3 text-sm font-semibold text-zinc-900">{ds.connectedServices}</p>
            {services.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-200 bg-white px-5 py-10 text-center text-sm text-zinc-500">
                {ds.noServices}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {services.map((s) => (
                  <div key={s._id} className="rounded-xl border border-zinc-200 bg-white p-4">
                    <div className="flex items-start gap-3">
                      <div className="rounded-lg bg-zinc-100 p-2 text-zinc-600">
                        <Briefcase className="h-4 w-4" size={16} variant="Bold" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-900">{s.title}</p>
                        {s.description ? (
                          <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">{s.description}</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-xs">
                      <span className="text-zinc-500">{s.durationMin ? `${s.durationMin} daq` : '—'}</span>
                      <span className="font-semibold text-zinc-900">{money(s.price)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === 'telegram' ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-3">
            <p className="text-sm font-semibold text-zinc-900">
              {lang === 'ru' ? 'Зачем нужен бот' : 'Bot nima uchun kerak'}
            </p>
            <ol className="mt-3 space-y-2 text-sm text-zinc-600">
              <li>
                {lang === 'ru'
                  ? '1. Новая запись приходит сразу, с кнопками «Подтвердить» и «Отменить».'
                  : '1. Yangi bron darhol keladi. Tasdiqlash va Bekor qilish tugmalari shu xabarda.'}
              </li>
              <li>
                {lang === 'ru'
                  ? '2. Оценка и отзыв о вас приходят отдельным сообщением.'
                  : '2. Siz haqingizdagi baho va sharh alohida xabar bo‘lib keladi.'}
              </li>
              <li>
                {lang === 'ru'
                  ? '3. Когда приём завершён, приходит сумма оплаты.'
                  : '3. Qabul yakunlanganda to‘lov summasi keladi.'}
              </li>
              <li>
                {lang === 'ru'
                  ? '4. Если пациент сам отменил запись, придёт отдельное сообщение.'
                  : '4. Bemor bronni o‘zi bekor qilsa, alohida xabar keladi.'}
              </li>
              <li>
                {lang === 'ru'
                  ? '5. Если вы давно не заходили в кабинет, бот напомнит проверить его.'
                  : '5. Kabinetga uzoq kirmasangiz, bot tekshirishni eslatadi.'}
              </li>
            </ol>
            <p className="mt-4 text-xs text-zinc-500">
              {lang === 'ru'
                ? 'Язык сообщений — язык кабинета. Сейчас: русский.'
                : 'Xabar tili kabinet tiliga teng. Hozir: o‘zbekcha.'}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-5 lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-zinc-900">Telegram</p>
              <span
                className={cn(
                  'rounded-md border px-2 py-0.5 text-[11px] font-medium',
                  telegram.linked
                    ? 'border-green-200 bg-green-50 text-green-700'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-500'
                )}
              >
                {telegram.linked
                  ? lang === 'ru'
                    ? 'Подключён'
                    : 'Ulangan'
                  : lang === 'ru'
                    ? 'Не подключён'
                    : 'Ulanmagan'}
              </span>
            </div>
            {telegram.linked && telegram.username ? (
              <p className="mt-2 text-sm text-zinc-500">@{telegram.username}</p>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">
                {lang === 'ru'
                  ? 'Кнопка откроет бота. Нажмите Start — код действует 15 минут.'
                  : 'Tugma botni ochadi. Start ni bosing — kod 15 daqiqa ishlaydi.'}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void connectTelegram()}
                disabled={linking}
                className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {linking
                  ? lang === 'ru'
                    ? 'Открываем…'
                    : 'Ochilmoqda…'
                  : lang === 'ru'
                    ? 'Открыть Telegram'
                    : 'Telegramni ochish'}
              </button>
              {telegram.linked ? (
                <button
                  type="button"
                  onClick={() => void disconnectTelegram()}
                  disabled={linking}
                  className="inline-flex h-9 items-center rounded-lg border border-zinc-200 px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  {lang === 'ru' ? 'Отключить' : 'Uzish'}
                </button>
              ) : null}
            </div>
            {linkUrl ? (
              <a
                href={linkUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-3 block truncate text-xs font-medium text-blue-700 hover:underline"
              >
                {linkUrl}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
