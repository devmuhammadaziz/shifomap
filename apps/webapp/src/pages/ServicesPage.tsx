import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader, Empty, Loading } from '@/components/ui'
import { searchServices } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function ServicesPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const q = params.get('q') || ''

  useEffect(() => {
    setLoading(true)
    searchServices({ q: q || undefined, clinicId: params.get('clinicId') || undefined, limit: 50 })
      .then((d) => setItems(Array.isArray(d) ? d : d?.items || d?.services || []))
      .finally(() => setLoading(false))
  }, [q, params])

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
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700 }}>{s.title}</div>
              <div className="sy-muted">
                {s.clinicDisplayName || ''}{' '}
                {s.price?.amount != null ? `· ${Number(s.price.amount).toLocaleString('uz-UZ')} UZS` : ''}
              </div>
            </div>
          </button>
        ))
      )}
    </div>
  )
}
