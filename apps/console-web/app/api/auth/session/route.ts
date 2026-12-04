import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { CSRF_COOKIE, PROFILE_COOKIE, SESSION_COOKIE } from "@/lib/security/constants"
import { clearSessionCookies, sessionCookieOptions } from "@/lib/security/cookies"
import { decodeJwt, isConsoleAdminRole, isJwtExpired, isLikelyJwt } from "@/lib/security/jwt"
import { assertCsrf, assertSameOrigin, jsonError } from "@/lib/security/request-guard"
import { sanitizeText, sanitizeUsername } from "@/lib/security/sanitize"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const origin = assertSameOrigin(req)
  if (!origin.ok) return jsonError(origin.status, origin.error)

  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  const profileRaw = jar.get(PROFILE_COOKIE)?.value

  if (!token || !isLikelyJwt(token) || isJwtExpired(token)) {
    const res = NextResponse.json({ success: false, authenticated: false }, { status: 401 })
    clearSessionCookies(res)
    res.headers.set("Cache-Control", "no-store")
    return res
  }

  const claims = decodeJwt(token)
  if (!claims?.sub || !isConsoleAdminRole(claims.role)) {
    const res = NextResponse.json({ success: false, authenticated: false }, { status: 403 })
    clearSessionCookies(res)
    res.headers.set("Cache-Control", "no-store")
    return res
  }

  let user: Record<string, unknown> | null = null
  if (profileRaw) {
    try {
      user = JSON.parse(profileRaw) as Record<string, unknown>
    } catch {
      user = null
    }
  }

  if (!user) {
    user = {
      _id: claims.sub,
      username: claims.username ?? "",
      displayName: claims.username ?? "Admin",
      name: claims.username ?? "Admin",
      status: "active",
      role: claims.role,
      access: { permissions: [] },
    }
  }

  const res = NextResponse.json({
    success: true,
    authenticated: true,
    data: { admin: user },
  })
  res.headers.set("Cache-Control", "no-store")
  return res
}

/** Update HttpOnly profile snapshot after settings changes (no JWT reissue). */
export async function PATCH(req: Request) {
  const origin = assertSameOrigin(req)
  if (!origin.ok) return jsonError(origin.status, origin.error)

  const jar = await cookies()
  const csrf = assertCsrf(req, jar.get(CSRF_COOKIE)?.value)
  if (!csrf.ok) return jsonError(csrf.status, csrf.error)

  const token = jar.get(SESSION_COOKIE)?.value
  if (!token || !isLikelyJwt(token) || isJwtExpired(token)) {
    return jsonError(401, "Not authenticated")
  }

  let body: { admin?: Record<string, unknown> }
  try {
    body = (await req.json()) as { admin?: Record<string, unknown> }
  } catch {
    return jsonError(400, "Invalid JSON")
  }

  const admin = body.admin
  if (!admin || typeof admin !== "object") {
    return jsonError(400, "Missing admin profile")
  }

  const claims = decodeJwt(token)
  const user = {
    _id: String(admin._id ?? claims?.sub ?? ""),
    username: sanitizeUsername(admin.username),
    displayName: sanitizeText(admin.displayName ?? admin.name ?? "", 120),
    name: sanitizeText(admin.displayName ?? admin.name ?? "", 120),
    status: sanitizeText(admin.status ?? "active", 32),
    role: sanitizeText(admin.role ?? claims?.role ?? "", 64),
    access:
      admin.access && typeof admin.access === "object"
        ? admin.access
        : { permissions: [] as string[] },
  }

  const maxAge =
    claims?.exp && claims.exp > Math.floor(Date.now() / 1000)
      ? claims.exp - Math.floor(Date.now() / 1000)
      : undefined

  const res = NextResponse.json({ success: true, data: { admin: user } })
  res.cookies.set(PROFILE_COOKIE, JSON.stringify(user), sessionCookieOptions(maxAge))
  res.headers.set("Cache-Control", "no-store")
  return res
}
