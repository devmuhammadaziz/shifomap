import { PROXY_ALLOWED_PREFIXES } from "./constants"

/**
 * Normalize and validate a proxied API path. Prevents SSRF / path traversal.
 * Returns path without leading slash, e.g. "v1/users/patients".
 */
export function normalizeProxyPath(segments: string[]): string | null {
  if (!segments.length) return null
  const joined = segments.map((s) => decodeURIComponent(s)).join("/")
  if (!joined || joined.length > 1024) return null
  if (joined.includes("\0")) return null
  if (joined.includes("..")) return null
  if (joined.includes("//")) return null
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(joined)) return null // scheme
  if (joined.startsWith("/")) return null

  const allowed = PROXY_ALLOWED_PREFIXES.some(
    (prefix) => joined === prefix.replace(/\/$/, "") || joined.startsWith(prefix)
  )
  if (!allowed) return null
  return joined
}
