'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { Health, Send, X } from '@/components/icons'

type LoginFormValues = {
  username: string
  password: string
  remember: boolean
}

const loginSchema = z.object({
  username: z.string().min(1, 'Username required'),
  password: z.string().min(1, 'Password required'),
  remember: z.boolean().default(false),
})

const TELEGRAM_USER = 'shifoyol_admin'

export default function SignInPage() {
  const { t, language, setLanguage } = useLanguage()
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const login = useAuthStore((state) => state.login)

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema) as any,
    defaultValues: {
      username: '',
      password: '',
      remember: false,
    },
  })

  const remember = watch('remember')
  const uz = language === 'uz'

  const onSubmit = async (data: LoginFormValues) => {
    setError('')
    setIsLoading(true)

    try {
      const success = await login(data.username, data.password)
      if (success) {
        window.location.assign('/dashboard')
        return
      }
      setError('invalid')
      setIsLoading(false)
    } catch {
      setError('generic')
      setIsLoading(false)
    }
  }

  const errorMessage =
    error === 'invalid' ? t.signIn.errorInvalid : error === 'generic' ? t.signIn.errorGeneric : ''

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="flex flex-1 flex-col justify-center bg-white px-6 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <div className="login-fade-up mb-8 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Health size={20} color="currentColor" variant="Bold" />
            </div>
            <span className="text-sm font-semibold text-slate-900">ShifoYo&apos;l</span>
          </div>

          <div className="space-y-6">
            <div className="login-fade-up login-fade-up-delay-1 space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{t.signIn.title}</h1>
              <p className="text-sm text-slate-500">{t.signIn.subtitle}</p>
            </div>

            {error ? (
              <div className="login-fade-up rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMessage}
              </div>
            ) : null}

            <div className="login-fade-up login-fade-up-delay-2 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-slate-700">
                  {uz ? 'Foydalanuvchi nomi' : 'Имя пользователя'}
                </Label>
                <Input
                  id="username"
                  type="text"
                  placeholder={uz ? 'Foydalanuvchi nomini kiriting' : 'Введите имя пользователя'}
                  {...register('username')}
                  className={`h-11 rounded-lg border-slate-200 transition focus:border-blue-700 focus:ring-blue-700 ${errors.username ? 'border-red-500' : ''}`}
                  disabled={isLoading}
                />
                {errors.username ? <p className="text-sm text-red-500">{errors.username.message}</p> : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-slate-700">
                    {t.signIn.password}
                  </Label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs font-medium text-blue-700 transition hover:text-blue-800"
                  >
                    {uz ? 'Parolni unutdingizmi?' : 'Забыли пароль?'}
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder={t.signIn.passwordPlaceholder}
                  {...register('password')}
                  className={`h-11 rounded-lg border-slate-200 transition focus:border-blue-700 focus:ring-blue-700 ${errors.password ? 'border-red-500' : ''}`}
                  disabled={isLoading}
                />
                {errors.password ? <p className="text-sm text-red-500">{errors.password.message}</p> : null}
              </div>

              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  checked={remember}
                  onCheckedChange={(checked: boolean) => setValue('remember', checked)}
                  disabled={isLoading}
                />
                <Label htmlFor="remember" className="cursor-pointer text-sm font-normal text-slate-600">
                  {t.signIn.rememberMe}
                </Label>
              </div>

              <Button
                type="button"
                onClick={handleSubmit(onSubmit)}
                className="h-11 w-full rounded-lg bg-blue-700 text-white transition hover:bg-blue-800 hover:shadow-md hover:shadow-blue-700/25 active:scale-[0.99]"
                disabled={isLoading}
              >
                {isLoading ? t.signIn.loggingIn : t.signIn.login}
              </Button>
            </div>

            <div className="login-fade-up login-fade-up-delay-3 flex items-center justify-between pt-2 text-sm text-slate-500">
              <span>{t.signIn.footerCopyright}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLanguage('uz')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    language === 'uz' ? 'bg-blue-50 font-medium text-blue-700' : 'hover:bg-slate-100'
                  }`}
                  disabled={isLoading}
                >
                  {t.signIn.langOzbek}
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage('ru')}
                  className={`rounded-md px-2.5 py-1 transition-colors ${
                    language === 'ru' ? 'bg-blue-50 font-medium text-blue-700' : 'hover:bg-slate-100'
                  }`}
                  disabled={isLoading}
                >
                  {t.signIn.langRussian}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative m-3 hidden flex-1 flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-blue-700 to-blue-800 p-12 text-white lg:flex">
        <div className="login-pulse-ring pointer-events-none absolute -left-16 top-10 h-56 w-56 rounded-full bg-white/10" />
        <div className="login-pulse-ring login-pulse-delay-2 pointer-events-none absolute -right-10 bottom-16 h-72 w-72 rounded-full bg-white/10" />
        <div className="login-pulse-ring login-pulse-delay-1 pointer-events-none absolute left-1/3 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-blue-400/20" />

        <div className="login-fade-up login-fade-up-delay-2 relative z-10 max-w-md space-y-6 text-center">
          <div className="login-float relative mx-auto flex h-20 w-20 items-center justify-center">
            <span className="absolute inset-0 rounded-2xl bg-white/20 login-logo-glow" />
            <span className="absolute -inset-3 rounded-3xl border border-white/25 login-pulse-ring" />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-sm">
              <Health size={34} color="currentColor" variant="Bold" />
            </div>
          </div>
          <div className="space-y-2">
            <h2 className="text-4xl font-semibold tracking-tight">{t.branding.healthMap}</h2>
            <p className="text-base text-blue-100">{t.branding.tagline}</p>
          </div>
          <p className="text-sm leading-relaxed text-blue-100/90">{t.branding.allInOneDesc}</p>
        </div>
      </div>

      {forgotOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            className="login-modal-panel w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
                <Send className="h-5 w-5" />
              </div>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-50 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {uz ? 'Parolni unutdingizmi?' : 'Забыли пароль?'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {uz
                ? "Parolni shu yerdan tiklab bo'lmaydi. Administratorga Telegram orqali yozing — u login va yangi parolni beradi."
                : 'Сбросить пароль здесь нельзя. Напишите администратору в Telegram — он выдаст логин и новый пароль.'}
            </p>
            <a
              href={`https://t.me/${TELEGRAM_USER}`}
              target="_blank"
              rel="noreferrer"
              className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition hover:border-blue-200 hover:bg-blue-50"
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Telegram</p>
                <p className="text-sm font-semibold text-slate-900">@{TELEGRAM_USER}</p>
              </div>
              <span className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-medium text-white">
                {uz ? 'Yozish' : 'Написать'}
              </span>
            </a>
            <Button
              type="button"
              variant="outline"
              className="mt-4 h-10 w-full rounded-lg border-slate-200"
              onClick={() => setForgotOpen(false)}
            >
              {uz ? 'Yopish' : 'Закрыть'}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
