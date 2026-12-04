import { decodeJwt, isJwtExpired } from "@/lib/security/jwt"

/**
 * Browser-facing API base. Prefer same-origin `/api/proxy` via `apiFetch`.
 * Kept for rare direct URL building (e.g. absolute links) — do not send JWTs from the client.
 */
export function getApiUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim()
  if (raw) return raw.replace(/\/+$/, "")
  return "http://localhost:8080"
}

/**
 * Server-only upstream API URL (BFF → api-main). Prefer API_URL over public.
 */
export function getServerApiUrl(): string {
  const raw =
    process.env.API_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    ""
  if (raw) return raw.replace(/\/+$/, "")
  return "http://localhost:8080"
}

/** @deprecated use decodeJwt from lib/security/jwt */
export function decodeJwtPayload(token: string): { exp?: number } | null {
  return decodeJwt(token)
}

/** @deprecated use isJwtExpired from lib/security/jwt */
export function isTokenExpired(token: string): boolean {
  return isJwtExpired(token)
}
