import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader, Empty, Loading } from '@/components/ui'
import { getPublicClinics, getClinicDetail } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

type DocRow = { clinicId: string; doctor: any }

export function DoctorsBySpecialtyPage() {
  const [params] = useSearchParams()
  const specialty = params.get('specialty') || ''
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [rows, setRows] = useState<DocRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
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
                found.push({ clinicId: c._id, doctor: d })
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
    <div className="sy-screen sy-reveal">
      <PageHeader title={specialty || t(lang, 'doctors')} onBack={() => navigate(-1)} />
      {loading ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty text={t(lang, 'empty')} />
      ) : (
        rows.map(({ clinicId, doctor }) => (
          <button
            key={`${clinicId}-${doctor._id}`}
            type="button"
            className="list-row"
            style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
            onClick={() => navigate(`/doctor/${doctor._id}?clinicId=${clinicId}`)}
          >
            <div className="avatar">{(doctor.fullName || 'D')[0]}</div>
            <div>
              <div style={{ fontWeight: 700 }}>{doctor.fullName}</div>
              <div className="sy-muted">{doctor.specialty}</div>
            </div>
          </button>
        ))
      )}
    </div>
  )
}
