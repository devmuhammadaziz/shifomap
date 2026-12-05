import { useCallback, useMemo, useRef, useState } from 'react'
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
} from 'iconsax-react'
import { EmptyState } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

const STORAGE_KEY = 'sy_wa_notifs'

type NotifKind = 'booking' | 'clinic' | 'reminder' | 'ai' | 'system'

type Notif = {
  id: string
  kind: NotifKind
  title: string
  body: string
  createdAt: string // ISO
  read: boolean
}

function haptic(style: 'light' | 'medium' = 'light') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style)
  } catch {
    /* ignore */
  }
}

function loadNotifs(): Notif[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Notif[]
      if (Array.isArray(parsed) && parsed.length) return parsed
    }
  } catch {
    /* ignore */
  }
  return seedNotifs()
}

function saveNotifs(items: Notif[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
}

function seedNotifs(): Notif[] {
  const now = new Date()
  const at = (daysAgo: number, hour: number, min: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - daysAgo)
    d.setHours(hour, min, 0, 0)
    return d.toISOString()
  }
  const items: Notif[] = [
    {
      id: 'n1',
      kind: 'booking',
      title: 'Bron tasdiqlandi',
      body: 'Dr. Sardor Aliyev — ertaga soat 10:00. Klinikaga 10 daqiqa oldin keling.',
      createdAt: at(0, 9, 12),
      read: false,
    },
    {
      id: 'n2',
      kind: 'reminder',
      title: 'Dori eslatmasi',
      body: 'Paratsetamol 500mg — kechki doza vaqti keldi.',
      createdAt: at(0, 8, 0),
      read: false,
    },
    {
      id: 'n3',
      kind: 'clinic',
      title: 'Klinika yangilashi',
      body: 'Akfa Medline: bugun navbat qisqaroq — onlayn bron ochiq.',
      createdAt: at(1, 18, 40),
      read: true,
    },
    {
      id: 'n4',
      kind: 'ai',
      title: 'AI Doktor',
      body: 'Suv ichish rejangiz yaxshi ketmoqda. Bugun yana 2 stakan qoldi.',
      createdAt: at(1, 11, 5),
      read: true,
    },
    {
      id: 'n5',
      kind: 'system',
      title: 'Xush kelibsiz',
      body: 'ShifoYoʻl hisobingiz tayyor. Klinikalar va shifokorlarni bir joyda toping.',
      createdAt: at(2, 14, 22),
      read: true,
    },
    {
      id: 'n6',
      kind: 'booking',
      title: 'Eslatma: tashrif',
      body: 'Medion Klinikasi — 2 kundan keyin stomatologiya qabuli.',
      createdAt: at(3, 10, 15),
      read: true,
    },
  ]
  saveNotifs(items)
  return items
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

function kindMeta(kind: NotifKind) {
  switch (kind) {
    case 'booking':
      return { Icon: Calendar, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    case 'clinic':
      return { Icon: Hospital, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    case 'reminder':
      return { Icon: Clock, bg: 'bg-[#FFFBEB]', color: 'var(--amber)' }
    case 'ai':
      return { Icon: Magicpen, bg: 'bg-[color:var(--brand-50)]', color: 'var(--blue)' }
    default:
      return { Icon: Notification, bg: 'bg-[color:var(--canvas)]', color: 'var(--ink)' }
  }
}

const SWIPE_OPEN = -72
const SWIPE_THRESHOLD = -48

function NotifCard({
  item,
  lang,
  onOpen,
  onDelete,
}: {
  item: Notif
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
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
            bg
          )}
        >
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

export function NotificationsPage() {
  const navigate = useNavigate()
  const lang = (useAuthStore((s) => s.language) || 'uz') === 'ru' ? 'ru' : 'uz'
  const [items, setItems] = useState<Notif[]>(() => loadNotifs())
  const [menuOpen, setMenuOpen] = useState(false)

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

  const persist = useCallback((next: Notif[]) => {
    setItems(next)
    saveNotifs(next)
  }, [])

  const groups = useMemo(() => {
    const sorted = [...items].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    const map = new Map<string, Notif[]>()
    for (const n of sorted) {
      const key = groupLabel(n.createdAt, lang)
      const list = map.get(key) || []
      list.push(n)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [items, lang])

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
                  onClick={() => {
                    persist(items.map((n) => ({ ...n, read: true })))
                    setMenuOpen(false)
                    haptic()
                  }}
                >
                  <TickCircle size={18} color="var(--blue)" variant="Linear" />
                  {copy.markAll}
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold text-[color:var(--err)] hover:bg-[color:var(--canvas)]"
                  onClick={() => {
                    persist([])
                    setMenuOpen(false)
                    haptic('medium')
                  }}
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
        {items.length === 0 ? (
          <EmptyState title={copy.emptyTitle} caption={copy.emptyCaption} icon={Notification} />
        ) : (
          <div className="space-y-6">
            {groups.map(([label, list]) => (
              <section key={label}>
                <p className="mb-3 text-[13px] font-semibold text-[color:var(--ink-3)]">{label}</p>
                <div className="space-y-3">
                  {list.map((n) => (
                    <NotifCard
                      key={n.id}
                      item={n}
                      lang={lang}
                      onOpen={() => {
                        persist(
                          items.map((x) => (x.id === n.id ? { ...x, read: true } : x))
                        )
                        if (n.kind === 'booking') navigate('/app/appointments')
                        else if (n.kind === 'ai') navigate('/ai-chat')
                        else if (n.kind === 'reminder') navigate('/pill-reminder')
                        else if (n.kind === 'clinic') navigate('/clinics')
                      }}
                      onDelete={() => persist(items.filter((x) => x.id !== n.id))}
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
