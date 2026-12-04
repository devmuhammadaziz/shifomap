import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader, Button, Input } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function MedicalHistoryEditPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const id = params.get('id')
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Medical history" onBack={() => navigate(-1)} />
      <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <textarea className="sy-input" style={{ marginTop: 8 }} rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div style={{ marginTop: 12 }}>
        <Button
          type="button"
          disabled={busy || !title.trim()}
          onClick={async () => {
            setBusy(true)
            try {
              if (id) await api.patch(`/medical-history/${id}`, { title, notes })
              else await api.post('/medical-history', { title, notes })
              navigate('/medical-history')
            } catch {
              /* ignore */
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
