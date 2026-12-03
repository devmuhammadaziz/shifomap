'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuthStore } from '@/store/auth-store'
import {
  fetchMyClinic,
  isClinicOnboardingIncomplete,
  isOnboardingDone,
  type ClinicOnboardingData,
} from '@/lib/clinic-onboarding'
import { ClinicOnboardingWizard } from './ClinicOnboardingWizard'

export function ClinicOnboardingGate({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const isDoctor = user?.role === 'doctor'
  const [loading, setLoading] = useState(!isDoctor)
  const [clinic, setClinic] = useState<ClinicOnboardingData | null>(null)
  const [showWizard, setShowWizard] = useState(false)

  const refresh = useCallback(async () => {
    if (isDoctor) {
      setLoading(false)
      setShowWizard(false)
      return
    }
    try {
      const data = await fetchMyClinic()
      setClinic(data)
      setShowWizard(
        Boolean(data) && isClinicOnboardingIncomplete(data) && !isOnboardingDone(data!._id)
      )
    } catch {
      setClinic(null)
      setShowWizard(false)
    } finally {
      setLoading(false)
    }
  }, [isDoctor])

  useEffect(() => {
    void refresh()
  }, [refresh])

  if (isDoctor) return <>{children}</>

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="h-8 w-8 animate-pulse rounded-lg bg-blue-700" />
      </div>
    )
  }

  if (showWizard && clinic) {
    return <ClinicOnboardingWizard clinic={clinic} onComplete={() => void refresh()} />
  }

  return <>{children}</>
}
