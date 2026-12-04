import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader, Card, Loading } from '@/components/ui'
import { getClinicDetail } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function BranchDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [branch, setBranch] = useState<any>(null)

  useEffect(() => {
    if (!clinicId) return
    getClinicDetail(clinicId).then((c) => {
      const b = (c.branches || []).find((x: any) => x._id === id)
      setBranch(b || null)
    })
  }, [clinicId, id])

  if (!branch) {
    return (
      <div className="sy-screen">
        <PageHeader title="Filial" onBack={() => navigate(-1)} />
        <Loading />
      </div>
    )
  }

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={branch.name} onBack={() => navigate(-1)} />
      <Card>
        <p>{branch.address?.street}, {branch.address?.city}</p>
        <p className="sy-muted" style={{ marginTop: 8 }}>{branch.phone}</p>
        <p className="sy-muted">
          {branch.address?.geo?.lat}, {branch.address?.geo?.lng}
        </p>
      </Card>
      <h3 style={{ marginTop: 16 }}>{t(lang, 'appointments')}</h3>
      {(branch.workingHours || []).map((wh: any) => (
        <div key={wh.day} className="list-row">
          <span>Day {wh.day}</span>
          <span className="sy-muted" style={{ marginLeft: 'auto' }}>
            {wh.from} – {wh.to}
          </span>
        </div>
      ))}
    </div>
  )
}
