/** Auth / security cookie + header names for console-web. */

export const SESSION_COOKIE = "console_session"
export const PROFILE_COOKIE = "console_profile"
export const CSRF_COOKIE = "console_csrf"
export const USER_COOKIE_LEGACY = "console_user"
export const TOKEN_COOKIE_LEGACY = "console_auth_token"
export const TOKEN_EXP_COOKIE_LEGACY = "console_auth_token_exp"

/** Client must send this on mutating /api requests (CSRF defense-in-depth). */
export const CSRF_HEADER = "x-console-csrf"

/** Marks same-origin console API calls (blocks simple cross-site form posts). */
export const REQUEST_HEADER = "x-console-request"

export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7 // 7 days (matches typical JWT)

/** Idle lock: clear client session UX after this many ms without activity. */
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000

export const LOGIN_RATE_LIMIT = {
  windowMs: 15 * 60 * 1000,
  maxAttempts: 8,
} as const

/** Only these API path prefixes may be proxied (SSRF / abuse guard). */
export const PROXY_ALLOWED_PREFIXES = [
  "v1/auth/",
  "v1/users/",
  "v1/clinics",
  "v1/service-categories/",
  "v1/posts",
  "v1/stories/",
  "v1/pharmacies/",
  "v1/loyalty/",
  "v1/clinic-content/",
  "v1/ai-chat/",
  "v1/admin/",
  "v1/notify-bot/",
  "v1/files",
] as const
