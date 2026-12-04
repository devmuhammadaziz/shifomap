import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Input, Card } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

type Pill = { id: string; name: string; time: string }

export function PillReminderPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [pills, setPills] = useState<Pill[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('sy_wa_pills') || '[]')
    } catch {
      return []
    }
  })
  const [name, setName] = useState('')
  const [time, setTime] = useState('09:00')

  const save = (next: Pill[]) => {
    setPills(next)
    localStorage.setItem('sy_wa_pills', JSON.stringify(next))
  }

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Pill reminder" onBack={() => navigate(-1)} />
      {pills.map((p) => (
        <Card key={p.id} style={{ marginBottom: 8 } as React.CSSProperties}>
          <div style={{ fontWeight: 700 }}>{p.name}</div>
          <div className="sy-muted">{p.time}</div>
        </Card>
      ))}
      <Input placeholder="Dori nomi" value={name} onChange={(e) => setName(e.target.value)} />
      <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} style={{ marginTop: 8 }} />
      <div style={{ marginTop: 12 }}>
        <Button
          type="button"
          onClick={() => {
            if (!name.trim()) return
            save([...pills, { id: String(Date.now()), name: name.trim(), time }])
            setName('')
          }}
        >
          {t(lang, 'save')}
        </Button>
      </div>
    </div>
  )
}
