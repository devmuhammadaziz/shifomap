"use client"

import { CSRF_COOKIE, CSRF_HEADER, REQUEST_HEADER } from "@/lib/security/constants"

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

export type ApiFetchOptions = Omit<RequestInit, "credentials"> & {
  /** If true, do not redirect on 401 (login page). */
  skipAuthRedirect?: boolean
}

/**
 * Same-origin BFF fetch. JWT stays in HttpOnly cookie; CSRF header for mutations.
 * Path must start with `/v1/...` (proxied to api-main).
 */
export async function apiFetch(path: string, init: ApiFetchOptions = {}): Promise<Response> {
  const { skipAuthRedirect, headers: initHeaders, ...rest } = init
  const normalized = path.startsWith("/") ? path : `/${path}`
  if (!normalized.startsWith("/v1/")) {
    throw new Error("apiFetch only allows /v1/* paths")
  }

  const headers = new Headers(initHeaders || {})
  headers.set(REQUEST_HEADER, "1")

  const method = (rest.method || "GET").toUpperCase()
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readCookie(CSRF_COOKIE)
    if (csrf) headers.set(CSRF_HEADER, csrf)
    if (rest.body && !(rest.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json")
    }
  }

  const res = await fetch(`/api/proxy${normalized}`, {
    ...rest,
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  })

  if (res.status === 401 && !skipAuthRedirect && typeof window !== "undefined") {
    const here = window.location.pathname + window.location.search
    if (!here.startsWith("/auth/")) {
      window.location.assign(`/auth/login?from=${encodeURIComponent(here)}`)
    }
  }

  return res
}

/** Convenience JSON helper. */
export async function apiJson<T = unknown>(
  path: string,
  init?: ApiFetchOptions
): Promise<{ res: Response; json: T }> {
  const res = await apiFetch(path, init)
  const json = (await res.json().catch(() => ({}))) as T
  return { res, json }
}
