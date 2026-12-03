'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { uploadClinicImage } from '@/lib/clinic-onboarding'
import { X, Loader2, Check, Clock, Plus } from '@/components/icons'
import { cn } from '@/lib/utils'

const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif'
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

const PANEL_WIDTH = 'min(100%, 52rem)'
const CLOSE_MS = 320
const OPEN_MS = 420
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

export interface BranchOption {
  _id: string
  name: string
}

export interface DoctorOption {
  _id: string
  fullName: string
}

export interface CategoryOption {
  _id: string
  name: string
}

export interface ServicePrice {
  amount?: number
  minAmount?: number
  maxAmount?: number
  currency: string
}

export interface ServiceForEdit {
  _id: string
  title: string
  description: string
  serviceImage: string
  categoryId: string
  durationMin: number
  price: ServicePrice
  branchIds: string[]
  doctorIds: string[]
  isActive: boolean
}

interface CreateServiceModalProps {
  open: boolean
  onClose: () => void
  onSuccess: (isEdit: boolean) => void
  branches: BranchOption[]
  doctors: DoctorOption[]
  categories: CategoryOption[]
  editService?: ServiceForEdit | null
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

/** Digits only from typed price text. */
function parsePriceDigits(value: string): string {
  return value.replace(/\D/g, '')
}

/** Display as `100 000 000` while keeping digits in state. */
function formatPriceDigits(digits: string): string {
  const cleaned = digits.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!cleaned) return ''
  return cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function CreateServiceModal({
  open,
  onClose,
  onSuccess,
  branches,
  doctors,
  categories,
  editService,
}: CreateServiceModalProps) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [serviceImage, setServiceImage] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [durationMin, setDurationMin] = useState('30')
  const [priceType, setPriceType] = useState<'fixed' | 'range'>('fixed')
  const [priceAmount, setPriceAmount] = useState('')
  const [priceMin, setPriceMin] = useState('')
  const [priceMax, setPriceMax] = useState('')
  const [branchIds, setBranchIds] = useState<string[]>([])
  const [doctorIds, setDoctorIds] = useState<string[]>([])

  const isEdit = !!editService?._id
  const hasBranches = branches.length > 0
  const hasDoctors = doctors.length > 0
  const hasCategories = categories.length > 0
  const canSubmit = hasBranches && hasDoctors && hasCategories
  const visible = open || closing
  const panelOpen = entered && !closing
  const hasImage = Boolean(serviceImage.trim())

  const closePanel = useCallback(() => {
    if (closing) return
    setClosing(true)
    setEntered(false)
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
  }, [closing, onClose])

  useEffect(() => {
    setMounted(true)
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      setEntered(false)
      return
    }
    setClosing(false)
    setEntered(false)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setEntered(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [open])

  useEffect(() => {
    if (!visible) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) closePanel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, loading, closePanel])

  useEffect(() => {
    if (!open) {
      setError('')
      return
    }
    if (editService) {
      setTitle(editService.title)
      setDescription(editService.description ?? '')
      setServiceImage(editService.serviceImage ?? '')
      setCategoryId(editService.categoryId)
      setDurationMin(String(editService.durationMin))
      const p = editService.price
      if (p.amount != null) {
        setPriceType('fixed')
        setPriceAmount(String(p.amount))
        setPriceMin('')
        setPriceMax('')
      } else {
        setPriceType('range')
        setPriceAmount('')
        setPriceMin(String(p.minAmount ?? ''))
        setPriceMax(String(p.maxAmount ?? ''))
      }
      setBranchIds(editService.branchIds ?? [])
      setDoctorIds(editService.doctorIds ?? [])
    } else {
      setTitle('')
      setDescription('')
      setServiceImage('')
      setCategoryId(categories[0]?._id ?? '')
      setDurationMin('30')
      setPriceType('fixed')
      setPriceAmount('')
      setPriceMin('')
      setPriceMax('')
      setBranchIds([])
      setDoctorIds([])
    }
  }, [open, editService, categories])

  const toggleBranch = (id: string) => {
    setBranchIds((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]))
  }

  const toggleDoctor = (id: string) => {
    setDoctorIds((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]))
  }

  const handleImagePick = async (file: File | undefined) => {
    if (!file) return
    setError('')
    if (file.size > MAX_IMAGE_BYTES) {
      const msg = 'Fayl hajmi 15MB dan katta bo‘lmasligi kerak'
      setError(msg)
      toast(msg, 'error')
      return
    }
    setUploadingImage(true)
    try {
      const url = await uploadClinicImage(file)
      setServiceImage(url)
      toast(t.services.imageUploadSuccess)
    } catch (e) {
      const msg = e instanceof Error ? e.message : t.onboarding.uploadFailed
      setError(msg)
      toast(msg, 'error')
    } finally {
      setUploadingImage(false)
      if (imageInputRef.current) imageInputRef.current.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!canSubmit && !isEdit) {
      setError(t.services.noPrereqAlert)
      return
    }
    const catId = categoryId || categories[0]?._id
    if (!catId) {
      setError(t.services.selectCategory)
      return
    }
    const dur = parseInt(durationMin, 10)
    if (isNaN(dur) || dur < 1 || dur > 480) {
      setError('Duration must be between 1 and 480 minutes')
      return
    }
    let price: { amount?: number; minAmount?: number; maxAmount?: number; currency: string }
    if (priceType === 'fixed') {
      const amt = parseFloat(priceAmount)
      if (isNaN(amt) || amt < 0) {
        setError('Enter a valid price')
        return
      }
      price = { amount: amt, currency: 'UZS' }
    } else {
      const min = parseFloat(priceMin)
      const max = parseFloat(priceMax)
      if (isNaN(min) || isNaN(max) || min < 0 || max < min) {
        setError('Enter valid min and max price (min ≤ max)')
        return
      }
      price = { minAmount: min, maxAmount: max, currency: 'UZS' }
    }
    if (branchIds.length === 0 || doctorIds.length === 0) {
      setError(t.services.noPrereqAlert)
      return
    }

    setLoading(true)
    try {
      if (isEdit && editService?._id) {
        const payload: Record<string, unknown> = {
          title: title.trim(),
          description: description.trim(),
          serviceImage: serviceImage.trim() || null,
          categoryId: catId,
          durationMin: dur,
          price,
          branchIds,
          doctorIds,
        }
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/services/${editService._id}`,
          { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify(payload) }
        )
        const data = await res.json()
        if (!res.ok || data?.success === false) {
          setError(data.error || 'Failed to update service')
          setLoading(false)
          return
        }
      } else {
        const payload = {
          title: title.trim(),
          description: description.trim(),
          serviceImage: serviceImage.trim() || null,
          categoryId: catId,
          durationMin: dur,
          price,
          branchIds,
          doctorIds,
        }
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/services`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify(payload),
        })
        const data = await res.json()
        if (!res.ok || data?.success === false) {
          setError(data.error || 'Failed to create service')
          setLoading(false)
          return
        }
      }
      onSuccess(!!isEdit)
      setLoading(false)
    } catch {
      setError('Network error')
      setLoading(false)
    }
  }

  if (!mounted || !visible) return null

  const duration = panelOpen ? OPEN_MS : CLOSE_MS
  const easing = panelOpen ? OPEN_EASING : CLOSE_EASING

  const panelContent = (
    <div
      className="fixed inset-0 z-[1200] flex justify-end"
      style={{ top: 0, left: 0, right: 0, bottom: 0, minHeight: '100dvh' }}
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
          maxWidth: '52rem',
          height: '100dvh',
          minHeight: '100dvh',
          transform: panelOpen ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
          transition: `transform ${duration}ms ${easing}`,
          willChange: 'transform',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEdit ? t.services.modalEditTitle : t.services.modalTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {isEdit
                ? 'Xizmat maʼlumotlarini yangilang'
                : 'Nom, narx, filial va shifokorlarni bir joyda sozlang'}
            </p>
          </div>
          <button
            type="button"
            onClick={closePanel}
            disabled={loading}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {(!canSubmit && !isEdit) || error ? (
              <div className="space-y-2 border-b border-slate-100 px-6 py-3">
                {!canSubmit && !isEdit ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                    {t.services.noPrereqAlert}
                  </div>
                ) : null}
                {error ? (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="grid h-full min-h-0 lg:grid-cols-[1.35fr_1fr]">
              {/* LEFT — service details */}
              <div className="space-y-5 border-b border-slate-100 px-6 py-5 lg:border-b-0 lg:border-r">
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Xizmat
                  </p>

                  <div className="space-y-4">
                    <Field label={t.services.titleLabel} htmlFor="service-title">
                      <Input
                        id="service-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={t.services.titlePlaceholder}
                        required
                        disabled={loading}
                        className="h-10"
                      />
                    </Field>

                    <Field label={t.services.description} htmlFor="service-desc">
                      <textarea
                        id="service-desc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={t.services.descriptionPlaceholder}
                        rows={3}
                        disabled={loading}
                        className="flex min-h-[88px] w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </Field>

                    <Field label={t.services.category}>
                      {hasCategories ? (
                        <SearchableSelect
                          value={categoryId || undefined}
                          onValueChange={setCategoryId}
                          disabled={loading}
                          placeholder={t.services.selectCategory}
                          searchPlaceholder="Kategoriya qidirish..."
                          emptyText="Kategoriya topilmadi"
                          options={categories.map((c) => ({ value: c._id, label: c.name }))}
                        />
                      ) : (
                        <Input disabled className="h-10" placeholder="—" />
                      )}
                    </Field>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr]">
                      <Field label={t.services.durationMin} htmlFor="service-duration">
                        <div className="relative">
                          <Clock
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                            size={16}
                            variant="Linear"
                          />
                          <Input
                            id="service-duration"
                            type="number"
                            min={1}
                            max={480}
                            value={durationMin}
                            onChange={(e) => setDurationMin(e.target.value)}
                            placeholder={t.services.durationPlaceholder}
                            required
                            disabled={loading || uploadingImage}
                            className="h-10 pl-9"
                          />
                        </div>
                      </Field>

                      <Field label={t.services.serviceImage}>
                        <input
                          ref={imageInputRef}
                          type="file"
                          accept={ACCEPTED_IMAGE_TYPES}
                          className="hidden"
                          onChange={(e) => handleImagePick(e.target.files?.[0])}
                        />

                        {hasImage ? (
                          <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5">
                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700">
                              {t.services.uploadImage} ✓
                            </span>
                            <button
                              type="button"
                              disabled={loading || uploadingImage}
                              onClick={() => imageInputRef.current?.click()}
                              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                            >
                              {t.services.changeImage}
                            </button>
                            <button
                              type="button"
                              disabled={loading || uploadingImage}
                              onClick={() => setServiceImage('')}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              aria-label={t.services.removeImage}
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={loading || uploadingImage}
                            onClick={() => imageInputRef.current?.click()}
                            className={cn(
                              'flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600 transition-colors',
                              'hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-700',
                              (loading || uploadingImage) && 'cursor-not-allowed opacity-60'
                            )}
                          >
                            {uploadingImage ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                                <span>{t.services.uploadingImage}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-4 w-4" size={16} variant="Linear" />
                                <span>{t.services.uploadImage}</span>
                              </>
                            )}
                          </button>
                        )}
                      </Field>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-5">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {t.services.price}
                    </p>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                      {t.services.currency}
                    </span>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => setPriceType('fixed')}
                      disabled={loading}
                      className={cn(
                        'h-8 rounded-md px-3 text-xs font-medium transition-colors',
                        priceType === 'fixed'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      )}
                    >
                      {t.services.priceFixed}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriceType('range')}
                      disabled={loading}
                      className={cn(
                        'h-8 rounded-md px-3 text-xs font-medium transition-colors',
                        priceType === 'range'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      )}
                    >
                      {t.services.priceRange}
                    </button>
                  </div>

                  <div className="mt-3">
                    {priceType === 'fixed' ? (
                      <Input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={formatPriceDigits(priceAmount)}
                        onChange={(e) => setPriceAmount(parsePriceDigits(e.target.value))}
                        placeholder="Masalan: 150 000"
                        disabled={loading}
                        className="h-10 tabular-nums"
                      />
                    ) : (
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                        <Input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatPriceDigits(priceMin)}
                          onChange={(e) => setPriceMin(parsePriceDigits(e.target.value))}
                          placeholder="100 000"
                          disabled={loading}
                          className="h-10 tabular-nums"
                        />
                        <span className="text-xs text-slate-400">{t.services.priceTo}</span>
                        <Input
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={formatPriceDigits(priceMax)}
                          onChange={(e) => setPriceMax(parsePriceDigits(e.target.value))}
                          placeholder="500 000"
                          disabled={loading}
                          className="h-10 tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* RIGHT — assignments */}
              <div className="flex flex-col gap-5 bg-slate-50/70 px-5 py-5">
                <AssignmentBlock
                  title={t.services.branches}
                  hint={t.services.selectBranches}
                  count={branchIds.length}
                  total={branches.length}
                >
                  {hasBranches ? (
                    branches.map((b) => (
                      <CheckRow
                        key={b._id}
                        label={b.name}
                        checked={branchIds.includes(b._id)}
                        disabled={loading}
                        onToggle={() => toggleBranch(b._id)}
                      />
                    ))
                  ) : (
                    <EmptyHint text="Filial topilmadi" />
                  )}
                </AssignmentBlock>

                <AssignmentBlock
                  title={t.services.doctors}
                  hint={t.services.selectDoctors}
                  count={doctorIds.length}
                  total={doctors.length}
                  className="min-h-0 flex-1"
                >
                  {hasDoctors ? (
                    doctors.map((d) => (
                      <CheckRow
                        key={d._id}
                        label={d.fullName}
                        checked={doctorIds.includes(d._id)}
                        disabled={loading}
                        onToggle={() => toggleDoctor(d._id)}
                      />
                    ))
                  ) : (
                    <EmptyHint text="Shifokor topilmadi" />
                  )}
                </AssignmentBlock>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-white px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="h-10 min-w-[120px] border-slate-200"
              onClick={closePanel}
              disabled={loading}
            >
              {t.services.cancel}
            </Button>
            <Button
              type="submit"
              className="h-10 min-w-[140px] bg-blue-700 hover:bg-blue-800"
              disabled={loading || uploadingImage || (!canSubmit && !isEdit)}
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isEdit ? t.services.save : t.services.create}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(panelContent, document.body)
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string
  htmlFor?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
        {label}
      </Label>
      {children}
    </div>
  )
}

function AssignmentBlock({
  title,
  hint,
  count,
  total,
  className,
  children,
}: {
  title: string
  hint: string
  count: number
  total: number
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn('flex min-h-0 flex-col', className)}>
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p>
          <p className="mt-0.5 text-xs text-slate-500">{hint}</p>
        </div>
        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
          {count}/{total}
        </span>
      </div>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5">
        {children}
      </div>
    </section>
  )
}

function CheckRow({
  label,
  checked,
  disabled,
  onToggle,
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
        checked ? 'bg-blue-50' : 'hover:bg-slate-50',
        disabled && 'cursor-not-allowed opacity-60'
      )}
    >
      <span
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
          checked
            ? 'border-blue-700 bg-blue-700 text-white'
            : 'border-slate-300 bg-white text-transparent'
        )}
      >
        <Check className="h-3 w-3" size={12} variant="Bold" />
      </span>
      <span
        className={cn(
          'truncate text-sm font-medium',
          checked ? 'text-blue-800' : 'text-slate-700'
        )}
      >
        {label}
      </span>
    </button>
  )
}

function EmptyHint({ text }: { text: string }) {
  return <p className="px-2 py-6 text-center text-xs text-slate-400">{text}</p>
}
