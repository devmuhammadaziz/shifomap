/** Lightweight XSS / injection helpers for console UI + API bodies. */

const CTRL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

export function stripControlChars(input: string): string {
  return input.replace(CTRL, "")
}

export function sanitizeText(input: unknown, maxLen = 500): string {
  if (typeof input !== "string") return ""
  return stripControlChars(input).trim().slice(0, maxLen)
}

export function sanitizeUsername(input: unknown): string {
  const s = sanitizeText(input, 64)
  // Letters, digits, . _ - @ only
  return s.replace(/[^a-zA-Z0-9._@-]/g, "")
}

/** Escape text for safe interpolation into HTML (defense if ever dangerouslySetInnerHTML). */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

/** Only allow internal relative redirects (open-redirect guard). */
export function safeInternalPath(from: string | null | undefined, fallback = "/dashboard"): string {
  if (!from) return fallback
  const trimmed = from.trim()
  if (!trimmed.startsWith("/")) return fallback
  if (trimmed.startsWith("//")) return fallback
  if (trimmed.includes("://")) return fallback
  if (trimmed.includes("\\")) return fallback
  if (/[\u0000-\u001F]/.test(trimmed)) return fallback
  // Block auth loops
  if (trimmed.startsWith("/auth")) return fallback
  return trimmed.slice(0, 512) || fallback
}
