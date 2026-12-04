import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

const SPECIALTIES = [
  'Terapevt',
  'Kardiolog',
  'Nevropatolog',
  'Stomatolog',
  'Pediatr',
  'Ginekolog',
  'Dermatolog',
  'Oftalmolog',
  'LOR',
  'Urolog',
  'Ortoped',
  'Endokrinolog',
]

export function DoctorSearchPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={t(lang, 'doctors')} onBack={() => navigate(-1)} />
      <div className="grid-2">
        {SPECIALTIES.map((s) => (
          <button
            key={s}
            type="button"
            className="sy-card"
            style={{ textAlign: 'left', cursor: 'pointer' }}
            onClick={() => navigate(`/doctors-by-specialty?specialty=${encodeURIComponent(s)}`)}
          >
            <div style={{ fontWeight: 700 }}>{s}</div>
          </button>
        ))}
      </div>
    </div>
  )
}
