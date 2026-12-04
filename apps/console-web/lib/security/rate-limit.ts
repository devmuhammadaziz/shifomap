import { LOGIN_RATE_LIMIT } from "./constants"

type Bucket = { count: number; resetAt: number }

const buckets = new Map<string, Bucket>()

function prune(now: number) {
  if (buckets.size < 500) return
  for (const [key, b] of buckets) {
    if (b.resetAt <= now) buckets.delete(key)
  }
}

/**
 * Simple in-memory rate limiter (single Node instance).
 * Good enough for console-web; use Redis/edge KV in multi-instance prod if needed.
 */
export function consumeRateLimit(
  key: string,
  max = LOGIN_RATE_LIMIT.maxAttempts,
  windowMs = LOGIN_RATE_LIMIT.windowMs
): { ok: boolean; retryAfterSec: number } {
  const now = Date.now()
  prune(now)
  const existing = buckets.get(key)
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    return { ok: true, retryAfterSec: 0 }
  }
  if (existing.count >= max) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    }
  }
  existing.count += 1
  return { ok: true, retryAfterSec: 0 }
}

export function resetRateLimit(key: string) {
  buckets.delete(key)
}

export function clientIpFromRequest(req: Request): string {
  const xf = req.headers.get("x-forwarded-for")
  if (xf) {
    const first = xf.split(",")[0]?.trim()
    if (first) return first.slice(0, 64)
  }
  const real = req.headers.get("x-real-ip")
  if (real) return real.trim().slice(0, 64)
  return "unknown"
}
