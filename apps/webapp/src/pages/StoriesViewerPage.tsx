import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader, Card } from '@/components/ui'

export function StoriesViewerPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  return (
    <div className="sy-screen sy-reveal" style={{ background: '#000', color: '#fff' }}>
      <PageHeader title="Stories" onBack={() => navigate(-1)} />
      <Card>
        <p className="sy-muted">Story: {params.get('storyId') || '—'}</p>
        <p>Stories viewer (web). Open from home ribbon when stories API returns data.</p>
      </Card>
    </div>
  )
}
