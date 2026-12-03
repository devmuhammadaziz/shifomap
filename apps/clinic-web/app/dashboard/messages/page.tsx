'use client'

import { useEffect, useState } from 'react'
import Cookies from 'js-cookie'
import Link from 'next/link'
import { getApiUrl } from '@/lib/api'
import { useLanguage } from '@/contexts/language-context'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Card, CardContent } from '@/components/ui/card'
import { MessageSquare } from '@/components/icons'
import { cn } from '@/lib/utils'

type Conversation = {
  _id: string
  patientName?: string | null
  patientAvatar?: string | null
  lastMessage?: string | null
  lastMessageAt?: string | null
  unread: number
}

export default function MessagesListPage() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const [items, setItems] = useState<Conversation[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = Cookies.get('clinic_auth_token')
    if (!token) return
    const load = async () => {
      try {
        const res = await fetch(`${getApiUrl()}/v1/chat/doctor/conversations`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()
        setItems(res.ok && json?.success ? json.data ?? [] : [])
      } catch {
        setItems([])
      } finally {
        setLoading(false)
      }
    }
    load()
    const id = setInterval(load, 10000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={uz ? 'Xabarlar' : 'Сообщения'}
        subtitle={uz ? 'Bemorlar bilan yozishma' : 'Переписка с пациентами'}
      />

      <Reveal variant="soft">
        {loading ? (
          <div className="space-y-2">
            <div className="sy-skeleton h-16 rounded-xl" />
            <div className="sy-skeleton h-16 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center px-4 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                <MessageSquare className="h-6 w-6 text-blue-700" size={24} variant="Linear" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {uz ? 'Hozircha yozishma yo‘q' : 'Пока нет сообщений'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {items.map((c) => (
              <Link
                key={c._id}
                href={`/dashboard/messages/${c._id}`}
                className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                  {c.patientAvatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.patientAvatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (c.patientName ?? '?').charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {c.patientName ?? (uz ? 'Bemor' : 'Пациент')}
                    </p>
                    {c.lastMessageAt ? (
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {new Date(c.lastMessageAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2">
                    <p
                      className={cn(
                        'min-w-0 flex-1 truncate text-xs',
                        c.unread > 0 ? 'font-medium text-slate-800' : 'text-slate-500'
                      )}
                    >
                      {c.lastMessage ?? (uz ? 'Yangi yozishma' : 'Новый чат')}
                    </p>
                    {c.unread > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1.5 text-[11px] font-bold text-white">
                        {c.unread}
                      </span>
                    ) : null}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  )
}
