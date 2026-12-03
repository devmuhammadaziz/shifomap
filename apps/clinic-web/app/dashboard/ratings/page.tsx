'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import Cookies from 'js-cookie'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { Mail, MapPin, Phone, Star, User, X } from '@/components/icons'
import { cn } from '@/lib/utils'

function getAuthHeaders(): HeadersInit {
  const token = Cookies.get('clinic_auth_token')
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

interface ReviewItem {
  _id: string
  clinicId: string
  serviceId: string | null
  doctorId: string | null
  stars: number
  text: string | null
  createdAt: string
  patient?: {
    fullName: string
    phone: string
    email: string | null
    city: string
  }
}

interface ReviewsData {
  reviews: ReviewItem[]
  total: number
  rating: { avg: number; count: number }
}

interface ClinicData {
  _id: string
  services?: { _id: string; title: string }[]
  doctors?: { _id: string; fullName: string }[]
}

type ScopeId = 'clinic' | 'services' | 'doctors'

const PANEL_WIDTH = 'min(100%, 28rem)'
const CLOSE_MS = 300
const OPEN_MS = 380
const OPEN_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'
const CLOSE_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'

function StarsRow({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className={cn(
            'shrink-0',
            s <= value ? 'text-amber-500' : 'text-slate-200'
          )}
          size={size}
          variant={s <= value ? 'Bold' : 'Linear'}
        />
      ))}
    </div>
  )
}

function starBuckets(reviews: ReviewItem[]) {
  const buckets = [0, 0, 0, 0, 0]
  for (const r of reviews) {
    const i = Math.min(5, Math.max(1, Math.round(r.stars))) - 1
    buckets[i] += 1
  }
  return buckets
}

function PatientDrawer({
  review,
  onClose,
  title,
}: {
  review: ReviewItem | null
  onClose: () => void
  title: string
}) {
  const [mounted, setMounted] = useState(false)
  const [closing, setClosing] = useState(false)
  const [entered, setEntered] = useState(false)
  const open = !!review
  const visible = open || closing
  const panelOpen = open && !closing && entered

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) {
      setEntered(false)
      return
    }
    const id = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(id)
  }, [open])

  const closePanel = () => {
    setClosing(true)
    setEntered(false)
    setTimeout(() => {
      onClose()
      setClosing(false)
    }, CLOSE_MS)
  }

  if (!mounted || !visible || !review?.patient) return null

  const duration = panelOpen ? OPEN_MS : CLOSE_MS
  const easing = panelOpen ? OPEN_EASING : CLOSE_EASING
  const p = review.patient

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex justify-end"
      style={{ minHeight: '100dvh' }}
      aria-modal="true"
      role="dialog"
    >
      <div
        className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]"
        style={{
          opacity: panelOpen ? 1 : 0,
          transition: `opacity ${duration}ms ${easing}`,
        }}
        onClick={closePanel}
        aria-hidden
      />
      <div
        className="relative flex h-full w-full flex-col border-l border-slate-200 bg-white shadow-2xl"
        style={{
          width: PANEL_WIDTH,
          maxWidth: '28rem',
          height: '100dvh',
          transform: panelOpen ? 'translate3d(0,0,0)' : 'translate3d(100%,0,0)',
          transition: `transform ${duration}ms ${easing}`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {new Date(review.createdAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={closePanel}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
              {(p.fullName || '?').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{p.fullName}</p>
              <StarsRow value={review.stars} />
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
              <Phone className="h-4 w-4 text-slate-400" size={16} variant="Linear" />
              <span className="text-sm text-slate-700">{p.phone || '—'}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
              <Mail className="h-4 w-4 text-slate-400" size={16} variant="Linear" />
              <span className="text-sm text-slate-700">{p.email || '—'}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5">
              <MapPin className="h-4 w-4 text-slate-400" size={16} variant="Linear" />
              <span className="text-sm text-slate-700">{p.city || '—'}</span>
            </div>
          </div>

          {review.text ? (
            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Sharh
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{review.text}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  )
}

export default function RatingsPage() {
  const { t } = useLanguage()
  const [clinicId, setClinicId] = useState<string | null>(null)
  const [clinicData, setClinicData] = useState<ClinicData | null>(null)
  const [scope, setScope] = useState<ScopeId>('clinic')
  const [clinicReviews, setClinicReviews] = useState<ReviewsData | null>(null)
  const [clinicSkip, setClinicSkip] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadMore, setLoadMore] = useState(false)
  const [selectedReview, setSelectedReview] = useState<ReviewItem | null>(null)

  const [selectedServiceId, setSelectedServiceId] = useState('')
  const [serviceReviews, setServiceReviews] = useState<ReviewsData | null>(null)
  const [serviceSkip, setServiceSkip] = useState(0)
  const [serviceLoading, setServiceLoading] = useState(false)
  const [serviceLoadMore, setServiceLoadMore] = useState(false)

  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [doctorReviews, setDoctorReviews] = useState<ReviewsData | null>(null)
  const [doctorSkip, setDoctorSkip] = useState(0)
  const [doctorLoading, setDoctorLoading] = useState(false)
  const [doctorLoadMore, setDoctorLoadMore] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic`, {
          headers: getAuthHeaders(),
        })
        if (!res.ok) return
        const json = await res.json()
        if (!cancelled && json.success && json.data?._id) {
          setClinicId(json.data._id)
          setClinicData(json.data)
        }
      } catch {
        /* ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const fetchClinicReviews = useCallback(
    async (skip: number, limit: number, append: boolean) => {
      if (!clinicId) return
      if (append) setLoadMore(true)
      else setLoading(true)
      try {
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/reviews?skip=${skip}&limit=${limit}`,
          { headers: getAuthHeaders() }
        )
        if (!res.ok) return
        const json = await res.json()
        if (json.success && json.data) {
          setClinicReviews((prev) =>
            append && prev
              ? { ...json.data, reviews: [...prev.reviews, ...json.data.reviews] }
              : json.data
          )
          setClinicSkip(skip + (json.data.reviews?.length ?? 0))
        }
      } finally {
        setLoading(false)
        setLoadMore(false)
      }
    },
    [clinicId]
  )

  useEffect(() => {
    if (!clinicId) return
    fetchClinicReviews(0, 12, false)
  }, [clinicId, fetchClinicReviews])

  useEffect(() => {
    if (!selectedServiceId) {
      setServiceReviews(null)
      setServiceSkip(0)
      return
    }
    let cancelled = false
    setServiceLoading(true)
    fetch(
      `${getApiUrl()}/v1/clinics/my-clinic/reviews?serviceId=${encodeURIComponent(selectedServiceId)}&skip=0&limit=12`,
      { headers: getAuthHeaders() }
    )
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json.success && json.data) {
          setServiceReviews(json.data)
          setServiceSkip(json.data.reviews?.length ?? 0)
        }
      })
      .finally(() => {
        if (!cancelled) setServiceLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedServiceId])

  useEffect(() => {
    if (!selectedDoctorId) {
      setDoctorReviews(null)
      setDoctorSkip(0)
      return
    }
    let cancelled = false
    setDoctorLoading(true)
    fetch(
      `${getApiUrl()}/v1/clinics/my-clinic/reviews?doctorId=${encodeURIComponent(selectedDoctorId)}&skip=0&limit=12`,
      { headers: getAuthHeaders() }
    )
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json.success && json.data) {
          setDoctorReviews(json.data)
          setDoctorSkip(json.data.reviews?.length ?? 0)
        }
      })
      .finally(() => {
        if (!cancelled) setDoctorLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedDoctorId])

  const activeData: ReviewsData | null =
    scope === 'clinic'
      ? clinicReviews
      : scope === 'services'
        ? serviceReviews
        : doctorReviews

  const activeLoading =
    scope === 'clinic' ? loading : scope === 'services' ? serviceLoading : doctorLoading

  const serviceOptions = useMemo(
    () =>
      (clinicData?.services ?? []).map((s) => ({ value: s._id, label: s.title })),
    [clinicData]
  )
  const doctorOptions = useMemo(
    () =>
      (clinicData?.doctors ?? []).map((d) => ({ value: d._id, label: d.fullName })),
    [clinicData]
  )

  const buckets = useMemo(
    () => starBuckets(activeData?.reviews ?? []),
    [activeData]
  )
  const bucketTotal = buckets.reduce((a, b) => a + b, 0) || 1

  const pills: { id: ScopeId; label: string }[] = [
    { id: 'clinic', label: t.ratings.tabClinic },
    { id: 'services', label: t.ratings.tabServices },
    { id: 'doctors', label: t.ratings.tabDoctors },
  ]

  const needsFilter =
    (scope === 'services' && !selectedServiceId) ||
    (scope === 'doctors' && !selectedDoctorId)

  const canLoadMore =
    activeData && activeData.total > activeData.reviews.length && !needsFilter

  const onLoadMore = async () => {
    if (scope === 'clinic') {
      await fetchClinicReviews(clinicSkip, 12, true)
      return
    }
    if (scope === 'services' && selectedServiceId) {
      setServiceLoadMore(true)
      try {
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/reviews?serviceId=${encodeURIComponent(selectedServiceId)}&skip=${serviceSkip}&limit=12`,
          { headers: getAuthHeaders() }
        )
        const json = await res.json()
        if (res.ok && json.success && json.data) {
          setServiceReviews((prev) =>
            prev
              ? { ...json.data, reviews: [...prev.reviews, ...json.data.reviews] }
              : json.data
          )
          setServiceSkip(serviceSkip + (json.data.reviews?.length ?? 0))
        }
      } finally {
        setServiceLoadMore(false)
      }
      return
    }
    if (scope === 'doctors' && selectedDoctorId) {
      setDoctorLoadMore(true)
      try {
        const res = await fetch(
          `${getApiUrl()}/v1/clinics/my-clinic/reviews?doctorId=${encodeURIComponent(selectedDoctorId)}&skip=${doctorSkip}&limit=12`,
          { headers: getAuthHeaders() }
        )
        const json = await res.json()
        if (res.ok && json.success && json.data) {
          setDoctorReviews((prev) =>
            prev
              ? { ...json.data, reviews: [...prev.reviews, ...json.data.reviews] }
              : json.data
          )
          setDoctorSkip(doctorSkip + (json.data.reviews?.length ?? 0))
        }
      } finally {
        setDoctorLoadMore(false)
      }
    }
  }

  const avg = activeData?.rating?.avg ?? 0
  const count = activeData?.rating?.count ?? 0

  return (
    <div className="w-full space-y-5">
      <PageHeader title={t.ratings.title} subtitle={t.ratings.subtitle} />

      <Reveal variant="soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
            {pills.map((pill) => {
              const isActive = scope === pill.id
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setScope(pill.id)}
                  className={cn(
                    'rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors',
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  {pill.label}
                </button>
              )
            })}
          </div>

          {scope === 'services' ? (
            <div className="w-full sm:w-64">
              <SearchableSelect
                value={selectedServiceId}
                onValueChange={setSelectedServiceId}
                options={serviceOptions}
                placeholder={t.ratings.selectService}
              />
            </div>
          ) : null}
          {scope === 'doctors' ? (
            <div className="w-full sm:w-64">
              <SearchableSelect
                value={selectedDoctorId}
                onValueChange={setSelectedDoctorId}
                options={doctorOptions}
                placeholder={t.ratings.selectDoctor}
              />
            </div>
          ) : null}
        </div>
      </Reveal>

      <Reveal delay={60} key={scope}>
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
              <CardContent className="flex items-center gap-4 p-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-amber-50">
                  <Star className="h-7 w-7 text-amber-500" size={28} variant="Bold" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">
                    {count > 0 ? avg.toFixed(1) : '—'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {(t.ratings.reviewsCount || '{{n}} ta sharh').replace(
                      '{{n}}',
                      String(count)
                    )}
                  </p>
                  <div className="mt-1.5">
                    <StarsRow value={Math.round(avg)} size={12} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-3">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-sm font-semibold text-slate-900">
                  {t.ratings.distribution}
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  {t.ratings.distributionHint}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 p-4 pt-0">
                {[5, 4, 3, 2, 1].map((star) => {
                  const n = buckets[star - 1]
                  const pct = Math.round((n / bucketTotal) * 100)
                  return (
                    <div key={star} className="flex items-center gap-2">
                      <span className="w-3 text-xs font-medium text-slate-500">{star}</span>
                      <Star className="h-3 w-3 text-amber-500" size={12} variant="Bold" />
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                        <div
                          className="h-1.5 rounded-full bg-amber-500"
                          style={{ width: `${activeData?.reviews?.length ? pct : 0}%` }}
                        />
                      </div>
                      <span className="w-6 text-right text-xs tabular-nums text-slate-500">
                        {n}
                      </span>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </div>

          {/* Reviews grid */}
          {needsFilter ? (
            <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
              <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  {scope === 'services' ? t.ratings.selectService : t.ratings.selectDoctor}
                </p>
                <p className="mt-1 text-xs text-slate-500">{t.ratings.filterHint}</p>
              </CardContent>
            </Card>
          ) : activeLoading && !activeData?.reviews?.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="sy-skeleton h-36 rounded-xl" />
              <div className="sy-skeleton h-36 rounded-xl" />
              <div className="sy-skeleton h-36 rounded-xl" />
            </div>
          ) : activeData?.reviews?.length ? (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {activeData.reviews.map((r) => (
                  <Card
                    key={r._id}
                    className="rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <StarsRow value={r.stars} />
                        <span className="text-[11px] text-slate-400">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-700">
                        {r.text?.trim() || t.ratings.noComment}
                      </p>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-[10px] font-semibold text-blue-700">
                            {(r.patient?.fullName || '?').charAt(0).toUpperCase()}
                          </div>
                          <span className="truncate text-xs font-medium text-slate-700">
                            {r.patient?.fullName || '—'}
                          </span>
                        </div>
                        {r.patient ? (
                          <button
                            type="button"
                            onClick={() => setSelectedReview(r)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                          >
                            <User className="h-3.5 w-3.5" size={14} variant="Linear" />
                            {t.ratings.userDetails}
                          </button>
                        ) : null}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {canLoadMore ? (
                <div className="flex justify-center pt-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 border-slate-200"
                    disabled={loadMore || serviceLoadMore || doctorLoadMore}
                    onClick={() => void onLoadMore()}
                  >
                    {loadMore || serviceLoadMore || doctorLoadMore
                      ? '...'
                      : t.ratings.loadMore}
                  </Button>
                </div>
              ) : null}
            </>
          ) : (
            <Card className="rounded-xl border border-dashed border-slate-200 bg-white shadow-sm">
              <CardContent className="flex flex-col items-center justify-center px-4 py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50">
                  <Star className="h-6 w-6 text-amber-400" size={24} variant="Linear" />
                </div>
                <p className="text-sm font-semibold text-slate-900">{t.ratings.noReviews}</p>
              </CardContent>
            </Card>
          )}
        </div>
      </Reveal>

      <PatientDrawer
        review={selectedReview}
        onClose={() => setSelectedReview(null)}
        title={t.ratings.userDetails}
      />
    </div>
  )
}
