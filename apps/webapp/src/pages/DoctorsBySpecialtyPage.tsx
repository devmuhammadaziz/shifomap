import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft2, ArrowRight2, Star1, User } from 'iconsax-react'
import { getPublicClinics, getClinicDetail } from '@/lib/api'
import { cn } from '@/lib/cn'

type DocRow = {
  clinicId: string
  clinicName: string
  doctor: {
    _id: string
    fullName?: string
    specialty?: string
    avatarUrl?: string
    rating?: number | { avg?: number }
    experienceYears?: number
  }
}

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

function ratingOf(d: DocRow['doctor']): number | null {
  if (typeof d.rating === 'number' && d.rating > 0) return d.rating
  if (d.rating && typeof d.rating === 'object') {
    const avg = Number(d.rating.avg || 0)
    return avg > 0 ? avg : null
  }
  return null
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="h-[84px] animate-pulse rounded-[20px] border border-[#E2E8F0] bg-white"
        />
      ))}
    </div>
  )
}

export function DoctorsBySpecialtyPage() {
  const [params] = useSearchParams()
  const specialty = params.get('specialty') || ''
  const navigate = useNavigate()
  const [rows, setRows] = useState<DocRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      try {
        const list = await getPublicClinics({ limit: 24 })
        const clinics = Array.isArray(list) ? list : list?.items || list?.clinics || []
        const found: DocRow[] = []
        for (const c of clinics.slice(0, 16)) {
          try {
            const detail = await getClinicDetail(c._id)
            for (const d of detail.doctors || []) {
              if (
                d.isActive !== false &&
                String(d.specialty || '')
                  .toLowerCase()
                  .includes(specialty.toLowerCase())
              ) {
                found.push({
                  clinicId: c._id,
                  clinicName: String(c.clinicDisplayName || c.name || 'Klinika'),
                  doctor: d,
                })
              }
            }
          } catch {
            /* skip */
          }
        }
        if (!cancelled) setRows(found)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [specialty])

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-40 flex h-14 items-center gap-3 bg-[color:var(--canvas)]/90 px-5 backdrop-blur-md"
        style={{ paddingTop: 'var(--safe-top)' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-95 sy-ring"
        >
          <ArrowLeft2 size={18} color="#0F172A" variant="Linear" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[20px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
            {specialty || 'Shifokorlar'}
          </h1>
          {!loading ? (
            <p className="text-[12px] font-medium text-[#64748B]">
              {rows.length} ta shifokor
            </p>
          ) : null}
        </div>
      </header>

      <div className="mx-auto w-full max-w-lg px-5 pb-8 pt-2">
        {loading ? (
          <SkeletonList />
        ) : rows.length === 0 ? (
          <div className="rounded-[24px] border border-[#E2E8F0] bg-white px-5 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-[16px] bg-[#EFF6FF]">
              <User size={28} color="#1D4ED8" variant="Bulk" />
            </span>
            <p className="mt-4 text-[16px] font-bold text-[#0F172A]">Shifokor topilmadi</p>
            <p className="mt-1 text-[13px] font-medium text-[#64748B]">
              Boshqa mutaxassislikni tanlab koʻring
            </p>
            <button
              type="button"
              onClick={() => navigate('/doctor-search')}
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-[#1D4ED8] px-5 text-[14px] font-bold text-white transition active:scale-95 sy-ring"
            >
              Mutaxassisliklar
            </button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {rows.map(({ clinicId, clinicName, doctor }, idx) => {
              const rating = ratingOf(doctor)
              const name = doctor.fullName || 'Shifokor'
              const initial = name.trim().charAt(0).toUpperCase() || 'D'
              return (
                <button
                  key={`${clinicId}-${doctor._id}`}
                  type="button"
                  onClick={() => {
                    haptic()
                    navigate(`/doctor/${doctor._id}?clinicId=${clinicId}`)
                  }}
                  className={cn(
                    'flex w-full min-h-[84px] items-center gap-3 px-4 py-3.5 text-left transition active:bg-[#F8FAFC] sy-ring',
                    idx > 0 && 'border-t border-[#E2E8F0]'
                  )}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#DBEAFE] text-[15px] font-bold text-[#1D4ED8]">
                    {doctor.avatarUrl ? (
                      <img src={doctor.avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initial
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold text-[#0F172A]">{name}</p>
                    <p className="mt-0.5 truncate text-[12px] font-medium text-[#64748B]">
                      {doctor.specialty || specialty}
                      {clinicName ? ` · ${clinicName}` : ''}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      {rating != null ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                          <Star1 size={12} color="#F59E0B" variant="Bulk" />
                          {rating.toFixed(1)}
                        </span>
                      ) : null}
                      {typeof doctor.experienceYears === 'number' && doctor.experienceYears > 0 ? (
                        <span className="text-[11px] font-medium text-[#94A3B8]">
                          {doctor.experienceYears} yil tajriba
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <ArrowRight2 size={18} color="#94A3B8" variant="Linear" />
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
