'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import dynamic from 'next/dynamic'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { formatUzPhone, uzPhoneOrNull } from '@/lib/uz-phone'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { X, Loader2, MapPin, Phone, Building2, Clock } from '@/components/icons'
import { cn } from '@/lib/utils'
import type { PickedLocation } from './branch-location-picker'

const BranchLocationPicker = dynamic(() => import('./branch-location-picker'), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 z-[1300] flex items-center justify-center bg-white">
      <div className="sy-skeleton h-full w-full rounded-none" />
    </div>
  ),
})

const DAY_KEYS = ['dayMon', 'dayTue', 'dayWed', 'dayThu', 'dayFri', 'daySat', 'daySun'] as const
const PANEL_WIDTH = 'min(100%, 52rem)'
const CLOSE_MS = 320
const OPEN_MS = 420
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

export interface BranchForEdit {
  _id: string
  name: string
  phone: string
  address: { city: string; street: string; geo: { lat: number; lng: number } }
  workingHours: Array<{ day: number; from: string; to: string }>
  isActive: boolean
}

interface CreateBranchModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  editBranch?: BranchForEdit | null
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

const GEOLOCATION_TIMEOUT_MS = 15000

export function CreateBranchModal({ open, onClose, onSuccess, editBranch }: CreateBranchModalProps) {
  const { t } = useLanguage()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [locationError, setLocationError] = useState('')
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const [mounted, setMounted] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [street, setStreet] = useState('')
  const [lat, setLat] = useState<number>(41.311081)
  const [lng, setLng] = useState<number>(69.240562)
  const [locLoading, setLocLoading] = useState(false)
  const [locationSet, setLocationSet] = useState(false)
  const [locationSource, setLocationSource] = useState<'gps' | 'map' | 'existing' | null>(null)
  const [mapPickerOpen, setMapPickerOpen] = useState(false)
  const [workingHours, setWorkingHours] = useState(
    [1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, from: '09:00', to: '18:00', isWorking: true }))
  )

  const isEdit = !!editBranch?._id
  const visible = open || closing
  const panelOpen = entered && !closing
  const workingCount = workingHours.filter((wh) => wh.isWorking).length

  const closePanel = useCallback(() => {
    if (closing) return
    setClosing(true)
    setEntered(false)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
  }, [closing, onClose])

  useEffect(() => {
    setMounted(true)
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      setEntered(false)
      return
    }
    setClosing(false)
    setEntered(false)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEntered(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [open])

  useEffect(() => {
    if (!visible) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) closePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, loading, closePanel])

  useEffect(() => {
    if (!open) {
      setError('')
      setLocationError('')
      return
    }
    setMapPickerOpen(false)
    if (editBranch) {
      setName(editBranch.name)
      setPhone(formatUzPhone(editBranch.phone))
      setCity(editBranch.address.city)
      setStreet(editBranch.address.street)
      setLat(editBranch.address.geo.lat)
      setLng(editBranch.address.geo.lng)
      setLocationSet(true)
      setLocationSource('existing')
      const days = [1, 2, 3, 4, 5, 6, 7].map((day) => {
        const wh = editBranch.workingHours.find((w) => w.day === day)
        return wh
          ? { day, from: wh.from, to: wh.to, isWorking: true }
          : { day, from: '09:00', to: '18:00', isWorking: false }
      })
      setWorkingHours(days)
    } else {
      setName('')
      setPhone('+998')
      setCity('')
      setStreet('')
      setLat(41.311081)
      setLng(69.240562)
      setLocationSet(false)
      setLocationSource(null)
      setWorkingHours([1, 2, 3, 4, 5, 6, 7].map((day) => ({ day, from: '09:00', to: '18:00', isWorking: true })))
    }
  }, [open, editBranch])

  const setWorkingHour = (index: number, field: 'from' | 'to', value: string) => {
    setWorkingHours((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const setDayWorking = (index: number, isWorking: boolean) => {
    setWorkingHours((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], isWorking }
      return next
    })
  }

  const useCurrentLocation = () => {
    setLocLoading(true)
    setLocationError('')
    setError('')
    if (!navigator.geolocation) {
      setLocationError(t.branches.locationError)
      setLocLoading(false)
      return
    }
    const timeoutId = setTimeout(() => {
      setLocLoading(false)
      setLocationError(t.branches.locationError)
    }, GEOLOCATION_TIMEOUT_MS)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timeoutId)
        setLat(Number(pos.coords.latitude.toFixed(6)))
        setLng(Number(pos.coords.longitude.toFixed(6)))
        setLocationSet(true)
        setLocationSource('gps')
        setLocationError('')
        setLocLoading(false)
      },
      () => {
        clearTimeout(timeoutId)
        setLocLoading(false)
        setLocationError(t.branches.locationError)
      },
      { enableHighAccuracy: false, timeout: GEOLOCATION_TIMEOUT_MS - 1000, maximumAge: 60000 }
    )
  }

  const handleMapConfirm = (loc: PickedLocation) => {
    setLat(loc.lat)
    setLng(loc.lng)
    setLocationSet(true)
    setLocationSource('map')
    setLocationError('')
    if (loc.city && !city.trim()) setCity(loc.city)
    if (loc.street && !street.trim()) setStreet(loc.street)
    setMapPickerOpen(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!locationSet) {
      setError(t.branches.mapLabel)
      return
    }
    const formattedPhone = uzPhoneOrNull(phone)
    if (!formattedPhone) {
      setError(t.branches.phoneInvalid)
      return
    }
    setLoading(true)
    try {
      const payload = {
        name: name.trim(),
        phone: formattedPhone,
        address: {
          city: city.trim(),
          street: street.trim(),
          geo: { lat, lng },
        },
        workingHours: workingHours
          .filter((wh) => wh.isWorking)
          .map(({ day, from, to }) => ({ day, from, to })),
      }
      if (isEdit && editBranch?._id) {
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/branches/${editBranch._id}`,
          { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify(payload) }
        )
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Failed to update branch')
          setLoading(false)
          return
        }
      } else {
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/branches`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Failed to create branch')
          setLoading(false)
          return
        }
      }
      onSuccess()
      setLoading(false)
    } catch {
      setError('Network error')
      setLoading(false)
    }
  }

  if (!mounted || !visible) return null

  const duration = panelOpen ? OPEN_MS : CLOSE_MS
  const easing = panelOpen ? OPEN_EASING : CLOSE_EASING

  const panelContent = (
    <div
      className="fixed inset-0 z-[1200] flex justify-end"
      style={{ top: 0, left: 0, right: 0, bottom: 0, minHeight: '100dvh' }}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
        style={{
          opacity: panelOpen ? 1 : 0,
          pointerEvents: panelOpen ? 'auto' : 'none',
          transition: `opacity ${duration}ms ${easing}`,
        }}
        onClick={closePanel}
        aria-hidden
      />

      <div
        className="relative flex h-full w-full flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl"
        style={{
          width: PANEL_WIDTH,
          maxWidth: '52rem',
          height: '100dvh',
          minHeight: '100dvh',
          transform: panelOpen ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
          transition: `transform ${duration}ms ${easing}`,
          willChange: 'transform',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEdit ? t.branches.modalEditTitle : t.branches.modalTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{t.branches.modalDesc}</p>
          </div>
          <button
            type="button"
            onClick={closePanel}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {error ? (
              <div className="border-b border-slate-100 px-6 py-3">
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              </div>
            ) : null}

            <div className="grid h-full min-h-0 lg:grid-cols-[1.35fr_1fr]">
              {/* LEFT — info + address */}
              <div className="space-y-5 border-b border-slate-100 px-6 py-5 lg:border-b-0 lg:border-r">
                <section>
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                      <Building2 className="h-3.5 w-3.5" size={14} variant="Bold" />
                    </div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Asosiy ma&apos;lumot
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="branch-name" className="text-sm font-medium text-slate-700">
                        {t.branches.name}
                      </Label>
                      <Input
                        id="branch-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t.branches.namePlaceholder}
                        required
                        className="h-10"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="branch-phone" className="text-sm font-medium text-slate-700">
                        {t.branches.phone}
                      </Label>
                      <div className="relative">
                        <Phone
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          size={16}
                          variant="Linear"
                        />
                        <Input
                          id="branch-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(formatUzPhone(e.target.value, phone))}
                          placeholder="+998 99 999 99 99"
                          required
                          className="h-10 pl-9"
                        />
                      </div>
                    </div>
                  </div>
                </section>

                <section className="border-t border-slate-100 pt-5">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                      <MapPin className="h-3.5 w-3.5" size={14} variant="Bold" />
                    </div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t.branches.address}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="branch-city" className="text-sm font-medium text-slate-700">
                          {t.branches.city}
                        </Label>
                        <Input
                          id="branch-city"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder={t.branches.cityPlaceholder}
                          required
                          className="h-10"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="branch-street" className="text-sm font-medium text-slate-700">
                          {t.branches.street}
                        </Label>
                        <Input
                          id="branch-street"
                          value={street}
                          onChange={(e) => setStreet(e.target.value)}
                          placeholder={t.branches.streetPlaceholder}
                          required
                          className="h-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                      <p className="text-xs font-medium text-slate-600">{t.branches.mapLabel}</p>

                      <div className="flex flex-col gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={useCurrentLocation}
                          disabled={locLoading || mapPickerOpen}
                          className="h-10 w-full justify-start gap-2 border-slate-200 bg-white px-3 whitespace-normal"
                        >
                          {locLoading ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          ) : (
                            <MapPin className="h-4 w-4 shrink-0" size={16} variant="Linear" />
                          )}
                          <span className="text-left text-sm leading-tight">
                            {t.branches.useCurrentLocation}
                          </span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setMapPickerOpen(true)}
                          disabled={locLoading}
                          className="h-10 w-full justify-start gap-2 border-slate-200 bg-white px-3 whitespace-normal"
                        >
                          <MapPin
                            className="h-4 w-4 shrink-0 text-blue-700"
                            size={16}
                            variant="Bold"
                          />
                          <span className="text-left text-sm leading-tight">
                            {t.branches.pickFromMap}
                          </span>
                        </Button>
                      </div>

                      {locationError ? <p className="text-xs text-amber-700">{locationError}</p> : null}

                      {locationSet ? (
                        <div className="rounded-lg border border-blue-100 bg-white p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900">
                                {t.branches.locationSelected}
                              </p>
                              <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                                {lat.toFixed(5)}, {lng.toFixed(5)}
                                {locationSource === 'gps'
                                  ? ` · ${t.branches.locationSetViaGps}`
                                  : null}
                              </p>
                              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                                {t.branches.locationHint}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setMapPickerOpen(true)}
                              className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                            >
                              {t.branches.changeLocation}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] leading-relaxed text-slate-500">
                          {t.branches.locationHint}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              </div>

              {/* RIGHT — working hours */}
              <div className="flex min-h-0 flex-col bg-slate-50/70 px-5 py-5">
                <div className="mb-3 flex items-end justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-blue-700" size={14} variant="Bold" />
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        {t.branches.workingHours}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">Har kun uchun ish vaqtini belgilang</p>
                  </div>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                    {workingCount}/7
                  </span>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                  {workingHours.map((wh, index) => (
                    <div
                      key={wh.day}
                      className={cn(
                        'flex items-center gap-2 px-3 py-2.5',
                        wh.isWorking ? 'bg-white' : 'bg-slate-50'
                      )}
                    >
                      <span className="w-[4.75rem] shrink-0 text-xs font-medium text-slate-700">
                        {t.branches[DAY_KEYS[wh.day - 1]]}
                      </span>
                      {wh.isWorking ? (
                        <>
                          <Input
                            type="time"
                            value={wh.from}
                            onChange={(e) => setWorkingHour(index, 'from', e.target.value)}
                            className="h-8 w-[5.5rem] shrink-0 px-1.5 text-xs"
                          />
                          <span className="text-slate-300">–</span>
                          <Input
                            type="time"
                            value={wh.to}
                            onChange={(e) => setWorkingHour(index, 'to', e.target.value)}
                            className="h-8 w-[5.5rem] shrink-0 px-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setDayWorking(index, false)}
                            className="ml-auto shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50"
                          >
                            {t.branches.notWorking}
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="flex-1 text-xs italic text-slate-400">{t.branches.closed}</span>
                          <button
                            type="button"
                            onClick={() => setDayWorking(index, true)}
                            className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-green-700 hover:bg-green-50"
                          >
                            {t.branches.working}
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-white px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 min-w-[120px] border-slate-200"
              onClick={closePanel}
              disabled={loading}
            >
              {t.branches.cancel}
            </Button>
            <Button
              type="submit"
              className="h-10 min-w-[140px] bg-blue-700 hover:bg-blue-800"
              disabled={loading}
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isEdit ? t.branches.edit : t.branches.create}
            </Button>
          </div>
        </form>

        {mapPickerOpen ? (
          <BranchLocationPicker
            open={mapPickerOpen}
            initialLat={lat}
            initialLng={lng}
            onClose={() => setMapPickerOpen(false)}
            onConfirm={handleMapConfirm}
            labels={{
              title: t.branches.mapPickerTitle,
              searchPlaceholder: t.branches.mapSearchPlaceholder,
              search: t.branches.mapSearch,
              searching: t.branches.mapSearching,
              noResults: t.branches.mapNoResults,
              confirm: t.branches.mapConfirm,
              cancel: t.branches.cancel,
              tapHint: t.branches.mapTapHint,
            }}
          />
        ) : null}
      </div>
    </div>
  )

  return createPortal(panelContent, document.body)
}
