import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader, Button, Input, Card } from '@/components/ui'
import { createHomeVisit } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function HomeVisitPage() {
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const doctorId = params.get('doctorId') || ''
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await createHomeVisit({
        clinicId,
        doctorId,
        address: { street: address, city: 'Tashkent' },
        notes,
        symptoms: [],
      })
      setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Uyga chaqirish" onBack={() => navigate(-1)} />
      {done ? (
        <Card>
          <p>{lang === 'ru' ? 'Заявка отправлена' : 'So‘rov yuborildi'}</p>
          <Button type="button" onClick={() => navigate('/app/home')}>
            {t(lang, 'home')}
          </Button>
        </Card>
      ) : (
        <>
          <label className="sy-muted">Manzil</label>
          <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Ko‘cha, uy" />
          <label className="sy-muted" style={{ display: 'block', marginTop: 12 }}>
            Izoh
          </label>
          <textarea className="sy-input" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
          {error ? <p style={{ color: 'var(--danger)' }}>{error}</p> : null}
          <div style={{ marginTop: 16 }}>
            <Button type="button" disabled={!address.trim() || busy} onClick={() => void submit()}>
              {t(lang, 'confirm')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
