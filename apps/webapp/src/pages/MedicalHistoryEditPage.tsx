import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft2, Health, Clock, NoteText, Trash } from 'iconsax-react'
import { Button, ConfirmSheet, Input } from '@/components/ui'
import {
  addMedicalHistory,
  deleteMedicalHistory,
  listMedicalHistory,
  updateMedicalHistory,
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

export function MedicalHistoryEditPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const id = params.get('id')

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [durationDays, setDurationDays] = useState('')
  const [loading, setLoading] = useState(Boolean(id))
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const [nameError, setNameError] = useState('')
  const [durationError, setDurationError] = useState('')

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            titleNew: 'Новая запись',
            titleEdit: 'Редактировать',
            name: 'Название болезни',
            namePh: 'Например: Анемия',
            nameRequired: 'Укажите название',
            duration: 'Длительность (дней)',
            durationPh: '30',
            durationRequired: 'Укажите длительность в днях',
            durationInvalid: 'Введите число от 0 до 18000',
            description: 'Описание',
            descriptionPh: 'Кратко симптомы, лечение, заметки…',
            save: 'Сохранить',
            saving: 'Сохранение…',
            delete: 'Удалить',
            deleteTitle: 'Удалить запись?',
            deleteBody: 'Эту запись нельзя будет восстановить.',
            deleteConfirm: 'Удалить',
            fail: 'Не удалось сохранить. Попробуйте ещё раз.',
            loadFail: 'Запись не найдена',
          }
        : {
            titleNew: 'Yangi yozuv',
            titleEdit: 'Tahrirlash',
            name: 'Kasallik nomi',
            namePh: 'Masalan: Anemiya',
            nameRequired: 'Nom majburiy',
            duration: 'Davomiyligi (kun)',
            durationPh: '30',
            durationRequired: 'Davomiylikni kiriting',
            durationInvalid: '0–18000 oraligʻida son kiriting',
            description: 'Tavsif',
            descriptionPh: 'Qisqacha simptomlar, davolash, izohlar…',
            save: 'Saqlash',
            saving: 'Saqlanmoqda…',
            delete: 'Oʻchirish',
            deleteTitle: 'Yozuvni oʻchirish?',
            deleteBody: 'Bu yozuvni keyin tiklab boʻlmaydi.',
            deleteConfirm: 'Oʻchirish',
            fail: 'Saqlab boʻlmadi. Qayta urinib koʻring.',
            loadFail: 'Yozuv topilmadi',
          },
    [lang]
  )

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    listMedicalHistory()
      .then((list) => {
        if (cancelled) return
        const item = list.find((h) => h._id === id)
        if (!item) {
          setError(copy.loadFail)
          return
        }
        setName(item.name)
        setDescription(item.description || '')
        setDurationDays(String(item.durationDays ?? ''))
      })
      .catch(() => {
        if (!cancelled) setError(copy.loadFail)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, copy.loadFail])

  const onSave = async () => {
    setError('')
    setNameError('')
    setDurationError('')

    const trimmed = name.trim()
    if (!trimmed) {
      setNameError(copy.nameRequired)
      return
    }
    if (!durationDays.trim()) {
      setDurationError(copy.durationRequired)
      return
    }
    const days = Number(durationDays)
    if (!Number.isFinite(days) || days < 0 || days > 365 * 50) {
      setDurationError(copy.durationInvalid)
      return
    }

    setBusy(true)
    try {
      if (id) {
        await updateMedicalHistory(id, {
          name: trimmed,
          description: description.trim(),
          durationDays: days,
        })
      } else {
        await addMedicalHistory({
          name: trimmed,
          description: description.trim(),
          durationDays: days,
        })
      }
      haptic('medium')
      navigate('/medical-history', { replace: true })
    } catch {
      setError(copy.fail)
    } finally {
      setBusy(false)
    }
  }

  const onDelete = async () => {
    if (!id) return
    setDeleting(true)
    try {
      await deleteMedicalHistory(id)
      haptic('medium')
      navigate('/medical-history', { replace: true })
    } catch {
      setError(copy.fail)
      setConfirmDelete(false)
    } finally {
      setDeleting(false)
    }
  }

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
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-h1 text-[color:var(--ink)]">
          {id ? copy.titleEdit : copy.titleNew}
        </h1>
        {id ? (
          <button
            type="button"
            aria-label={copy.delete}
            onClick={() => {
              haptic()
              setConfirmDelete(true)
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--err)] text-[color:var(--err)] transition active:scale-94 active:bg-[color:var(--err-bg)] sy-ring"
          >
            <Trash size={18} color="currentColor" variant="Linear" />
          </button>
        ) : null}
      </header>

      <div className="flex flex-1 flex-col px-5 pt-4">
        {loading ? (
          <div className="space-y-4 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-[16px] bg-[color:var(--surface-muted)]" />
            ))}
          </div>
        ) : (
          <div className="space-y-4 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
            <Input
              label={copy.name}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setNameError('')
              }}
              placeholder={copy.namePh}
              leftIcon={<Health size={18} color="var(--ink-3)" variant="Linear" />}
              error={nameError || undefined}
              autoComplete="off"
            />

            <Input
              label={copy.duration}
              value={durationDays}
              onChange={(e) => {
                setDurationDays(e.target.value.replace(/\D/g, '').slice(0, 5))
                setDurationError('')
              }}
              placeholder={copy.durationPh}
              inputMode="numeric"
              leftIcon={<Clock size={18} color="var(--ink-3)" variant="Linear" />}
              error={durationError || undefined}
            />

            <label className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-text-2">{copy.description}</span>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-3.5 text-[color:var(--ink-3)]">
                  <NoteText size={18} color="currentColor" variant="Linear" />
                </span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={copy.descriptionPh}
                  rows={5}
                  maxLength={2000}
                  onFocus={(e) => {
                    requestAnimationFrame(() => {
                      e.target.scrollIntoView({ block: 'center', behavior: 'smooth' })
                    })
                  }}
                  className={cn(
                    'min-h-[132px] w-full resize-none rounded-[16px] border border-border bg-surface py-3 pl-11 pr-4',
                    'text-[16px] font-medium leading-relaxed text-[#0b0f1a] caret-[#1d4ed8]',
                    'placeholder:text-[#98a2b3] sy-ring'
                  )}
                />
              </div>
            </label>
          </div>
        )}

        {error ? (
          <p className="mt-3 text-center text-[13px] font-medium text-[color:var(--err)]">{error}</p>
        ) : null}

        <div className="mt-auto pt-6">
          <Button
            size="lg"
            className="w-full"
            loading={busy}
            disabled={busy || loading || !name.trim()}
            onClick={() => void onSave()}
          >
            {busy ? copy.saving : copy.save}
          </Button>
        </div>
      </div>

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => !deleting && setConfirmDelete(false)}
        onConfirm={() => void onDelete()}
        title={copy.deleteTitle}
        body={copy.deleteBody}
        confirmLabel={copy.deleteConfirm}
        loading={deleting}
      />
    </div>
  )
}
