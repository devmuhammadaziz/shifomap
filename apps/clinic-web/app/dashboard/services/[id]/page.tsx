'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { useShell } from '@/components/shell-context'
import { getApiUrl } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Reveal } from '@/components/motion/page-motion'
import { CreateServiceModal, type ServiceForEdit } from '../create-service-modal'
import {
  ArrowLeft,
  Ban,
  Briefcase,
  Clock,
  FileText,
  MapPin,
  Pencil,
  Play,
  Stethoscope,
  Trash2,
  User,
  DollarSign,
} from '@/components/icons'
import { cn } from '@/lib/utils'

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&h=400&fit=crop'
const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=200&h=200&fit=crop'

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
  username?: string
  specialty?: string
  bio?: string
  avatarUrl?: string | null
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

export default function ServiceDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params?.id ?? '')
  const { t } = useLanguage()
  const { toast } = useToast()
  const { setMeta } = useShell()

  const [clinic, setClinic] = useState<ClinicData | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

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

  const service = useMemo(
    () => (clinic?.services ?? []).find((s) => s._id === id) ?? null,
    [clinic?.services, id]
  )

  useEffect(() => {
    setMeta({
      title: service?.title || t.services.serviceDetails,
      subtitle: '',
    })
  }, [setMeta, service?.title, t.services.serviceDetails])

  const categories = clinic?.categories ?? []
  const branches = clinic?.branches ?? []
  const doctors = clinic?.doctors ?? []

  const categoryName =
    categories.find((c) => c._id === service?.categoryId)?.name ?? '—'
  const branchNames = (service?.branchIds ?? [])
    .map((bid) => branches.find((b) => b._id === bid)?.name ?? bid)
    .join(', ')
  const doctorsMap = useMemo(
    () =>
      doctors.reduce<Record<string, Doctor>>((acc, d) => {
        acc[d._id] = d
        return acc
      }, {}),
    [doctors]
  )

  const editPayload: ServiceForEdit | null = service
    ? {
        _id: service._id,
        title: service.title,
        description: service.description ?? '',
        serviceImage: service.serviceImage ?? '',
        categoryId: service.categoryId,
        durationMin: service.durationMin,
        price: service.price,
        branchIds: service.branchIds ?? [],
        doctorIds: service.doctorIds ?? [],
        isActive: service.isActive,
      }
    : null

  const handleSetStatus = async (isActive: boolean) => {
    if (!service) return
    setActionLoading(true)
    try {
      const res = await fetch(
        `${getApiUrl()}/v1/clinics/my-clinic/services/${service._id}/status`,
        {
          method: 'PATCH',
          headers: getAuthHeaders(),
          body: JSON.stringify({ isActive }),
        }
      )
      const data = await res.json().catch(() => null)
      if (res.ok && data?.success !== false) {
        await fetchMyClinic()
        toast(isActive ? t.services.statusSetActive : t.services.statusSetInactive)
      } else {
        toast(data?.error || 'Failed to update status', 'error')
      }
    } catch {
      toast('Network error', 'error')
    } finally {
      setActionLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!service) return
    setActionLoading(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/services/${service._id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      })
      const data = await res.json().catch(() => null)
      if (res.ok && data?.success !== false) {
        toast(t.services.deletedSuccess)
        router.push('/dashboard/clinic?tab=services')
      } else {
        toast(data?.error || 'Failed to delete service', 'error')
      }
    } catch {
      toast('Network error', 'error')
    } finally {
      setActionLoading(false)
      setDeleteConfirm(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="sy-skeleton h-8 w-48 rounded-lg" />
        <div className="sy-skeleton h-48 w-full rounded-xl" />
        <div className="sy-skeleton h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (!service) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
        <p className="text-sm font-semibold text-slate-900">Xizmat topilmadi</p>
        <p className="mt-1 text-sm text-slate-500">Bu xizmat o&apos;chirilgan yoki mavjud emas.</p>
        <Link
          href="/dashboard/clinic?tab=services"
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" size={16} variant="Linear" />
          {t.services.title}
        </Link>
      </div>
    )
  }

  return (
    <div className="w-full space-y-5">
      <Reveal variant="hero">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <Link
              href="/dashboard/clinic?tab=services"
              className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" size={14} variant="Linear" />
              {t.services.title}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">{service.title}</h1>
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
            </div>
            <p className="mt-0.5 text-sm text-slate-500">{categoryName}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 border-slate-200"
              onClick={() => setModalOpen(true)}
              disabled={actionLoading}
            >
              <Pencil className="h-4 w-4" size={16} variant="Linear" />
              {t.services.edit}
            </Button>
            {service.isActive ? (
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 border-amber-200 text-amber-700 hover:bg-amber-50"
                onClick={() => handleSetStatus(false)}
                disabled={actionLoading}
              >
                <Ban className="h-4 w-4" size={16} variant="Linear" />
                {t.services.setInactive}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 border-green-200 text-green-700 hover:bg-green-50"
                onClick={() => handleSetStatus(true)}
                disabled={actionLoading}
              >
                <Play className="h-4 w-4" size={16} variant="Linear" />
                {t.services.setActive}
              </Button>
            )}
            {deleteConfirm ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">{t.services.deleteConfirm}</span>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-9"
                  onClick={handleDelete}
                  disabled={actionLoading}
                >
                  {t.services.delete}
                </Button>
                <Button size="sm" variant="outline" className="h-9" onClick={() => setDeleteConfirm(false)}>
                  {t.services.cancel}
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 border-red-200 text-red-600 hover:bg-red-50"
                onClick={() => setDeleteConfirm(true)}
                disabled={actionLoading}
              >
                <Trash2 className="h-4 w-4" size={16} variant="Linear" />
                {t.services.delete}
              </Button>
            )}
          </div>
        </div>
      </Reveal>

      <Reveal delay={70}>
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="h-44 w-full bg-slate-100 sm:h-52">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={service.serviceImage || DEFAULT_IMAGE}
              alt={service.title}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="space-y-6 p-4">
            {service.description ? (
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <FileText className="h-5 w-5" size={20} variant="Bold" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t.services.description}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-800">{service.description}</p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-3">
              <InfoTile icon={Briefcase} label={t.services.category} value={categoryName} />
              <InfoTile icon={Clock} label={t.services.durationMin} value={`${service.durationMin} min`} />
              <InfoTile icon={DollarSign} label={t.services.price} value={formatPrice(service.price)} />
            </div>

            {(service.branchIds ?? []).length > 0 && (
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                  <MapPin className="h-5 w-5" size={20} variant="Bold" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {t.services.branches}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{branchNames}</p>
                </div>
              </div>
            )}

            {(service.doctorIds ?? []).length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-blue-700" size={16} variant="Bold" />
                  <p className="text-sm font-semibold text-slate-900">{t.services.doctors}</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(service.doctorIds ?? []).map((doctorId) => {
                    const doctor = doctorsMap[doctorId]
                    if (!doctor) return null
                    return (
                      <div
                        key={doctor._id}
                        className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={doctor.avatarUrl || DEFAULT_AVATAR}
                          alt={doctor.fullName}
                          className="h-12 w-12 shrink-0 rounded-lg border border-slate-100 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-slate-400" size={14} variant="Linear" />
                            <p className="text-sm font-semibold text-slate-900">{doctor.fullName}</p>
                          </div>
                          {doctor.specialty ? (
                            <p className="mt-0.5 text-sm font-medium text-blue-700">{doctor.specialty}</p>
                          ) : null}
                          {doctor.username ? (
                            <p className="mt-0.5 text-xs text-slate-500">@{doctor.username}</p>
                          ) : null}
                          {doctor.bio ? (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-600">{doctor.bio}</p>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {(service.createdAt || service.updatedAt) && (
              <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                {service.createdAt ? (
                  <span>
                    {t.services.createdAt}: {new Date(service.createdAt).toLocaleString()}
                  </span>
                ) : null}
                {service.updatedAt ? (
                  <span>
                    {t.services.updatedAt}: {new Date(service.updatedAt).toLocaleString()}
                  </span>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </Reveal>

      <CreateServiceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false)
          fetchMyClinic()
          toast(t.services.updatedSuccess)
        }}
        branches={branches}
        doctors={doctors}
        categories={categories}
        editService={editPayload}
      />
    </div>
  )
}

function InfoTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Briefcase
  label: string
  value: string
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
        <Icon className="h-5 w-5" size={20} variant="Bold" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        <p className="truncate text-sm font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  )
}
