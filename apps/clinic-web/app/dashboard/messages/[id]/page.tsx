'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Cookies from 'js-cookie'
import { useParams, useRouter } from 'next/navigation'
import { Send, FileText, ChevronLeft } from '@/components/icons'
import { getApiUrl } from '@/lib/api'
import { useLanguage } from '@/contexts/language-context'
import Link from 'next/link'

type Message = {
  _id: string
  conversationId: string
  senderRole: 'patient' | 'doctor'
  text: string
  attachments?: string[]
  createdAt: string
}

type Conversation = {
  _id: string
  patientId: string
  patientName?: string | null
  patientAvatar?: string | null
}

export default function ChatThreadPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const id = params?.id
  const { language } = useLanguage()
  const token = useMemo(() => Cookies.get('clinic_auth_token') || null, [])
  const apiUrl = getApiUrl()

  const [conv, setConv] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    if (!token || !id) return
    try {
      const res = await fetch(`${apiUrl}/v1/chat/doctor/conversations/${id}/messages`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (res.ok && json?.success) {
        setConv(json.data.conversation)
        setMessages(json.data.messages ?? [])
      }
    } catch {
      // noop
    }
  }, [apiUrl, token, id])

  useEffect(() => {
    load()
    const i = setInterval(load, 5000)
    return () => clearInterval(i)
  }, [load])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const send = async () => {
    if (!token || !id || !text.trim()) return
    setSending(true)
    try {
      const res = await fetch(`${apiUrl}/v1/chat/doctor/conversations/${id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text: text.trim() }),
      })
      const json = await res.json()
      if (res.ok && json?.success) {
        setMessages((m) => [...m, json.data])
        setText('')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-0px)] flex-col bg-slate-50">
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 shadow-sm">
        <button type="button" onClick={() => router.back()} className="rounded-md p-1.5 hover:bg-slate-100">
          <ChevronLeft className="h-4 w-4 text-slate-700" />
        </button>
        <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-blue-100 font-semibold text-blue-700">
          {conv?.patientAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={conv.patientAvatar} alt="" className="w-full h-full object-cover" />
          ) : (
            (conv?.patientName ?? '?').charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900">{conv?.patientName ?? 'Patient'}</p>
          <p className="text-xs text-muted-foreground">{language === 'uz' ? 'Bemor' : 'Пациент'}</p>
        </div>
        {conv?.patientId ? (
          <Link
            href={`/dashboard/my-clients`}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            <FileText className="h-3.5 w-3.5" />
            {language === 'uz' ? 'Tarix' : 'История'}
          </Link>
        ) : null}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {messages.map((m) => {
          const mine = m.senderRole === 'doctor'
          return (
            <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[70%] rounded-xl px-3 py-1.5 shadow-sm ${
                  mine
                    ? 'rounded-br-md bg-blue-600 text-white'
                    : 'rounded-bl-md border border-slate-200 bg-white text-slate-900'
                }`}
              >
                <p className="text-sm leading-snug whitespace-pre-wrap break-words">{m.text}</p>
                <p className={`text-[10px] mt-1 text-right ${mine ? 'text-white/70' : 'text-gray-400'}`}>
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      <div className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={language === 'uz' ? 'Xabar yozing...' : 'Написать сообщение...'}
          className="h-9 flex-1 rounded-full border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
          disabled={sending}
        />
        <button
          type="button"
          onClick={send}
          disabled={!text.trim() || sending}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
