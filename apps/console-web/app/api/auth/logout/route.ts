import { NextResponse } from "next/server"
import { clearSessionCookies } from "@/lib/security/cookies"
import { assertSameOrigin, assertCsrf, jsonError } from "@/lib/security/request-guard"
import { CSRF_COOKIE } from "@/lib/security/constants"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

async function handleLogout(req: Request) {
  const origin = assertSameOrigin(req)
  if (!origin.ok) return jsonError(origin.status, origin.error)

  const csrfCookie = req.headers.get("cookie")
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${CSRF_COOKIE}=`))
    ?.slice(CSRF_COOKIE.length + 1)

  const csrf = assertCsrf(req, csrfCookie ? decodeURIComponent(csrfCookie) : null)
  // Allow logout even if CSRF missing (session may be half-cleared); still same-origin checked.
  void csrf

  const res = NextResponse.json({ success: true })
  clearSessionCookies(res)
  res.headers.set("Cache-Control", "no-store")
  return res
}

export async function POST(req: Request) {
  return handleLogout(req)
}

export async function DELETE(req: Request) {
  return handleLogout(req)
}
