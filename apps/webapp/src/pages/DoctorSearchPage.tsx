import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Heart,
  Hospital,
  SearchNormal1,
  User,
} from 'iconsax-react'
import { cn } from '@/lib/cn'

type Specialty = {
  name: string
  caption: string
  tile: string
  iconColor: string
  /** Bright look: emoji + gradient badge */
  emoji?: string
  from?: string
  to?: string
}

const LOOK: Record<string, [string, string, string]> = {
  Terapevt: ['🩺', '#60A5FA', '#2563EB'],
  Kardiolog: ['❤️', '#FB7185', '#DC2626'],
  Nevropatolog: ['🧠', '#A78BFA', '#4F46E5'],
  Stomatolog: ['🦷', '#38BDF8', '#0284C7'],
  Pediatr: ['👶', '#F9A8D4', '#DB2777'],
  Ginekolog: ['🤰', '#F472B6', '#BE185D'],
  Dermatolog: ['🧴', '#FCD34D', '#D97706'],
  Oftalmolog: ['👁️', '#6EE7B7', '#059669'],
  LOR: ['👂', '#FDBA74', '#EA580C'],
  Urolog: ['💧', '#93C5FD', '#1D4ED8'],
  Ortoped: ['🦴', '#CBD5E1', '#475569'],
  Endokrinolog: ['🧪', '#C4B5FD', '#7C3AED'],
}

const SPECIALTIES: Specialty[] = [
  { name: 'Terapevt', caption: 'Umumiy amaliyot', tile: 'bg-[#DBEAFE]', iconColor: '#2563EB' },
  { name: 'Kardiolog', caption: 'Yurak va tomirlar', tile: 'bg-[#FEE2E2]', iconColor: '#DC2626' },
  { name: 'Nevropatolog', caption: 'Asab tizimi', tile: 'bg-[#E0E7FF]', iconColor: '#4F46E5' },
  { name: 'Stomatolog', caption: 'Tishlar', tile: 'bg-[#E0F2FE]', iconColor: '#0284C7' },
  { name: 'Pediatr', caption: 'Bolalar shifokori', tile: 'bg-[#FCE7F3]', iconColor: '#DB2777' },
  { name: 'Ginekolog', caption: 'Ayollar salomatligi', tile: 'bg-[#FCE7F3]', iconColor: '#BE185D' },
  { name: 'Dermatolog', caption: 'Teri kasalliklari', tile: 'bg-[#FEF3C7]', iconColor: '#D97706' },
  { name: 'Oftalmolog', caption: 'Koʻz kasalliklari', tile: 'bg-[#D1FAE5]', iconColor: '#059669' },
  { name: 'LOR', caption: 'Quloq, tomoq, burun', tile: 'bg-[#FFEDD5]', iconColor: '#EA580C' },
  { name: 'Urolog', caption: 'Siydik yoʻllari', tile: 'bg-[#DBEAFE]', iconColor: '#1D4ED8' },
  { name: 'Ortoped', caption: 'Suyak va boʻgʻim', tile: 'bg-[#E2E8F0]', iconColor: '#475569' },
  { name: 'Endokrinolog', caption: 'Gormonlar', tile: 'bg-[#F3E8FF]', iconColor: '#7C3AED' },
]

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

export function DoctorSearchPage() {
  const navigate = useNavigate()
  const [q, setQ] = useState('')

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return SPECIALTIES
    return SPECIALTIES.filter(
      (s) =>
        s.name.toLowerCase().includes(needle) || s.caption.toLowerCase().includes(needle)
    )
  }, [q])

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)]">
      <header
        className="sticky top-0 z-40 flex h-14 items-center gap-3 bg-[color:var(--canvas)]/90 px-5 backdrop-blur-md"
        style={{ paddingTop: 'var(--safe-top)' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-95 sy-ring"
        >
          <ArrowLeft2 size={18} color="#0F172A" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[20px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
          Shifokorlar
        </h1>
      </header>

      <div className="mx-auto w-full max-w-lg space-y-4 px-5 pb-8 pt-2">
        <section className="relative overflow-hidden rounded-[24px] bg-[image:var(--grad-hero)] text-white shadow-[0_22px_44px_-18px_rgba(11,47,120,0.7)]">
          <img
            src="/images/doctor-smile.jpg"
            alt=""
            className="pointer-events-none absolute -right-6 bottom-0 h-full w-[52%] object-cover object-[65%_center] [mask-image:linear-gradient(90deg,transparent_0%,#000_40%)]"
          />
          <div className="relative z-[1] max-w-[62%] p-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-white/90">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" /> Bron qilish
            </span>
            <h2 className="mt-2.5 text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em]">
              Kerakli shifokorni toping
            </h2>
            <p className="mt-1.5 text-[13px] font-medium leading-snug text-white/80">
              Yoʻnalishni tanlang — shifokorlar va boʻsh vaqtlar chiqadi
            </p>
          </div>
        </section>

        <label className="relative block">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2">
            <SearchNormal1 size={18} color="#94A3B8" variant="Linear" />
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Mutaxassislik qidirish"
            aria-label="Mutaxassislik qidirish"
            className="h-12 w-full rounded-full border-0 bg-white pl-11 pr-4 text-[15px] font-medium text-[#0F172A] outline-none ring-1 ring-[#E2E8F0] placeholder:text-[#94A3B8] focus:ring-4 focus:ring-[rgba(37,99,235,0.15)]"
          />
        </label>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              haptic()
              navigate('/clinics')
            }}
            className="flex flex-1 items-center gap-2 rounded-[16px] border border-white bg-[linear-gradient(150deg,#EFF6FF_0%,#fff_75%)] px-3 py-3 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,#0EA5E9,#0A4FD4)] shadow-[0_8px_16px_-8px_#0A4FD4]">
              <Hospital size={20} color="#fff" variant="Bold" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold text-[#0F172A]">Klinikalar</span>
              <span className="block text-[11px] font-medium text-[#64748B]">Roʻyxatdan tanlash</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              haptic()
              navigate('/services')
            }}
            className="flex flex-1 items-center gap-2 rounded-[16px] border border-white bg-[linear-gradient(150deg,#ECFDF5_0%,#fff_75%)] px-3 py-3 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[linear-gradient(135deg,#34D399,#059669)] shadow-[0_8px_16px_-8px_#059669]">
              <Heart size={20} color="#fff" variant="Bold" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-bold text-[#0F172A]">Xizmatlar</span>
              <span className="block text-[11px] font-medium text-[#64748B]">Narx boʻyicha</span>
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            haptic()
            navigate('/ai-chat')
          }}
          className="flex w-full items-center gap-3 rounded-[20px] bg-[linear-gradient(120deg,#EEF2FF_0%,#fff_80%)] p-3.5 text-left shadow-[var(--shadow-card)] ring-1 ring-[color:var(--line)] transition active:scale-[0.98] sy-ring"
        >
          <img src="/images/ai-mascot.png" alt="" className="h-14 w-auto shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-extrabold text-[color:var(--ink)]">Qaysi shifokor kerakligini bilmaysizmi?</span>
            <span className="mt-0.5 block text-[12px] font-medium text-[color:var(--ink-2)]">Belgilarni AI'ga yozing — mutaxassisni aytadi</span>
          </span>
          <ArrowRight2 size={18} color="var(--blue)" variant="Linear" />
        </button>

        <section>
          <h2 className="mb-3 text-[18px] font-extrabold tracking-[-0.02em] text-[color:var(--ink)]">Mutaxassisliklar</h2>
          {filtered.length === 0 ? (
            <div className="rounded-[20px] border border-[#E2E8F0] bg-white px-4 py-10 text-center">
              <p className="text-[14px] font-medium text-[#64748B]">Hech narsa topilmadi</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filtered.map((s) => {
                const look = LOOK[s.name]
                return (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => {
                    haptic()
                    navigate(`/doctors-by-specialty?specialty=${encodeURIComponent(s.name)}`)
                  }}
                  className="relative flex min-h-[124px] flex-col items-start overflow-hidden rounded-[20px] border border-white p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring"
                  style={{ background: look ? `linear-gradient(150deg, ${look[1]}26 0%, #ffffff 72%)` : '#ffffff' }}
                >
                  {look ? (
                    <>
                      <span className="pointer-events-none absolute -right-2 -top-2 text-[64px] leading-none opacity-[0.12]" aria-hidden>
                        {look[0]}
                      </span>
                      <span
                        className="flex h-12 w-12 items-center justify-center rounded-[16px] text-[24px]"
                        style={{ background: `linear-gradient(135deg, ${look[1]}, ${look[2]})`, boxShadow: `0 10px 20px -8px ${look[2]}` }}
                      >
                        {look[0]}
                      </span>
                    </>
                  ) : (
                    <span className={cn('flex h-11 w-11 items-center justify-center rounded-[14px]', s.tile)}>
                      <User size={22} color={s.iconColor} variant="Bulk" />
                    </span>
                  )}
                  <p className="mt-3 text-[15px] font-extrabold text-[color:var(--ink)]">{s.name}</p>
                  <p className="mt-0.5 text-[12px] font-medium text-[#64748B]">{s.caption}</p>
                  <span className="mt-auto pt-2 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    Tanlash
                    <ArrowRight2 size={12} color="#1D4ED8" variant="Linear" />
                  </span>
                </button>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
