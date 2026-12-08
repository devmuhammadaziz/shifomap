import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Card } from '@/components/ui'
import { getPublicClinics } from '@/lib/api'

export function ClinicsMapPage() {
  const navigate = useNavigate()
  const [clinics, setClinics] = useState<any[]>([])
  useEffect(() => {
    getPublicClinics({ limit: 40 }).then((d) => setClinics(Array.isArray(d) ? d : d?.items || []))
  }, [])
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Map" onBack={() => navigate(-1)} />
      <Card>
        <p className="sy-muted">Leaflet map placeholder — list of clinic coordinates:</p>
        {clinics.slice(0, 12).map((c) => {
          const b = c.branches?.[0]
          return (
            <button
              key={c._id}
              type="button"
              className="list-row"
              style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
              onClick={() => navigate(`/clinic/${c._id}`)}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{c.clinicDisplayName}</div>
                <div className="sy-muted">
                  {b?.address?.geo?.lat ?? '—'}, {b?.address?.geo?.lng ?? '—'}
                </div>
              </div>
            </button>
          )
        })}
      </Card>
    </div>
  )
}

export function PrescriptionPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Prescription" onBack={() => navigate(-1)} />
      <Card>
        <p className="sy-muted">Prescription #{id}</p>
      </Card>
    </div>
  )
}
