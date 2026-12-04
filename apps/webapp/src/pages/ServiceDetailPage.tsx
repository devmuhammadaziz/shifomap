import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Clock, Money } from 'iconsax-react'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  GlassCard,
  PageHeader,
  PageSkeleton,
} from '@/components/ui'
import { StickyCtaBar } from '@/components/detail/DetailCover'
import { getServiceById } from '@/lib/api'
import { formatUzs, MOCK_SERVICES } from '@/data/home-mock'

type ServiceView = {
  id: string
  title: string
  description: string
  priceMin: number
  priceMax: number
  durationMin: number
  clinicId: string
  clinicName: string
}

export function ServiceDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [service, setService] = useState<ServiceView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    getServiceById(id)
      .then((d) => {
        if (!alive) return
        const s = d?.service || d
        const price = s?.price || {}
        const amount = Number(price.amount ?? 0)
        const minAmount = Number(price.minAmount ?? amount)
        const maxAmount = Number(price.maxAmount ?? amount)
        setService({
          id: String(s?._id || id),
          title: String(s?.title || 'Xizmat'),
          description: String(s?.description || 'Xizmat haqida batafsil ma’lumot tez orada.'),
          priceMin: minAmount,
          priceMax: maxAmount,
          durationMin: Number(s?.durationMin || s?.durationMinutes || 30),
          clinicId: String(s?.clinicId || s?.clinic?._id || ''),
          clinicName: String(s?.clinicDisplayName || s?.clinic?.clinicDisplayName || ''),
        })
      })
      .catch(() => {
        if (!alive) return
        const m = MOCK_SERVICES.find((x) => x.id === id) || MOCK_SERVICES[0]
        setService({
          id: m.id,
          title: m.title,
          description: `${m.title} — professional tibbiy xizmat. Davomiyligi ${m.durationMin} daqiqa.`,
          priceMin: m.priceUzs,
          priceMax: m.priceUzs,
          durationMin: m.durationMin,
          clinicId: 'c1',
          clinicName: m.clinicName,
        })
        setError(true)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  if (loading && !service) return <PageSkeleton />
  if (!service) {
    return (
      <div className="px-5 py-8">
        <EmptyState title="Xizmat topilmadi" caption="Boshqa xizmatni tanlang." />
      </div>
    )
  }

  const priceLabel =
    service.priceMin && service.priceMax && service.priceMin !== service.priceMax
      ? `${formatUzs(service.priceMin)} – ${formatUzs(service.priceMax)}`
      : service.priceMin
        ? formatUzs(service.priceMin)
        : '—'

  return (
    <div className="pb-28">
      <PageHeader title={service.title} onBack={() => navigate(-1)} />
      <div className="space-y-4 px-5 pt-2">
        {error ? <ErrorState title="Tarmoq xatosi" caption="Demo ma’lumot ko‘rsatilmoqda." /> : null}

        <GlassCard>
          <p className="text-body">{service.description}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="brand">
              <Money size={14} color="var(--brand-700)" variant="Bulk" />
              {priceLabel}
            </Badge>
            <Badge tone="muted">
              <Clock size={14} color="var(--text-2)" variant="Linear" />
              {service.durationMin} daqiqa
            </Badge>
          </div>
          {service.clinicName ? (
            <p className="mt-4 text-[13px] font-semibold text-text-2">{service.clinicName}</p>
          ) : null}
        </GlassCard>
      </div>

      <StickyCtaBar
        left={
          <div>
            <p className="text-[12px] font-medium text-text-3">Narx</p>
            <p className="text-[16px] font-extrabold text-text-1">{priceLabel}</p>
          </div>
        }
      >
        <Button
          disabled={!service.clinicId}
          onClick={() =>
            navigate(`/book?clinicId=${service.clinicId}&serviceId=${service.id}`)
          }
        >
          Bron qilish
        </Button>
      </StickyCtaBar>
    </div>
  )
}
