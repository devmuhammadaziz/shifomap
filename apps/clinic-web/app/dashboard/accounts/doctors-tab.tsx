'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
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
  House,
  MoreVertical,
  Pencil,
} from '@/components/icons'
import { useToast } from '@/contexts/toast-context'
import { CreateDoctorModal, type DoctorForEdit } from '../doctors/create-doctor-modal'
import { DoctorDetailsModal } from '../doctors/doctor-details-modal'
import { cn } from '@/lib/utils'

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=200&h=200&fit=crop'

interface Doctor {
  _id: string
  fullName: string
  username: string
  specialty: string
  bio: string
  avatarUrl: string | null
  branchIds: string[]
  serviceIds?: string[]
  isActive: boolean
  homeVisitEnabled?: boolean
  lastLoginAt?: string | null
  createdAt?: string
  updatedAt?: string
}

interface Branch {
  _id: string
  name: string
}

interface Service {
  _id: string
  title: string
}

interface ClinicData {
  branches?: Branch[]
  doctors?: Doctor[]
  services?: Service[]
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

const HOME_VISIT_TEXT = {
  uz: {
    column: 'Uyga chaqirish',
    allowed: 'Ruxsat',
    blocked: "Yo'q",
    toggleLabel: (name: string) => `${name}: uyga chaqirish`,
    enableAll: 'Hammasini ruxsat',
    disableAll: "Hammasini o'chirish",
    summary: (n: number, total: number) => `Uyga chaqirish: ${total} tadan ${n} ta`,
    enabledOne: (name: string) => `${name} endi uyga chaqirilishi mumkin`,
    disabledOne: (name: string) => `${name}ni endi uyga chaqirib bo'lmaydi`,
    allEnabled: 'Barcha shifokorlarni uyga chaqirish yoqildi',
    allDisabled: "Barcha shifokorlarni uyga chaqirish o'chirildi",
    error: "Saqlab bo'lmadi. Qaytadan urinib ko'ring.",
  },
  ru: {
    column: 'Вызов на дом',
    allowed: 'Да',
    blocked: 'Нет',
    toggleLabel: (name: string) => `${name}: вызов на дом`,
    enableAll: 'Разрешить всем',
    disableAll: 'Запретить всем',
    summary: (n: number, total: number) => `Вызов на дом: ${n} из ${total}`,
    enabledOne: (name: string) => `${name}: вызов на дом разрешён`,
    disabledOne: (name: string) => `${name}: вызов на дом запрещён`,
    allEnabled: 'Вызов на дом включён для всех врачей',
    allDisabled: 'Вызов на дом выключен для всех врачей',
    error: 'Не удалось сохранить. Попробуйте ещё раз.',
  },
} as const

export function DoctorsTab() {
  const { t, language } = useLanguage()
  const hv = HOME_VISIT_TEXT[language === 'ru' ? 'ru' : 'uz']
  const { toast } = useToast()
  const [homeVisitBusy, setHomeVisitBusy] = useState<string | null>(null)
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editDoctor, setEditDoctor] = useState<DoctorForEdit | null>(null)
  const [detailsDoctor, setDetailsDoctor] = useState<Doctor | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null)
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

  const doctors = clinic?.doctors ?? []
  const branches = clinic?.branches ?? []
  const hasBranches = branches.length > 0
  const branchNames: Record<string, string> = (clinic?.branches ?? []).reduce(
    (acc, b) => ({ ...acc, [b._id]: b.name }),
    {}
  )
  const serviceNames: Record<string, string> = (clinic?.services ?? []).reduce(
    (acc, s) => ({ ...acc, [s._id]: s.title }),
    {}
  )

  const filteredDoctors = doctors.filter((d) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      (d.fullName ?? '').toLowerCase().includes(q) ||
      (d.username ?? '').toLowerCase().includes(q) ||
      (d.specialty ?? '').toLowerCase().includes(q)
    )
  })

  const handleDoctorCreated = () => {
    setModalOpen(false)
    setEditDoctor(null)
    fetchMyClinic()
  }

  const openCreate = () => {
    setEditDoctor(null)
    setModalOpen(true)
  }

  const openEdit = (doctor: Doctor) => {
    setEditDoctor({
      _id: doctor._id,
      fullName: doctor.fullName,
      username: doctor.username,
      specialty: doctor.specialty,
      bio: doctor.bio ?? '',
      branchIds: doctor.branchIds ?? [],
      isActive: doctor.isActive,
      avatarUrl: doctor.avatarUrl,
    })
    setModalOpen(true)
    setOpenMenuId(null)
    setMenuAnchor(null)
  }

  const openDetails = (doctor: Doctor) => {
    setDetailsDoctor(doctor)
    setOpenMenuId(null)
    setMenuAnchor(null)
  }

  const handleSetStatus = async (doctorId: string, isActive: boolean) => {
    setActionLoading(doctorId)
    setOpenMenuId(null)
    setMenuAnchor(null)
    try {
      const res = await fetch(
        `${getApiUrl()}/v1/clinics/my-clinic/doctors/${doctorId}/status`,
        { method: 'PATCH', headers: getAuthHeaders(), body: JSON.stringify({ isActive }) }
      )
      if (res.ok) {
        fetchMyClinic()
        toast(isActive ? t.doctors.setActive : t.doctors.setInactive)
      }
    } finally {
      setActionLoading(null)
    }
  }

  const setDoctorHomeVisit = async (doctor: Doctor, enabled: boolean) => {
    setHomeVisitBusy(doctor._id)
    setClinic((c) =>
      c
        ? {
            ...c,
            doctors: (c.doctors ?? []).map((d) =>
              d._id === doctor._id ? { ...d, homeVisitEnabled: enabled } : d
            ),
          }
        : c
    )
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/doctors/${doctor._id}/home-visit`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ enabled }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) throw new Error(json?.error || hv.error)
      toast(enabled ? hv.enabledOne(doctor.fullName) : hv.disabledOne(doctor.fullName))
    } catch (e) {
      toast((e as Error).message || hv.error, 'error')
      fetchMyClinic()
    } finally {
      setHomeVisitBusy(null)
    }
  }

  const setAllHomeVisit = async (enabled: boolean) => {
    setHomeVisitBusy('all')
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/doctors/home-visit`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ enabled }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json?.success) throw new Error(json?.error || hv.error)
      toast(enabled ? hv.allEnabled : hv.allDisabled)
      await fetchMyClinic()
    } catch (e) {
      toast((e as Error).message || hv.error, 'error')
    } finally {
      setHomeVisitBusy(null)
    }
  }

  const handleDelete = async (doctorId: string) => {
    setActionLoading(doctorId)
    setDeleteConfirmId(null)
    setOpenMenuId(null)
    setMenuAnchor(null)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/doctors/${doctorId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      if (res.ok) {
        fetchMyClinic()
        toast(t.doctors.delete)
      }
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="sy-skeleton h-10 w-full rounded-lg" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="sy-skeleton h-48 rounded-xl" />
          <div className="sy-skeleton h-48 rounded-xl" />
          <div className="sy-skeleton h-48 rounded-xl" />
        </div>
      </div>
    )
  }

  if (!hasBranches) {
    return (
      <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
        <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
          <p className="text-sm font-semibold text-slate-900">{t.doctors.emptyTitle}</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">{t.doctors.noBranchAlert}</p>
        </CardContent>
      </Card>
    )
  }

  const enabledCount = doctors.filter((d) => d.homeVisitEnabled !== false).length

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          {t.accounts.doctors}{' '}
          <span className="font-normal text-slate-500">{filteredDoctors.length}</span>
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
            onClick={openCreate}
            className="h-10 shrink-0 gap-2 bg-blue-700 hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {t.accounts.addDoctor}
          </Button>
        </div>
      </div>

      {doctors.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:mr-auto">
            <House className="h-4 w-4 text-blue-700" size={16} variant="Bold" />
            {hv.summary(enabledCount, doctors.length)}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 border-slate-200"
            disabled={homeVisitBusy !== null || enabledCount === doctors.length}
            onClick={() => void setAllHomeVisit(true)}
          >
            {hv.enableAll}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 border-slate-200"
            disabled={homeVisitBusy !== null || enabledCount === 0}
            onClick={() => void setAllHomeVisit(false)}
          >
            {hv.disableAll}
          </Button>
        </div>
      ) : null}

      {filteredDoctors.length === 0 ? (
        <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
            <p className="text-sm font-semibold text-slate-900">{t.doctors.emptyTitle}</p>
            <p className="mt-1 text-xs text-slate-500">{t.doctors.emptyDesc}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filteredDoctors.map((doctor) => {
            const avatarUrl = doctor.avatarUrl || DEFAULT_AVATAR
            const branchId = doctor.branchIds?.[0]
            const branchName = branchId ? branchNames[branchId] ?? '—' : '—'
            const homeOn = doctor.homeVisitEnabled !== false
            return (
              <Card
                key={doctor._id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={avatarUrl}
                      alt={doctor.fullName}
                      className="h-10 w-10 shrink-0 rounded-full border border-slate-200 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {doctor.fullName}
                          </p>
                          <p className="truncate text-xs text-slate-500">@{doctor.username}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                              doctor.isActive
                                ? 'border-green-200 bg-green-50 text-green-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            )}
                          >
                            <span
                              className={cn(
                                'h-1 w-1 rounded-full',
                                doctor.isActive ? 'bg-green-500' : 'bg-slate-400'
                              )}
                            />
                            {doctor.isActive ? t.accounts.active : t.accounts.inactive}
                          </span>
                          <div ref={openMenuId === doctor._id ? menuRef : undefined}>
                            <button
                              type="button"
                              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                              disabled={!!actionLoading}
                              onClick={(e) => {
                                if (openMenuId === doctor._id) {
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
                                  setOpenMenuId(doctor._id)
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
                            {t.doctors.specialty}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-medium text-slate-800">
                            {doctor.specialty || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                            {t.doctors.branch}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-medium text-slate-800">
                            {branchName}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">{hv.column}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={homeOn}
                          aria-label={hv.toggleLabel(doctor.fullName)}
                          disabled={homeVisitBusy !== null}
                          onClick={() => void setDoctorHomeVisit(doctor, !homeOn)}
                          className={cn(
                            'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
                            homeOn ? 'bg-blue-700' : 'bg-slate-300'
                          )}
                        >
                          <span
                            className={cn(
                              'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform',
                              homeOn ? 'translate-x-4.5' : 'translate-x-0.5'
                            )}
                            style={{
                              transform: homeOn ? 'translateX(16px)' : 'translateX(2px)',
                            }}
                          />
                        </button>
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
          const doctor = doctors.find((d) => d._id === openMenuId)
          if (!doctor) return null
          return createPortal(
            <div
              ref={popoverRef}
              className="fixed z-[9999] w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl"
              style={{ top: menuAnchor.top, right: menuAnchor.right, left: 'auto' }}
            >
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => openDetails(doctor)}
              >
                <Eye className="h-4 w-4 text-blue-700" />
                {t.accounts.viewDetails}
              </button>
              <button
                type="button"
                className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                onClick={() => openEdit(doctor)}
              >
                <Pencil className="h-4 w-4 text-blue-700" />
                {t.accounts.edit}
              </button>
              {doctor.isActive ? (
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-amber-700 hover:bg-amber-50"
                  onClick={() => handleSetStatus(doctor._id, false)}
                  disabled={actionLoading === doctor._id}
                >
                  <Ban className="h-4 w-4" />
                  {t.doctors.setInactive}
                </button>
              ) : (
                <button
                  type="button"
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium text-green-700 hover:bg-green-50"
                  onClick={() => handleSetStatus(doctor._id, true)}
                  disabled={actionLoading === doctor._id}
                >
                  <Play className="h-4 w-4" />
                  {t.doctors.setActive}
                </button>
              )}
              {deleteConfirmId === doctor._id ? (
                <div className="space-y-2.5 border-t border-slate-100 px-4 py-3">
                  <p className="text-xs font-medium text-slate-700">{t.doctors.deleteConfirm}</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 flex-1"
                      onClick={() => handleDelete(doctor._id)}
                      disabled={actionLoading === doctor._id}
                    >
                      {t.doctors.delete}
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
                  onClick={() => setDeleteConfirmId(doctor._id)}
                  disabled={actionLoading === doctor._id}
                >
                  <Trash2 className="h-4 w-4" />
                  {t.doctors.delete}
                </button>
              )}
            </div>,
            document.body
          )
        })()}

      <CreateDoctorModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditDoctor(null)
        }}
        onSuccess={handleDoctorCreated}
        branches={branches}
        editDoctor={editDoctor}
      />

      <DoctorDetailsModal
        doctor={detailsDoctor}
        branchNames={branchNames}
        serviceNames={serviceNames}
        onClose={() => setDetailsDoctor(null)}
      />
    </div>
  )
}
