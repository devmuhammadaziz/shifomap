import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Input } from '@/components/ui'
import { updateMe } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function EditProfilePage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const patient = useAuthStore((s) => s.patient)
  const setPatient = useAuthStore((s) => s.setPatient)
  const navigate = useNavigate()
  const [fullName, setFullName] = useState(patient?.fullName || '')
  const [age, setAge] = useState(patient?.age != null ? String(patient.age) : '')
  const [gender, setGender] = useState<'male' | 'female'>(patient?.gender || 'male')
  const [city, setCity] = useState(patient?.location?.city || '')
  const [busy, setBusy] = useState(false)

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={t(lang, 'editProfile')} onBack={() => navigate(-1)} />
      <label className="sy-muted">Ism</label>
      <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
      <label className="sy-muted" style={{ display: 'block', marginTop: 12 }}>
        Yosh
      </label>
      <Input value={age} onChange={(e) => setAge(e.target.value)} inputMode="numeric" />
      <label className="sy-muted" style={{ display: 'block', marginTop: 12 }}>
        Jins
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
        <button type="button" className={`chip ${gender === 'male' ? 'active' : ''}`} onClick={() => setGender('male')}>
          {t(lang, 'male')}
        </button>
        <button
          type="button"
          className={`chip ${gender === 'female' ? 'active' : ''}`}
          onClick={() => setGender('female')}
        >
          {t(lang, 'female')}
        </button>
      </div>
      <label className="sy-muted" style={{ display: 'block', marginTop: 12 }}>
        Shahar
      </label>
      <Input value={city} onChange={(e) => setCity(e.target.value)} />
      <div style={{ marginTop: 16 }}>
        <Button
          type="button"
          disabled={busy || !fullName.trim()}
          onClick={async () => {
            setBusy(true)
            try {
              const updated = await updateMe({
                fullName: fullName.trim(),
                gender,
                age: age ? Number(age) : null,
                location: { city },
              })
              setPatient(updated)
              navigate(-1)
            } finally {
              setBusy(false)
            }
          }}
        >
          {t(lang, 'save')}
        </Button>
      </div>
    </div>
  )
}
