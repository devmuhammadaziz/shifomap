"use client"

import { useState, Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthStore } from "@/store/auth-store"
import { ShieldTick, Eye, EyeSlash } from "iconsax-react"
import { safeInternalPath } from "@/lib/security/sanitize"

const loginSchema = z.object({
  username: z
    .string()
    .min(1, "Username is required")
    .max(64)
    .regex(/^[a-zA-Z0-9._@-]+$/, "Invalid username characters"),
  password: z.string().min(1, "Password is required").max(256),
})

type LoginFormValues = z.infer<typeof loginSchema>

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const login = useAuthStore((s) => s.login)
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const reason = searchParams.get("reason")
  const from = safeInternalPath(searchParams.get("from"))

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- zod resolver typing
    resolver: zodResolver(loginSchema as any),
    defaultValues: { username: "", password: "" },
  })

  const onSubmit = async (data: LoginFormValues) => {
    setError("")
    setIsLoading(true)
    try {
      const result = await login(data.username, data.password)
      if (result.ok) {
        router.replace(from)
        router.refresh()
      } else {
        setError(result.error || "Invalid username or password.")
      }
    } catch {
      setError("Something went wrong. Try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-[36px] border border-[color:var(--line)] bg-white shadow-editorial">
          <div className="border-b border-[color:var(--line)] px-8 pb-6 pt-8">
            <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--blue)]">
              <ShieldTick size={24} color="#fff" variant="Bold" />
            </div>
            <p className="text-overline mb-2">ShifoYoʻl</p>
            <h1 className="text-h1 text-[color:var(--ink)]">Developer Console</h1>
            <p className="mt-2 font-body text-[15px] font-medium text-[color:var(--ink-2)]">
              Secure sign-in — platform admin only
            </p>
          </div>

          <div className="px-8 py-6">
            {reason === "idle" ? (
              <div className="mb-4 rounded-2xl border border-[color:color-mix(in_srgb,var(--warn)_30%,white)] bg-[#FFFBEB] px-4 py-3 text-[13px] font-semibold text-[color:var(--warn)]">
                Session locked after inactivity. Sign in again.
              </div>
            ) : null}
            {error ? (
              <div className="mb-4 rounded-2xl border border-[color:color-mix(in_srgb,var(--err)_30%,white)] bg-[#FEF2F2] px-4 py-3 text-[13px] font-semibold text-[color:var(--err)]">
                {error}
              </div>
            ) : null}
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="space-y-4"
              autoComplete="off"
              noValidate
            >
              <div className="space-y-2">
                <Label htmlFor="username" className="text-[13px] font-semibold text-[color:var(--ink-2)]">
                  Username
                </Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="admin"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={64}
                  {...register("username")}
                  className={errors.username ? "border-[color:var(--err)]" : ""}
                />
                {errors.username ? (
                  <p className="text-[13px] font-medium text-[color:var(--err)]">{errors.username.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-[13px] font-semibold text-[color:var(--ink-2)]">
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    maxLength={256}
                    {...register("password")}
                    className={errors.password ? "border-[color:var(--err)] pr-12" : "pr-12"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full text-[color:var(--ink-3)] hover:text-[color:var(--ink)]"
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeSlash size={18} color="currentColor" variant="Linear" />
                    ) : (
                      <Eye size={18} color="currentColor" variant="Linear" />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <p className="text-[13px] font-medium text-[color:var(--err)]">{errors.password.message}</p>
                ) : null}
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
                {isLoading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </div>
        </div>
        <p className="mt-5 text-center text-[12px] font-medium text-[color:var(--ink-3)]">
          HttpOnly session · CSRF · idle lock · hardened headers
        </p>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <p className="text-[15px] font-medium text-[color:var(--ink-2)]">Yuklanmoqda…</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  )
}
