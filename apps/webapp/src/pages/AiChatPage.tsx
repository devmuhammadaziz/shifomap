import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  Flash,
  Hospital,
  Magicpen,
  Send2,
  Warning2,
} from 'iconsax-react'
import { askAiDoctor, createAiConversation, getApiErrorMessage } from '@/lib/api'
import { AI_SUGGESTIONS_RU, AI_SUGGESTIONS_UZ } from '@/lib/ai-reply'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

type Msg = { id: string; role: 'user' | 'assistant'; text: string }

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-[color:var(--ink-3)]"
          style={{ animationDelay: `${i * 140}ms` }}
        />
      ))}
    </div>
  )
}

export function AiChatPage() {
  const lang = (useAuthStore((s) => s.language) || 'uz') === 'ru' ? 'ru' : 'uz'
  const isUz = lang === 'uz'
  const navigate = useNavigate()
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const [conversationId, setConversationId] = useState<string | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)

  const suggestions = isUz ? AI_SUGGESTIONS_UZ : AI_SUGGESTIONS_RU
  const empty = msgs.length === 0 && !busy

  useEffect(() => {
    if (empty) return
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [msgs, busy, empty])

  const ensureConversation = async (title: string) => {
    if (conversationId) return conversationId
    try {
      const conv = await createAiConversation(title.slice(0, 48) || 'AI Doktor')
      setConversationId(conv._id)
      return conv._id
    } catch {
      return null
    }
  }

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || busy) return
    setInput('')
    setMsgs((m) => [...m, { id: uid(), role: 'user', text }])
    setBusy(true)

    try {
      const convId = await ensureConversation(text)
      if (!convId) throw new Error(isUz ? 'Suhbat ochilmadi' : 'Не удалось начать чат')

      const { reply } = await askAiDoctor(convId, text, lang)
      if (!reply.trim()) throw new Error(isUz ? 'Boʻsh javob' : 'Пустой ответ')

      setMsgs((m) => [...m, { id: uid(), role: 'assistant', text: reply }])
    } catch (err) {
      const detail = getApiErrorMessage(err)
      setMsgs((m) => [
        ...m,
        {
          id: uid(),
          role: 'assistant',
          text: isUz
            ? `AI javob bermadi. ${detail || 'Keyinroq urinib koʻring.'}`
            : `ИИ не ответил. ${detail || 'Попробуйте позже.'}`,
        },
      ])
    } finally {
      setBusy(false)
      inputRef.current?.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-[color:var(--canvas)]"
      style={{
        paddingTop: 'max(8px, env(safe-area-inset-top))',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Compact header */}
      <header className="mx-auto flex w-full max-w-lg shrink-0 items-center gap-2.5 px-4 pb-2.5">
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
        >
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)]">
            <Magicpen size={18} color="#fff" variant="Bulk" />
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-[color:var(--canvas)] bg-[#10B981]" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[17px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              AI Doktor
            </h1>
            <p className="text-[11px] font-medium text-[color:var(--ink-3)]">
              {busy ? (isUz ? 'Yozmoqda…' : 'Печатает…') : isUz ? 'Onlayn' : 'Онлайн'}
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label="Klinikalar"
          onClick={() => navigate('/clinics')}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] transition active:scale-94 sy-ring"
        >
          <Hospital size={17} color="var(--ink)" variant="Linear" />
        </button>
      </header>

      {/* Body: no scroll when empty */}
      <div
        className={cn(
          'mx-auto flex w-full max-w-lg min-h-0 flex-1 flex-col px-4',
          empty ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain'
        )}
      >
        {empty ? (
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-4 py-2">
            <div className="rounded-[28px] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[color:var(--blue)]">
                  <Flash size={22} color="#fff" variant="Bulk" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--ink-3)]">
                    ShifoYoʻl
                  </p>
                  <h2 className="text-[20px] font-semibold leading-tight tracking-[-0.03em] text-[color:var(--ink)]">
                    {isUz ? 'Nima bezovta qilyapti?' : 'Что беспокоит?'}
                  </h2>
                </div>
              </div>
              <p className="mt-3 text-[13px] font-medium leading-snug text-[color:var(--ink-2)]">
                {isUz
                  ? 'Belgilaringizni yozing — qisqa maslahat beraman.'
                  : 'Опишите симптомы — кратко подскажу.'}
              </p>
              <div className="mt-3 flex items-center gap-2 rounded-[14px] bg-[color:var(--canvas)] px-3 py-2">
                <Warning2 size={14} color="var(--amber)" variant="Bold" className="shrink-0" />
                <p className="text-[11px] font-medium text-[color:var(--ink-3)]">
                  {isUz ? 'Tashxis emas · ogʻir holatda shifokor' : 'Не диагноз · при тяжёлом — к врачу'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={busy}
                  onClick={() => void send(s.prompt)}
                  className="h-10 rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-3.5 text-[13px] font-semibold text-[color:var(--ink)] transition active:scale-95 active:border-[color:var(--blue)] sy-ring disabled:opacity-50"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3 py-2 pb-3">
            {msgs.map((m) => {
              const mine = m.role === 'user'
              return (
                <div key={m.id} className={cn('flex gap-2', mine ? 'justify-end' : 'justify-start')}>
                  {!mine ? (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)]">
                      <Magicpen size={12} color="#fff" variant="Bulk" />
                    </div>
                  ) : null}
                  <div
                    className={cn(
                      'max-w-[82%] whitespace-pre-wrap px-3.5 py-2.5 text-[14px] font-medium leading-relaxed',
                      mine
                        ? 'rounded-[18px] rounded-br-md bg-[color:var(--blue)] text-white'
                        : 'rounded-[18px] rounded-bl-md border border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink)]'
                    )}
                  >
                    {m.text}
                  </div>
                </div>
              )
            })}

            {busy ? (
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[color:var(--blue)]">
                  <Magicpen size={12} color="#fff" variant="Bulk" />
                </div>
                <div className="rounded-[18px] rounded-bl-md border border-[color:var(--line)] bg-[color:var(--card)] px-4 py-2.5">
                  <TypingDots />
                </div>
              </div>
            ) : null}

            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer — always visible, no extra scroll */}
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void send()
        }}
        className="mx-auto w-full max-w-lg shrink-0 border-t border-[color:var(--line)] bg-[color:var(--canvas)] px-3 pt-2.5 pb-2"
      >
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1 rounded-[20px] border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] focus-within:border-[color:var(--blue)]">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              rows={1}
              placeholder={isUz ? 'Yozing…' : 'Напишите…'}
              className="max-h-24 min-h-[44px] w-full resize-none bg-transparent px-3.5 py-2.5 text-[15px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)]"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={isUz ? 'Yuborish' : 'Отправить'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] text-white shadow-[0_3px_0_var(--blue-deep)] transition active:translate-y-[2px] active:shadow-none disabled:opacity-40 sy-ring"
          >
            <Send2 size={18} color="#fff" variant="Linear" />
          </button>
        </div>
      </form>
    </div>
  )
}
