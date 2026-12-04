import { NextRequest, NextResponse } from "next/server"
import { getServerApiUrl } from "@/lib/api"
import { CSRF_COOKIE, SESSION_COOKIE } from "@/lib/security/constants"
import { clearSessionCookies } from "@/lib/security/cookies"
import { isJwtExpired, isLikelyJwt } from "@/lib/security/jwt"
import { normalizeProxyPath } from "@/lib/security/proxy-path"
import { assertCsrf, assertSameOrigin, jsonError } from "@/lib/security/request-guard"
import { clientIpFromRequest } from "@/lib/security/rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailers",
  "transfer-encoding",
  "upgrade",
  "host",
  "cookie",
  "authorization",
  "content-length",
])

async function proxy(req: NextRequest, segments: string[]) {
  const origin = assertSameOrigin(req)
  if (!origin.ok) return jsonError(origin.status, origin.error)

  const csrfCookie = req.cookies.get(CSRF_COOKIE)?.value
  const csrf = assertCsrf(req, csrfCookie)
  if (!csrf.ok) return jsonError(csrf.status, csrf.error)

  const path = normalizeProxyPath(segments)
  if (!path) return jsonError(400, "Invalid proxy path")

  const token = req.cookies.get(SESSION_COOKIE)?.value
  if (!token || !isLikelyJwt(token) || isJwtExpired(token)) {
    const res = NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 })
    clearSessionCookies(res)
    res.headers.set("Cache-Control", "no-store")
    return res
  }

  const upstreamUrl = new URL(`${getServerApiUrl()}/${path}`)
  upstreamUrl.search = req.nextUrl.search

  const headers = new Headers()
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase()
    if (HOP_BY_HOP.has(lower)) return
    if (lower.startsWith("x-console-")) return
    headers.set(key, value)
  })
  headers.set("Authorization", `Bearer ${token}`)
  headers.set("Accept", headers.get("Accept") || "application/json")
  headers.set("X-Forwarded-For", clientIpFromRequest(req))
  headers.set("X-Forwarded-Host", req.headers.get("host") || "")
  headers.set("X-Console-Proxy", "1")

  const method = req.method.toUpperCase()
  const hasBody = method !== "GET" && method !== "HEAD"

  let body: ArrayBuffer | undefined
  if (hasBody) {
    body = await req.arrayBuffer()
  }

  let upstream: Response
  try {
    upstream = await fetch(upstreamUrl.toString(), {
      method,
      headers,
      body: hasBody ? body : undefined,
      cache: "no-store",
      redirect: "manual",
    })
  } catch {
    return jsonError(502, "Upstream API unavailable")
  }

  if (upstream.status === 401) {
    const res = NextResponse.json(
      { success: false, error: "Session expired" },
      { status: 401 }
    )
    clearSessionCookies(res)
    res.headers.set("Cache-Control", "no-store")
    return res
  }

  const outHeaders = new Headers()
  const contentType = upstream.headers.get("content-type")
  if (contentType) outHeaders.set("content-type", contentType)
  const cacheControl = upstream.headers.get("cache-control")
  outHeaders.set("Cache-Control", cacheControl || "no-store")

  const buf = await upstream.arrayBuffer()
  return new NextResponse(buf, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: outHeaders,
  })
}

type Ctx = { params: Promise<{ path: string[] }> }

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  return proxy(req, path)
}
export async function POST(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  return proxy(req, path)
}
export async function PUT(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  return proxy(req, path)
}
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  return proxy(req, path)
}
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params
  return proxy(req, path)
}
