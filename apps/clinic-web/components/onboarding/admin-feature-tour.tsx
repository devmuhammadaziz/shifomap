'use client'

import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { cn } from '@/lib/utils'

const STEPS = ['dashboard', 'bookings', 'clinic', 'accounts', 'settings'] as const

function doneKey(userId: string) {
  return `shifoyol_admin_tour_v1_${userId}`
}

type Box = { top: number; left: number; width: number; height: number }

export function AdminFeatureTour() {
  const user = useAuthStore((s) => s.user)
  const { t } = useLanguage()
  const o = t.onboarding
  const isDoctor = user?.role === 'doctor'
  const [step, setStep] = useState(0)
  const [box, setBox] = useState<Box | null>(null)
  const [open, setOpen] = useState(false)

  const close = useCallback(() => {
    if (user?._id) localStorage.setItem(doneKey(user._id), '1')
    setOpen(false)
  }, [user?._id])

  const measure = useCallback(() => {
    const id = STEPS[step]
    const el = document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
    if (!el) {
      setBox(null)
      return
    }
    el.scrollIntoView({ block: 'nearest' })
    const rect = el.getBoundingClientRect()
    setBox({ top: rect.top, left: rect.left, width: rect.width, height: rect.height })
  }, [step])

  useEffect(() => {
    if (isDoctor || !user?._id) return
    if (localStorage.getItem(doneKey(user._id)) === '1') return
    if (window.innerWidth < 1024) return
    const timer = window.setTimeout(() => {
      const ready = document.querySelector('[data-tour="dashboard"]')
      if (ready) setOpen(true)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [isDoctor, user?._id])

  useEffect(() => {
    if (!open) return
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, measure])

  if (!open || !box || typeof document === 'undefined') return null

  const copy = [
    { title: t.sidebar.dashboard, body: o.tourDash },
    { title: t.sidebar.bookings, body: o.tourBook },
    { title: t.sidebar.clinic, body: o.tourClinic },
    { title: t.sidebar.accounts, body: o.tourAccounts },
    { title: t.dashboard.settingsTitle, body: o.tourSettings },
  ][step]

  const cardTop = Math.max(16, Math.min(box.top + box.height / 2 - 36, window.innerHeight - 190))
  const last = step === STEPS.length - 1

  return createPortal(
    <div className="fixed inset-0 z-[180]">
      <div className="absolute inset-0" />
      <div
        className="pointer-events-none absolute rounded-lg"
        style={{
          top: box.top - 4,
          left: box.left - 4,
          width: box.width + 8,
          height: box.height + 8,
          boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.45)',
        }}
      />
      <div
        key={step}
        className="sy-reveal absolute w-[300px] rounded-2xl bg-white px-4 py-4 text-slate-900 shadow-xl"
        style={{ top: cardTop, left: box.left + box.width + 18 }}
      >
        <span className="absolute -left-1.5 top-7 h-3 w-3 rotate-45 bg-white" />
        <p className="text-sm font-semibold">{copy.title}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{copy.body}</p>
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            {STEPS.map((id, i) => (
              <span
                key={id}
                className={cn('h-1.5 rounded-full', i === step ? 'w-4 bg-blue-700' : 'w-1.5 bg-slate-200')}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (last) close()
              else setStep((s) => s + 1)
            }}
            className="h-8 rounded-lg bg-blue-700 px-3.5 text-sm font-medium text-white hover:bg-blue-800"
          >
            {last ? o.tourDone : o.next}
          </button>
        </div>
        <button type="button" onClick={close} className="mt-3 text-xs text-slate-400 hover:text-slate-600">
          {o.tourSkip}
        </button>
      </div>
    </div>,
    document.body
  )
}
