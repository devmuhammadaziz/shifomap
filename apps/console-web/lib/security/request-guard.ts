import { CSRF_HEADER, REQUEST_HEADER } from "./constants"

function hostFromUrl(url: string): string | null {
  try {
    return new URL(url).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * Reject cross-site calls to /api/* (CSRF). SameSite=Strict is primary;
 * Origin/Referer checks are defense-in-depth.
 */
export function assertSameOrigin(req: Request): { ok: true } | { ok: false; status: number; error: string } {
  const url = new URL(req.url)
  const expectedHost = url.host.toLowerCase()

  const origin = req.headers.get("origin")
  if (origin) {
    const originHost = hostFromUrl(origin)
    if (!originHost || originHost !== expectedHost) {
      return { ok: false, status: 403, error: "Invalid origin" }
    }
    return { ok: true }
  }

  const referer = req.headers.get("referer")
  if (referer) {
    const refHost = hostFromUrl(referer)
    if (!refHost || refHost !== expectedHost) {
      return { ok: false, status: 403, error: "Invalid referer" }
    }
    return { ok: true }
  }

  // Non-browser / same-origin navigations may omit Origin. Require custom marker
  // for mutating methods so plain HTML forms cannot CSRF.
  const method = req.method.toUpperCase()
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true }
  }

  if (req.headers.get(REQUEST_HEADER) === "1") {
    return { ok: true }
  }

  return { ok: false, status: 403, error: "Missing origin" }
}

export function assertCsrf(
  req: Request,
  cookieToken: string | undefined | null
): { ok: true } | { ok: false; status: number; error: string } {
  const method = req.method.toUpperCase()
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true }
  }
  if (!cookieToken || cookieToken.length < 16) {
    return { ok: false, status: 403, error: "CSRF token missing" }
  }
  const header = req.headers.get(CSRF_HEADER)
  if (!header || header !== cookieToken) {
    return { ok: false, status: 403, error: "CSRF token mismatch" }
  }
  return { ok: true }
}

export function jsonError(status: number, error: string) {
  return Response.json({ success: false, error }, { status })
}
