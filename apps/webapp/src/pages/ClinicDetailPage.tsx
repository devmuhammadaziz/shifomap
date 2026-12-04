import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Location, Star1 } from 'iconsax-react'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ListRow,
  PageSkeleton,
} from '@/components/ui'
import { DetailCover, StickyCtaBar } from '@/components/detail/DetailCover'
import { getClinicDetail, getClinicServices } from '@/lib/api'
import { MOCK_CLINICS, formatUzs } from '@/data/home-mock'
import { cn } from '@/lib/cn'

type ClinicView = {
  id: string
  name: string
  coverUrl: string
  phone: string
  about: string
  rating: number
  reviews: number
  city: string
  doctors: { id: string; name: string; specialty: string; avatar?: string }[]
  services: { id: string; title: string; priceUzs: number; durationMin: number }[]
  reviewsList: { id: string; name: string; text: string; rating: number }[]
}

function fallbackClinic(id: string): ClinicView {
  const m = MOCK_CLINICS.find((c) => c.id === id) || MOCK_CLINICS[0]
  return {
    id: m.id,
    name: m.name,
    coverUrl: m.coverUrl,
    phone: m.phone || '',
    about: `${m.name} — ${m.category}. Zamonaviy diagnostika va malakali shifokorlar.`,
    rating: m.rating,
    reviews: m.reviews,
    city: m.city,
    doctors: [
      { id: 'd1', name: 'Dr. Nodira Karimova', specialty: 'Kardiolog' },
      { id: 'd2', name: 'Dr. Sardor Aliyev', specialty: 'Terapevt' },
      { id: 'd3', name: 'Dr. Madina Yusupova', specialty: 'Pediatr' },
    ],
    services: [
      { id: 's1', title: 'Umumiy ko‘rik', priceUzs: 150_000, durationMin: 30 },
      { id: 's2', title: 'Konsultatsiya', priceUzs: 200_000, durationMin: 40 },
    ],
    reviewsList: [
      { id: 'r1', name: 'Aziza T.', text: 'Juda yaxshi xizmat, shifokorlar e’tiborli.', rating: 5 },
      { id: 'r2', name: 'Jasur M.', text: 'Navbat tez, klinika toza.', rating: 4 },
    ],
  }
}

export function ClinicDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [clinic, setClinic] = useState<ClinicView | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(false)
    Promise.all([getClinicDetail(id), getClinicServices(id).catch(() => [])])
      .then(([raw, servicesRaw]) => {
        if (!alive) return
        const doctors = (raw?.doctors || [])
          .filter((d: { isActive?: boolean }) => d.isActive !== false)
          .map((d: { _id: string; fullName?: string; specialty?: string; avatarUrl?: string }) => ({
            id: d._id,
            name: d.fullName || 'Shifokor',
            specialty: d.specialty || '',
            avatar: d.avatarUrl,
          }))
        const svcList = Array.isArray(servicesRaw)
          ? servicesRaw
          : (servicesRaw as { services?: unknown[] })?.services || []
        const services = (svcList as Record<string, unknown>[]).slice(0, 8).map((s) => ({
          id: String(s._id || ''),
          title: String(s.title || 'Xizmat'),
          priceUzs: Number((s.price as { amount?: number })?.amount || 0),
          durationMin: Number(s.durationMinutes || 30),
        }))
        const fb = fallbackClinic(id)
        setClinic({
          id,
          name: String(raw?.clinicDisplayName || fb.name),
          coverUrl: String(raw?.coverUrl || raw?.logoUrl || fb.coverUrl),
          phone: String(raw?.contacts?.phone || fb.phone),
          about: String(raw?.description?.short || raw?.description?.full || fb.about),
          rating: Number(raw?.rating?.avg || raw?.ratingAvg || fb.rating),
          reviews: Number(raw?.rating?.count || raw?.reviewsCount || fb.reviews),
          city: String(raw?.location?.city || fb.city),
          doctors: doctors.length ? doctors : fb.doctors,
          services: services.filter((s) => s.id).length ? services.filter((s) => s.id) : fb.services,
          reviewsList: fb.reviewsList,
        })
      })
      .catch(() => {
        if (!alive) return
        setClinic(fallbackClinic(id))
        setError(true)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  if (loading && !clinic) {
    return (
      <div className="pb-28">
        <PageSkeleton />
      </div>
    )
  }

  if (!clinic) {
    return (
      <div className="px-5 py-8">
        <ErrorState onRetry={() => window.location.reload()} />
      </div>
    )
  }

  const minPrice = clinic.services.reduce(
    (min, s) => (s.priceUzs > 0 && (min === 0 || s.priceUzs < min) ? s.priceUzs : min),
    0
  )

  return (
    <div className="pb-28">
      <DetailCover
        coverUrl={clinic.coverUrl}
        info={
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-h2 text-text-1">{clinic.name}</h1>
                <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-text-3">
                  <Location size={14} color="var(--text-3)" variant="Linear" />
                  {clinic.city}
                </p>
              </div>
              <Badge tone="warn">
                <Star1 size={12} color="var(--warn)" variant="Bulk" />
                {clinic.rating.toFixed(1)}
              </Badge>
            </div>
            {clinic.phone ? (
              <p className="mt-3 text-[13px] font-semibold text-brand-700">{clinic.phone}</p>
            ) : null}
            {error ? (
              <p className="mt-2 text-[12px] font-medium text-text-3">Demo ma’lumot ko‘rsatilmoqda</p>
            ) : null}
          </div>
        }
      />

      <div className="mt-6 space-y-6 px-5">
        <section>
          <h2 className="text-h3 text-text-1">Haqida</h2>
          <p className="mt-2 text-body">{clinic.about}</p>
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Xizmatlar</h2>
          <Card className="overflow-hidden p-0">
            {clinic.services.map((s, i) => (
              <div key={s.id}>
                {i > 0 ? <div className="ml-4 h-px bg-border" /> : null}
                <ListRow
                  title={s.title}
                  caption={`${s.durationMin} daqiqa`}
                  right={
                    <span className="text-[14px] font-bold text-brand-600">
                      {s.priceUzs ? formatUzs(s.priceUzs) : '—'}
                    </span>
                  }
                  onClick={() => navigate(`/service/${s.id}`)}
                  showChevron={false}
                />
              </div>
            ))}
          </Card>
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Shifokorlar</h2>
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {clinic.doctors.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => navigate(`/doctor/${d.id}?clinicId=${clinic.id}`)}
                className={cn(
                  'w-40 shrink-0 snap-start rounded-[20px] border border-border bg-surface p-4 text-left shadow-[var(--shadow-card)] active:scale-[0.98] sy-ring'
                )}
              >
                <Avatar name={d.name} src={d.avatar} size={56} />
                <p className="mt-3 truncate text-[14px] font-bold text-text-1">{d.name}</p>
                <p className="mt-1 truncate text-[12px] font-medium text-text-3">{d.specialty}</p>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Sharhlar</h2>
          {clinic.reviewsList.length === 0 ? (
            <EmptyState title="Sharh yo‘q" caption="Hali baholar qoldirilmagan." />
          ) : (
            <div className="space-y-3">
              {clinic.reviewsList.map((r) => (
                <Card key={r.id}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-bold text-text-1">{r.name}</p>
                    <Badge tone="warn">★ {r.rating}</Badge>
                  </div>
                  <p className="mt-2 text-[14px] font-medium text-text-2">{r.text}</p>
                </Card>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-h3 text-text-1">Xarita</h2>
          <Card
            pressable
            className="flex items-center gap-3"
            onClick={() => navigate('/clinics-map')}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-brand-50">
              <Location size={20} color="var(--brand-600)" variant="Bulk" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold text-text-1">{clinic.city}</p>
              <p className="text-[13px] font-medium text-text-3">Xaritada ochish</p>
            </div>
          </Card>
        </section>
      </div>

      <StickyCtaBar
        left={
          <div>
            <p className="text-[12px] font-medium text-text-3">dan boshlab</p>
            <p className="text-[16px] font-extrabold text-text-1">
              {minPrice ? formatUzs(minPrice) : '—'}
            </p>
          </div>
        }
      >
        <Button onClick={() => navigate(`/clinic-services/${clinic.id}`)}>Bron qilish</Button>
      </StickyCtaBar>
    </div>
  )
}
