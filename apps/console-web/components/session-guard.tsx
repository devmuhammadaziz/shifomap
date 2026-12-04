"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "@/store/auth-store"
import { IDLE_TIMEOUT_MS } from "@/lib/security/constants"

/**
 * Locks the console after IDLE_TIMEOUT_MS without keyboard/pointer activity.
 */
export function SessionGuard() {
  const router = useRouter()
  const logout = useAuthStore((s) => s.logout)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!isAuthenticated) return

    const bump = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        void (async () => {
          await logout()
          router.replace("/auth/login?reason=idle")
        })()
      }, IDLE_TIMEOUT_MS)
    }

    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll"] as const

    bump()
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }))

    const onVis = () => {
      if (document.visibilityState === "visible") bump()
    }
    document.addEventListener("visibilitychange", onVis)

    return () => {
      if (timer.current) clearTimeout(timer.current)
      events.forEach((e) => window.removeEventListener(e, bump))
      document.removeEventListener("visibilitychange", onVis)
    }
  }, [isAuthenticated, logout, router])

  return null
}
