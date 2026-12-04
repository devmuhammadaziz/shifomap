import { useNavigate } from 'react-router-dom'
import { PageHeader, Card, Button } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function AiAnalyzePage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="AI Analyze" onBack={() => navigate(-1)} />
      <Card>
        <p className="sy-muted">
          {lang === 'ru'
            ? 'Загрузите описание симптомов для анализа. Полный поток как в мобильном приложении.'
            : 'Belgilar tavsifini yuboring. Mobil ilovadagi tahlil oqimi.'}
        </p>
      </Card>
      <div style={{ marginTop: 12 }}>
        <Button type="button" onClick={() => navigate('/ai-chat')}>
          {t(lang, 'continue')}
        </Button>
      </div>
    </div>
  )
}
