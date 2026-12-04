import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, Button, Input, Card } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

type Msg = { role: 'user' | 'assistant'; text: string }

export function AiChatPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [input, setInput] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: 'assistant',
      text: lang === 'ru' ? 'Опишите симптомы — я подскажу.' : 'Belgilaringizni yozing — men yordam beraman.',
    },
  ])
  const [busy, setBusy] = useState(false)

  const send = async () => {
    const text = input.trim()
    if (!text) return
    setInput('')
    setMsgs((m) => [...m, { role: 'user', text }])
    setBusy(true)
    try {
      const { data } = await api.post('/ai-chat/message', { message: text, language: lang })
      const reply =
        data?.data?.reply ||
        data?.data?.message ||
        data?.reply ||
        (lang === 'ru' ? 'Ответ получен.' : 'Javob olindi.')
      setMsgs((m) => [...m, { role: 'assistant', text: String(reply) }])
      const slot = data?.data?.suggestedSlot || data?.suggestedSlot
      if (slot?.clinicId && slot?.serviceId) {
        setMsgs((m) => [
          ...m,
          {
            role: 'assistant',
            text: lang === 'ru' ? 'Могу открыть запись на предложенный слот.' : 'Tavsiya etilgan vaqtga bron ochish mumkin.',
          },
        ])
      }
    } catch {
      setMsgs((m) => [
        ...m,
        {
          role: 'assistant',
          text: lang === 'ru' ? 'Сейчас AI недоступен. Попробуйте позже.' : 'AI hozir ishlamayapti. Keyinroq urinib ko‘ring.',
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sy-screen sy-reveal" style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <PageHeader title="AI" onBack={() => navigate(-1)} />
      <div style={{ flex: 1, display: 'grid', gap: 8, alignContent: 'start' }}>
        {msgs.map((m, i) => (
          <Card key={i} className={m.role === 'user' ? '' : ''}>
            <div className="sy-muted" style={{ fontSize: 11 }}>
              {m.role === 'user' ? 'Siz' : 'AI'}
            </div>
            <div>{m.text}</div>
          </Card>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="..." onKeyDown={(e) => e.key === 'Enter' && void send()} />
        <Button type="button" style={{ width: 'auto' }} disabled={busy} onClick={() => void send()}>
          {t(lang, 'next')}
        </Button>
      </div>
      <button type="button" className="sy-muted" style={{ marginTop: 8, background: 'none', border: 'none' }} onClick={() => navigate('/ai-analyze')}>
        AI Analyze →
      </button>
    </div>
  )
}
