import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { SESSION_COOKIE, TOKEN_COOKIE_LEGACY } from "@/lib/security/constants"
import { isJwtExpired, isLikelyJwt } from "@/lib/security/jwt"

export default async function HomePage() {
  const cookieStore = await cookies()
  const token =
    cookieStore.get(SESSION_COOKIE)?.value || cookieStore.get(TOKEN_COOKIE_LEGACY)?.value
  if (token && isLikelyJwt(token) && !isJwtExpired(token)) {
    redirect("/dashboard")
  }
  redirect("/auth/login")
}
