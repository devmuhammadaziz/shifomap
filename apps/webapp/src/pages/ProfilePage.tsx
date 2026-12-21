import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Clock,
  DocumentText,
  Edit2,
  Heart,
  Message,
  Notification,
  Setting2,
  Wallet3,
} from 'iconsax-react'
import {
  Avatar,
  Button,
  Card,
  GlassCard,
  IconTile,
  ListDivider,
  ListRow,
} from '@/components/ui'
import { getMe } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function ProfilePage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const patient = useAuthStore((s) => s.patient)
  const setPatient = useAuthStore((s) => s.setPatient)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()

  // Pull latest patient (e.g. name changed in Telegram bot)
  useEffect(() => {
    let cancelled = false
    void getMe()
      .then((p) => {
        if (!cancelled && p) setPatient(p)
      })
      .catch(() => null)
    return () => {
      cancelled = true
    }
  }, [setPatient])

  const groups = [
    {
      title: 'Hisob',
      items: [
        { label: t(lang, 'editProfile'), path: '/edit-profile', icon: Edit2, tone: 'brand' as const },
        { label: t(lang, 'settings'), path: '/settings', icon: Setting2, tone: 'brand' as const },
        { label: 'Bildirishnomalar', path: '/notifications', icon: Notification, tone: 'reminder' as const },
        { label: 'Chegirma va keshbek', path: '/loyalty', icon: Wallet3, tone: 'ok' as const },
      ],
    },
    {
      title: 'Salomatlik',
      items: [
        { label: 'Kasallik tarixi', path: '/medical-history', icon: DocumentText, tone: 'brand' as const },
        { label: 'Dori eslatma', path: '/pill-reminder', icon: Clock, tone: 'reminder' as const },
        { label: '10 ta savol', path: '/health-test', icon: Heart, tone: 'quiz' as const },
        { label: 'Chat', path: '/chat', icon: Message, tone: 'ai' as const },
      ],
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <p className="text-overline">Mening profilim</p>
        <h1 className="mt-1 text-h1 text-text-1">{t(lang, 'profile')}</h1>
      </div>

      <GlassCard className="flex items-center gap-4">
        <Avatar name={patient?.fullName || 'Foydalanuvchi'} src={patient?.avatarUrl} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[18px] font-extrabold text-text-1">
            {patient?.fullName || '—'}
          </p>
          <p className="mt-1 text-[14px] font-medium text-text-3">
            {patient?.contacts?.phone || 'Telefon ulanmagan'}
          </p>
        </div>
        <Button variant="soft" size="sm" onClick={() => navigate('/edit-profile')}>
          Tahrirlash
        </Button>
      </GlassCard>

      {groups.map((group) => (
        <section key={group.title}>
          <p className="mb-2 text-overline">{group.title}</p>
          <Card className="overflow-hidden p-0">
            {group.items.map((item, idx) => (
              <div key={item.path}>
                {idx > 0 ? <ListDivider /> : null}
                <ListRow
                  left={<IconTile icon={item.icon} tone={item.tone} size={40} />}
                  title={item.label}
                  onClick={() => navigate(item.path)}
                />
              </div>
            ))}
          </Card>
        </section>
      ))}

      <Button
        variant="danger"
        className="w-full"
        onClick={() => {
          logout()
          navigate('/language', { replace: true })
        }}
      >
        {lang === 'ru' ? 'Выйти' : 'Chiqish'}
      </Button>
    </div>
  )
}
