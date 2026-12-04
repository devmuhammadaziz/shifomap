import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Button, Card, Loading, Input } from '@/components/ui'
import { cancelBooking, getBookingById } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

export function AppointmentDetailPage() {
  const { id = '' } = useParams()
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [booking, setBooking] = useState<any>(null)
  const [reason, setReason] = useState('')
  const [showCancel, setShowCancel] = useState(false)
  const [busy, setBusy] = useState(false)

  const reload = () => getBookingById(id).then(setBooking)
  useEffect(() => {
    reload().catch(() => setBooking(null))
  }, [id])

  if (!booking) {
    return (
      <div className="sy-screen">
        <PageHeader title={t(lang, 'appointments')} onBack={() => navigate(-1)} />
        <Loading />
      </div>
    )
  }

  const canCancel = !['cancelled', 'completed'].includes(booking.status)

  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title={booking.serviceTitle || 'Bron'} onBack={() => navigate(-1)} />
      <Card>
        <div style={{ fontWeight: 700 }}>{booking.status}</div>
        <p>
          {booking.scheduledDate} {booking.scheduledTime}
        </p>
        <p className="sy-muted">{booking.doctorName}</p>
        <p className="sy-muted">{booking.clinicDisplayName || booking.branchName}</p>
        {booking.consultationPrice?.amount != null ? (
          <p style={{ marginTop: 8, fontWeight: 700 }}>
            {Number(booking.consultationPrice.amount).toLocaleString('uz-UZ')} UZS
          </p>
        ) : null}
      </Card>

      <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
        {booking.clinicId && booking.serviceId ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() =>
              navigate(`/book?clinicId=${booking.clinicId}&serviceId=${booking.serviceId}`)
            }
          >
            Qayta bron
          </Button>
        ) : null}
        {canCancel ? (
          <Button type="button" variant="ghost" onClick={() => setShowCancel(true)}>
            {t(lang, 'cancel')}
          </Button>
        ) : null}
      </div>

      {showCancel ? (
        <Card style={{ marginTop: 16 } as React.CSSProperties}>
          <Input
            placeholder={lang === 'ru' ? 'Причина' : 'Sabab'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
            <Button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                try {
                  await cancelBooking(id, reason)
                  await reload()
                  setShowCancel(false)
                } finally {
                  setBusy(false)
                }
              }}
            >
              {t(lang, 'confirm')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setShowCancel(false)}>
              {t(lang, 'back')}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  )
}
