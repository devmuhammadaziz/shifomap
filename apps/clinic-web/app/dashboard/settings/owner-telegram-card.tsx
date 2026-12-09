'use client'

import { useCallback, useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import { MessageSquare, Loader2 } from '@/components/icons'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'

type TelegramState = { linked: boolean; username: string | null; lang: 'uz' | 'ru' }

function authHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

const TEXT = {
  uz: {
    title: 'Telegram eslatmalar',
    on: 'Ulangan',
    off: 'Ulanmagan',
    desc: "Obuna tugashiga 10 / 3 / 2 kun qolganda, shifokor bronni 12 soat tasdiqlamasa va yangi baho qoldirilsa, xabar shu botga keladi. Kechikkan bronni o'sha yerdan tasdiqlash yoki bekor qilish mumkin.",
    open: 'Telegramni ochish',
    unlink: 'Uzish',
    fail: "Telegramni ulab bo'lmadi",
  },
  ru: {
    title: 'Напоминания в Telegram',
    on: 'Подключено',
    off: 'Не подключено',
    desc: 'Бот напишет за 10 / 3 / 2 дня до конца подписки, когда врач не подтвердил запись 12 часов, и когда появится новая оценка. Такую запись можно подтвердить или отменить прямо в чате.',
    open: 'Открыть Telegram',
    unlink: 'Отключить',
    fail: 'Не удалось подключить Telegram',
  },
} as const

export function OwnerTelegramCard() {
  const { language } = useLanguage()
  const lang = language === 'ru' ? 'ru' : 'uz'
  const tx = TEXT[lang]
  const { toast } = useToast()
  const [state, setState] = useState<TelegramState>({ linked: false, username: null, lang: 'uz' })
  const [linkUrl, setLinkUrl] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/telegram`, { headers: authHeaders() })
    const json = await res.json().catch(() => null)
    if (res.ok && json?.success && json.data) setState(json.data)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!linkUrl || state.linked) return
    const timer = setInterval(() => void load(), 4000)
    return () => clearInterval(timer)
  }, [linkUrl, state.linked, load])

  useEffect(() => {
    if (!state.linked || state.lang === lang) return
    void fetch(`${getApiUrl()}/v1/clinics/my-clinic/telegram/lang`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ lang }),
    }).catch(() => {})
  }, [state.linked, state.lang, lang])

  const connect = async () => {
    setBusy(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/telegram/link`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ lang }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success || !json.data?.url) throw new Error(json?.error || tx.fail)
      setLinkUrl(json.data.url)
      window.open(json.data.url, '_blank', 'noopener,noreferrer')
    } catch (e) {
      toast((e as Error).message || tx.fail, 'error')
    } finally {
      setBusy(false)
    }
  }

  const disconnect = async () => {
    setBusy(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/telegram`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) throw new Error(json?.error || tx.fail)
      setLinkUrl('')
      setState((s) => ({ ...s, linked: false, username: null }))
    } catch (e) {
      toast((e as Error).message || tx.fail, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start">
        <div className={`rounded-xl p-3 ${state.linked ? 'bg-blue-50 text-blue-600' : 'bg-gray-100 text-gray-400'}`}>
          <MessageSquare className="h-6 w-6" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold text-gray-900">{tx.title}</h3>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                state.linked ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {state.linked ? tx.on : tx.off}
              {state.username ? ` · @${state.username}` : ''}
            </span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-gray-600">{tx.desc}</p>
          {linkUrl && !state.linked ? (
            <a href={linkUrl} target="_blank" rel="noreferrer" className="mt-2 block truncate text-sm font-medium text-blue-600 hover:underline">
              {linkUrl}
            </a>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {state.linked ? (
            <Button variant="outline" disabled={busy} onClick={() => void disconnect()}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {tx.unlink}
            </Button>
          ) : (
            <Button className="bg-blue-700 hover:bg-blue-800" disabled={busy} onClick={() => void connect()}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {tx.open}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
