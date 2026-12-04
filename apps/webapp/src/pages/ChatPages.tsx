import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { PageHeader, Empty, Loading, Input, Button, Card } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function ChatListPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    api
      .get('/chat/conversations')
      .then((r) => {
        const d = r.data?.data ?? r.data
        setItems(Array.isArray(d) ? d : d?.conversations || [])
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Chat" onBack={() => navigate(-1)} />
      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty text={t(lang, 'empty')} />
      ) : (
        items.map((c) => (
          <button
            key={c._id}
            type="button"
            className="list-row"
            style={{ width: '100%', background: 'none', border: 'none', textAlign: 'left' }}
            onClick={() => navigate(`/chat/${c._id}`)}
          >
            <div className="avatar">D</div>
            <div>
              <div style={{ fontWeight: 700 }}>{c.doctorName || 'Doctor'}</div>
              <div className="sy-muted">{c.lastMessage || ''}</div>
            </div>
          </button>
        ))
      )}
    </div>
  )
}

export function ChatThreadPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [msgs, setMsgs] = useState<any[]>([])

  useEffect(() => {
    if (!id) return
    api
      .get(`/chat/conversations/${id}/messages`)
      .then((r) => {
        const d = r.data?.data ?? r.data
        setMsgs(Array.isArray(d) ? d : d?.messages || [])
      })
      .catch(() => setMsgs([]))
  }, [id])

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Chat" onBack={() => navigate(-1)} />
      {params.get('doctorId') ? <p className="sy-muted">Doctor {params.get('doctorId')}</p> : null}
      {msgs.map((m) => (
        <Card key={m._id || m.createdAt} style={{ marginBottom: 8 } as React.CSSProperties}>
          {m.text || m.body}
        </Card>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} />
        <Button
          type="button"
          style={{ width: 'auto' }}
          onClick={async () => {
            if (!text.trim() || !id) return
            await api.post(`/chat/conversations/${id}/messages`, { text: text.trim() }).catch(() => null)
            setMsgs((m) => [...m, { text: text.trim(), _id: String(Date.now()) }])
            setText('')
          }}
        >
          →
        </Button>
      </div>
    </div>
  )
}
