import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Activity,
  Book1,
  DocumentText,
  Hospital,
  Send2,
  Warning2,
} from 'iconsax-react'
import { askAiDoctor, createAiConversation, getApiErrorMessage } from '@/lib/api'
import { AI_SUGGESTIONS_RU, AI_SUGGESTIONS_UZ } from '@/lib/ai-reply'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

type Msg = { id: string; role: 'user' | 'assistant'; text: string }

/** Same four entry points as the mobile app's AI screen. */
const START_OPTIONS = [
  {
    icon: Activity,
    uz: ['Alomatlar bo‘yicha maslahat', 'Qaysi shifokorga borishni aytib beraman'],
    ru: ['Совет по симптомам', 'Подскажу, к какому врачу идти'],
    prompt: { uz: "Bosh og'rig'i va holsizlik bor, qaysi shifokorga borishim kerak?", ru: 'Болит голова и слабость, к какому врачу идти?' },
  },
  {
    icon: Book1,
    uz: ['Kasalliklar haqida ma’lumot', 'Sabablari va oldini olish'],
    ru: ['Информация о болезнях', 'Причины и профилактика'],
    prompt: { uz: 'Gripp nima va qanday oldini olish mumkin?', ru: 'Что такое грипп и как его предотвратить?' },
  },
  {
    icon: DocumentText,
    uz: ['Tahlil natijasini tushuntirish', 'Laboratoriya javobini tushuning'],
    ru: ['Расшифровка анализов', 'Поймите результат лаборатории'],
    path: '/ai-analyze',
  },
  {
    icon: Hospital,
    uz: ['Klinika yoki shifokor tanlash', 'Mutaxassisni topishga yordam'],
    ru: ['Выбор клиники или врача', 'Поможем найти специалиста'],
    prompt: { uz: 'Terapevt shifokor kerak, qayerga murojaat qilay?', ru: 'Нужен терапевт, к кому обратиться?' },
  },
] as const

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

  const [params, setParams] = useSearchParams()
  const startedFromQuery = useRef(false)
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


  // Opened with ?q= (e.g. from First aid → "AI bilan davom ettirish"): send it once.
  useEffect(() => {
    const q = params.get('q')?.trim()
    if (!q || startedFromQuery.current) return
    startedFromQuery.current = true
    setParams({}, { replace: true })
    void send(q.slice(0, 500))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--line)] bg-white">
            <img src="/images/logo.png" alt="ShifoYoʻl" className="h-7 w-7 object-contain" />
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
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto py-3">
            {/* Greeting with mascot — matches the mobile app */}
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-[24px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[color:var(--ink)]">
                  {isUz ? 'Salom! 👋 Qanday yordam berishim mumkin?' : 'Привет! 👋 Чем могу помочь?'}
                </h2>
                <p className="mt-2 text-[13.5px] font-medium leading-snug text-[color:var(--ink-2)]">
                  {isUz ? 'Alomatlaringizni yozing yoki savolingizni bering.' : 'Опишите симптомы или задайте вопрос.'}
                </p>
              </div>
              <img src="/images/ai-mascot.png" alt="" className="h-[118px] w-auto shrink-0 drop-shadow-[0_12px_18px_rgba(10,79,212,0.25)]" />
            </div>

            <div className="space-y-2.5">
              {START_OPTIONS.map((o) => {
                const Icon = o.icon
                const [title, sub] = isUz ? o.uz : o.ru
                return (
                  <button
                    key={title}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if ('path' in o) return navigate(o.path)
                      void send(isUz ? o.prompt.uz : o.prompt.ru)
                    }}
                    className="flex w-full items-center gap-3 rounded-[20px] border-[1.5px] border-[#bcd3f5] bg-[color:var(--card)] p-3.5 text-left transition active:scale-[0.98] active:border-[color:var(--blue)] sy-ring disabled:opacity-50"
                  >
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[color:var(--brand-50)]">
                      <Icon size={22} color="var(--blue)" variant="Linear" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-[color:var(--ink)]">{title}</span>
                      <span className="mt-0.5 block text-[12.5px] font-medium text-[color:var(--ink-2)]">{sub}</span>
                    </span>
                    <ArrowRight2 size={18} color="var(--blue)" variant="Linear" />
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-2 rounded-[14px] bg-[color:var(--card)] px-3 py-2">
              <Warning2 size={14} color="var(--amber)" variant="Bold" className="shrink-0" />
              <p className="text-[11px] font-medium text-[color:var(--ink-3)]">
                {isUz ? 'Tashxis va dori emas — qaysi shifokorga borishni aytadi' : 'Не диагноз и не лекарства — подскажет, к какому врачу'}
              </p>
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
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[color:var(--line)] bg-white">
                      <img src="/images/logo.png" alt="" className="h-5 w-5 object-contain" />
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
                <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[color:var(--line)] bg-white">
                  <img src="/images/logo.png" alt="" className="h-5 w-5 object-contain" />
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
