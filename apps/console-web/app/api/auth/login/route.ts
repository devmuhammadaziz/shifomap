import { NextResponse } from "next/server"
import { getServerApiUrl } from "@/lib/api"
import { setSessionCookies, randomToken } from "@/lib/security/cookies"
import { decodeJwt, isConsoleAdminRole, isJwtExpired } from "@/lib/security/jwt"
import { assertSameOrigin, jsonError } from "@/lib/security/request-guard"
import { clientIpFromRequest, consumeRateLimit, resetRateLimit } from "@/lib/security/rate-limit"
import { sanitizeUsername, sanitizeText } from "@/lib/security/sanitize"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

type LoginBody = {
  username?: unknown
  password?: unknown
}

export async function POST(req: Request) {
  const origin = assertSameOrigin(req)
  if (!origin.ok) return jsonError(origin.status, origin.error)

  const ip = clientIpFromRequest(req)
  const limited = consumeRateLimit(`login:${ip}`)
  if (!limited.ok) {
    return NextResponse.json(
      { success: false, error: "Too many login attempts. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      }
    )
  }

  let body: LoginBody
  try {
    body = (await req.json()) as LoginBody
  } catch {
    return jsonError(400, "Invalid JSON body")
  }

  const username = sanitizeUsername(body.username)
  const password = typeof body.password === "string" ? body.password.slice(0, 256) : ""

  if (!username || !password) {
    return jsonError(400, "Username and password are required")
  }

  // Constant-ish delay floor to slow credential stuffing a bit
  const started = Date.now()

  let upstream: Response
  try {
    upstream = await fetch(`${getServerApiUrl()}/v1/auth/loginAdmin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Forwarded-For": ip,
      },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    })
  } catch {
    return jsonError(502, "Auth service unavailable")
  }

  const json = (await upstream.json().catch(() => ({}))) as {
    success?: boolean
    data?: { token?: string; admin?: Record<string, unknown> }
    error?: string
    message?: string
  }

  const elapsed = Date.now() - started
  if (elapsed < 400) {
    await new Promise((r) => setTimeout(r, 400 - elapsed))
  }

  if (!upstream.ok || !json.success || !json.data?.token || !json.data?.admin) {
    return NextResponse.json(
      {
        success: false,
        error: sanitizeText(json.error || json.message || "Invalid username or password", 200),
      },
      { status: upstream.status === 401 || upstream.status === 403 ? 401 : upstream.status || 401 }
    )
  }

  const token = json.data.token
  if (isJwtExpired(token)) {
    return jsonError(401, "Received expired token")
  }
  const claims = decodeJwt(token)
  if (!claims?.sub || !isConsoleAdminRole(claims.role)) {
    return jsonError(403, "Not a platform admin account")
  }

  const admin = json.data.admin
  const user = {
    _id: String(admin._id ?? claims.sub),
    username: sanitizeUsername(admin.username) || username,
    displayName: sanitizeText(admin.displayName ?? admin.name ?? username, 120),
    name: sanitizeText(admin.displayName ?? admin.name ?? username, 120),
    status: sanitizeText(admin.status ?? "active", 32),
    role: sanitizeText(admin.role ?? claims.role ?? "", 64),
    access:
      admin.access && typeof admin.access === "object"
        ? admin.access
        : { permissions: [] as string[] },
  }

  const maxAge =
    claims.exp && claims.exp > Math.floor(Date.now() / 1000)
      ? claims.exp - Math.floor(Date.now() / 1000)
      : undefined

  const res = NextResponse.json({
    success: true,
    data: { admin: user },
  })

  setSessionCookies(res, token, randomToken(32), JSON.stringify(user), maxAge)
  resetRateLimit(`login:${ip}`)
  res.headers.set("Cache-Control", "no-store")
  return res
}
