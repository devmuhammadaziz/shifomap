"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/store/auth-store"
import Sidebar from "@/components/sidebar"
import { MobileNavProvider } from "@/components/mobile-nav"
import { MobileTopbar } from "@/components/mobile-topbar"
import { SessionGuard } from "@/components/session-guard"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated, ready, checkAuth } = useAuthStore()

  useEffect(() => {
    void checkAuth()
  }, [checkAuth])

  useEffect(() => {
    if (ready && !isAuthenticated) {
      router.replace("/auth/login?from=/dashboard")
    }
  }, [isAuthenticated, ready, router])

  useEffect(() => {
    const interval = setInterval(() => {
      void checkAuth()
    }, 60 * 1000)
    return () => clearInterval(interval)
  }, [checkAuth])

  if (!ready || !isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm rounded-[28px] border border-[color:var(--line)] bg-white px-8 py-6 shadow-editorial">
          <p className="text-[15px] font-semibold text-[color:var(--ink-2)]">Yuklanmoqda…</p>
        </div>
      </div>
    )
  }

  return (
    <MobileNavProvider>
      <SessionGuard />
      <div className="min-h-[100dvh] bg-canvas">
        <MobileTopbar />
        <Sidebar />
        <div className="lg:pl-[248px]">
          <main
            className="mx-auto w-full max-w-[1400px] px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8"
            style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
          >
            {children}
          </main>
        </div>
      </div>
    </MobileNavProvider>
  )
}
