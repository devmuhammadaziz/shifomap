'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import Cookies from 'js-cookie'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/page-header'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Briefcase,
  Plus,
  Search,
  ArrowRight,
  Clock,
} from '@/components/icons'
import { CreateServiceModal, type ServiceForEdit } from './create-service-modal'
import { useToast } from '@/contexts/toast-context'
import { Reveal } from '@/components/motion/page-motion'
import { cn } from '@/lib/utils'

interface ServicePrice {
  amount?: number
  minAmount?: number
  maxAmount?: number
  currency: string
}

interface Service {
  _id: string
  title: string
  description: string
  serviceImage: string | null
  categoryId: string
  durationMin: number
  price: ServicePrice
  branchIds: string[]
  doctorIds: string[]
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

interface Branch {
  _id: string
  name: string
}

interface Doctor {
  _id: string
  fullName: string
}

interface Category {
  _id: string
  name: string
}

interface ClinicData {
  branches?: Branch[]
  doctors?: Doctor[]
  categories?: Category[]
  services?: Service[]
  plan?: {
    type: string
    limits: { maxBranches: number; maxServices: number; maxAdmins: number }
  }
}

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

function formatPrice(price: ServicePrice): string {
  if (price.amount != null) return `${price.amount.toLocaleString()} ${price.currency}`
  if (price.minAmount != null && price.maxAmount != null)
    return `${price.minAmount.toLocaleString()} – ${price.maxAmount.toLocaleString()} ${price.currency}`
  return '—'
}

type StatusFilter = 'all' | 'active' | 'inactive'

interface ServicesPageProps {
  embedded?: boolean
}

export default function ServicesPage({ embedded }: ServicesPageProps) {
  const { t } = useLanguage()
  const { toast } = useToast()
  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editService, setEditService] = useState<ServiceForEdit | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')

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

  const services = clinic?.services ?? []
  const branches = clinic?.branches ?? []
  const doctors = clinic?.doctors ?? []
  const categories = clinic?.categories ?? []
  const hasBranches = branches.length > 0
  const hasDoctors = doctors.length > 0
  const hasCategories = categories.length > 0
  const maxServices = clinic?.plan?.limits?.maxServices ?? 5
  const isLimitReached = services.length >= maxServices
  const canCreateService = hasBranches && hasDoctors && hasCategories && !isLimitReached

  const categoryNames = useMemo(
    () =>
      categories.reduce<Record<string, string>>((acc, c) => {
        acc[c._id] = c.name
        return acc
      }, {}),
    [categories]
  )

  const filteredServices = useMemo(() => {
    let list = services
    if (statusFilter === 'active') list = list.filter((s) => s.isActive)
    if (statusFilter === 'inactive') list = list.filter((s) => !s.isActive)
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter((s) => {
        const catName = categoryNames[s.categoryId] ?? ''
        return (
          s.title.toLowerCase().includes(q) ||
          (s.description ?? '').toLowerCase().includes(q) ||
          catName.toLowerCase().includes(q)
        )
      })
    }
    if (categoryFilter) list = list.filter((s) => s.categoryId === categoryFilter)
    return list
  }, [services, statusFilter, searchQuery, categoryFilter, categoryNames])

  const handleServiceCreated = (isEdit: boolean) => {
    setModalOpen(false)
    setEditService(null)
    fetchMyClinic()
    toast(isEdit ? t.services.updatedSuccess : t.services.createdSuccess)
  }

  const openCreate = () => {
    setEditService(null)
    setModalOpen(true)
  }

  if (loading) {
    return (
      <div className="space-y-3">
        <div className="sy-skeleton h-10 w-full rounded-xl" />
        <div className="sy-skeleton h-64 w-full rounded-xl" />
      </div>
    )
  }

  return (
    <div className="w-full space-y-4">
      {!embedded && (
        <Reveal variant="hero">
          <PageHeader title={t.services.title} subtitle={t.services.subtitle} />
        </Reveal>
      )}

      {isLimitReached && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {t.services.planLimitReached.replace('{max}', String(maxServices))}
              </p>
              <p className="mt-0.5 text-xs text-amber-700">
                {t.services.planLimitMessage
                  .replace('{current}', String(services.length))
                  .replace('{max}', String(maxServices))}
              </p>
            </div>
            <a
              href="https://t.me/shifoyol_admin"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800"
            >
              {t.services.contactAdmin}
            </a>
          </div>
        </div>
      )}

      {!hasBranches || !hasDoctors || !hasCategories ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-16 text-center">
          <Briefcase className="mb-3 h-8 w-8 text-slate-300" size={32} variant="Linear" />
          <p className="text-sm font-semibold text-slate-900">{t.services.emptyTitle}</p>
          <p className="mt-1 max-w-md text-sm text-slate-500">{t.services.noPrereqAlert}</p>
        </div>
      ) : (
        <>
          <Reveal delay={40}>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex h-10 items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                  {(
                    [
                      { key: 'all', label: t.services.viewAll, count: services.length },
                      {
                        key: 'active',
                        label: t.services.active,
                        count: services.filter((s) => s.isActive).length,
                      },
                      {
                        key: 'inactive',
                        label: t.services.inactive,
                        count: services.filter((s) => !s.isActive).length,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setStatusFilter(tab.key)}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors',
                        statusFilter === tab.key
                          ? 'bg-blue-700 text-white'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                      )}
                    >
                      {tab.label}
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                          statusFilter === tab.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                        )}
                      >
                        {tab.count}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 sm:w-64">
                    <Search className="h-4 w-4 shrink-0 text-slate-400" size={16} variant="Linear" />
                    <input
                      type="text"
                      placeholder={t.services.searchPlaceholder}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
                    />
                  </div>

                  <Select
                    value={categoryFilter || '__all__'}
                    onValueChange={(v) => setCategoryFilter(v === '__all__' ? '' : v)}
                  >
                    <SelectTrigger className="h-10 w-full sm:w-[200px]">
                      <SelectValue placeholder={t.services.category} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all__">{t.services.viewAll}</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat._id} value={cat._id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button
                    onClick={openCreate}
                    disabled={!canCreateService}
                    className="h-10 shrink-0 gap-1.5 bg-blue-700 hover:bg-blue-800"
                  >
                    <Plus className="h-4 w-4" size={16} variant="Linear" />
                    {t.services.addService}
                  </Button>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={90}>
            {services.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-16 text-center">
                <Briefcase className="mb-3 h-8 w-8 text-slate-300" size={32} variant="Linear" />
                <p className="text-sm font-semibold text-slate-900">{t.services.emptyTitle}</p>
                <p className="mt-1 text-sm text-slate-500">{t.services.emptyDesc}</p>
                <Button className="mt-4 bg-blue-700 hover:bg-blue-800" onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" />
                  {t.services.addService}
                </Button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <Table>
                  <TableHeader>
                    <TableRow className="border-b border-slate-100 hover:bg-transparent">
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t.services.titleLabel}
                      </TableHead>
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t.services.category}
                      </TableHead>
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t.services.price}
                      </TableHead>
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t.services.durationMin}
                      </TableHead>
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Holat
                      </TableHead>
                      <TableHead className="h-9 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {t.services.createdAt}
                      </TableHead>
                      <TableHead className="h-9 w-28 px-4 text-xs font-semibold uppercase tracking-wide text-slate-500" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredServices.map((service) => (
                      <TableRow
                        key={service._id}
                        className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50"
                      >
                        <TableCell className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                              <Briefcase className="h-4 w-4" size={16} variant="Bold" />
                            </div>
                            <span className="text-sm font-medium text-slate-900">{service.title}</span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm text-slate-700">
                          {categoryNames[service.categoryId] ?? '—'}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm font-medium text-slate-900">
                          {formatPrice(service.price)}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" size={14} variant="Linear" />
                            {service.durationMin} min
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
                              service.isActive
                                ? 'border-green-200 bg-green-50 text-green-700'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            )}
                          >
                            <span
                              className={cn(
                                'h-1.5 w-1.5 rounded-full',
                                service.isActive ? 'bg-green-500' : 'bg-slate-400'
                              )}
                            />
                            {service.isActive ? t.services.active : t.services.inactive}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3 text-sm text-slate-500">
                          {service.createdAt
                            ? new Date(service.createdAt).toLocaleDateString()
                            : '—'}
                        </TableCell>
                        <TableCell className="px-4 py-3 text-right">
                          <Link
                            href={`/dashboard/services/${service._id}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Batafsil
                            <ArrowRight className="h-3.5 w-3.5" size={14} variant="Linear" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredServices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                          {t.services.noResults}
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>
            )}
          </Reveal>
        </>
      )}

      <CreateServiceModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false)
          setEditService(null)
        }}
        onSuccess={handleServiceCreated}
        branches={branches}
        doctors={doctors}
        categories={categories}
        editService={editService}
      />
    </div>
  )
}
