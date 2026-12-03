'use client'

import dynamic from 'next/dynamic'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageHeader } from '@/components/page-header'
import {
  IconSliders,
  IconMapPinned,
  Clock,
  Plus,
  Trash2,
  Play,
  Ban,
  Eye,
  Search,
  MapPin,
  Phone,
  MoreVertical,
  Pencil,
  X,
} from '@/components/icons'
import { CreateBranchModal, type BranchForEdit } from './create-branch-modal'
import { formatUzPhone } from '@/lib/uz-phone'
import { BranchDetailsModal } from './branch-details-modal'

const BranchesMap = dynamic(() => import('./branches-map').then((m) => ({ default: m.BranchesMap })), {
  ssr: false,
  loading: () => (
    <div className="flex h-[320px] items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-500">
      Map loading…
    </div>
  ),
})

interface Branch {
  _id: string
  name: string
  phone: string
  address: {
    city: string
    street: string
    geo: { lat: number; lng: number }
  }
  workingHours: Array<{ day: number; from: string; to: string }>
  isActive: boolean
}

interface ClinicData {
  branches?: Branch[]
  plan?: {
    type: string
    limits: {
      maxBranches: number
      maxServices: number
      maxAdmins: number
    }
  }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

type StatusFilter = 'all' | 'active' | 'inactive'

interface BranchesPageProps {
  embedded?: boolean
}

export default function BranchesPage({ embedded }: BranchesPageProps) {
  const { t } = useLanguage()
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editBranch, setEditBranch] = useState<BranchForEdit | null>(null)
  const [detailsBranch, setDetailsBranch] = useState<Branch | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [cityFilter, setCityFilter] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; right: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  const fetchMyClinic = useCallback(async () => {
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
        headers: getAuthHeaders(),
      })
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
      const inTrigger = menuRef.current?.contains(target)
      const inPopover = popoverRef.current?.contains(target)
      if (!inTrigger && !inPopover) {
        setOpenMenuId(null)
        setMenuAnchor(null)
        setDeleteConfirmId(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const rawBranches = clinic?.branches ?? []
  const maxBranches = clinic?.plan?.limits?.maxBranches ?? 1
  const isLimitReached = rawBranches.length >= maxBranches

  const cities = useMemo(
    () => Array.from(new Set(rawBranches.map((b) => b.address.city).filter(Boolean))).sort(),
    [rawBranches]
  )

  const filteredBranches = useMemo(() => {
    let list = rawBranches
    if (statusFilter === 'active') list = list.filter((b) => b.isActive)
    if (statusFilter === 'inactive') list = list.filter((b) => !b.isActive)
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.phone.toLowerCase().includes(q) ||
          b.address.city.toLowerCase().includes(q) ||
          b.address.street.toLowerCase().includes(q)
      )
    }
    if (cityFilter) list = list.filter((b) => b.address.city === cityFilter)
    return list
  }, [rawBranches, statusFilter, searchQuery, cityFilter])

  const handleBranchCreated = () => {
    setModalOpen(false)
    setEditBranch(null)
    fetchMyClinic()
  }

  const openCreate = () => {
    setEditBranch(null)
    setModalOpen(true)
  }

  const openEdit = (branch: Branch) => {
    setEditBranch(branch)
    setModalOpen(true)
  }

  const handleSetStatus = async (branchId: string, isActive: boolean) => {
    setActionLoading(branchId)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/branches/${branchId}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ isActive }),
      })
      if (res.ok) fetchMyClinic()
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (branchId: string) => {
    setActionLoading(branchId)
    setDeleteConfirmId(null)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/branches/${branchId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      if (res.ok) fetchMyClinic()
    } finally {
      setActionLoading(null)
    }
  }

  const hasBranches = rawBranches.length > 0
  const menuBranch = useMemo(
    () => (openMenuId ? rawBranches.find((b) => b._id === openMenuId) ?? null : null),
    [openMenuId, rawBranches]
  )
  const closeMenu = useCallback(() => {
    setOpenMenuId(null)
    setMenuAnchor(null)
  }, [])

  const hoursSummary = (branch: Branch) => {
    const open = branch.workingHours?.filter(Boolean) ?? []
    if (!open.length) return t.branches.closed
    const first = open[0]
    return `${open.length} kun · ${first.from}–${first.to}`
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-zinc-100" />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {!embedded && <PageHeader title={t.branches.title} subtitle={t.branches.subtitle} />}

      {isLimitReached && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {t.branches.planLimitReached.replace('{max}', String(maxBranches))}
              </p>
              <p className="mt-0.5 text-xs text-amber-700">
                {t.branches.planLimitMessage
                  .replace('{current}', String(rawBranches.length))
                  .replace('{max}', String(maxBranches))}
              </p>
            </div>
            <a
              href="https://t.me/shifoyol_admin"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800"
            >
              {t.branches.contactAdmin}
            </a>
          </div>
        </div>
      )}

      {/* Toolbar — custom Select dropdowns only (no native <select>) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3">
          <Search className="h-4 w-4 shrink-0 text-zinc-400" size={16} variant="Linear" />
          <input
            type="text"
            placeholder={t.branches.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-zinc-800 outline-none placeholder:text-zinc-400"
          />
        </div>

        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <SelectTrigger className="h-10 w-full sm:w-[140px]">
            <SelectValue placeholder={t.branches.viewAll} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t.branches.viewAll}</SelectItem>
            <SelectItem value="active">{t.branches.active}</SelectItem>
            <SelectItem value="inactive">{t.branches.inactive}</SelectItem>
          </SelectContent>
        </Select>

        <div className="relative">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-sm transition-colors sm:w-auto ${
              cityFilter
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <IconSliders className="h-4 w-4" size={16} variant="Linear" />
            {t.branches.filters}
            {cityFilter ? (
              <span className="ml-0.5 max-w-[100px] truncate text-xs font-medium">· {cityFilter}</span>
            ) : null}
          </button>
          {filtersOpen ? (
            <>
              <div className="fixed inset-0 z-10" aria-hidden onClick={() => setFiltersOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-1.5 w-64 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-zinc-100 px-3 py-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">
                    {t.branches.filters}
                  </p>
                  {cityFilter ? (
                    <button
                      type="button"
                      onClick={() => setCityFilter('')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-800"
                    >
                      <X className="h-3 w-3" size={12} variant="Linear" />
                      Reset
                    </button>
                  ) : null}
                </div>
                <div className="space-y-2 p-3">
                  <p className="text-xs font-medium text-zinc-600">{t.branches.city}</p>
                  <Select
                    value={cityFilter || '__all__'}
                    onValueChange={(v) => {
                      setCityFilter(v === '__all__' ? '' : v)
                      setFiltersOpen(false)
                    }}
                  >
                    <SelectTrigger className="h-10 w-full">
                      <SelectValue placeholder={t.branches.viewAll} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">{t.branches.viewAll}</SelectItem>
                      {cities.map((city) => (
                        <SelectItem key={city} value={city}>
                          {city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={openCreate}
          disabled={isLimitReached}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1D4ED8] px-4 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" size={16} variant="Linear" />
          {t.branches.addNew}
        </button>
      </div>

      {/* COLUMN layout: list first, map below — never side-by-side */}
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          {!hasBranches ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-zinc-50 px-4 py-16 text-center">
              <MapPin className="mb-3 h-8 w-8 text-zinc-300" size={32} variant="Linear" />
              <p className="text-sm font-semibold text-zinc-900">{t.branches.emptyTitle}</p>
              <p className="mt-1 text-sm text-zinc-500">{t.branches.emptyDesc}</p>
            </div>
          ) : null}

          {filteredBranches.map((branch) => (
            <div
              key={branch._id}
              className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3.5 transition-colors hover:border-zinc-300"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600">
                <MapPin className="h-4 w-4" size={16} variant="Bold" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-semibold text-zinc-900">{branch.name}</h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                      branch.isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-zinc-100 text-zinc-600'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        branch.isActive ? 'bg-emerald-500' : 'bg-zinc-400'
                      }`}
                    />
                    {branch.isActive ? t.branches.active : t.branches.inactive}
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                    {formatUzPhone(branch.phone)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                    {branch.address.street}, {branch.address.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" size={14} variant="Linear" />
                    {hoursSummary(branch)}
                  </span>
                </div>
              </div>
              <div className="shrink-0" ref={openMenuId === branch._id ? menuRef : undefined}>
                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-50 hover:text-zinc-700"
                  onClick={(e) => {
                    if (openMenuId === branch._id) {
                      setOpenMenuId(null)
                      setMenuAnchor(null)
                    } else {
                      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
                      setMenuAnchor({
                        top: rect.bottom + 4,
                        right: window.innerWidth - rect.right,
                      })
                      setOpenMenuId(branch._id)
                    }
                  }}
                  disabled={!!actionLoading}
                >
                  <MoreVertical className="h-4 w-4" size={16} variant="Linear" />
                </button>
              </div>
            </div>
          ))}

          {hasBranches && filteredBranches.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">Filtr bo‘yicha filial topilmadi</p>
          ) : null}
        </div>

        {/* Map — full width, always visible, below the list */}
        <div className="relative z-0 isolate overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <IconMapPinned className="h-4 w-4 text-zinc-500" size={16} variant="Linear" />
              <span className="text-sm font-medium text-zinc-900">{t.branches.mapTitle}</span>
            </div>
            <span className="text-xs text-zinc-500">{rawBranches.length} filial</span>
          </div>
          <BranchesMap branches={rawBranches} className="relative z-0 h-[360px] w-full" />
        </div>
      </div>

      {typeof document !== 'undefined' &&
        openMenuId &&
        menuAnchor &&
        menuBranch &&
        createPortal(
          <div
            ref={popoverRef}
            className="fixed z-[9999] w-56 rounded-xl border border-zinc-200 bg-white py-1 shadow-lg"
            style={{ top: menuAnchor.top, right: menuAnchor.right, left: 'auto' }}
          >
            <button
              type="button"
              className="flex w-full items-center gap-3 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
              onClick={() => {
                setDetailsBranch(menuBranch)
                closeMenu()
              }}
            >
              <Eye className="h-4 w-4 text-zinc-400" />
              {t.branches.viewDetails}
            </button>
            <a
              href={`https://yandex.com/maps/?pt=${menuBranch.address.geo.lng},${menuBranch.address.geo.lat}&z=16`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center gap-3 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
              onClick={closeMenu}
            >
              <IconMapPinned className="h-4 w-4 text-zinc-400" />
              {t.branches.openInMap}
            </a>
            <button
              type="button"
              className="flex w-full items-center gap-3 px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
              onClick={() => {
                openEdit(menuBranch)
                closeMenu()
              }}
            >
              <Pencil className="h-4 w-4 text-zinc-400" />
              {t.branches.edit}
            </button>
            {menuBranch.isActive ? (
              <button
                type="button"
                className="flex w-full items-center gap-3 px-3 py-2 text-sm text-amber-700 hover:bg-amber-50"
                onClick={() => handleSetStatus(menuBranch._id, false)}
                disabled={actionLoading === menuBranch._id}
              >
                <Ban className="h-4 w-4" />
                {t.branches.setInactive}
              </button>
            ) : (
              <button
                type="button"
                className="flex w-full items-center gap-3 px-3 py-2 text-sm text-green-700 hover:bg-green-50"
                onClick={() => handleSetStatus(menuBranch._id, true)}
                disabled={actionLoading === menuBranch._id}
              >
                <Play className="h-4 w-4" />
                {t.branches.setActive}
              </button>
            )}
            {deleteConfirmId === menuBranch._id ? (
              <div className="space-y-2 border-t border-zinc-100 px-3 py-3">
                <p className="text-xs font-medium text-zinc-700">{t.branches.deleteConfirm}</p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-8 flex-1"
                    onClick={() => handleDelete(menuBranch._id)}
                    disabled={actionLoading === menuBranch._id}
                  >
                    {t.branches.delete}
                  </Button>
                  <Button size="sm" variant="outline" className="h-8" onClick={() => setDeleteConfirmId(null)}>
                    {t.branches.cancel}
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="flex w-full items-center gap-3 border-t border-zinc-100 px-3 py-2 text-sm text-red-600 hover:bg-red-50"
                onClick={() => setDeleteConfirmId(menuBranch._id)}
                disabled={actionLoading === menuBranch._id}
              >
                <Trash2 className="h-4 w-4" />
                {t.branches.delete}
              </button>
            )}
          </div>,
          document.body
        )}

      <CreateBranchModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditBranch(null)
        }}
        onSuccess={handleBranchCreated}
        editBranch={editBranch}
      />

      <BranchDetailsModal branch={detailsBranch} onClose={() => setDetailsBranch(null)} />
    </div>
  )
}
