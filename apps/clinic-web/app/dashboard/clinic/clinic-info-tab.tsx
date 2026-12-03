'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import { uploadClinicImage } from '@/lib/clinic-onboarding'
import { formatUzPhone, uzPhoneOrNull } from '@/lib/uz-phone'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, X, Loader2 } from '@/components/icons'
import { cn } from '@/lib/utils'

const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif'
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

interface ClinicData {
  clinicDisplayName: string
  branding?: { logoUrl: string | null; coverUrl: string | null }
  contacts?: { phone: string | null; email: string | null; telegram: string | null }
  description?: { short: string | null; full: string | null }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export function ClinicInfoTab() {
  const { t } = useLanguage()
  const { toast } = useToast()
  const coverInputRef = useRef<HTMLInputElement>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState<'cover' | 'logo' | null>(null)

  const [coverUrl, setCoverUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [telegram, setTelegram] = useState('')
  const [shortDesc, setShortDesc] = useState('')
  const [fullDesc, setFullDesc] = useState('')

  const fetchClinic = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
        headers: getAuthHeaders(),
      })
      if (!res.ok) {
        setClinic(null)
        return
      }
      const json = await res.json()
      if (json.success && json.data) {
        const data = json.data
        setClinic(data)
        setCoverUrl(data.branding?.coverUrl ?? '')
        setLogoUrl(data.branding?.logoUrl ?? '')
        setPhone(formatUzPhone(data.contacts?.phone ?? ''))
        setEmail(data.contacts?.email ?? '')
        setTelegram(data.contacts?.telegram ?? '')
        setShortDesc(data.description?.short ?? '')
        setFullDesc(data.description?.full ?? '')
      } else {
        setClinic(null)
      }
    } catch {
      setClinic(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchClinic()
  }, [fetchClinic])

  const handleImagePick = async (kind: 'cover' | 'logo', file: File | undefined) => {
    if (!file) return
    setError('')
    if (file.size > MAX_IMAGE_BYTES) {
      setError('Fayl hajmi 15MB dan katta bo‘lmasligi kerak')
      toast('Fayl hajmi 15MB dan katta bo‘lmasligi kerak', 'error')
      return
    }
    setUploading(kind)
    try {
      const url = await uploadClinicImage(file)
      if (kind === 'cover') setCoverUrl(url)
      else setLogoUrl(url)
      toast(t.clinicInfo.imageUploadSuccess)
    } catch (e) {
      const msg = e instanceof Error ? e.message : t.onboarding.uploadFailed
      setError(msg)
      toast(msg, 'error')
    } finally {
      setUploading(null)
      if (kind === 'cover' && coverInputRef.current) coverInputRef.current.value = ''
      if (kind === 'logo' && logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const body = {
        branding: {
          coverUrl: coverUrl.trim() || null,
          logoUrl: logoUrl.trim() || null,
        },
        contacts: {
          phone: uzPhoneOrNull(phone),
          email: email.trim() || null,
          telegram: telegram.trim() || null,
        },
        description: {
          short: shortDesc.trim() || null,
          full: fullDesc.trim() || null,
        },
      }
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to update')
        return
      }
      fetchClinic()
      toast(t.clinicInfo.updatedSuccess)
    } catch {
      setError('Network error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="sy-skeleton h-10 w-56 rounded-lg" />
        <div className="sy-skeleton h-[420px] w-full rounded-xl" />
      </div>
    )
  }

  if (!clinic) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-16">
        <p className="text-sm text-slate-600">Could not load clinic.</p>
      </div>
    )
  }

  const busy = saving || uploading !== null

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-col rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="border-b border-slate-100 px-4 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">{t.clinicInfo.title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{t.clinicInfo.subtitle}</p>
      </div>

      <div className="space-y-5 px-4 py-4">
        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.clinicInfo.branding}
          </p>

          <input
            ref={coverInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES}
            className="hidden"
            onChange={(e) => handleImagePick('cover', e.target.files?.[0])}
          />
          <input
            ref={logoInputRef}
            type="file"
            accept={ACCEPTED_IMAGE_TYPES}
            className="hidden"
            onChange={(e) => handleImagePick('logo', e.target.files?.[0])}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ImageUploadRow
              label={t.clinicInfo.coverImage}
              hasFile={Boolean(coverUrl.trim())}
              uploading={uploading === 'cover'}
              disabled={busy}
              uploadLabel={t.clinicInfo.uploadCover}
              uploadingLabel={t.clinicInfo.uploadingImage}
              changeLabel={t.clinicInfo.changeImage}
              removeLabel={t.clinicInfo.removeImage}
              onPick={() => coverInputRef.current?.click()}
              onRemove={() => setCoverUrl('')}
            />

            <ImageUploadRow
              label={t.clinicInfo.logoImage}
              hasFile={Boolean(logoUrl.trim())}
              uploading={uploading === 'logo'}
              disabled={busy}
              uploadLabel={t.clinicInfo.uploadLogo}
              uploadingLabel={t.clinicInfo.uploadingImage}
              changeLabel={t.clinicInfo.changeImage}
              removeLabel={t.clinicInfo.removeImage}
              onPick={() => logoInputRef.current?.click()}
              onRemove={() => setLogoUrl('')}
            />
          </div>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.clinicInfo.contacts}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.clinicInfo.phone}>
              <Input
                value={phone}
                onChange={(e) => setPhone(formatUzPhone(e.target.value, phone))}
                placeholder="+998 99 999 99 99"
                inputMode="tel"
                autoComplete="tel"
                className="h-10"
                disabled={busy}
              />
            </Field>
            <Field label={t.clinicInfo.email}>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.clinicInfo.placeholderEmail}
                className="h-10"
                disabled={busy}
              />
            </Field>
          </div>
          <Field label={t.clinicInfo.telegram}>
            <Input
              value={telegram}
              onChange={(e) => setTelegram(e.target.value)}
              placeholder={t.clinicInfo.placeholderTelegram}
              className="h-10"
              disabled={busy}
            />
          </Field>
        </section>

        <section className="space-y-3 border-t border-slate-100 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.clinicInfo.description}
          </p>
          <Field label={t.clinicInfo.shortDescription}>
            <Input
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              placeholder={t.clinicInfo.placeholderShort}
              className="h-10"
              disabled={busy}
            />
          </Field>
          <Field label={t.clinicInfo.fullDescription}>
            <textarea
              rows={5}
              value={fullDesc}
              onChange={(e) => setFullDesc(e.target.value)}
              placeholder={t.clinicInfo.placeholderFull}
              disabled={busy}
              className="flex min-h-[120px] w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </Field>
        </section>
      </div>

      <div className="border-t border-slate-200 px-4 py-3.5">
        <Button
          type="submit"
          disabled={busy}
          className="h-10 w-full bg-blue-700 hover:bg-blue-800 sm:w-auto sm:min-w-[160px]"
        >
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          {t.clinicInfo.save}
        </Button>
      </div>
    </form>
  )
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-slate-700">{label}</Label>
      {children}
    </div>
  )
}

function ImageUploadRow({
  label,
  hasFile,
  uploading,
  disabled,
  uploadLabel,
  uploadingLabel,
  changeLabel,
  removeLabel,
  onPick,
  onRemove,
}: {
  label: string
  hasFile: boolean
  uploading: boolean
  disabled?: boolean
  uploadLabel: string
  uploadingLabel: string
  changeLabel: string
  removeLabel: string
  onPick: () => void
  onRemove: () => void
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm font-medium text-slate-700">{label}</Label>
      {hasFile ? (
        <div className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2">
          <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">
            ✓ {uploadLabel}
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={onPick}
            title={changeLabel}
            className="shrink-0 rounded-md px-1.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
          >
            {changeLabel}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onRemove}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label={removeLabel}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={onPick}
          className={cn(
            'flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600 transition-colors',
            'hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-700',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
              <span>{uploadingLabel}</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" size={16} variant="Linear" />
              <span>{uploadLabel}</span>
            </>
          )}
        </button>
      )}
    </div>
  )
}
