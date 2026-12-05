import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Add,
  DocumentText,
  Clock,
  Trash,
  Health,
} from 'iconsax-react'
import { Button, ConfirmSheet, EmptyState, ErrorState } from '@/components/ui'
import {
  deleteMedicalHistory,
  listMedicalHistory,
  type MedicalHistoryEntry,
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

function formatDuration(days: number, lang: string) {
  if (days <= 0) return lang === 'ru' ? 'Не указано' : 'Koʻrsatilmagan'
  if (days < 30) {
    return lang === 'ru' ? `${days} дн.` : `${days} kun`
  }
  if (days < 365) {
    const m = Math.round(days / 30)
    return lang === 'ru' ? `${m} мес.` : `${m} oy`
  }
  const y = Math.round(days / 365)
  return lang === 'ru' ? `${y} г.` : `${y} yil`
}

function formatDate(iso: string, lang: string) {
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export function MedicalHistoryPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items, setItems] = useState<MedicalHistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            title: 'История болезней',
            subtitle: 'Врачи видят это и дают подходящие рекомендации.',
            add: 'Добавить запись',
            emptyTitle: 'Пока пусто',
            emptyCaption: 'Добавьте первую запись о болезни или хроническом состоянии.',
            deleteTitle: 'Удалить запись?',
            deleteBody: 'Эту запись нельзя будет восстановить.',
            deleteConfirm: 'Удалить',
            fail: 'Не удалось загрузить. Попробуйте ещё раз.',
          }
        : {
            title: 'Kasallik tarixi',
            subtitle: 'Shifokorlar buni koʻrib, sizga mos tavsiyalar beradi.',
            add: 'Yozuv qoʻshish',
            emptyTitle: 'Yozuv yoʻq',
            emptyCaption: 'Kasallik yoki surunkali holat haqida birinchi yozuvni qoʻshing.',
            deleteTitle: 'Yozuvni oʻchirish?',
            deleteBody: 'Bu yozuvni keyin tiklab boʻlmaydi.',
            deleteConfirm: 'Oʻchirish',
            fail: 'Yuklab boʻlmadi. Qayta urinib koʻring.',
          },
    [lang]
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const data = await listMedicalHistory()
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

  const onConfirmDelete = async () => {
    if (!deleteId) return
    setDeleting(true)
    try {
      await deleteMedicalHistory(deleteId)
      setItems((prev) => prev.filter((it) => it._id !== deleteId))
      haptic('medium')
      setDeleteId(null)
    } catch {
      /* keep sheet open */
    } finally {
      setDeleting(false)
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
        <p className="mb-5 max-w-[320px] text-[14px] font-medium leading-relaxed text-[color:var(--ink-2)]">
          {copy.subtitle}
        </p>

        {loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[96px] animate-pulse rounded-[24px] border border-[color:var(--line)] bg-[color:var(--card)]"
              />
            ))}
          </div>
        ) : error ? (
          <ErrorState title={copy.fail} onRetry={() => void load()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={copy.emptyTitle}
            caption={copy.emptyCaption}
            actionLabel={copy.add}
            onAction={() => {
              haptic()
              navigate('/medical-history/edit')
            }}
            icon={DocumentText}
          />
        ) : (
          <ul className="overflow-hidden rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
            {items.map((it, idx) => (
              <li
                key={it._id}
                className={cn(
                  idx > 0 && 'border-t border-[color:var(--line)]'
                )}
              >
                <div className="flex items-stretch">
                  <button
                    type="button"
                    onClick={() => {
                      haptic()
                      navigate(`/medical-history/edit?id=${it._id}`)
                    }}
                    className="flex min-w-0 flex-1 items-start gap-3 px-4 py-4 text-left transition active:bg-[color:var(--canvas)] sy-ring"
                  >
                    <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[color:var(--brand-50)]">
                      <Health size={22} color="var(--blue)" variant="Bulk" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="truncate text-[15px] font-semibold text-[color:var(--ink)]">
                          {it.name}
                        </span>
                        <ArrowRight2
                          size={16}
                          color="var(--ink-3)"
                          variant="Linear"
                          className="mt-1 shrink-0"
                        />
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[color:var(--line)] px-2 py-0.5 text-[12px] font-medium text-[color:var(--ink-2)]">
                          <Clock size={12} color="currentColor" variant="Linear" />
                          {formatDuration(it.durationDays, lang)}
                        </span>
                        <span className="text-[12px] font-medium text-[color:var(--ink-3)]">
                          {formatDate(it.updatedAt || it.createdAt, lang)}
                        </span>
                      </span>
                      {it.description ? (
                        <span className="mt-2 line-clamp-2 block text-[13px] font-medium leading-snug text-[color:var(--ink-2)]">
                          {it.description}
                        </span>
                      ) : null}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={copy.deleteConfirm}
                    onClick={() => {
                      haptic()
                      setDeleteId(it._id)
                    }}
                    className="flex w-12 shrink-0 items-center justify-center text-[color:var(--err)] transition active:bg-[color:var(--err-bg)] sy-ring"
                  >
                    <Trash size={18} color="currentColor" variant="Linear" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!loading && !error ? (
        <div
          className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg px-5 pt-3"
          style={{
            paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
            background:
              'linear-gradient(to top, var(--canvas) 70%, color-mix(in srgb, var(--canvas) 0%, transparent))',
          }}
        >
          <Button
            size="lg"
            className="w-full"
            onClick={() => {
              haptic()
              navigate('/medical-history/edit')
            }}
          >
            <Add size={20} color="#fff" variant="Linear" />
            {copy.add}
          </Button>
        </div>
      ) : null}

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
