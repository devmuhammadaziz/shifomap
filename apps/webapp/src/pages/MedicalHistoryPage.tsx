import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Empty, Loading } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function MedicalHistoryPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .get('/medical-history')
      .then((r) => {
        const d = r.data?.data ?? r.data
        setItems(Array.isArray(d) ? d : d?.items || [])
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Medical history" onBack={() => navigate(-1)} />
      <Button type="button" onClick={() => navigate('/medical-history/edit')}>
        +
      </Button>
      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty text={t(lang, 'empty')} />
      ) : (
        items.map((it) => (
          <button
            key={it._id}
            type="button"
            className="list-row"
            style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
            onClick={() => navigate(`/medical-history/edit?id=${it._id}`)}
          >
            <div>
              <div style={{ fontWeight: 700 }}>{it.title || it.condition || 'Entry'}</div>
              <div className="sy-muted">{it.notes || ''}</div>
            </div>
          </button>
        ))
      )}
    </div>
  )
}
