'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth-store'
import Sidebar from '@/components/sidebar'
import { TopBar } from '@/components/top-bar'
import { ShellProvider } from '@/components/shell-context'
import { ClinicOnboardingGate } from '@/components/onboarding/ClinicOnboardingGate'
import { PageMotion } from '@/components/motion/page-motion'
import { DashboardBootSkeleton } from '@/components/motion/dashboard-skeleton'

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const { isAuthenticated, checkAuth } = useAuthStore()
  const [hasCheckedAuth, setHasCheckedAuth] = useState(false)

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
    <ShellProvider>
      <div className="flex h-screen overflow-hidden bg-[#F4F4F5]">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <TopBar />
          <main className="flex-1 space-y-6 overflow-y-auto p-6">
            <PageMotion key={pathname}>
              <ClinicOnboardingGate>{children}</ClinicOnboardingGate>
            </PageMotion>
          </main>
        </div>
      </div>
    </ShellProvider>
  )
}
