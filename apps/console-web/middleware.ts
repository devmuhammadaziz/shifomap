import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import {
  SESSION_COOKIE,
  TOKEN_COOKIE_LEGACY,
  USER_COOKIE_LEGACY,
} from "@/lib/security/constants"
import { isJwtExpired, isLikelyJwt, isConsoleAdminRole, decodeJwt } from "@/lib/security/jwt"
import { safeInternalPath } from "@/lib/security/sanitize"

const publicPaths = ["/auth/login", "/auth/sign-in"]
const authPath = "/auth/login"

function isPublic(pathname: string) {
  return publicPaths.some((p) => pathname === p || pathname.startsWith(p + "/"))
}

function isStaticOrApi(pathname: string) {
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/api/") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml"
  )
}

function applySecurityHeaders(res: NextResponse, req: NextRequest) {
  const api = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") || ""
  const connectSrc = ["'self'", api].filter(Boolean).join(" ")

  res.headers.set("X-Frame-Options", "DENY")
  res.headers.set("X-Content-Type-Options", "nosniff")
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
  res.headers.set("X-DNS-Prefetch-Control", "off")
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin")
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin")
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    // Next.js requires inline/eval in some builds; tighten further if you add nonces later
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    `connect-src ${connectSrc}`,
  ]
  if (process.env.NODE_ENV === "production") {
    csp.push("upgrade-insecure-requests")
  }
  res.headers.set("Content-Security-Policy", csp.join("; "))

  if (process.env.NODE_ENV === "production") {
    res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload")
  }

  // Never cache authenticated HTML
  if (!isPublic(req.nextUrl.pathname) && !isStaticOrApi(req.nextUrl.pathname)) {
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private")
    res.headers.set("Pragma", "no-cache")
  }

  return res
}

function hasValidSession(req: NextRequest): boolean {
  const token =
    req.cookies.get(SESSION_COOKIE)?.value ||
    // migrate: old JS cookie briefly accepted until users re-login
    req.cookies.get(TOKEN_COOKIE_LEGACY)?.value

  if (!token || !isLikelyJwt(token) || isJwtExpired(token)) return false
  const claims = decodeJwt(token)
  if (!claims?.sub) return false
  // Reject obvious non-admin roles (patients / clinic owners) at the edge
  if (claims.role) {
    const r = claims.role.toLowerCase()
    if (r === "patient" || r === "clinic_owner") return false
    if (!isConsoleAdminRole(claims.role) && !claims.username) return false
  }
  return true
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isStaticOrApi(pathname)) {
    return applySecurityHeaders(NextResponse.next(), request)
  }

  // Block path traversal / weird encodings early
  if (pathname.includes("..") || pathname.includes("%2e%2e") || pathname.includes("\\")) {
    return applySecurityHeaders(new NextResponse("Bad Request", { status: 400 }), request)
  }

  const authed = hasValidSession(request)

  if (isPublic(pathname)) {
    if (authed) {
      const res = NextResponse.redirect(new URL("/dashboard", request.url))
      return applySecurityHeaders(res, request)
    }
    return applySecurityHeaders(NextResponse.next(), request)
  }

  if (!authed) {
    const loginUrl = new URL(authPath, request.url)
    const from = safeInternalPath(pathname)
    loginUrl.searchParams.set("from", from)
    // Drop legacy user cookie so UI doesn't look "half logged in"
    const res = NextResponse.redirect(loginUrl)
    if (request.cookies.get(USER_COOKIE_LEGACY)) {
      res.cookies.set(USER_COOKIE_LEGACY, "", { path: "/", maxAge: 0 })
    }
    return applySecurityHeaders(res, request)
  }

  return applySecurityHeaders(NextResponse.next(), request)
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
