import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Empty, Loading } from '@/components/ui'
import { getClinicServices } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function ClinicServicesPage() {
  const { id = '' } = useParams()
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getClinicServices(id)
      .then((d) => setItems(Array.isArray(d) ? d : d?.services || d?.items || []))
      .finally(() => setLoading(false))
  }, [id])

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={t(lang, 'services')} onBack={() => navigate(-1)} />
      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty text={t(lang, 'empty')} />
      ) : (
        items.map((s) => (
          <button
            key={s._id}
            type="button"
            className="list-row"
            style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
            onClick={() => navigate(`/service/${s._id}`)}
          >
            <div className="avatar">S</div>
            <div>
              <div style={{ fontWeight: 700 }}>{s.title}</div>
              <div className="sy-muted">{s.durationMin ? `${s.durationMin} min` : ''}</div>
            </div>
          </button>
        ))
      )}
    </div>
  )
}
