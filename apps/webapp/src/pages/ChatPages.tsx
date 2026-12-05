import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft2, ArrowRight2, MessageText1, Send2 } from 'iconsax-react'
import { Avatar, EmptyState, ErrorState } from '@/components/ui'
import {
  getApiErrorMessage,
  listConversationMessages,
  listPatientConversations,
  openConversationWithDoctor,
  sendChatMessage,
  type ChatConversation,
  type ChatMessage,
} from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

function haptic(style: 'light' | 'medium' = 'light') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style)
  } catch {
    /* ignore */
  }
}

function formatTime(iso: string | null | undefined, lang: string) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return ''
  }
}

function formatListTime(iso: string | null | undefined, lang: string) {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    const now = new Date()
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    if (sameDay) return formatTime(iso, lang)
    return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
      day: '2-digit',
      month: 'short',
    })
  } catch {
    return ''
  }
}

export function ChatListPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [items, setItems] = useState<ChatConversation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState('')

  const doctorIdParam = params.get('doctorId') || ''
  const clinicIdParam = params.get('clinicId') || ''

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            title: 'Чаты с врачами',
            emptyTitle: 'Пока нет чатов',
            emptyCaption: 'Откройте страницу врача и нажмите «Chat», чтобы начать переписку.',
            fail: 'Не удалось загрузить чаты.',
            findDoctors: 'Найти врачей',
            newChat: 'Новый чат',
            opening: 'Открываем чат…',
            openFail: 'Не удалось открыть чат.',
            retry: 'Повторить',
          }
        : {
            title: 'Shifokorlar bilan chat',
            emptyTitle: 'Hozircha yozishmalar yoʻq',
            emptyCaption: 'Shifokor sahifasidan «Chat» tugmasini bosing — suhbat shu yerda ochiladi.',
            fail: 'Chatlarni yuklab boʻlmadi.',
            findDoctors: 'Shifokorlarni topish',
            newChat: 'Yangi yozishma',
            opening: 'Chat ochilmoqda…',
            openFail: 'Chat ochilmadi.',
            retry: 'Qayta urinish',
          },
    [lang]
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setItems(await listPatientConversations())
    } catch {
      setItems([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Deep-link from doctor page: /chat?doctorId=&clinicId=
  // Never depend on `opening` — that aborted the request and left the UI stuck.
  useEffect(() => {
    if (!doctorIdParam || !clinicIdParam) return

    let alive = true
    setOpening(true)
    setOpenError('')

    openConversationWithDoctor(clinicIdParam, doctorIdParam)
      .then((conv) => {
        if (!alive) return
        const id = String(conv?._id || '')
        if (!id) {
          setOpening(false)
          setOpenError(copy.openFail)
          return
        }
        navigate(`/chat/${id}`, { replace: true })
      })
      .catch((err) => {
        if (!alive) return
        setOpening(false)
        setOpenError(getApiErrorMessage(err) || copy.openFail)
        void load()
      })

    return () => {
      alive = false
    }
  }, [doctorIdParam, clinicIdParam, navigate, load, copy.openFail])

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-[color:var(--canvas)]"
      style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
    >
      <header
        className="flex items-center gap-3 px-5 pb-2"
        style={{ paddingTop: 'max(28px, calc(16px + env(safe-area-inset-top)))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            // Never navigate(-1) here — history often is /chat/:id and loops back into the thread.
            navigate('/app/home', { replace: true })
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-h1 text-[color:var(--ink)]">{copy.title}</h1>
      </header>

      <div className="flex flex-1 flex-col px-5 pt-2">
        {opening ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16">
            <div className="h-10 w-10 animate-pulse rounded-full bg-[color:var(--blue)]/20" />
            <p className="text-center text-[14px] font-medium text-[color:var(--ink-2)]">
              {copy.opening}
            </p>
          </div>
        ) : openError ? (
          <ErrorState
            title={openError}
            onRetry={() => {
              setOpenError('')
              if (doctorIdParam && clinicIdParam) {
                setOpening(true)
                openConversationWithDoctor(clinicIdParam, doctorIdParam)
                  .then((conv) => {
                    const id = String(conv?._id || '')
                    if (!id) {
                      setOpening(false)
                      setOpenError(copy.openFail)
                      return
                    }
                    navigate(`/chat/${id}`, { replace: true })
                  })
                  .catch((err) => {
                    setOpening(false)
                    setOpenError(getApiErrorMessage(err) || copy.openFail)
                  })
              } else {
                void load()
              }
            }}
          />
        ) : loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[76px] animate-pulse rounded-[24px] border border-[color:var(--line)] bg-[color:var(--card)]"
              />
            ))}
          </div>
        ) : error ? (
          <ErrorState title={copy.fail} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={copy.emptyTitle}
            caption={copy.emptyCaption}
            actionLabel={copy.findDoctors}
            onAction={() => {
              haptic()
              navigate('/doctor-search')
            }}
            icon={MessageText1}
          />
        ) : (
          <ul className="overflow-hidden rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
            {items.map((c, idx) => (
              <li key={c._id} className={cn(idx > 0 && 'border-t border-[color:var(--line)]')}>
                <button
                  type="button"
                  onClick={() => {
                    haptic()
                    navigate(`/chat/${c._id}`)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[color:var(--canvas)] sy-ring"
                >
                  <Avatar name={c.doctorName || 'D'} src={c.doctorAvatar} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                        {c.doctorName || 'Doctor'}
                      </p>
                      <span className="shrink-0 text-[11px] font-medium text-[color:var(--ink-3)]">
                        {formatListTime(c.lastMessageAt, lang)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <p
                        className={cn(
                          'min-w-0 flex-1 truncate text-[13px] font-medium',
                          c.unread > 0 ? 'text-[color:var(--ink)]' : 'text-[color:var(--ink-2)]'
                        )}
                      >
                        {c.lastMessage || copy.newChat}
                      </p>
                      {c.unread > 0 ? (
                        <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] px-1.5 text-[11px] font-bold text-white">
                          {c.unread > 99 ? '99+' : c.unread}
                        </span>
                      ) : (
                        <ArrowRight2 size={16} color="var(--ink-3)" variant="Linear" className="shrink-0" />
                      )}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export function ChatThreadPage() {
  const { id = '' } = useParams()
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [conv, setConv] = useState<ChatConversation | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            online: 'Онлайн чат',
            placeholder: 'Напишите сообщение…',
            empty: 'Напишите первое сообщение',
            fail: 'Не удалось загрузить сообщения.',
            sendFail: 'Не удалось отправить',
          }
        : {
            online: 'Onlayn chat',
            placeholder: 'Xabar yozing…',
            empty: 'Birinchi xabarni yozing',
            fail: 'Xabarlarni yuklab boʻlmadi.',
            sendFail: 'Yuborib boʻlmadi',
          },
    [lang]
  )

  const load = useCallback(
    async (silent = false) => {
      if (!id) return
      if (!silent) {
        setLoading(true)
        setError(false)
      }
      try {
        const res = await listConversationMessages(id)
        setConv(res.conversation)
        setMessages(res.messages)
      } catch {
        if (!silent) {
          setError(true)
          setMessages([])
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [id]
  )

  useEffect(() => {
    void load(false)
    const timer = window.setInterval(() => void load(true), 5000)
    return () => window.clearInterval(timer)
  }, [load])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  const send = async () => {
    const body = text.trim()
    if (!id || !body || sending) return
    setSending(true)
    setText('')
    try {
      const msg = await sendChatMessage(id, body)
      setMessages((prev) => [...prev, msg])
      haptic('medium')
    } catch {
      setText(body)
    } finally {
      setSending(false)
    }
  }

  return (
    <div
      className="mx-auto flex h-dvh w-full max-w-lg flex-col overflow-hidden bg-[color:var(--canvas)]"
    >
      <header
        className="flex shrink-0 items-center gap-3 border-b border-[color:var(--line)] bg-[color:var(--card)] px-4 pb-3"
        style={{ paddingTop: 'max(28px, calc(16px + env(safe-area-inset-top)))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            // Replace so the open thread is not left in history (avoids list → back → same chat loop).
            navigate('/chat', { replace: true })
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <Avatar name={conv?.doctorName || 'D'} src={conv?.doctorAvatar} size={40} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[16px] font-semibold text-[color:var(--ink)]">
            {conv?.doctorName || 'Doctor'}
          </h1>
          <p className="text-[12px] font-medium text-[color:var(--ink-3)]">{copy.online}</p>
        </div>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={cn(
                  'h-12 max-w-[70%] animate-pulse rounded-[20px] bg-[color:var(--surface-muted)]',
                  i % 2 === 0 ? 'ml-auto' : 'mr-auto'
                )}
              />
            ))}
          </div>
        ) : error ? (
          <ErrorState title={copy.fail} onRetry={() => void load(false)} />
        ) : messages.length === 0 ? (
          <p className="py-16 text-center text-[14px] font-medium text-[color:var(--ink-3)]">
            {copy.empty}
          </p>
        ) : (
          <div className="space-y-2">
            {messages.map((m) => {
              const mine = m.senderRole === 'patient'
              return (
                <div
                  key={m._id}
                  className={cn('flex', mine ? 'justify-end' : 'justify-start')}
                >
                  <div
                    className={cn(
                      'max-w-[78%] rounded-[20px] px-3.5 py-2.5',
                      mine
                        ? 'rounded-br-md bg-[color:var(--blue)] text-white'
                        : 'rounded-bl-md border border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink)] shadow-[var(--shadow-card)]'
                    )}
                  >
                    <p className="whitespace-pre-wrap break-words text-[15px] font-medium leading-snug">
                      {m.text}
                    </p>
                    <p
                      className={cn(
                        'mt-1 text-right text-[10px] font-medium',
                        mine ? 'text-white/70' : 'text-[color:var(--ink-3)]'
                      )}
                    >
                      {formatTime(m.createdAt, lang)}
                    </p>
                  </div>
                </div>
              )
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      <div
        className="shrink-0 border-t border-[color:var(--line)] bg-[color:var(--card)] px-3 pt-3"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">{copy.placeholder}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              placeholder={copy.placeholder}
              rows={1}
              className="max-h-28 min-h-11 w-full min-w-0 resize-none rounded-full border border-[color:var(--line)] bg-[color:var(--canvas)] px-4 py-2.5 text-[16px] font-medium text-[#0b0f1a] caret-[#1d4ed8] placeholder:text-[#98a2b3] sy-ring"
            />
          </label>
          <button
            type="button"
            aria-label="Send"
            disabled={!text.trim() || sending}
            onClick={() => void send()}
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-94 sy-ring',
              text.trim()
                ? 'bg-[color:var(--blue)] text-white'
                : 'bg-[color:var(--surface-muted)] text-[color:var(--ink-3)]'
            )}
          >
            <Send2 size={18} color="currentColor" variant="Bold" />
          </button>
        </div>
      </div>
    </div>
  )
}
