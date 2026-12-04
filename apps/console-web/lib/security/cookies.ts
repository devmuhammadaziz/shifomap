import { cookies } from "next/headers"
import type { NextResponse } from "next/server"
import {
  CSRF_COOKIE,
  PROFILE_COOKIE,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  TOKEN_COOKIE_LEGACY,
  TOKEN_EXP_COOKIE_LEGACY,
  USER_COOKIE_LEGACY,
} from "./constants"

function isProd() {
  return process.env.NODE_ENV === "production"
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE_SEC) {
  return {
    httpOnly: true,
    secure: isProd(),
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  }
}

export function csrfCookieOptions(maxAge = SESSION_MAX_AGE_SEC) {
  return {
    httpOnly: false,
    secure: isProd(),
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  }
}

export function clearLegacyAuthCookies(res: NextResponse) {
  const clear = {
    httpOnly: false,
    secure: isProd(),
    sameSite: "strict" as const,
    path: "/",
    maxAge: 0,
  }
  res.cookies.set(TOKEN_COOKIE_LEGACY, "", clear)
  res.cookies.set(USER_COOKIE_LEGACY, "", clear)
  res.cookies.set(TOKEN_EXP_COOKIE_LEGACY, "", clear)
}

export function setSessionCookies(
  res: NextResponse,
  token: string,
  csrf: string,
  profileJson: string,
  maxAgeSec?: number
) {
  const maxAge = maxAgeSec && maxAgeSec > 0 ? maxAgeSec : SESSION_MAX_AGE_SEC
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(maxAge))
  res.cookies.set(PROFILE_COOKIE, profileJson, sessionCookieOptions(maxAge))
  res.cookies.set(CSRF_COOKIE, csrf, csrfCookieOptions(maxAge))
  clearLegacyAuthCookies(res)
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 })
  res.cookies.set(PROFILE_COOKIE, "", { ...sessionCookieOptions(0), maxAge: 0 })
  res.cookies.set(CSRF_COOKIE, "", { ...csrfCookieOptions(0), maxAge: 0 })
  clearLegacyAuthCookies(res)
}

export async function readSessionToken(): Promise<string | null> {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  return token && token.length > 0 ? token : null
}

export async function readCsrfCookie(): Promise<string | null> {
  const jar = await cookies()
  const v = jar.get(CSRF_COOKIE)?.value
  return v && v.length > 0 ? v : null
}

export function randomToken(bytes = 32): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("")
}
