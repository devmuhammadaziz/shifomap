'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import { useAuthStore } from '@/store/auth-store'
import { useLanguage } from '@/contexts/language-context'
import { useToast } from '@/contexts/toast-context'
import { getApiUrl } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Building2,
  CheckCircle2,
  Clock,
  Home,
  MapPin,
  MessageSquareText,
  Phone,
  Stethoscope,
  XCircle,
} from '@/components/icons'
import { cn } from '@/lib/utils'

type HomeVisitItem = {
  _id: string
  patientName: string
  patientPhone: string
  doctorName: string
  doctorSpecialty: string
  clinicName: string
  addressFormatted: string
  symptoms: string[]
  notes: string
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled'
  createdAt: string
}

type TabKey = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'all'

const STATUS_BADGE: Record<HomeVisitItem['status'], string> = {
  pending: 'bg-amber-50 text-amber-700 border border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border border-blue-200',
  completed: 'bg-green-50 text-green-700 border border-green-200',
  cancelled: 'bg-red-50 text-red-700 border border-red-200',
}

function initials(name?: string) {
  if (!name) return '?'
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || '?'
  )
}

export default function InvitationsPage() {
  const { language } = useLanguage()
  const { toast } = useToast()
  const user = useAuthStore((s) => s.user)
  const isDoctor = (user as { role?: string })?.role === 'doctor'
  const apiUrl = getApiUrl()
  const token = Cookies.get('clinic_auth_token')

  const [loading, setLoading] = useState(true)
  const [list, setList] = useState<HomeVisitItem[]>([])
  const [tab, setTab] = useState<TabKey>('pending')
  const [actingId, setActingId] = useState<string | null>(null)

  const labels = useMemo(
    () => ({
      title: language === 'ru' ? 'Приглашения на дом' : "Uyga chaqirishlar",
      subtitle:
        language === 'ru'
          ? 'Заявки пациентов на вызов врача на дом'
          : "Bemorlarning uyga shifokor chaqirish so'rovlari",
      empty: language === 'ru' ? 'Заявок пока нет' : "Hozircha so'rovlar yo'q",
      emptyHint:
        language === 'ru'
          ? 'Новые заявки появятся здесь автоматически'
          : "Yangi so'rovlar shu yerda avtomatik chiqadi",
      address: language === 'ru' ? 'Адрес' : 'Manzil',
      symptoms: language === 'ru' ? 'Симптомы' : 'Alomatlar',
      notes: language === 'ru' ? 'Комментарий' : 'Izoh',
      confirm: language === 'ru' ? 'Подтвердить' : 'Tasdiqlash',
      complete: language === 'ru' ? 'Завершить' : 'Yakunlash',
      cancel: language === 'ru' ? 'Отклонить' : 'Bekor qilish',
      pending: language === 'ru' ? 'Новые' : 'Yangi',
      confirmed: language === 'ru' ? 'Подтверждены' : 'Tasdiqlangan',
      completed: language === 'ru' ? 'Завершены' : 'Yakunlangan',
      cancelled: language === 'ru' ? 'Отклонены' : 'Bekor',
      all: language === 'ru' ? 'Все' : 'Barchasi',
      confirmedToast: language === 'ru' ? 'Заявка подтверждена' : "So'rov tasdiqlandi",
      completedToast: language === 'ru' ? 'Заявка завершена' : "So'rov yakunlandi",
      cancelledToast: language === 'ru' ? 'Заявка отклонена' : "So'rov bekor qilindi",
      actionFailed: language === 'ru' ? 'Не удалось обновить заявку' : "So'rovni yangilab bo'lmadi",
    }),
    [language]
  )

  const statusLabel = useCallback(
    (status: HomeVisitItem['status']) => {
      if (status === 'pending') return labels.pending
      if (status === 'confirmed') return labels.confirmed
      if (status === 'completed') return labels.completed
      return labels.cancelled
    },
    [labels]
  )

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const path = isDoctor ? '/v1/home-visits-manage/doctor' : '/v1/home-visits-manage/clinic'
      const res = await fetch(apiUrl + path, { headers: { Authorization: 'Bearer ' + token } })
      const json = await res.json()
      setList(res.ok && json?.success ? (json.data ?? []) : [])
    } catch {
      setList([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, token, isDoctor])

  useEffect(() => {
    load()
  }, [load])

  const action = async (id: string, path: 'confirm' | 'complete' | 'cancel') => {
    if (!token) return
    setActingId(id)
    try {
      const res = await fetch(apiUrl + '/v1/home-visits-manage/' + id + '/' + path, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: path === 'cancel' ? JSON.stringify({ reason: null }) : undefined,
      })
      if (!res.ok) {
        toast(labels.actionFailed, 'error')
        return
      }
      await load()
      if (path === 'confirm') toast(labels.confirmedToast)
      else if (path === 'complete') toast(labels.completedToast)
      else toast(labels.cancelledToast)
    } catch {
      toast(labels.actionFailed, 'error')
    } finally {
      setActingId(null)
    }
  }

  const counts = useMemo(
    () => ({
      pending: list.filter((x) => x.status === 'pending').length,
      confirmed: list.filter((x) => x.status === 'confirmed').length,
      completed: list.filter((x) => x.status === 'completed').length,
      cancelled: list.filter((x) => x.status === 'cancelled').length,
    }),
    [list]
  )

  const filtered = useMemo(
    () => (tab === 'all' ? list : list.filter((x) => x.status === tab)),
    [list, tab]
  )

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: 'pending', label: labels.pending, count: counts.pending },
    { key: 'confirmed', label: labels.confirmed, count: counts.confirmed },
    { key: 'completed', label: labels.completed, count: counts.completed },
    { key: 'cancelled', label: labels.cancelled, count: counts.cancelled },
    { key: 'all', label: labels.all },
  ]

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString(language === 'ru' ? 'ru-RU' : 'uz-UZ', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return iso
    }
  }

  return (
    <div className="w-full space-y-6">
      <PageHeader title={labels.title} subtitle={labels.subtitle} />

      <Reveal variant="soft">
        <div className="flex flex-wrap items-center gap-x-1 gap-y-1 border-b border-slate-200">
          {tabs.map((item) => {
            const isActive = tab === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={cn(
                  '-mb-px border-b-2 px-3 pb-2.5 pt-1 text-sm transition-colors',
                  isActive
                    ? 'border-blue-700 font-medium text-blue-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                {item.label}
                {typeof item.count === 'number' ? (
                  <span
                    className={cn(
                      'ml-1.5 text-xs tabular-nums',
                      isActive ? 'text-blue-700' : 'text-slate-400'
                    )}
                  >
                    ({item.count})
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      </Reveal>

      <Reveal delay={80} key={tab}>
        {loading ? (
          <div className="space-y-3">
            <div className="sy-skeleton h-36 w-full rounded-xl" />
            <div className="sy-skeleton h-36 w-full rounded-xl" />
            <div className="sy-skeleton h-36 w-full rounded-xl" />
          </div>
        ) : filtered.length === 0 ? (
          <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
            <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">
                <Home className="h-6 w-6 text-slate-400" size={24} variant="Linear" />
              </div>
              <p className="text-sm font-semibold text-slate-900">{labels.empty}</p>
              <p className="mt-1 text-xs text-slate-500">{labels.emptyHint}</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => (
              <Card
                key={item._id}
                className="rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100">
                        <span className="text-xs font-semibold text-blue-700">
                          {initials(item.patientName)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {item.patientName}
                        </p>
                        <a
                          href={`tel:${item.patientPhone}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5" size={14} variant="Linear" />
                          {item.patientPhone}
                        </a>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
                          STATUS_BADGE[item.status]
                        )}
                      >
                        {statusLabel(item.status)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                        <Clock className="h-3 w-3" size={12} variant="Linear" />
                        {formatDate(item.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="flex gap-2">
                      <Stethoscope
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        size={16}
                        variant="Linear"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">{item.doctorName}</p>
                        <p className="text-xs text-slate-500">{item.doctorSpecialty}</p>
                      </div>
                    </div>

                    {!isDoctor ? (
                      <div className="flex gap-2">
                        <Building2
                          className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                          size={16}
                          variant="Linear"
                        />
                        <p className="text-sm text-slate-700">{item.clinicName}</p>
                      </div>
                    ) : null}

                    <div className="flex gap-2 sm:col-span-2">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        size={16}
                        variant="Linear"
                      />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          {labels.address}
                        </p>
                        <p className="mt-0.5 text-sm text-slate-900">{item.addressFormatted}</p>
                      </div>
                    </div>
                  </div>

                  {item.symptoms?.length > 0 ? (
                    <div className="mt-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        {labels.symptoms}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.symptoms.map((s) => (
                          <span
                            key={s}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {item.notes?.trim() ? (
                    <div className="mt-4 flex gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
                      <MessageSquareText
                        className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                        size={16}
                        variant="Linear"
                      />
                      <div>
                        <p className="text-xs font-semibold text-slate-500">{labels.notes}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-slate-700">
                          {item.notes}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {(item.status === 'pending' || item.status === 'confirmed') && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      {item.status === 'pending' ? (
                        <Button
                          size="sm"
                          className="h-9 bg-blue-700 hover:bg-blue-800"
                          disabled={actingId === item._id}
                          onClick={() => action(item._id, 'confirm')}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" size={16} variant="Bold" />
                          {labels.confirm}
                        </Button>
                      ) : null}
                      {item.status === 'confirmed' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 border-slate-200"
                          disabled={actingId === item._id}
                          onClick={() => action(item._id, 'complete')}
                        >
                          <CheckCircle2 className="mr-1.5 h-4 w-4" size={16} variant="Linear" />
                          {labels.complete}
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 border-red-200 text-red-600 hover:bg-red-50"
                        disabled={actingId === item._id}
                        onClick={() => action(item._id, 'cancel')}
                      >
                        <XCircle className="mr-1.5 h-4 w-4" size={16} variant="Linear" />
                        {labels.cancel}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  )
}
