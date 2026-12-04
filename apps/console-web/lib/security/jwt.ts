/**
 * Client/edge-safe JWT helpers. Signature is verified by api-main on every
 * proxied request; here we only parse structure + expiry for local gates.
 */

export type JwtClaims = {
  sub?: string
  role?: string
  username?: string
  exp?: number
  iat?: number
  iss?: string
}

function b64UrlToUtf8(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/")
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4))
  const binary = atob(padded + pad)
  try {
    return decodeURIComponent(
      Array.from(binary, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`).join("")
    )
  } catch {
    return binary
  }
}

export function decodeJwt(token: string): JwtClaims | null {
  try {
    const parts = token.split(".")
    if (parts.length !== 3) return null
    const header = JSON.parse(b64UrlToUtf8(parts[0])) as { alg?: string; typ?: string }
    if (!header || typeof header !== "object") return null
    if (header.alg && header.alg !== "HS256") return null
    const payload = JSON.parse(b64UrlToUtf8(parts[1])) as JwtClaims
    if (!payload || typeof payload !== "object") return null
    return payload
  } catch {
    return null
  }
}

export function isJwtExpired(token: string, skewSec = 30): boolean {
  const payload = decodeJwt(token)
  if (!payload?.exp || typeof payload.exp !== "number") return true
  const now = Math.floor(Date.now() / 1000)
  return payload.exp < now - skewSec
}

export function isLikelyJwt(token: string): boolean {
  if (!token || token.length > 4096) return false
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return false
  return decodeJwt(token) !== null
}

/** Platform admin roles accepted by console. */
export function isConsoleAdminRole(role: string | undefined): boolean {
  if (!role) return false
  const r = role.toUpperCase()
  return (
    r === "SUPER_ADMIN_SHIFO" ||
    r === "PLATFORM_ADMIN" ||
    r.includes("SUPER_ADMIN") ||
    r.includes("PLATFORM")
  )
}
