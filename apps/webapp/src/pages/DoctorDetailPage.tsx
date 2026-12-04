import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Message, Star1 } from 'iconsax-react'
import { Avatar, Badge, Button, Card, ErrorState, PageSkeleton } from '@/components/ui'
import { DetailCover, StickyCtaBar } from '@/components/detail/DetailCover'
import { getClinicDetail } from '@/lib/api'
import { MOCK_CLINICS } from '@/data/home-mock'

type DoctorView = {
  id: string
  name: string
  specialty: string
  bio: string
  clinicId: string
  clinicName: string
  coverUrl: string
  homeVisit: boolean
  rating: number
  experienceYears: number
}

const FALLBACK_DOCTORS: DoctorView[] = [
  {
    id: 'd1',
    name: 'Dr. Nodira Karimova',
    specialty: 'Kardiolog',
    bio: '12 yillik tajriba. Yurak-qon tomir kasalliklari bo‘yicha konsultatsiya va davolash.',
    clinicId: 'c2',
    clinicName: 'Akfa Medline',
    coverUrl: MOCK_CLINICS[1].coverUrl,
    homeVisit: true,
    rating: 4.9,
    experienceYears: 12,
  },
]

export function DoctorDetailPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const clinicId = params.get('clinicId') || ''
  const navigate = useNavigate()
  const [doctor, setDoctor] = useState<DoctorView | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    if (!clinicId) {
      const fb = FALLBACK_DOCTORS.find((d) => d.id === id) || { ...FALLBACK_DOCTORS[0], id }
      setDoctor(fb)
      setLoading(false)
      return
    }
    getClinicDetail(clinicId)
      .then((c) => {
        if (!alive) return
        const d = (c.doctors || []).find((x: { _id: string }) => x._id === id)
        if (!d) {
          setDoctor({ ...FALLBACK_DOCTORS[0], id, clinicId, clinicName: c.clinicDisplayName || '' })
          return
        }
        setDoctor({
          id,
          name: d.fullName || 'Shifokor',
          specialty: d.specialty || '',
          bio: d.bio || 'Tajribali mutaxassis. Qabulga onlayn yoziling.',
          clinicId,
          clinicName: c.clinicDisplayName || '',
          coverUrl: c.coverUrl || c.logoUrl || MOCK_CLINICS[0].coverUrl,
          homeVisit: d.homeVisitEnabled === true,
          rating: Number(d.ratingAvg || 4.8),
          experienceYears: Number(d.experienceYears || 8),
        })
      })
      .catch(() => {
        if (alive) setDoctor({ ...FALLBACK_DOCTORS[0], id, clinicId })
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [clinicId, id])

  if (loading && !doctor) return <PageSkeleton />
  if (!doctor) {
    return (
      <div className="px-5 py-8">
        <ErrorState caption="Shifokor topilmadi." onRetry={() => navigate(-1)} />
      </div>
    )
  }

  return (
    <div className="pb-28">
      <DetailCover
        coverUrl={doctor.coverUrl}
        info={
          <div className="flex items-start gap-3">
            <Avatar name={doctor.name} size={64} />
            <div className="min-w-0 flex-1">
              <h1 className="text-h2 text-text-1">{doctor.name}</h1>
              <p className="mt-1 text-[14px] font-medium text-text-2">{doctor.specialty}</p>
              <p className="mt-1 text-[13px] font-medium text-text-3">{doctor.clinicName}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="warn">
                  <Star1 size={12} color="var(--warn)" variant="Bulk" />
                  {doctor.rating.toFixed(1)}
                </Badge>
                <Badge tone="brand">{doctor.experienceYears} yil tajriba</Badge>
              </div>
            </div>
          </div>
        }
      />

      <div className="mt-6 space-y-4 px-5">
        <section>
          <h2 className="text-h3 text-text-1">Haqida</h2>
          <p className="mt-2 text-body">{doctor.bio}</p>
        </section>

        <Card className="flex flex-col gap-2">
          {doctor.homeVisit ? (
            <Button
              variant="soft"
              onClick={() =>
                navigate(`/home-visit-request?clinicId=${doctor.clinicId}&doctorId=${doctor.id}`)
              }
            >
              Uyga chaqirish
            </Button>
          ) : null}
          <Button
            variant="secondary"
            onClick={() => navigate(`/chat?doctorId=${doctor.id}&clinicId=${doctor.clinicId}`)}
          >
            <Message size={18} color="var(--text-1)" variant="Linear" />
            Chat
          </Button>
        </Card>
      </div>

      <StickyCtaBar
        left={
          <div>
            <p className="text-[12px] font-medium text-text-3">{doctor.specialty}</p>
            <p className="truncate text-[15px] font-extrabold text-text-1">{doctor.name}</p>
          </div>
        }
      >
        <Button
          onClick={() =>
            navigate(`/book-doctor?clinicId=${doctor.clinicId}&doctorId=${doctor.id}`)
          }
        >
          Bron qilish
        </Button>
      </StickyCtaBar>
    </div>
  )
}
