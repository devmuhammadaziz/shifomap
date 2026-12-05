import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  More,
  Notification,
  Calendar,
  Hospital,
  TickCircle,
  Trash,
  Clock,
  Magicpen,
  MessageText1,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import {
  clearAllNotifications,
  deleteNotification,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type PatientNotification,
  type PatientNotificationKind,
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

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x.getTime()
}

function groupLabel(iso: string, lang: 'uz' | 'ru'): string {
  const d = new Date(iso)
  const today = startOfDay(new Date())
  const that = startOfDay(d)
  const diffDays = Math.round((today - that) / 86400000)
  const datePart = d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
    day: 'numeric',
    month: 'long',
  })
  if (diffDays === 0) return lang === 'ru' ? `Сегодня, ${datePart}` : `Bugun, ${datePart}`
  if (diffDays === 1) return lang === 'ru' ? `Вчера, ${datePart}` : `Kecha, ${datePart}`
  return datePart
}

function formatTime(iso: string, lang: 'uz' | 'ru') {
  return new Date(iso).toLocaleTimeString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function kindMeta(kind: PatientNotificationKind) {
  switch (kind) {
    case 'booking':
      return { Icon: Calendar, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    case 'clinic':
      return { Icon: Hospital, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    case 'reminder':
      return { Icon: Clock, bg: 'bg-[#FFFBEB]', color: 'var(--amber)' }
    case 'ai':
      return { Icon: Magicpen, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    case 'chat':
      return { Icon: MessageText1, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    default:
      return { Icon: Notification, bg: 'bg-[color:var(--canvas)]', color: 'var(--ink)' }
  }
}

function resolveHref(n: PatientNotification): string | null {
  if (n.href) return n.href
  if (n.meta?.bookingId) return `/appointment/${n.meta.bookingId}`
  if (n.meta?.conversationId) return `/chat/${n.meta.conversationId}`
  if (n.kind === 'booking') return '/app/appointments'
  if (n.kind === 'ai') return '/ai-chat'
  if (n.kind === 'reminder') return '/pill-reminder'
  if (n.kind === 'clinic') return '/clinics'
  if (n.kind === 'chat') return '/app/home'
  return null
}

const SWIPE_OPEN = -72
const SWIPE_THRESHOLD = -48

function NotifCard({
  item,
  lang,
  onOpen,
  onDelete,
}: {
  item: PatientNotification
  lang: 'uz' | 'ru'
  onOpen: () => void
  onDelete: () => void
}) {
  const { Icon, bg, color } = kindMeta(item.kind)
  const startX = useRef(0)
  const originDx = useRef(0)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)

  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX
    originDx.current = dx
    setDragging(true)
  }
  const onTouchMove = (e: React.TouchEvent) => {
    if (!dragging) return
    const delta = e.touches[0].clientX - startX.current
    setDx(Math.max(SWIPE_OPEN, Math.min(0, originDx.current + delta)))
  }
  const onTouchEnd = () => {
    setDragging(false)
    setDx((v) => (v <= SWIPE_THRESHOLD ? SWIPE_OPEN : 0))
  }

  return (
    <div className="relative overflow-hidden rounded-[20px]">
      <button
        type="button"
        aria-label={lang === 'ru' ? 'Удалить' : 'Oʻchirish'}
        onClick={() => {
          haptic('medium')
          onDelete()
        }}
        className="absolute inset-y-0 right-0 z-0 flex w-[72px] items-center justify-center bg-[color:var(--canvas)]"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-white shadow-[var(--shadow-card)]">
          <Trash size={20} color="var(--err)" variant="Linear" />
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (dx < -12) {
            setDx(0)
            return
          }
          haptic()
          onOpen()
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
        className={cn(
          'relative z-10 flex w-full gap-3 rounded-[20px] border border-[color:var(--line)] bg-[color:var(--card)] p-3.5 text-left shadow-[var(--shadow-card)] sy-ring',
          !item.read && 'ring-1 ring-[color:var(--blue)]/20'
        )}
        style={{
          transform: `translateX(${dx}px)`,
          transition: dragging ? 'none' : 'transform 180ms ease',
        }}
      >
        <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full', bg)}>
          <Icon size={20} color={color} variant="Linear" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug text-[color:var(--ink)]">
            {!item.read ? (
              <span className="mr-1.5 inline-block h-1.5 w-1.5 translate-y-[-1px] rounded-full bg-[color:var(--blue)]" />
            ) : null}
            {item.title}
            <span className="font-medium text-[color:var(--ink-2)]">: {item.body}</span>
          </p>
          <p className="mt-2 text-right text-[12px] font-medium text-[color:var(--ink-3)]">
            {formatTime(item.createdAt, lang)}
          </p>
        </div>
      </button>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="flex gap-3 rounded-[20px] border border-[color:var(--line)] bg-[color:var(--card)] p-3.5"
        >
          <Skeleton className="h-11 w-11 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="ml-auto h-3 w-12" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function NotificationsPage() {
  const navigate = useNavigate()
  const lang = (useAuthStore((s) => s.language) || 'uz') === 'ru' ? 'ru' : 'uz'
  const [items, setItems] = useState<PatientNotification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const copy =
    lang === 'ru'
      ? {
          title: 'Уведомления',
          emptyTitle: 'Пока тихо',
          emptyCaption: 'Здесь появятся записи, напоминания и новости клиник.',
          markAll: 'Отметить все прочитанными',
          clearAll: 'Очистить всё',
          more: 'Ещё',
        }
      : {
          title: 'Bildirishnomalar',
          emptyTitle: 'Hozircha jim',
          emptyCaption: 'Bu yerda bronlar, eslatmalar va klinika yangiliklari chiqadi.',
          markAll: 'Barchasini o‘qilgan qilish',
          clearAll: 'Hammasini tozalash',
          more: 'Yana',
        }

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const data = await listMyNotifications(60)
      setItems(data.items)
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

  const groups = useMemo(() => {
    const sorted = [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    const map = new Map<string, PatientNotification[]>()
    for (const n of sorted) {
      const key = groupLabel(n.createdAt, lang)
      const list = map.get(key) || []
      list.push(n)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [items, lang])

  const onOpen = async (n: PatientNotification) => {
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, read: true } : x)))
      try {
        await markNotificationRead(n._id)
      } catch {
        /* keep optimistic */
      }
    }
    const href = resolveHref(n)
    if (href) navigate(href)
  }

  const onDelete = async (id: string) => {
    setItems((prev) => prev.filter((x) => x._id !== id))
    try {
      await deleteNotification(id)
    } catch {
      void load()
    }
  }

  const onMarkAll = async () => {
    if (busy) return
    setBusy(true)
    setItems((prev) => prev.map((n) => ({ ...n, read: true })))
    setMenuOpen(false)
    haptic()
    try {
      await markAllNotificationsRead()
    } catch {
      void load()
    } finally {
      setBusy(false)
    }
  }

  const onClearAll = async () => {
    if (busy) return
    setBusy(true)
    setItems([])
    setMenuOpen(false)
    haptic('medium')
    try {
      await clearAllNotifications()
    } catch {
      void load()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="mx-auto min-h-dvh w-full max-w-lg bg-[color:var(--canvas)]"
      style={{ paddingBottom: 'max(28px, env(safe-area-inset-bottom))' }}
    >
      <header
        className="sticky top-0 z-40 flex items-center gap-2 border-b border-[color:var(--line)] bg-[color:var(--card)]/90 px-4 pb-3 backdrop-blur-md"
        style={{ paddingTop: 'max(16px, calc(10px + env(safe-area-inset-top)))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-[18px] font-semibold tracking-tight text-[color:var(--ink)]">
          {copy.title}
        </h1>
        <div className="relative">
          <button
            type="button"
            aria-label={copy.more}
            onClick={() => {
              haptic()
              setMenuOpen((v) => !v)
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 sy-ring"
          >
            <More size={18} color="currentColor" variant="Linear" />
          </button>
          {menuOpen ? (
            <>
              <button
                type="button"
                className="fixed inset-0 z-40 cursor-default"
                aria-label="Yopish"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-[18px] border border-[color:var(--line)] bg-[color:var(--card)] py-1 shadow-[var(--shadow-float)]">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold text-[color:var(--ink)] hover:bg-[color:var(--canvas)]"
                  onClick={() => void onMarkAll()}
                >
                  <TickCircle size={18} color="var(--blue)" variant="Linear" />
                  {copy.markAll}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold text-[color:var(--err)] hover:bg-[color:var(--canvas)]"
                  onClick={() => void onClearAll()}
                >
                  <Trash size={18} color="var(--err)" variant="Linear" />
                  {copy.clearAll}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </header>

      <div className="px-4 pt-5">
        {loading ? (
          <ListSkeleton />
        ) : error ? (
          <ErrorState onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState title={copy.emptyTitle} caption={copy.emptyCaption} icon={Notification} />
        ) : (
          <div className="space-y-6">
            {groups.map(([label, list]) => (
              <section key={label}>
                <p className="mb-3 text-[13px] font-semibold text-[color:var(--ink-3)]">{label}</p>
                <div className="space-y-3">
                  {list.map((n) => (
                    <NotifCard
                      key={n._id}
                      item={n}
                      lang={lang}
                      onOpen={() => void onOpen(n)}
                      onDelete={() => void onDelete(n._id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
