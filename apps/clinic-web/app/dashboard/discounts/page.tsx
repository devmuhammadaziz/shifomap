'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Cookies from 'js-cookie'
import { getApiUrl } from '@/lib/api'
import { uploadClinicImage } from '@/lib/clinic-onboarding'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Loader2, Plus, Tags, Trash2, X } from '@/components/icons'
import { cn } from '@/lib/utils'

const PANEL_WIDTH = 'min(100%, 40rem)'
const CLOSE_MS = 320
const OPEN_MS = 420
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif'
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

interface Service {
  _id: string
  title: string
  price: { amount?: number; minAmount?: number; maxAmount?: number; currency: string }
  isActive?: boolean
}

interface ClinicData {
  services?: Service[]
}

interface DiscountRow {
  _id: string
  serviceId: string
  serviceTitle: string
  originalAmount: number
  discountedAmount: number
  currency: string
  expiresAt: string
  posterUrl: string | null
  title: string | null
  percentOff: number
  isExpired?: boolean
}

function authHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function parsePriceDigits(value: string): string {
  return value.replace(/\D/g, '')
}

function formatPriceDigits(digits: string): string {
  const cleaned = digits.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!cleaned) return ''
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function formatUzs(n: number) {
  return `${Math.round(n).toLocaleString('uz-UZ').replace(/,/g, ' ')}`
}

function originalAmountFor(p: Service['price']): number | null {
  if (p?.amount != null) return p.amount
  if (p?.maxAmount != null) return p.maxAmount
  if (p?.minAmount != null) return p.minAmount
  return null
}

function priceLabel(p: Service['price']): string {
  if (p?.amount != null) return `${formatUzs(p.amount)} ${p.currency}`
  if (p?.minAmount != null && p?.maxAmount != null) {
    return `${formatUzs(p.minAmount)} – ${formatUzs(p.maxAmount)} ${p.currency}`
  }
  if (p?.minAmount != null) return `${formatUzs(p.minAmount)}+ ${p.currency}`
  if (p?.maxAmount != null) return `${formatUzs(p.maxAmount)} ${p.currency}`
  return p?.currency ?? ''
}

function CreateDiscountDrawer({
  open,
  onClose,
  onCreated,
  services,
}: {
  open: boolean
  onClose: () => void
  onCreated: () => void
  services: Service[]
}) {
  const { language } = useLanguage()
  const { toast } = useToast()
  const uz = language !== 'ru'
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [mounted, setMounted] = useState(false)
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const [creating, setCreating] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [serviceId, setServiceId] = useState('')
  const [discounted, setDiscounted] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [posterUrl, setPosterUrl] = useState('')
  const [title, setTitle] = useState('')

  const visible = open || closing
  const panelOpen = open && !closing && entered
  const busy = creating || uploading

  const selected = useMemo(
    () => services.find((s) => s._id === serviceId),
    [services, serviceId]
  )
  const originalAmount = selected ? originalAmountFor(selected.price) : null

  const serviceOptions = useMemo(
    () =>
      services.map((s) => ({
        value: s._id,
        label: `${s.title} — ${priceLabel(s.price)}`,
      })),
    [services]
  )

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) {
      setEntered(false)
      setServiceId('')
      setDiscounted('')
      setExpiresAt('')
      setPosterUrl('')
      setTitle('')
      return
    }
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [open])

  const closePanel = useCallback(() => {
    setClosing(true)
    setEntered(false)
    setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
  }, [onClose])

  const handleImagePick = async (file: File | undefined) => {
    if (!file) return
    if (file.size > MAX_IMAGE_BYTES) {
      toast(
        uz ? 'Fayl hajmi 15MB dan katta bo‘lmasligi kerak' : 'Файл не должен превышать 15MB',
        'error'
      )
      return
    }
    setUploading(true)
    try {
      const url = await uploadClinicImage(file)
      setPosterUrl(url)
      toast(uz ? 'Rasm muvaffaqiyatli yuklandi' : 'Изображение успешно загружено')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Upload failed', 'error')
    } finally {
      setUploading(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  const onCreate = async () => {
    if (!serviceId || !expiresAt) {
      toast(uz ? 'Xizmat va muddatni tanlang' : 'Выберите услугу и дату окончания', 'error')
      return
    }
    const d = Number(discounted)
    if (!Number.isFinite(d) || d <= 0) {
      toast(uz ? 'Chegirma narxini kiriting' : 'Введите цену со скидкой', 'error')
      return
    }
    if (originalAmount != null && d >= originalAmount) {
      toast(
        uz ? 'Chegirma narxi aslidan past bo‘lishi kerak' : 'Цена со скидкой должна быть ниже',
        'error'
      )
      return
    }
    setCreating(true)
    try {
      const body: Record<string, unknown> = {
        serviceId,
        discountedAmount: d,
        expiresAt: new Date(expiresAt).toISOString(),
      }
      if (posterUrl.trim()) body.posterUrl = posterUrl.trim()
      if (title.trim()) body.title = title.trim()
      const res = await fetch(`${getApiUrl()}/v1/discounts/clinics/me`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed')
      toast(uz ? 'Chegirma yaratildi' : 'Скидка создана')
      onCreated()
      closePanel()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setCreating(false)
    }
  }

  if (!mounted || !visible) return null

  const duration = panelOpen ? OPEN_MS : CLOSE_MS
  const easing = panelOpen ? OPEN_EASING : CLOSE_EASING

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex justify-end"
      style={{ minHeight: '100dvh' }}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
        style={{
          opacity: panelOpen ? 1 : 0,
          pointerEvents: panelOpen ? 'auto' : 'none',
          transition: `opacity ${duration}ms ${easing}`,
        }}
        onClick={closePanel}
        aria-hidden
      />
      <div
        className="relative flex h-full w-full flex-col border-l border-slate-200 bg-white shadow-2xl"
        style={{
          width: PANEL_WIDTH,
          maxWidth: '40rem',
          height: '100dvh',
          transform: panelOpen ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
          transition: `transform ${duration}ms ${easing}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {uz ? 'Yangi chegirma' : 'Новая скидка'}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {uz ? 'Xizmat, narx, muddat va poster' : 'Услуга, цена, срок и постер'}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closePanel}
            disabled={busy}
            className="h-9 w-9"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-hidden px-6 py-5">
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">
                {uz ? 'Xizmat' : 'Услуга'}
              </Label>
              <SearchableSelect
                value={serviceId}
                onValueChange={setServiceId}
                options={serviceOptions}
                placeholder={uz ? 'Tanlang' : 'Выберите'}
                disabled={busy}
              />
              {originalAmount != null && selected ? (
                <p className="text-xs text-slate-500">
                  {uz ? 'Asl narx' : 'Оригинал'}:{' '}
                  <span className="font-medium text-slate-800">
                    {priceLabel(selected.price)}
                  </span>
                </p>
              ) : null}
              {services.length === 0 ? (
                <p className="text-xs text-amber-700">
                  {uz
                    ? 'Faol va narxli xizmatlar topilmadi.'
                    : 'Нет активных услуг с ценой.'}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-slate-700">
                  {uz ? 'Chegirma narxi' : 'Цена со скидкой'}
                </Label>
                <Input
                  value={formatPriceDigits(discounted)}
                  onChange={(e) => setDiscounted(parsePriceDigits(e.target.value))}
                  placeholder="150 000"
                  className="h-10"
                  disabled={busy}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-slate-700">
                  {uz ? 'Tugash' : 'Окончание'}
                </Label>
                <Input
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="h-10"
                  disabled={busy}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">
                {uz ? 'Poster' : 'Постер'}
              </Label>
              <input
                ref={imageInputRef}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES}
                className="hidden"
                onChange={(e) => handleImagePick(e.target.files?.[0])}
              />
              {posterUrl.trim() ? (
                <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={posterUrl} alt="" className="h-7 w-7 rounded-md object-cover" />
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">
                    ✓ {uz ? 'Poster yuklandi' : 'Постер загружен'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => imageInputRef.current?.click()}
                    className="shrink-0 rounded-md px-1.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                  >
                    {uz ? 'Almashtirish' : 'Заменить'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPosterUrl('')}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => imageInputRef.current?.click()}
                  className={cn(
                    'flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600',
                    'hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-700',
                    busy && 'cursor-not-allowed opacity-60'
                  )}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                      <span>{uz ? 'Yuklanmoqda…' : 'Загрузка…'}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" size={16} variant="Linear" />
                      <span>{uz ? 'Poster yuklash' : 'Загрузить постер'}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">
                {uz ? 'Sarlavha (ixtiyoriy)' : 'Заголовок (необязательно)'}
              </Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-10"
                disabled={busy}
                placeholder={uz ? 'Masalan: Bahorgi aksiya' : 'Например: Весенняя акция'}
              />
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-6 py-4">
            <Button type="button" variant="outline" onClick={closePanel} disabled={busy}>
              {uz ? 'Bekor qilish' : 'Отмена'}
            </Button>
            <Button
              type="button"
              onClick={() => void onCreate()}
              disabled={busy || services.length === 0}
              className="bg-blue-700 hover:bg-blue-800"
            >
              {creating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {uz ? 'Yaratish' : 'Создать'}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}

export default function DiscountsPage() {
  const apiUrl = getApiUrl()
  const { t, language } = useLanguage()
  const { toast } = useToast()
  const uz = language !== 'ru'
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [discounts, setDiscounts] = useState<DiscountRow[]>([])
  const [loading, setLoading] = useState(true)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [cRes, dRes] = await Promise.all([
        fetch(`${apiUrl}/v1/clinics/my-clinic`, { headers: authHeaders() }),
        fetch(`${apiUrl}/v1/discounts/clinics/me`, { headers: authHeaders() }),
      ])
      const cJson = await cRes.json().catch(() => null)
      const dJson = await dRes.json().catch(() => null)
      if (cRes.ok && cJson?.success) setClinic(cJson.data as ClinicData)
      else setClinic(null)
      if (dRes.ok && dJson?.success) setDiscounts(dJson.data?.items ?? [])
      else {
        setDiscounts([])
        if (dJson?.error) toast(dJson.error, 'error')
      }
    } catch (e) {
      setClinic(null)
      setDiscounts([])
      toast(e instanceof Error ? e.message : 'Failed', 'error')
    } finally {
      setLoading(false)
    }
  }, [apiUrl, toast])

  useEffect(() => {
    load()
  }, [load])

  const services = useMemo(
    () =>
      (clinic?.services ?? []).filter(
        (s) => s.isActive !== false && originalAmountFor(s.price) != null
      ),
    [clinic]
  )

  const onDelete = async (id: string) => {
    if (!confirm(uz ? "O'chirilsinmi?" : 'Удалить?')) return
    try {
      const res = await fetch(`${apiUrl}/v1/discounts/clinics/me/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) throw new Error(json?.error || 'Failed')
      toast(uz ? "O'chirildi" : 'Удалено')
      load()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed', 'error')
    }
  }

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={t.sidebar.discounts}
        subtitle={
          uz
            ? 'Xizmat chegirmalari va posterlar'
            : 'Скидки на услуги и постеры'
        }
      />

      <Reveal variant="soft">
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-900">
            {uz ? 'Mavjud chegirmalar' : 'Текущие скидки'}{' '}
            <span className="font-normal text-slate-500">{discounts.length}</span>
          </p>
          <Button
            size="sm"
            className="h-9 gap-2 bg-blue-700 hover:bg-blue-800"
            onClick={() => setDrawerOpen(true)}
          >
            <Plus className="h-4 w-4" />
            {uz ? 'Chegirma qo‘shish' : 'Добавить скидку'}
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="sy-skeleton h-56 rounded-xl" />
            <div className="sy-skeleton h-56 rounded-xl" />
            <div className="sy-skeleton h-56 rounded-xl" />
          </div>
        ) : discounts.length === 0 ? (
          <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50">
                <Tags className="h-6 w-6 text-blue-700" size={24} variant="Bold" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                {uz ? 'Hozircha chegirma yo‘q' : 'Пока нет скидок'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {uz
                  ? 'Birinchi aksiyani qo‘shing — poster bilan kartochka ko‘rinadi'
                  : 'Добавьте первую акцию — она появится карточкой'}
              </p>
              <Button
                size="sm"
                className="mt-4 h-9 bg-blue-700 hover:bg-blue-800"
                onClick={() => setDrawerOpen(true)}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                {uz ? 'Yaratish' : 'Создать'}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {discounts.map((d) => (
              <Card
                key={d._id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="relative h-36 bg-slate-100">
                  {d.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={d.posterUrl}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center">
                      <Tags className="h-8 w-8 text-slate-300" size={32} variant="Linear" />
                    </div>
                  )}
                  <span
                    className={cn(
                      'absolute left-3 top-3 inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold',
                      d.isExpired
                        ? 'border-red-200 bg-red-50 text-red-700'
                        : 'border-green-200 bg-green-50 text-green-700'
                    )}
                  >
                    {d.isExpired
                      ? uz
                        ? 'Tugagan'
                        : 'Истекла'
                      : `−${d.percentOff}%`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void onDelete(d._id)}
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-red-600 shadow-sm hover:bg-red-50"
                    aria-label="delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <CardContent className="p-4">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {d.title || d.serviceTitle}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{d.serviceTitle}</p>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                        {uz ? 'Chegirma' : 'Со скидкой'}
                      </p>
                      <p className="text-sm font-bold text-blue-700">
                        {formatUzs(d.discountedAmount)} {d.currency}
                      </p>
                      <p className="text-xs text-slate-400 line-through">
                        {formatUzs(d.originalAmount)} {d.currency}
                      </p>
                    </div>
                    <p className="text-right text-[11px] text-slate-500">
                      {uz ? 'Tugash' : 'До'}
                      <br />
                      <span className="font-medium text-slate-700">
                        {new Date(d.expiresAt).toLocaleDateString()}
                      </span>
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Reveal>

      <CreateDiscountDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onCreated={load}
        services={services}
      />
    </div>
  )
}
