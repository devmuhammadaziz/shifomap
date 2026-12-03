'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import { uploadClinicImage } from '@/lib/clinic-onboarding'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { X, Loader2, Plus } from '@/components/icons'
import { cn } from '@/lib/utils'

const PANEL_WIDTH = 'min(100%, 48rem)'
const CLOSE_MS = 320
const OPEN_MS = 420
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif'
const MAX_IMAGE_BYTES = 15 * 1024 * 1024

export interface BranchOption {
  _id: string
  name: string
}

export interface DoctorForEdit {
  _id: string
  fullName: string
  username: string
  specialty: string
  bio: string
  branchIds: string[]
  isActive: boolean
  avatarUrl?: string | null
}

interface CreateDoctorModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
  branches: BranchOption[]
  editDoctor?: DoctorForEdit | null
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export function CreateDoctorModal({
  open,
  onClose,
  onSuccess,
  branches,
  editDoctor,
}: CreateDoctorModalProps) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const imageInputRef = useRef<HTMLInputElement>(null)

  const [mounted, setMounted] = useState(false)
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const [loading, setLoading] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState('')
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [bio, setBio] = useState('')
  const [password, setPassword] = useState('')
  const [branchId, setBranchId] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')

  const isEdit = !!editDoctor?._id
  const hasBranches = branches.length > 0
  const visible = open || closing
  const panelOpen = open && !closing && entered
  const busy = loading || uploadingImage

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) {
      setError('')
      setEntered(false)
      return
    }
    if (editDoctor) {
      setFullName(editDoctor.fullName)
      setUsername(editDoctor.username)
      setSpecialty(editDoctor.specialty)
      setBio(editDoctor.bio ?? '')
      setPassword('')
      setBranchId(editDoctor.branchIds?.[0] ?? '')
      setAvatarUrl(editDoctor.avatarUrl ?? '')
    } else {
      setFullName('')
      setUsername('')
      setSpecialty('')
      setBio('')
      setPassword('')
      setBranchId(branches[0]?._id ?? '')
      setAvatarUrl('')
    }
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [open, editDoctor, branches])

  const closePanel = useCallback(() => {
    setClosing(true)
    setEntered(false)
    const id = setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
    return () => clearTimeout(id)
  }, [onClose])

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
      setAvatarUrl(url)
      toast(t.doctors.imageUploadSuccess)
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
    if (!hasBranches && !isEdit) {
      setError(t.doctors.noBranchAlert)
      return
    }
    const selectedBranch = branchId || branches[0]?._id
    if (!selectedBranch && !isEdit) {
      setError(t.doctors.noBranchAlert)
      return
    }
    setLoading(true)
    try {
      if (isEdit && editDoctor?._id) {
        const payload: Record<string, string | null> = {
          fullName: fullName.trim(),
          username: username.trim(),
          specialty: specialty.trim(),
          bio: bio.trim(),
          branchId: selectedBranch,
          avatarUrl: avatarUrl.trim() || null,
        }
        if (password.trim()) payload.password = password.trim()
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/doctors/${editDoctor._id}`,
          { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify(payload) }
        )
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Failed to update doctor')
          setLoading(false)
          return
        }
      } else {
        if (!password.trim()) {
          setError('Password is required')
          setLoading(false)
          return
        }
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/doctors`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            fullName: fullName.trim(),
            username: username.trim(),
            specialty: specialty.trim(),
            bio: bio.trim(),
            password: password.trim(),
            branchId: selectedBranch,
            avatarUrl: avatarUrl.trim() || null,
          }),
        })
        const data = await res.json()
        if (!res.ok) {
          setError(data.error || 'Failed to create doctor')
          setLoading(false)
          return
        }
      }
      onSuccess()
      setLoading(false)
      closePanel()
    } catch {
      setError('Network error')
      setLoading(false)
    }
  }

  if (!mounted || !visible) return null

  const duration = panelOpen ? OPEN_MS : CLOSE_MS
  const easing = panelOpen ? OPEN_EASING : CLOSE_EASING
  const branchOptions = branches.map((b) => ({ value: b._id, label: b.name }))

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
          maxWidth: '48rem',
          height: '100dvh',
          minHeight: '100dvh',
          transform: panelOpen ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
          transition: `transform ${duration}ms ${easing}`,
          willChange: 'transform',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {isEdit ? t.doctors.modalEditTitle : t.doctors.modalTitle}
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">{t.doctors.modalDesc}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closePanel}
            disabled={busy}
            className="h-9 w-9 shrink-0 rounded-lg"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-hidden px-6 py-5">
            {!hasBranches && !isEdit ? (
              <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                {t.doctors.noBranchAlert}
              </div>
            ) : null}

            {error ? (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="grid h-full grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">{t.doctors.fullName}</Label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.doctors.fullNamePlaceholder}
                    required
                    disabled={busy}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">{t.doctors.username}</Label>
                  <Input
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={t.doctors.usernamePlaceholder}
                    required
                    disabled={busy}
                    className="h-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">{t.doctors.specialty}</Label>
                  <Input
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder={t.doctors.specialtyPlaceholder}
                    required
                    disabled={busy}
                    className="h-10"
                  />
                </div>
                {hasBranches ? (
                  <div className="space-y-1.5">
                    <Label className="text-sm font-medium text-slate-700">{t.doctors.branch}</Label>
                    <SearchableSelect
                      value={branchId}
                      onValueChange={setBranchId}
                      options={branchOptions}
                      placeholder={t.doctors.selectBranch}
                      disabled={busy}
                    />
                  </div>
                ) : null}
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">{t.doctors.avatar}</Label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept={ACCEPTED_IMAGE_TYPES}
                    className="hidden"
                    onChange={(e) => handleImagePick(e.target.files?.[0])}
                  />
                  {avatarUrl.trim() ? (
                    <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={avatarUrl}
                        alt=""
                        className="h-7 w-7 rounded-md object-cover"
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">
                        ✓ {t.doctors.uploadAvatar}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => imageInputRef.current?.click()}
                        className="shrink-0 rounded-md px-1.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        {t.doctors.changeImage}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setAvatarUrl('')}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                        aria-label={t.doctors.removeImage}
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
                        'flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-medium text-slate-600 transition-colors',
                        'hover:border-blue-700 hover:bg-blue-50/40 hover:text-blue-700',
                        busy && 'cursor-not-allowed opacity-60'
                      )}
                    >
                      {uploadingImage ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                          <span>{t.doctors.uploadingImage}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" size={16} variant="Linear" />
                          <span>{t.doctors.uploadAvatar}</span>
                        </>
                      )}
                    </button>
                  )}
                  <p className="text-xs text-slate-400">{t.doctors.imageHint}</p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">{t.doctors.bio}</Label>
                  <Input
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder={t.doctors.bioPlaceholder}
                    disabled={busy}
                    className="h-10"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-slate-700">
                    {t.doctors.password}
                    {isEdit ? (
                      <span className="ml-1 text-xs font-normal text-slate-500">
                        ({t.doctors.passwordOptionalHint})
                      </span>
                    ) : null}
                  </Label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.doctors.passwordPlaceholder}
                    required={!isEdit}
                    disabled={busy}
                    minLength={8}
                    className="h-10"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-6 py-4">
            <Button type="button" variant="outline" onClick={closePanel} disabled={busy}>
              {t.doctors.cancel}
            </Button>
            <Button
              type="submit"
              disabled={busy || (!hasBranches && !isEdit)}
              className="bg-blue-700 hover:bg-blue-800"
            >
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isEdit ? t.doctors.save : t.doctors.create}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(panelContent, document.body)
}
