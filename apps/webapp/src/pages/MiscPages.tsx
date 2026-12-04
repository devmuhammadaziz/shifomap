import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Card, Button, Empty } from '@/components/ui'
import { getPublicClinics } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function ClinicsMapPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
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

const FIRST_AID = [
  { slug: 'bleeding', title: 'Qon ketishi', body: 'Bosim qo‘ying, yordam chaqiring.' },
  { slug: 'burn', title: 'Kuyish', body: 'Sovuq suv, steril bog‘lam.' },
  { slug: 'cpr', title: 'Yurak-o‘pka reanimatsiyasi', body: '30 bosish : 2 nafas.' },
]

export function FirstAidIndexPage() {
  const navigate = useNavigate()
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="First aid" onBack={() => navigate(-1)} />
      {FIRST_AID.map((a) => (
        <button
          key={a.slug}
          type="button"
          className="list-row"
          style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
          onClick={() => navigate(`/first-aid/${a.slug}`)}
        >
          <div style={{ fontWeight: 700 }}>{a.title}</div>
        </button>
      ))}
    </div>
  )
}

export function FirstAidDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const article = FIRST_AID.find((a) => a.slug === slug)
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={article?.title || 'First aid'} onBack={() => navigate(-1)} />
      <Card>
        <p>{article?.body || '—'}</p>
      </Card>
    </div>
  )
}

export function HealthTestPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const questions = [
    lang === 'ru' ? 'Как вы себя чувствуете?' : 'O‘zingizni qanday his qilyapsiz?',
    lang === 'ru' ? 'Есть ли температура?' : 'Isitma bormi?',
    lang === 'ru' ? 'Боль есть?' : 'Og‘riq bormi?',
  ]
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Health test" onBack={() => navigate(-1)} />
      {step >= questions.length ? (
        <Card>
          <p>{lang === 'ru' ? 'Оценка сохранена (локально).' : 'Baholash saqlandi (lokal).'}</p>
          <Button type="button" onClick={() => navigate('/app/home')}>
            {t(lang, 'home')}
          </Button>
        </Card>
      ) : (
        <Card>
          <p style={{ fontWeight: 700 }}>{questions[step]}</p>
          <div style={{ display: 'grid', gap: 8, marginTop: 12 }}>
            <Button type="button" onClick={() => setStep((s) => s + 1)}>
              Ha / Да
            </Button>
            <Button type="button" variant="ghost" onClick={() => setStep((s) => s + 1)}>
              Yo‘q / Нет
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}

export function NotificationsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('sy_wa_notifs') || '[]')
    } catch {
      return []
    }
  })
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Notifications" onBack={() => navigate(-1)} />
      {items.length === 0 ? <Empty text={t(lang, 'empty')} /> : items.map((n: any) => (
        <Card key={n.id} style={{ marginBottom: 8 } as React.CSSProperties}>
          <div style={{ fontWeight: 700 }}>{n.title}</div>
          <div className="sy-muted">{n.body}</div>
        </Card>
      ))}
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
