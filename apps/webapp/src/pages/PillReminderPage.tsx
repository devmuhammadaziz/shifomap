import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  Add,
  Clock,
  TickCircle,
  Trash,
  Health,
  CloseCircle,
  Stickynote,
} from 'iconsax-react'
import {
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  Input,
  Sheet,
  useToast,
} from '@/components/ui'
import {
  addCustomReminder,
  deleteCustomReminder,
  listCustomReminders,
  submitCustomReminderEvent,
  type CustomReminder,
  type MealTiming,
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

function todayIso() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatTodayHeading(lang: string) {
  const d = new Date()
  const monthsUz = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentyabr',
    'oktyabr',
    'noyabr',
    'dekabr',
  ]
  const monthsRu = [
    'января',
    'февраля',
    'марта',
    'апреля',
    'мая',
    'июня',
    'июля',
    'августа',
    'сентября',
    'октября',
    'ноября',
    'декабря',
  ]
  if (lang === 'ru') return `Сегодня, ${d.getDate()} ${monthsRu[d.getMonth()]}`
  return `Bugun, ${d.getDate()}-${monthsUz[d.getMonth()]}`
}

function groupByTime(list: CustomReminder[]): [string, CustomReminder[]][] {
  const map = new Map<string, CustomReminder[]>()
  for (const item of list) {
    const bucket = map.get(item.time) ?? []
    bucket.push(item)
    map.set(item.time, bucket)
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b))
}

const DEFAULT_DOSE_TIMES = ['08:00', '12:00', '18:00', '21:00']
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7] as const
const WEEKDAYS = [1, 2, 3, 4, 5] as const
const WEEKEND = [6, 7] as const

function resizeDoseTimes(prev: string[], count: number): string[] {
  const next = [...prev]
  while (next.length < count) {
    next.push(DEFAULT_DOSE_TIMES[next.length] ?? '09:00')
  }
  return next.slice(0, count)
}

/** ISO weekday Mon=1 … Sun=7 */
function isoWeekdayToday() {
  return ((new Date().getDay() + 6) % 7) + 1
}

function dayLabels(lang: string): Record<number, string> {
  return lang === 'ru'
    ? { 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб', 7: 'Вс' }
    : { 1: 'Du', 2: 'Se', 3: 'Ch', 4: 'Pa', 5: 'Ju', 6: 'Sh', 7: 'Ya' }
}

function formatDaysShort(days: number[] | undefined, lang: string) {
  const d = days?.length ? [...days].sort((a, b) => a - b) : [...ALL_DAYS]
  if (d.length === 7) return lang === 'ru' ? 'Каждый день' : 'Har kuni'
  if (d.length === 5 && WEEKDAYS.every((x) => d.includes(x))) {
    return lang === 'ru' ? 'Будни' : 'Ish kunlari'
  }
  if (d.length === 2 && WEEKEND.every((x) => d.includes(x))) {
    return lang === 'ru' ? 'Выходные' : 'Dam olish'
  }
  const labels = dayLabels(lang)
  return d.map((n) => labels[n]).join(' · ')
}

function mealLabel(meal: MealTiming | undefined, lang: string) {
  if (!meal || meal === 'any') return null
  if (lang === 'ru') {
    if (meal === 'before') return 'Перед едой'
    if (meal === 'during') return 'Во время еды'
    return 'После еды'
  }
  if (meal === 'before') return 'Ovqatdan oldin'
  if (meal === 'during') return 'Ovqat vaqtida'
  return 'Ovqatdan keyin'
}

function noteSubtitle(notes: string | null, lang: string) {
  if (!notes?.trim()) {
    return lang === 'ru' ? 'Примите в назначенное время' : 'Belgilangan vaqtda qabul qiling'
  }
  try {
    const parsed = JSON.parse(notes) as { label?: string }
    if (parsed?.label) return parsed.label
  } catch {
    /* plain notes */
  }
  return notes.trim()
}

type DoseStatus = 'taken' | 'skipped'

/** Chunky capsule glyph for empty state (iconsax has no pill icon). */
function PillCapsuleIcon({
  size = 32,
  color = '#fff',
}: {
  size?: number | string
  color?: string
  variant?: string
}) {
  const s = typeof size === 'string' ? Number(size) || 32 : size
  return (
    <svg width={s} height={s} viewBox="0 0 32 32" fill="none" aria-hidden>
      <path
        d="M11.2 6.4c-3.1 0-5.6 2.5-5.6 5.6v8c0 3.1 2.5 5.6 5.6 5.6h1.6V6.4h-1.6Z"
        fill={color}
        opacity={0.45}
      />
      <path
        d="M20.8 6.4h-1.6v19.2h1.6c3.1 0 5.6-2.5 5.6-5.6v-8c0-3.1-2.5-5.6-5.6-5.6Z"
        fill={color}
      />
      <path d="M12.8 6.4h6.4v19.2h-6.4V6.4Z" fill={color} opacity={0.85} />
      <path
        d="M9.2 15.2h13.6"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity={0.55}
      />
    </svg>
  )
}

export function PillReminderPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const toast = useToast()

  const [items, setItems] = useState<CustomReminder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [statusMap, setStatusMap] = useState<Record<string, DoseStatus>>({})
  const [actingId, setActingId] = useState<string | null>(null)

  // add form
  const [pillName, setPillName] = useState('')
  const [doseTimes, setDoseTimes] = useState<string[]>(['09:00'])
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([...ALL_DAYS])
  const [mealTiming, setMealTiming] = useState<MealTiming>('any')
  const [notes, setNotes] = useState('')
  const [nameError, setNameError] = useState('')
  const [timeError, setTimeError] = useState('')
  const [daysError, setDaysError] = useState('')
  const [saving, setSaving] = useState(false)
  const timesPerDay = doseTimes.length
  const todayWeekday = useMemo(() => isoWeekdayToday(), [])
  const dayShort = useMemo(() => dayLabels(lang), [lang])

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            title: 'Напоминания о таблетках',
            subtitle: 'Бот пришлёт напоминание в Telegram вовремя.',
            todayHint: 'Отметьте приём, когда примете лекарство.',
            add: 'Добавить напоминание',
            addFirst: 'Добавить первое напоминание',
            emptyTitle: 'Никогда не забывайте лекарства',
            emptyCaption: 'Добавьте название и время — бот напомнит в Telegram.',
            deleteTitle: 'Удалить напоминание?',
            deleteBody: 'Это напоминание исчезнет из вашего расписания.',
            deleteConfirm: 'Удалить',
            fail: 'Не удалось загрузить. Попробуйте ещё раз.',
            sheetTitle: 'Новое напоминание',
            name: 'Название лекарства',
            namePh: 'Например: Парацетамол',
            nameRequired: 'Укажите название',
            timeLabel: 'Время',
            timeN: (n: number) => `Время ${n}`,
            timesLabel: 'Раз в день',
            timesHint: 'Бот пришлёт сообщение в Telegram в каждое указанное время.',
            notes: 'Заметка',
            notesPh: 'Доза, с едой…',
            save: 'Сохранить',
            saving: 'Сохранение…',
            taken: 'Принял(а)',
            skip: 'Пропустить',
            takenToast: 'Приём отмечен',
            skipToast: 'Отмечено как пропуск',
            actionFail: 'Не удалось сохранить',
            createFail: 'Не удалось сохранить напоминание',
            created: 'Напоминание добавлено — бот напишет в Telegram вовремя',
            timeRequired: 'Укажите все времена',
            timeDup: 'Времена не должны совпадать',
            daysLabel: 'Дни недели',
            daysHint: 'Бот напомнит только в выбранные дни.',
            daysRequired: 'Выберите хотя бы один день',
            presetAll: 'Каждый день',
            presetWeek: 'Будни',
            presetWeekend: 'Выходные',
            mealLabel: 'С едой',
            mealAny: 'Не важно',
            mealBefore: 'До еды',
            mealDuring: 'С едой',
            mealAfter: 'После еды',
            notToday: 'Сегодня не в расписании',
          }
        : {
            title: 'Dori eslatma',
            subtitle: 'Vaqtida Telegram bot xabar yuboradi.',
            todayHint: 'Dorini ichganingizda belgilang.',
            add: 'Eslatma qoʻshish',
            addFirst: 'Birinchi eslatmani qoʻshish',
            emptyTitle: 'Dorini hech qachon unutmang',
            emptyCaption: 'Nomi va vaqtini qoʻshing — bot aniq vaqtda Telegramda eslatadi.',
            deleteTitle: 'Eslatmani oʻchirish?',
            deleteBody: 'Bu eslatma jadvalingizdan olib tashlanadi.',
            deleteConfirm: 'Oʻchirish',
            fail: 'Yuklab boʻlmadi. Qayta urinib koʻring.',
            sheetTitle: 'Yangi eslatma',
            name: 'Dori nomi',
            namePh: 'Masalan: Paratsetamol',
            nameRequired: 'Nom majburiy',
            timeLabel: 'Vaqt',
            timeN: (n: number) => `${n}-chi vaqt`,
            timesLabel: 'Kuniga necha marta',
            timesHint: 'Har bir vaqtda Telegram bot sizga xabar yuboradi.',
            notes: 'Izoh',
            notesPh: 'Doza, ovqat bilan…',
            save: 'Saqlash',
            saving: 'Saqlanmoqda…',
            taken: 'Ichdim',
            skip: 'Oʻtkazib yuborish',
            takenToast: 'Qabul belgilandi',
            skipToast: 'Oʻtkazib yuborildi deb belgilandi',
            actionFail: 'Belgilab boʻlmadi',
            createFail: 'Eslatmani saqlab boʻlmadi',
            created: 'Eslatma qoʻshildi — vaqti kelganda bot Telegramda yozadi',
            timeRequired: 'Barcha vaqtlarni kiriting',
            timeDup: 'Vaqtlar bir xil boʻlmasligi kerak',
            daysLabel: 'Hafta kunlari',
            daysHint: 'Bot faqat tanlangan kunlarda eslatadi.',
            daysRequired: 'Kamida bitta kun tanlang',
            presetAll: 'Har kuni',
            presetWeek: 'Ish kunlari',
            presetWeekend: 'Dam olish',
            mealLabel: 'Ovqat bilan',
            mealAny: 'Farqi yoʻq',
            mealBefore: 'Oldin',
            mealDuring: 'Vaqtida',
            mealAfter: 'Keyin',
            notToday: 'Bugun jadvalda yoʻq',
          },
    [lang]
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const data = await listCustomReminders()
      setItems(data)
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

  const grouped = useMemo(() => groupByTime(items), [items])
  const todayHeading = useMemo(() => formatTodayHeading(lang), [lang])
  const dateKey = useMemo(() => todayIso(), [])

  const openAdd = () => {
    haptic()
    setPillName('')
    setDoseTimes(['09:00'])
    setDaysOfWeek([...ALL_DAYS])
    setMealTiming('any')
    setNotes('')
    setNameError('')
    setTimeError('')
    setDaysError('')
    setAddOpen(true)
  }

  const toggleDay = (day: number) => {
    haptic()
    setDaysError('')
    setDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev
        return prev.filter((d) => d !== day)
      }
      return [...prev, day].sort((a, b) => a - b)
    })
  }

  const onSaveAdd = async () => {
    const trimmed = pillName.trim()
    if (!trimmed) {
      setNameError(copy.nameRequired)
      return
    }
    if (doseTimes.some((t) => !/^\d{2}:\d{2}$/.test(t))) {
      setTimeError(copy.timeRequired)
      return
    }
    const unique = new Set(doseTimes)
    if (unique.size !== doseTimes.length) {
      setTimeError(copy.timeDup)
      return
    }
    if (daysOfWeek.length === 0) {
      setDaysError(copy.daysRequired)
      return
    }

    setSaving(true)
    try {
      for (const t of doseTimes) {
        await addCustomReminder({
          pillName: trimmed,
          time: t,
          notes: notes.trim() || null,
          timesPerDay: doseTimes.length,
          daysOfWeek,
          mealTiming,
        })
      }
      haptic('medium')
      setAddOpen(false)
      toast.show(copy.created, 'ok')
      await load()
    } catch {
      toast.show(copy.createFail, 'err')
    } finally {
      setSaving(false)
    }
  }

  const onConfirmDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await deleteCustomReminder(deleteId)
      setItems((prev) => prev.filter((it) => it.id !== deleteId))
      haptic('medium')
      setDeleteId(null)
    } catch {
      toast.show(copy.actionFail, 'err')
    } finally {
      setDeleting(false)
    }
  }

  const onDoseAction = async (reminder: CustomReminder, action: DoseStatus) => {
    const key = `${reminder.id}|${reminder.time}|${dateKey}`
    if (statusMap[key] || actingId) return
    setActingId(reminder.id)
    try {
      await submitCustomReminderEvent({
        reminderId: reminder.id,
        action,
        date: dateKey,
        time: reminder.time,
      })
      setStatusMap((prev) => ({ ...prev, [key]: action }))
      haptic('medium')
      toast.show(action === 'taken' ? copy.takenToast : copy.skipToast, 'ok')
    } catch {
      toast.show(copy.actionFail, 'err')
    } finally {
      setActingId(null)
    }
  }

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-[color:var(--canvas)]"
      style={{ paddingBottom: 'max(100px, calc(88px + env(safe-area-inset-bottom)))' }}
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
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-h1 text-[color:var(--ink)]">{copy.title}</h1>
      </header>

      <div className="flex flex-1 flex-col px-5 pt-2">
        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[120px] animate-pulse rounded-[24px] border border-[color:var(--line)] bg-[color:var(--card)]"
              />
            ))}
          </div>
        ) : error ? (
          <ErrorState title={copy.fail} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col">
            <EmptyState
              title={copy.emptyTitle}
              caption={copy.emptyCaption}
              actionLabel={copy.addFirst}
              onAction={openAdd}
              icon={PillCapsuleIcon}
            />
            <div className="mt-4 space-y-0 overflow-hidden rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
              {[
                {
                  icon: Health,
                  title: lang === 'ru' ? 'Добавьте лекарство' : 'Dori qoʻshing',
                  desc: lang === 'ru' ? 'Укажите название и время' : 'Nomi va vaqtini koʻrsating',
                },
                {
                  icon: Clock,
                  title: lang === 'ru' ? 'Получайте напоминания' : 'Eslatma oling',
                  desc: lang === 'ru' ? 'Когда наступит время' : 'Vaqt kelganda darhol',
                },
                {
                  icon: TickCircle,
                  title: lang === 'ru' ? 'Отметьте приём' : 'Qabulni belgilang',
                  desc: lang === 'ru' ? 'Кнопка «Принял(а)»' : '«Ichdim» tugmasi bilan',
                },
              ].map((row, i, arr) => (
                <div
                  key={row.title}
                  className={cn(
                    'flex items-center gap-3 px-4 py-3.5',
                    i < arr.length - 1 && 'border-b border-[color:var(--line)]'
                  )}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                    <row.icon size={18} color="var(--ink)" variant="Linear" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[color:var(--ink)]">{row.title}</p>
                    <p className="text-[12px] font-medium text-[color:var(--ink-3)]">{row.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-[24px] border border-[color:var(--line)] bg-[color:var(--card)] px-4 py-3.5 shadow-[var(--shadow-card)]">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--amber)]">
                  <Clock size={16} color="#fff" variant="Bold" />
                </span>
                <p className="text-[15px] font-semibold text-[color:var(--ink)]">{todayHeading}</p>
              </div>
              <p className="mt-1.5 pl-10 text-[13px] font-medium text-[color:var(--ink-2)]">
                {copy.todayHint}
              </p>
            </div>

            {grouped.map(([slot, list]) => (
              <section key={slot}>
                <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
                  <Clock size={14} color="currentColor" variant="Linear" />
                  {slot}
                </h2>
                <ul className="space-y-3">
                  {list.map((rem) => {
                    const key = `${rem.id}|${rem.time}|${dateKey}`
                    const status = statusMap[key]
                    const busy = actingId === rem.id
                    const days = rem.daysOfWeek?.length ? rem.daysOfWeek : [...ALL_DAYS]
                    const activeToday = days.includes(todayWeekday)
                    const meal = mealLabel(rem.mealTiming, lang)
                    return (
                      <li
                        key={rem.id}
                        className="rounded-[24px] border border-[color:var(--line)] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[color:var(--blue)]">
                            <Health size={24} color="#fff" variant="Bulk" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[15px] font-semibold leading-snug text-[color:var(--ink)]">
                                {rem.pillName}
                              </p>
                              <button
                                type="button"
                                aria-label={copy.deleteConfirm}
                                onClick={() => {
                                  haptic()
                                  setDeleteId(rem.id)
                                }}
                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[color:var(--line)] text-[color:var(--err)] transition active:bg-[color:var(--err-bg)] sy-ring"
                              >
                                <Trash size={16} color="currentColor" variant="Linear" />
                              </button>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              <span className="rounded-full border border-[color:var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--ink-2)]">
                                {formatDaysShort(days, lang)}
                              </span>
                              {meal ? (
                                <span className="rounded-full border border-[color:var(--line)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--ink-2)]">
                                  {meal}
                                </span>
                              ) : null}
                            </div>
                            <p className="mt-1.5 line-clamp-2 text-[13px] font-medium text-[color:var(--ink-2)]">
                              {noteSubtitle(rem.notes, lang)}
                            </p>
                          </div>
                        </div>

                        {status ? (
                          <div
                            className={cn(
                              'mt-3 flex items-center gap-2 rounded-[16px] px-3 py-2.5 text-[13px] font-semibold',
                              status === 'taken'
                                ? 'bg-[color:var(--ok-bg)] text-[color:var(--ok)]'
                                : 'bg-[color:var(--warn-bg)] text-[color:var(--warn)]'
                            )}
                          >
                            {status === 'taken' ? (
                              <TickCircle size={18} color="currentColor" variant="Bold" />
                            ) : (
                              <CloseCircle size={18} color="currentColor" variant="Bold" />
                            )}
                            {status === 'taken' ? copy.takenToast : copy.skipToast}
                          </div>
                        ) : activeToday ? (
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onDoseAction(rem, 'taken')}
                              className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[color:var(--ok-bg)] text-[14px] font-semibold text-[color:var(--ok)] transition active:scale-[0.98] disabled:opacity-50 sy-ring"
                            >
                              <TickCircle size={18} color="currentColor" variant="Bold" />
                              {copy.taken}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onDoseAction(rem, 'skipped')}
                              className="flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-[color:var(--warn-bg)] text-[14px] font-semibold text-[color:var(--warn)] transition active:scale-[0.98] disabled:opacity-50 sy-ring"
                            >
                              <CloseCircle size={18} color="currentColor" variant="Bold" />
                              {copy.skip}
                            </button>
                          </div>
                        ) : (
                          <p className="mt-3 text-[12px] font-medium text-[color:var(--ink-3)]">
                            {copy.notToday}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {!loading && (error || items.length > 0) ? (
        <div
          className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg px-5 pt-3"
          style={{
            paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
            background:
              'linear-gradient(to top, var(--canvas) 70%, color-mix(in srgb, var(--canvas) 0%, transparent))',
          }}
        >
          <Button size="lg" className="w-full" onClick={openAdd}>
            <Add size={20} color="#fff" variant="Linear" />
            {copy.add}
          </Button>
        </div>
      ) : null}

      <Sheet open={addOpen} onClose={() => !saving && setAddOpen(false)} title={copy.sheetTitle}>
        <div className="max-h-[min(70vh,560px)] min-w-0 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain">
          <Input
            label={copy.name}
            value={pillName}
            onChange={(e) => {
              setPillName(e.target.value)
              setNameError('')
            }}
            placeholder={copy.namePh}
            leftIcon={<Health size={18} color="var(--ink-3)" variant="Linear" />}
            error={nameError || undefined}
            autoComplete="off"
          />

          <div className="min-w-0">
            <p className="mb-2 text-[13px] font-semibold text-text-2">{copy.daysLabel}</p>
            <div className="mb-2 flex min-w-0 flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: copy.presetAll, days: [...ALL_DAYS] },
                  { id: 'week', label: copy.presetWeek, days: [...WEEKDAYS] },
                  { id: 'end', label: copy.presetWeekend, days: [...WEEKEND] },
                ] as const
              ).map((p) => {
                const active =
                  daysOfWeek.length === p.days.length && p.days.every((d) => daysOfWeek.includes(d))
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      haptic()
                      setDaysOfWeek([...p.days])
                      setDaysError('')
                    }}
                    className={cn(
                      'rounded-full border-[1.5px] px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-95 sy-ring',
                      active
                        ? 'border-[color:var(--blue)] bg-[color:var(--blue)] text-white'
                        : 'border-[color:var(--line)] text-[color:var(--ink-2)]'
                    )}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>
            <div className="grid w-full min-w-0 grid-cols-7 gap-1">
              {ALL_DAYS.map((d) => {
                const on = daysOfWeek.includes(d)
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleDay(d)}
                    className={cn(
                      'flex h-9 min-w-0 items-center justify-center rounded-full border-[1.5px] px-0 text-[11px] font-semibold transition active:scale-95 sy-ring',
                      on
                        ? 'border-[color:var(--blue)] bg-[color:var(--brand-50)] text-[color:var(--blue)]'
                        : 'border-[color:var(--line)] text-[color:var(--ink-3)]'
                    )}
                  >
                    {dayShort[d]}
                  </button>
                )
              })}
            </div>
            {daysError ? (
              <p className="mt-1.5 text-[12px] font-medium text-err">{daysError}</p>
            ) : (
              <p className="mt-2 text-[12px] font-medium text-[color:var(--ink-3)]">{copy.daysHint}</p>
            )}
          </div>

          <div className="min-w-0">
            <p className="mb-2 text-[13px] font-semibold text-text-2">{copy.timesLabel}</p>
            <div className="grid w-full min-w-0 grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    haptic()
                    setDoseTimes((prev) => resizeDoseTimes(prev, n))
                    setTimeError('')
                  }}
                  className={cn(
                    'flex h-11 min-w-0 items-center justify-center rounded-full border-[1.5px] text-[15px] font-semibold transition active:scale-95 sy-ring',
                    timesPerDay === n
                      ? 'border-[color:var(--blue)] bg-[color:var(--blue)] text-white'
                      : 'border-[color:var(--ink)] bg-transparent text-[color:var(--ink)]'
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[12px] font-medium text-[color:var(--ink-3)]">{copy.timesHint}</p>
          </div>

          <div className="min-w-0 space-y-3">
            {doseTimes.map((t, idx) => (
              <Input
                key={`dose-${idx}`}
                label={timesPerDay === 1 ? copy.timeLabel : copy.timeN(idx + 1)}
                type="time"
                value={t}
                onChange={(e) => {
                  const v = e.target.value
                  setDoseTimes((prev) => prev.map((x, i) => (i === idx ? v : x)))
                  setTimeError('')
                }}
                className="min-w-0"
                error={idx === doseTimes.length - 1 ? timeError || undefined : undefined}
              />
            ))}
          </div>

          <div className="min-w-0">
            <p className="mb-2 text-[13px] font-semibold text-text-2">{copy.mealLabel}</p>
            <div className="grid w-full min-w-0 grid-cols-2 gap-2">
              {(
                [
                  { id: 'any' as const, label: copy.mealAny },
                  { id: 'before' as const, label: copy.mealBefore },
                  { id: 'during' as const, label: copy.mealDuring },
                  { id: 'after' as const, label: copy.mealAfter },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    haptic()
                    setMealTiming(m.id)
                  }}
                  className={cn(
                    'flex min-h-11 min-w-0 items-center justify-center rounded-full border-[1.5px] px-2 text-[12px] font-semibold transition active:scale-95 sy-ring',
                    mealTiming === m.id
                      ? 'border-[color:var(--blue)] bg-[color:var(--blue)] text-white'
                      : 'border-[color:var(--line)] text-[color:var(--ink-2)]'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <Input
            label={copy.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={copy.notesPh}
            leftIcon={<Stickynote size={18} color="var(--ink-3)" variant="Linear" />}
          />

          <Button
            size="lg"
            className="w-full"
            loading={saving}
            disabled={saving || !pillName.trim()}
            onClick={() => void onSaveAdd()}
          >
            {saving ? copy.saving : copy.save}
          </Button>
        </div>
      </Sheet>

      <ConfirmSheet
        open={Boolean(deleteId)}
        onClose={() => !deleting && setDeleteId(null)}
        onConfirm={() => void onConfirmDelete()}
        title={copy.deleteTitle}
        body={copy.deleteBody}
        confirmLabel={copy.deleteConfirm}
        loading={deleting}
      />
    </div>
  )
}
