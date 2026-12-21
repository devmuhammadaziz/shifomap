import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  CallCalling,
  Drop,
  Flash,
  Heart,
  Hospital,
  InfoCircle,
  Sun1,
  Warning2,
} from 'iconsax-react'
import { cn } from '@/lib/cn'

type AidIcon = typeof Drop

type FirstAidArticle = {
  slug: string
  title: string
  summary: string
  urgency: 'critical' | 'urgent' | 'caution'
  icon: AidIcon
  tile: string
  iconColor: string
  steps: string[]
  warning: string
}

const FIRST_AID: FirstAidArticle[] = [
  {
    slug: 'bleeding',
    title: 'Qon ketishi',
    summary: 'Bosim qoʻying, yarani koʻtarib turing',
    urgency: 'critical',
    icon: Drop,
    tile: 'bg-[#FEE2E2]',
    iconColor: '#DC2626',
    steps: [
      'Qoʻlingizni yuving yoki quruq toza mato oling.',
      'Yaraga toʻgʻridan-toʻgʻri qattiq bosim qoʻying (kamida 5–10 daqiqa).',
      'Imkon boʻlsa jarohatlangan joyini yurakdan yuqoriroq koʻtaring.',
      'Qon toʻxtamasa — bogʻlam ustiga yana mato qoʻying, eski matoni yechmang.',
      'Kuchli qon ketishda darhol 103 ga qoʻngʻiroq qiling.',
    ],
    warning: 'Ochiq suyak, chuqur yara yoki qon toʻxtamasa — shoshilinch tibbiy yordam kerak.',
  },
  {
    slug: 'burn',
    title: 'Kuyish',
    summary: 'Sovuq suv, steril bogʻlam',
    urgency: 'urgent',
    icon: Sun1,
    tile: 'bg-[#FFEDD5]',
    iconColor: '#EA580C',
    steps: [
      'Kuygan joyni 10–20 daqiqa sovuq oqar suv ostida tuting.',
      'Muz, yogurt, moy yoki tish pastasini surtmang.',
      'Kiyim yopishib qolgan boʻlsa — yirtib olmang, atrofidan kesing.',
      'Toza, nam steril bogʻlam bilan yoping.',
      'Katta maydon, yuz yoki bolada kuyish boʻlsa — shifokorga murojaat qiling.',
    ],
    warning: 'Pufaklarni yormang. Kimyoviy kuyishda tegishli yoʻriqnoma va yordam chaqiring.',
  },
  {
    slug: 'cpr',
    title: "Yurak-oʻpka reanimatsiyasi",
    summary: '30 bosish : 2 nafas',
    urgency: 'critical',
    icon: Heart,
    tile: 'bg-[#FCE7F3]',
    iconColor: '#DB2777',
    steps: [
      'Xavfsizlikni tekshiring, bemorni chaqiring — javob bermasa 103 ga qoʻngʻiroq qiling.',
      'Bemorni qattiq yuzaga chalqancha yoting.',
      'Koʻkrakning oʻrtasiga qoʻllaringizni qoʻying, toʻgʻri qoʻl bilan 5–6 sm chuqurlikda bosing.',
      'Daqiqasiga taxminan 100–120 marta bosing: 30 bosish, soʻng 2 sunʼiy nafas.',
      'Yordam kelgunicha toʻxtamang (agar xavfsiz boʻlsa).',
    ],
    warning: 'CPR faqat javob bermaydigan va normal nafas olmayotgan odamga qilinadi.',
  },
  {
    slug: 'choking',
    title: 'Boʻgʻilish',
    summary: 'Heimlich usuli, yoʻtalishga yordam',
    urgency: 'critical',
    icon: Warning2,
    tile: 'bg-[#FEF3C7]',
    iconColor: '#D97706',
    steps: [
      'Odami yoʻtalayotgan boʻlsa — yoʻtalishiga toʻsqinlik qilmang.',
      'Gapira olmasa / nafas ololmasa — orqasidan turing, qoʻllaringizni qornining yuqori qismiga qoʻying.',
      'Tez ichkariga va yuqoriga qarab turtib bering (Heimlich).',
      'Bolada / homiladorlikda usul farq qiladi — imkon boʻlsa mutaxassis chaqiring.',
      'Hushidan ketsa — CPR ga oʻting va 103.',
    ],
    warning: 'Nafas yoʻli ochilmasa darhol tez yordam chaqiring.',
  },
  {
    slug: 'fainting',
    title: 'Hushdan ketish',
    summary: 'Oyoqlarni koʻtarish, havo',
    urgency: 'caution',
    icon: Flash,
    tile: 'bg-[#E0E7FF]',
    iconColor: '#4F46E5',
    steps: [
      'Bemorni chalqancha yoting, oyoqlarini biroz koʻtaring.',
      'Boʻyin atrofidagi kiyimni boʻshating, toza havo bering.',
      'Hushiga kelgach tez oʻtirmang — bir necha daqiqa yotib tursin.',
      'Suv berish mumkin, lekin hushsiz odamga ichirmang.',
      'Bir necha daqiqada oʻtirmasa yoki jarohat boʻlsa — 103.',
    ],
    warning: 'Qandli diabet, yurak ogʻrigʻi yoki takroriy hushdan ketishda shifokor kerak.',
  },
  {
    slug: 'fracture',
    title: 'Siniq / burilish',
    summary: 'Harakatsiz tuting, sovuq qoʻying',
    urgency: 'urgent',
    icon: Hospital,
    tile: 'bg-[#DBEAFE]',
    iconColor: '#2563EB',
    steps: [
      'Jarohatlangan joyni harakatsiz tuting — majburan toʻgʻrilamang.',
      'Shishishni kamaytirish uchun sovuq kompress (matoga oʻralgan) qoʻying.',
      'Imkon boʻlsa shinalash / qoʻshimcha tayanch bilan mahkamlang.',
      'Ogʻriq kuchli, shakl oʻzgargan yoki sezgi yoʻqolgan boʻlsa — tez yordam.',
      'Ochiq siniqda qon ketishini toʻxtating, yarani iflos qilmang.',
    ],
    warning: 'Oʻzingiz suyakni joyiga qoʻymang — bu asoratlarga olib kelishi mumkin.',
  },
]

const URGENCY_LABEL: Record<FirstAidArticle['urgency'], { text: string; className: string }> = {
  critical: {
    text: 'Shoshilinch',
    className: 'bg-[#FEE2E2] text-[#B91C1C]',
  },
  urgent: {
    text: 'Tez yordam',
    className: 'bg-[#FFEDD5] text-[#C2410C]',
  },
  caution: {
    text: 'Ehtiyot',
    className: 'bg-[#FEF3C7] text-[#B45309]',
  },
}

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

function FirstAidHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header
      className="sticky top-0 z-40 flex h-14 items-center gap-3 bg-[color:var(--canvas)]/90 px-5 backdrop-blur-md"
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <button
        type="button"
        aria-label="Orqaga"
        onClick={onBack}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition active:scale-95 sy-ring"
      >
        <ArrowLeft2 size={18} color="#0F172A" variant="Linear" />
      </button>
      <h1 className="min-w-0 flex-1 truncate text-[20px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
        {title}
      </h1>
    </header>
  )
}

export function FirstAidIndexPage() {
  const navigate = useNavigate()

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)]">
      <FirstAidHeader title="Birinchi yordam" onBack={() => navigate(-1)} />

      <div className="mx-auto w-full max-w-lg space-y-4 px-5 pb-8 pt-2">
        {/* Emergency banner */}
        <section className="relative overflow-hidden rounded-[24px] bg-[linear-gradient(135deg,#EF4444_0%,#B91C1C_100%)] p-5 text-white shadow-[0_12px_28px_-12px_rgba(185,28,28,0.45)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/75">
            Favqulodda
          </p>
          <h2 className="mt-1.5 text-[22px] font-extrabold leading-tight tracking-[-0.02em]">
            Tez yordam: 103
          </h2>
          <p className="mt-1.5 max-w-[85%] text-[13px] font-medium leading-snug text-white/85">
            Hayot uchun xavfli holatda birinchi yordamdan oldin tez yordam chaqiring.
          </p>
          <a
            href="tel:103"
            onClick={() => haptic()}
            className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-bold text-[#B91C1C] transition active:scale-95 sy-ring"
          >
            <CallCalling size={18} color="#B91C1C" variant="Bold" />
            Qoʻngʻiroq qilish
          </a>
          <div
            className="pointer-events-none absolute -right-4 -top-4 flex h-28 w-28 items-center justify-center rounded-full bg-white/10"
            aria-hidden
          >
            <Hospital size={40} color="#FFFFFF" variant="Bulk" />
          </div>
        </section>

        <div className="flex items-start gap-2 rounded-[16px] border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-3">
          <InfoCircle size={18} color="#2563EB" variant="Bulk" className="mt-0.5 shrink-0" />
          <p className="text-[13px] font-medium leading-snug text-[#1E40AF]">
            Bu qisqa yoʻriqnoma. Jiddiy holatda professional yordam oʻrnini bosmaydi.
          </p>
        </div>

        <section>
          <h2 className="mb-3 text-[20px] font-bold tracking-[-0.02em] text-[#0F172A]">
            Holatlar
          </h2>
          <div className="overflow-hidden rounded-[20px] border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {FIRST_AID.map((a, idx) => {
              const Icon = a.icon
              const urgency = URGENCY_LABEL[a.urgency]
              return (
                <button
                  key={a.slug}
                  type="button"
                  onClick={() => {
                    haptic()
                    navigate(`/first-aid/${a.slug}`)
                  }}
                  className={cn(
                    'flex w-full min-h-[76px] items-center gap-3 px-4 py-3.5 text-left transition active:bg-[#F8FAFC] sy-ring',
                    idx > 0 && 'border-t border-[#E2E8F0]'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px]',
                      a.tile
                    )}
                  >
                    <Icon size={22} color={a.iconColor} variant="Bulk" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-bold text-[#0F172A]">
                        {a.title}
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                          urgency.className
                        )}
                      >
                        {urgency.text}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] font-medium text-[#64748B]">
                      {a.summary}
                    </span>
                  </span>
                  <ArrowRight2 size={18} color="#94A3B8" variant="Linear" />
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}

export function FirstAidDetailPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const article = useMemo(() => FIRST_AID.find((a) => a.slug === slug), [slug])

  if (!article) {
    return (
      <div className="min-h-dvh bg-[color:var(--canvas)]">
        <FirstAidHeader title="Birinchi yordam" onBack={() => navigate('/first-aid')} />
        <div className="px-5 py-10 text-center">
          <p className="text-[15px] font-medium text-[#64748B]">Maqola topilmadi</p>
          <button
            type="button"
            onClick={() => navigate('/first-aid')}
            className="mt-4 text-[14px] font-bold text-[#1D4ED8] sy-ring"
          >
            Roʻyxatga qaytish
          </button>
        </div>
      </div>
    )
  }

  const Icon = article.icon
  const urgency = URGENCY_LABEL[article.urgency]

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-8">
      <FirstAidHeader title={article.title} onBack={() => navigate('/first-aid')} />

      <div className="mx-auto w-full max-w-lg space-y-4 px-5 pt-2">
        <section className="rounded-[24px] border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px]',
                article.tile
              )}
            >
              <Icon size={28} color={article.iconColor} variant="Bulk" />
            </span>
            <div className="min-w-0 flex-1">
              <span
                className={cn(
                  'inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                  urgency.className
                )}
              >
                {urgency.text}
              </span>
              <h2 className="mt-2 text-[22px] font-extrabold tracking-[-0.02em] text-[#0F172A]">
                {article.title}
              </h2>
              <p className="mt-1 text-[14px] font-medium text-[#64748B]">{article.summary}</p>
            </div>
          </div>
        </section>

        <section className="rounded-[20px] border border-[#FECACA] bg-[#FEF2F2] px-4 py-3.5">
          <div className="flex items-start gap-2">
            <Warning2 size={18} color="#DC2626" variant="Bulk" className="mt-0.5 shrink-0" />
            <p className="text-[13px] font-semibold leading-snug text-[#991B1B]">
              {article.warning}
            </p>
          </div>
        </section>

        <section>
          <h3 className="mb-3 text-[16px] font-bold text-[#0F172A]">Qadamlar</h3>
          <ol className="space-y-2.5">
            {article.steps.map((step, i) => (
              <li
                key={i}
                className="flex gap-3 rounded-[18px] border border-[#E2E8F0] bg-white px-3.5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[13px] font-extrabold text-[#1D4ED8]">
                  {i + 1}
                </span>
                <p className="pt-1 text-[14px] font-medium leading-snug text-[#0F172A]">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <button
          type="button"
          onClick={() => {
            haptic()
            const q = `Birinchi yordam: ${article.title}. Ko'rsatmalarni bajardim. Keyin nima qilishim va qaysi shifokorga borishim kerak?`
            navigate(`/ai-chat?q=${encodeURIComponent(q)}`)
          }}
          className="flex h-14 w-full items-center justify-center gap-2.5 rounded-full bg-[linear-gradient(135deg,#3B82F6,#6D28D9)] text-[15px] font-bold text-white shadow-[0_12px_26px_-10px_rgba(109,40,217,0.6)] transition active:scale-[0.98] sy-ring"
        >
          <img src="/images/ai-mascot.png" alt="" className="h-9 w-auto -my-1" />
          AI bilan davom ettirish
          <ArrowRight2 size={18} color="#FFFFFF" variant="Linear" />
        </button>
        <a
          href="tel:103"
          onClick={() => haptic()}
          className="flex items-center justify-center gap-1.5 py-1 text-[13px] font-semibold text-[#B91C1C] sy-ring"
        >
          <CallCalling size={15} color="#B91C1C" variant="Bold" />
          Hayotga xavf boʻlsa — 103
        </a>
      </div>
    </div>
  )
}
