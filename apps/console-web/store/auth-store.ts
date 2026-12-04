import { create } from "zustand"
import { CSRF_COOKIE, CSRF_HEADER, REQUEST_HEADER } from "@/lib/security/constants"
import { sanitizeText, sanitizeUsername } from "@/lib/security/sanitize"

interface User {
  _id: string
  username: string
  displayName: string
  name?: string
  status: string
  role: string
  access: { permissions: string[] }
}

interface AuthState {
  isAuthenticated: boolean
  user: User | null
  ready: boolean
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
  setUser: (user: User) => void
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]*)`)
  )
  return match ? decodeURIComponent(match[1]) : null
}

function clearClientStorage() {
  if (typeof window === "undefined") return
  const keysToRemove: string[] = []
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i)
    if (
      key &&
      (key.startsWith("console_") || key === "auth_token" || key === "user")
    ) {
      keysToRemove.push(key)
    }
  }
  keysToRemove.forEach((k) => window.localStorage.removeItem(k))
  // Clear legacy non-HttpOnly cookies if still present
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0]?.trim()
    if (
      name === "console_auth_token" ||
      name === "console_user" ||
      name === "console_auth_token_exp"
    ) {
      document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Strict`
    }
  })
}

function mapUser(admin: Record<string, unknown>): User {
  return {
    _id: String(admin._id ?? ""),
    username: sanitizeUsername(admin.username),
    displayName: sanitizeText(admin.displayName ?? admin.name ?? "", 120),
    name: sanitizeText(admin.displayName ?? admin.name ?? "", 120),
    status: sanitizeText(admin.status ?? "active", 32),
    role: sanitizeText(admin.role ?? "", 64),
    access:
      admin.access && typeof admin.access === "object"
        ? (admin.access as User["access"])
        : { permissions: [] },
  }
}

export const useAuthStore = create<AuthState>((set, get) => {
  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth/session", {
        method: "GET",
        credentials: "same-origin",
        headers: { [REQUEST_HEADER]: "1" },
        cache: "no-store",
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.authenticated || !json?.data?.admin) {
        clearClientStorage()
        set({ isAuthenticated: false, user: null, ready: true })
        return
      }
      set({ isAuthenticated: true, user: mapUser(json.data.admin), ready: true })
    } catch {
      set({ isAuthenticated: false, user: null, ready: true })
    }
  }

  if (typeof window !== "undefined") {
    void checkAuth()
  }

  return {
    isAuthenticated: false,
    user: null,
    ready: typeof window === "undefined",
    checkAuth,
    login: async (username: string, password: string) => {
      clearClientStorage()
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            [REQUEST_HEADER]: "1",
          },
          body: JSON.stringify({
            username: sanitizeUsername(username),
            password,
          }),
        })
        const json = await res.json().catch(() => ({}))
        if (!res.ok || !json?.success || !json?.data?.admin) {
          return {
            ok: false,
            error:
              typeof json?.error === "string"
                ? json.error
                : res.status === 429
                  ? "Too many attempts. Wait and try again."
                  : "Invalid username or password.",
          }
        }
        set({ isAuthenticated: true, user: mapUser(json.data.admin), ready: true })
        return { ok: true }
      } catch {
        return { ok: false, error: "Something went wrong. Try again." }
      }
    },
    logout: async () => {
      try {
        const csrf = readCookie(CSRF_COOKIE)
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            [REQUEST_HEADER]: "1",
            ...(csrf ? { [CSRF_HEADER]: csrf } : {}),
          },
        })
      } catch {
        // ignore network errors on logout
      }
      clearClientStorage()
      set({ isAuthenticated: false, user: null, ready: true })
    },
    setUser: (user: User) => {
      set({ user })
      const csrf = readCookie(CSRF_COOKIE)
      void fetch("/api/auth/session", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          [REQUEST_HEADER]: "1",
          ...(csrf ? { [CSRF_HEADER]: csrf } : {}),
        },
        body: JSON.stringify({ admin: user }),
      }).catch(() => {})
    },
  }
})
