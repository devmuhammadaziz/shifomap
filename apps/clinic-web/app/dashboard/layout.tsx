'use client'

import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth-store'
import { getApiUrl } from '@/lib/api'
import Sidebar from '@/components/sidebar'
import { TopBar } from '@/components/top-bar'
import { ShellProvider } from '@/components/shell-context'
import { ClinicOnboardingGate } from '@/components/onboarding/ClinicOnboardingGate'
import { AdminFeatureTour } from '@/components/onboarding/admin-feature-tour'
import { PageMotion } from '@/components/motion/page-motion'
import { DashboardBootSkeleton } from '@/components/motion/dashboard-skeleton'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, checkAuth, user, updateUser } = useAuthStore()
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'doctor') return
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    let cancelled = false
    fetch(`${getApiUrl()}/v1/clinics/doctors/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled || !json?.success) return
        const avatarUrl = (json.data?.doctor?.avatarUrl as string | null | undefined) ?? null
        if ((user?.avatarUrl ?? null) !== avatarUrl) updateUser({ avatarUrl })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, user?.role, user?._id, user?.avatarUrl, updateUser])

  useEffect(() => {
    checkAuth()
    setHasCheckedAuth(true)
  }, [checkAuth])

  useEffect(() => {
    if (hasCheckedAuth && !isAuthenticated) {
      router.replace('/auth/sign-in')
    }
  }, [hasCheckedAuth, isAuthenticated, router])

  useEffect(() => {
    const interval = setInterval(() => {
      checkAuth()
    }, 60 * 1000)
    return () => clearInterval(interval)
  }, [checkAuth])

  if (!hasCheckedAuth || !isAuthenticated) {
    return <DashboardBootSkeleton />
  }

  return (
    <ClinicOnboardingGate>
      <ShellProvider>
        <div className="relative flex h-screen overflow-hidden" style={{ background: 'var(--bg)' }}>
          <div className="sy-admin-atmosphere" aria-hidden>
            <div className="sy-admin-atmosphere__blob" />
          </div>
          <Sidebar />
          <div className="relative z-10 flex min-w-0 flex-1 flex-col overflow-hidden">
            <TopBar />
            <main className="flex-1 space-y-6 overflow-y-auto px-8 py-6">{/* page padding 32px */}
              <PageMotion key={pathname}>{children}</PageMotion>
            </main>
          </div>
          <AdminFeatureTour />
        </div>
      </ShellProvider>
    </ClinicOnboardingGate>
  )
}
