'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Plus,
  Trash2,
  Play,
  Ban,
  Eye,
  Search,
  MoreVertical,
} from '@/components/icons'
import { AdminDetailsModal, type Admin } from './admin-details-modal'
import { CreateAdminModal } from './create-admin-modal'
import { cn } from '@/lib/utils'

interface ClinicData {
  owners?: Array<{
    _id: string
    role: string
    userName: string
    displayName: string
    addedAt: string
    isActive: boolean
    lastLoginAt: string | null
  }>
  plan?: { limits: { maxAdmins: number } }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function initials(name?: string) {
  if (!name) return 'A'
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'A'
  )
}

export function AdminsTab() {
  const { t } = useLanguage()
  const { toast } = useToast()
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null)
  const [detailsAdmin, setDetailsAdmin] = useState<Admin | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const fetchMyClinic = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, { headers: getAuthHeaders() })
      if (!res.ok) {
        setClinic(null)
        return
      }
      const json = await res.json()
      if (json.success && json.data) setClinic(json.data)
      else setClinic(null)
    } catch {
      setClinic(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMyClinic()
  }, [fetchMyClinic])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node
      if (!menuRef.current?.contains(target) && !popoverRef.current?.contains(target)) {
        setOpenMenuId(null)
        setMenuAnchor(null)
        setDeleteConfirmId(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const rawAdmins = clinic?.owners ?? []
  const maxAdmins = clinic?.plan?.limits?.maxAdmins ?? 1
  const isLimitReached = rawAdmins.length >= maxAdmins

  const filteredAdmins = rawAdmins.filter((a) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      (a.displayName ?? '').toLowerCase().includes(q) ||
      (a.userName ?? '').toLowerCase().includes(q)
    )
  })

  const openDetails = (admin: Admin) => {
    setDetailsAdmin(admin)
    setOpenMenuId(null)
    setMenuAnchor(null)
  }

  const handleAdminCreated = () => {
    setModalOpen(false)
    fetchMyClinic()
    toast(t.accounts.createSuccess)
  }

  const handleSetStatus = async (ownerId: string, isActive: boolean) => {
    setActionLoading(ownerId)
    setOpenMenuId(null)
    setMenuAnchor(null)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/owners/${ownerId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isActive }),
      })
      const data = await res.json()
      if (res.ok) {
        fetchMyClinic()
        toast(isActive ? t.accounts.setActive : t.accounts.setInactive)
      } else {
        toast(data.error || 'Failed', 'error')
      }
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (ownerId: string) => {
    setActionLoading(ownerId)
    setDeleteConfirmId(null)
    setOpenMenuId(null)
    setMenuAnchor(null)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/owners/${ownerId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await res.json()
      if (res.ok) {
        fetchMyClinic()
        toast(t.accounts.deleteSuccess)
      } else {
        toast(data.error || 'Failed', 'error')
      }
    } finally {
      setActionLoading(null)
    }
  }

  const roleLabel = (role: string) =>
    role === 'owner'
      ? t.accounts.roleOwner
      : role === 'super_admin'
        ? t.accounts.roleSuperAdmin
        : t.accounts.admins

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="sy-skeleton h-10 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="sy-skeleton h-44 rounded-xl" />
          <div className="sy-skeleton h-44 rounded-xl" />
          <div className="sy-skeleton h-44 rounded-xl" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          {t.accounts.admins}{' '}
          <span className="font-normal text-slate-500">{filteredAdmins.length}</span>
        </h2>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t.accounts.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
          <Button
            onClick={() => setModalOpen(true)}
            disabled={isLimitReached}
            className="h-10 shrink-0 gap-2 bg-blue-700 hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {t.accounts.addAdmin}
          </Button>
        </div>
      </div>

      {isLimitReached ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {t.accounts.planLimitAdmins.replace('{max}', String(maxAdmins))}{' '}
          <a
            href="https://t.me/shifoyol_admin"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-700 hover:underline"
          >
            {t.accounts.contactAdminToAdd}
          </a>
        </div>
      ) : null}

      {filteredAdmins.length === 0 ? (
        <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
            <p className="text-sm font-semibold text-slate-900">{t.accounts.admins}</p>
            <p className="mt-1 text-xs text-slate-500">—</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredAdmins.map((admin) => {
            const name = admin.displayName || admin.userName
            return (
              <Card
                key={admin._id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700">
                      {initials(name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{name}</p>
                          <p className="truncate text-xs text-slate-500">@{admin.userName}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                              admin.isActive
                                ? 'border-green-200 bg-green-50 text-green-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            )}
                          >
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                admin.isActive ? 'bg-green-500' : 'bg-slate-400'
                              )}
                            />
                            {admin.isActive ? t.accounts.active : t.accounts.inactive}
                          </span>
                          <div ref={openMenuId === admin._id ? menuRef : undefined}>
                            <button
                              type="button"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                              disabled={!!actionLoading}
                              onClick={(e) => {
                                if (openMenuId === admin._id) {
                                  setOpenMenuId(null)
                                  setMenuAnchor(null)
                                } else {
                                  const rect = (
                                    e.currentTarget as HTMLElement
                                  ).getBoundingClientRect()
                                  setMenuAnchor({
                                    top: rect.bottom + 4,
                                    right: window.innerWidth - rect.right,
                                  })
                                  setOpenMenuId(admin._id)
                                }
                              }}
                            >
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                            {t.accounts.role}
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-800">
                            {roleLabel(admin.role)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                            {t.accounts.lastLogin}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-medium text-slate-800">
                            {admin.lastLoginAt
                              ? new Date(admin.lastLoginAt).toLocaleDateString()
                              : '—'}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {typeof document !== 'undefined' &&
        openMenuId &&
        menuAnchor &&
        (() => {
          const admin = rawAdmins.find((a) => a._id === openMenuId)
          if (!admin) return null
          const isOwner = admin.role === 'owner'
          return createPortal(
            <div
              ref={popoverRef}
              className="fixed z-[9999] w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl"
              style={{ top: menuAnchor.top, right: menuAnchor.right, left: 'auto' }}
            >
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => openDetails(admin)}
              >
                <Eye className="h-4 w-4 text-blue-700" />
                {t.accounts.viewDetails}
              </button>
              {!isOwner ? (
                <>
                  {admin.isActive ? (
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-amber-700 hover:bg-amber-50"
                      onClick={() => handleSetStatus(admin._id, false)}
                      disabled={actionLoading === admin._id}
                    >
                      <Ban className="h-4 w-4" />
                      {t.accounts.setInactive}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-green-700 hover:bg-green-50"
                      onClick={() => handleSetStatus(admin._id, true)}
                      disabled={actionLoading === admin._id}
                    >
                      <Play className="h-4 w-4" />
                      {t.accounts.setActive}
                    </button>
                  )}
                  {deleteConfirmId === admin._id ? (
                    <div className="space-y-2.5 border-t border-slate-100 px-4 py-3">
                      <p className="text-xs font-medium text-slate-700">{t.accounts.deleteConfirm}</p>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8 flex-1"
                          onClick={() => handleDelete(admin._id)}
                          disabled={actionLoading === admin._id}
                        >
                          {t.accounts.delete}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => setDeleteConfirmId(null)}
                        >
                          {t.doctors.cancel}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"
                      onClick={() => setDeleteConfirmId(admin._id)}
                      disabled={actionLoading === admin._id}
                    >
                      <Trash2 className="h-4 w-4" />
                      {t.accounts.delete}
                    </button>
                  )}
                </>
              ) : null}
            </div>,
            document.body
          )
        })()}

      <AdminDetailsModal admin={detailsAdmin} onClose={() => setDetailsAdmin(null)} />

      <CreateAdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={handleAdminCreated}
      />
    </div>
  )
}
