'use client'

import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { X, Loader2 } from '@/components/icons'

const PANEL_WIDTH = 'min(100%, 36rem)'
const CLOSE_MS = 320
const OPEN_MS = 420
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

interface CreateAdminModalProps {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

export function CreateAdminModal({ open, onClose, onSuccess }: CreateAdminModalProps) {
  const { t } = useLanguage()
  const [mounted, setMounted] = useState(false)
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')

  const visible = open || closing
  const panelOpen = open && !closing && entered

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) {
      setError('')
      setDisplayName('')
      setUserName('')
      setPassword('')
      setEntered(false)
      return
    }
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [open])

  const closePanel = useCallback(() => {
    setClosing(true)
    setEntered(false)
    const id = setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
    return () => clearTimeout(id)
  }, [onClose])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!displayName.trim()) {
      setError('Display name is required')
      return
    }
    if (!userName.trim()) {
      setError('Username is required')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters')
      return
    }
    setLoading(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/owners`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          displayName: displayName.trim(),
          userName: userName.trim(),
          password,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Failed to add admin')
        setLoading(false)
        return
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
          maxWidth: '36rem',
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
            <h2 className="text-lg font-semibold text-slate-900">{t.accounts.modalTitle}</h2>
            <p className="mt-0.5 text-sm text-slate-500">{t.accounts.modalDesc}</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={closePanel}
            disabled={loading}
            className="h-9 w-9 shrink-0 rounded-lg"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex flex-1 flex-col justify-start gap-5 overflow-hidden px-6 py-5">
            {error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">{t.accounts.displayName}</Label>
              <Input
                type="text"
                placeholder={t.accounts.displayNamePlaceholder}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10"
                autoComplete="name"
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">{t.accounts.userName}</Label>
              <Input
                type="text"
                placeholder={t.accounts.userNamePlaceholder}
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                className="h-10"
                autoComplete="username"
                disabled={loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-slate-700">{t.accounts.password}</Label>
              <Input
                type="password"
                placeholder={t.accounts.passwordPlaceholder}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10"
                autoComplete="new-password"
                minLength={8}
                disabled={loading}
              />
              <p className="text-xs text-slate-500">Min 8 characters</p>
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-6 py-4">
            <Button type="button" variant="outline" onClick={closePanel} disabled={loading}>
              {t.doctors.cancel}
            </Button>
            <Button type="submit" disabled={loading} className="bg-blue-700 hover:bg-blue-800">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t.accounts.create}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )

  return createPortal(panelContent, document.body)
}
