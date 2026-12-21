'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { getApiUrl } from '@/lib/api'
import { getClinicAuthHeaders, uploadClinicImage } from '@/lib/clinic-onboarding'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Heart, Loader2, MessageSquare, Plus, Trash2, Upload, X } from '@/components/icons'
import { cn } from '@/lib/utils'

type Quota = {
  month: string
  limit: number
  used: number
  remainingMonthly: number
  extraCredits: number
  remainingTotal: number
  resetsAt: string
}
type Settings = { baseMonthlyLimit: number; packs: { size: number; price: number | null }[]; currency: string; storyHours: number; paymentNote: string | null }
type Item = {
  id: string
  kind: 'post' | 'story'
  title: string | null
  caption: string | null
  imageUrl: string
  imageUrls: string[]
  likesCount: number | null
  commentsCount: number | null
  expiresAt: string | null
  quotaSource: 'monthly' | 'extra' | 'admin' | null
  createdAt: string
}
type PackRequest = {
  id: string
  packSize: number
  price: number | null
  currency: string
  status: 'pending' | 'approved' | 'rejected'
  adminNote: string | null
  createdAt: string
}
type Overview = { quota: Quota; settings: Settings; items: Item[]; requests: PackRequest[] }

const MAX_IMAGE_BYTES = 15 * 1024 * 1024
const ACCEPTED = 'image/jpeg,image/png,image/webp'

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiUrl()}/v1/clinic-content${path}`, { ...init, headers: getClinicAuthHeaders(true) })
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) {
    const err = new Error(json?.error || 'Request failed') as Error & { code?: string }
    err.code = json?.code
    throw err
  }
  return json.data as T
}

export default function ClinicContentPage() {
  const { language } = useLanguage()
  const uz = language !== 'ru'
  const { toast } = useToast()
  const [data, setData] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [composer, setComposer] = useState<null | 'post' | 'story'>(null)
  const [packOpen, setPackOpen] = useState(false)

  const L = (u: string, r: string) => (uz ? u : r)

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>('/me'))
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error', 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    load()
  }, [load])

  const remove = async (it: Item) => {
    if (!window.confirm(L('O‘chirilsinmi? Limit qaytarilmaydi.', 'Удалить? Лимит не возвращается.'))) return
    try {
      await api(`/me/${it.kind === 'post' ? 'posts' : 'stories'}/${it.id}`, { method: 'DELETE' })
      toast(L('O‘chirildi', 'Удалено'))
      load()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error', 'error')
    }
  }

  const q = data?.quota
  const pct = q && q.limit > 0 ? Math.min(100, Math.round((q.used / q.limit) * 100)) : 100
  const canPublish = (q?.remainingTotal ?? 0) > 0
  const pending = data?.requests.filter((r) => r.status === 'pending') ?? []

  return (
    <div className="space-y-5">
      <PageHeader
        title={L('Postlar va stories', 'Посты и сторис')}
        subtitle={L('Bemorlar ShifoYo‘l ilovasida ko‘radi', 'Пациенты видят их в приложении ShifoYo‘l')}
      />

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {L('Yuklanmoqda…', 'Загрузка…')}
        </div>
      ) : !data ? null : (
        <>
          <Card className="overflow-hidden">
            <CardContent className="grid gap-5 p-5 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {L('Shu oy', 'В этом месяце')} · {q!.month}
                </p>
                <p className="mt-1 text-3xl font-bold tracking-tight">
                  {q!.used} / {q!.limit}
                  <span className="ml-2 text-base font-medium text-muted-foreground">
                    {L('bepul joylash', 'бесплатных публикаций')}
                  </span>
                </p>
                <div className="mt-3 h-2.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn('h-full rounded-full transition-all', pct >= 100 ? 'bg-rose-500' : 'bg-primary')}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {L('Qo‘shimcha (to‘langan)', 'Дополнительно (оплачено)')}: <b className="text-foreground">{q!.extraCredits}</b> ·{' '}
                  {L('Yangilanadi', 'Обновится')}: {new Date(q!.resetsAt).toLocaleDateString(uz ? 'uz-UZ' : 'ru-RU')}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setComposer('post')} disabled={!canPublish}>
                  <Plus className="mr-1 h-4 w-4" /> {L('Post', 'Пост')}
                </Button>
                <Button variant="outline" onClick={() => setComposer('story')} disabled={!canPublish}>
                  <Plus className="mr-1 h-4 w-4" /> {L('Stories', 'Сторис')}
                </Button>
                <Button variant="outline" onClick={() => setPackOpen(true)}>
                  {L('Ko‘proq joylash', 'Купить ещё')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {!canPublish ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {L(
                'Bu oygi bepul limit tugadi. Qo‘shimcha paket so‘rang — ShifoYo‘l to‘lovni tasdiqlagach darhol ochiladi.',
                'Бесплатный лимит на этот месяц исчерпан. Запросите доп. пакет — он откроется после подтверждения оплаты.'
              )}
            </div>
          ) : null}

          {pending.length ? (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
              {L('Kutilmoqda', 'Ожидает')}: {pending.map((r) => `+${r.packSize}`).join(', ')} ·{' '}
              {L('to‘lov tasdiqlangach qo‘shiladi', 'добавится после подтверждения оплаты')}
            </div>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">{L('Joylanganlar', 'Опубликовано')}</h2>
            {data.items.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-sm text-muted-foreground">
                  {L('Hali post yo‘q. Birinchi postingizni joylang!', 'Постов пока нет. Опубликуйте первый!')}
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {data.items.map((it) => {
                  const expired = it.kind === 'story' && it.expiresAt && new Date(it.expiresAt) < new Date()
                  return (
                    <div key={`${it.kind}:${it.id}`} className="group overflow-hidden rounded-2xl border bg-card">
                      <div className={cn('relative', it.kind === 'story' ? 'aspect-[9/16]' : 'aspect-square')}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={it.imageUrl} alt="" className={cn('h-full w-full object-cover', expired && 'opacity-50 grayscale')} />
                        <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-semibold text-white">
                          {it.kind === 'post' ? L('Post', 'Пост') : L('Stories', 'Сторис')}
                          {it.quotaSource === 'extra' ? ' · +' : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => remove(it)}
                          className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-rose-600 opacity-0 shadow transition group-hover:opacity-100 focus:opacity-100"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="space-y-1 p-3">
                        <p className="line-clamp-2 text-sm">{it.kind === 'story' ? it.title : it.caption || '—'}</p>
                        <p className="flex items-center gap-3 text-xs text-muted-foreground">
                          {it.kind === 'post' ? (
                            <>
                              <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5" /> {it.likesCount ?? 0}</span>
                              <span className="inline-flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> {it.commentsCount ?? 0}</span>
                            </>
                          ) : (
                            <span>
                              {expired
                                ? L('Muddati tugagan', 'Истёк')
                                : `${L('Tugaydi', 'До')} ${new Date(it.expiresAt!).toLocaleString(uz ? 'uz-UZ' : 'ru-RU', { dateStyle: 'short', timeStyle: 'short' })}`}
                            </span>
                          )}
                          <span className="ml-auto">{new Date(it.createdAt).toLocaleDateString(uz ? 'uz-UZ' : 'ru-RU')}</span>
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {data.requests.length ? (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold">{L('Paket so‘rovlari', 'Запросы пакетов')}</h2>
              <Card>
                <CardContent className="divide-y p-0">
                  {data.requests.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                      <span className="font-semibold">+{r.packSize}</span>
                      <span className="text-muted-foreground">
                        {r.price != null ? `${r.price} ${r.currency}` : L('narxi kelishiladi', 'цена по договорённости')}
                      </span>
                      <span className="text-muted-foreground">{new Date(r.createdAt).toLocaleDateString(uz ? 'uz-UZ' : 'ru-RU')}</span>
                      <span
                        className={cn(
                          'ml-auto rounded-full px-2 py-0.5 text-xs font-semibold',
                          r.status === 'approved' && 'bg-emerald-50 text-emerald-700',
                          r.status === 'pending' && 'bg-sky-50 text-sky-700',
                          r.status === 'rejected' && 'bg-muted text-muted-foreground'
                        )}
                      >
                        {r.status === 'approved' ? L('Qo‘shildi', 'Добавлено') : r.status === 'pending' ? L('Kutilmoqda', 'Ожидает') : L('Rad etildi', 'Отклонено')}
                      </span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </section>
          ) : null}
        </>
      )}

      {composer && data ? (
        <Composer
          kind={composer}
          uz={uz}
          storyHours={data.settings.storyHours}
          onClose={() => setComposer(null)}
          onDone={() => {
            setComposer(null)
            load()
          }}
        />
      ) : null}

      {packOpen && data ? (
        <PackDialog
          uz={uz}
          settings={data.settings}
          onClose={() => setPackOpen(false)}
          onDone={() => {
            setPackOpen(false)
            load()
          }}
        />
      ) : null}
    </div>
  )
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-background p-5 shadow-xl sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-muted" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Composer({
  kind,
  uz,
  storyHours,
  onClose,
  onDone,
}: {
  kind: 'post' | 'story'
  uz: boolean
  storyHours: number
  onClose: () => void
  onDone: () => void
}) {
  const { toast } = useToast()
  const L = (u: string, r: string) => (uz ? u : r)
  const fileRef = useRef<HTMLInputElement>(null)
  const [images, setImages] = useState<string[]>([])
  const [text, setText] = useState('')
  const [hours, setHours] = useState(storyHours)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const maxImages = kind === 'post' ? 10 : 1

  const pick = async (files: FileList | null) => {
    if (!files?.length) return
    setUploading(true)
    try {
      for (const f of Array.from(files).slice(0, maxImages - images.length)) {
        if (f.size > MAX_IMAGE_BYTES) {
          toast(L('Rasm 15MB dan katta', 'Изображение больше 15MB'), 'error')
          continue
        }
        const url = await uploadClinicImage(f)
        setImages((prev) => [...prev, url].slice(0, maxImages))
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'error')
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const submit = async () => {
    if (!images.length) return toast(L('Rasm yuklang', 'Загрузите изображение'), 'error')
    if (kind === 'story' && !text.trim()) return toast(L('Sarlavha yozing', 'Введите заголовок'), 'error')
    setSaving(true)
    try {
      if (kind === 'post') {
        await api('/me/posts', { method: 'POST', body: JSON.stringify({ imageUrls: images, caption: text.trim(), tags: [] }) })
      } else {
        await api('/me/stories', { method: 'POST', body: JSON.stringify({ title: text.trim(), imageUrl: images[0], durationHours: hours }) })
      }
      toast(L('Joylandi', 'Опубликовано'))
      onDone()
    } catch (e) {
      const code = (e as { code?: string }).code
      toast(
        code === 'CONTENT_QUOTA_EXCEEDED' ? L('Limit tugadi — qo‘shimcha paket oling', 'Лимит исчерпан — купите доп. пакет') : e instanceof Error ? e.message : 'Error',
        'error'
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={kind === 'post' ? L('Yangi post', 'Новый пост') : L('Yangi stories', 'Новая сторис')} onClose={onClose}>
      <div className="space-y-4">
        <div className={cn('grid gap-2', kind === 'post' ? 'grid-cols-3' : 'grid-cols-1')}>
          {images.map((u, i) => (
            <div key={u} className={cn('relative overflow-hidden rounded-2xl border', kind === 'story' ? 'mx-auto aspect-[9/16] w-48' : 'aspect-square')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 rounded-full bg-white/90 p-1 text-rose-600"
                aria-label="Remove"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {images.length < maxImages ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className={cn(
                'flex flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed text-sm text-muted-foreground hover:bg-muted',
                kind === 'story' ? 'mx-auto aspect-[9/16] w-48' : 'aspect-square'
              )}
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
              {L('Rasm', 'Фото')}
            </button>
          ) : null}
        </div>
        <input ref={fileRef} type="file" accept={ACCEPTED} multiple={kind === 'post'} className="hidden" onChange={(e) => pick(e.target.files)} />

        {kind === 'post' ? (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 2000))}
            rows={4}
            placeholder={L('Matn: aksiya, yangi xizmat, maslahat…', 'Текст: акция, новая услуга, совет…')}
            className="w-full rounded-2xl border bg-background px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
        ) : (
          <>
            <Input value={text} onChange={(e) => setText(e.target.value.slice(0, 80))} placeholder={L('Sarlavha (80 belgi)', 'Заголовок (80 символов)')} />
            <label className="flex items-center gap-3 text-sm text-muted-foreground">
              {L('Necha soat ko‘rinadi', 'Сколько часов показывать')}
              <select value={hours} onChange={(e) => setHours(Number(e.target.value))} className="rounded-xl border bg-background px-3 py-2 text-foreground">
                {[12, 24, 48, 72, 168].map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        <p className="text-xs text-muted-foreground">
          {L(
            'Har bir joylash oylik limitdan bittani oladi. O‘chirilsa limit qaytmaydi. ShifoYo‘l jamoasi kontentni kuzatib boradi.',
            'Каждая публикация списывает одну из месячного лимита. При удалении лимит не возвращается. Команда ShifoYo‘l модерирует контент.'
          )}
        </p>
        <Button className="w-full" onClick={submit} disabled={saving || uploading}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {L('Joylash', 'Опубликовать')}
        </Button>
      </div>
    </Modal>
  )
}

function PackDialog({ uz, settings, onClose, onDone }: { uz: boolean; settings: Settings; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast()
  const L = (u: string, r: string) => (uz ? u : r)
  const [size, setSize] = useState(settings.packs[0]?.size ?? 3)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    setSaving(true)
    try {
      await api('/me/pack-requests', { method: 'POST', body: JSON.stringify({ packSize: size, note: note.trim() || null }) })
      toast(L('So‘rov yuborildi', 'Запрос отправлен'))
      onDone()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Error', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal title={L('Qo‘shimcha joylash paketi', 'Дополнительный пакет')} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {settings.packs.map((p) => (
            <button
              key={p.size}
              type="button"
              onClick={() => setSize(p.size)}
              className={cn(
                'rounded-2xl border-2 p-4 text-left transition',
                size === p.size ? 'border-primary bg-primary/5' : 'border-transparent bg-muted hover:bg-muted/70'
              )}
            >
              <p className="text-2xl font-bold">+{p.size}</p>
              <p className="text-sm text-muted-foreground">{L('post yoki stories', 'постов или сторис')}</p>
              <p className="mt-2 font-semibold">
                {p.price != null ? `${p.price.toLocaleString('ru-RU')} ${settings.currency}` : L('narxi kelishiladi', 'цена по договорённости')}
              </p>
            </button>
          ))}
        </div>
        {settings.paymentNote ? (
          <div className="rounded-2xl bg-muted px-4 py-3 text-sm">
            <p className="font-semibold">{L('To‘lov', 'Оплата')}</p>
            <p className="mt-1 text-muted-foreground">{settings.paymentNote}</p>
          </div>
        ) : null}
        <Input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder={L('Izoh (ixtiyoriy): to‘lov raqami…', 'Комментарий (необязательно): номер платежа…')} />
        <p className="text-xs text-muted-foreground">
          {L(
            'ShifoYo‘l jamoasi to‘lovni tekshirib tasdiqlaydi, keyin postlar soni avtomatik qo‘shiladi. Qo‘shimcha postlar muddatsiz.',
            'Команда ShifoYo‘l проверит оплату и подтвердит — публикации добавятся автоматически и не сгорают.'
          )}
        </p>
        <Button className="w-full" onClick={submit} disabled={saving}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {L('So‘rov yuborish', 'Отправить запрос')}
        </Button>
      </div>
    </Modal>
  )
}
