import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  CallCalling,
  Drop,
  Flash,
  Heart,
  Hospital,
  MagicStar,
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

/** Bright look per article: emoji, gradient, friendly one-liner. */
const LOOK: Record<string, { emoji: string; from: string; to: string; hint: string }> = {
  bleeding: { emoji: '🩸', from: '#F87171', to: '#B91C1C', hint: 'Bosim bilan toʻxtating — sekundlar muhim' },
  burn: { emoji: '🔥', from: '#FDBA74', to: '#EA580C', hint: 'Sovuq suv — eng yaxshi birinchi yordam' },
  cpr: { emoji: '❤️', from: '#FB7185', to: '#BE123C', hint: 'Daqiqasiga 100–120 marta bosing' },
  choking: { emoji: '😮‍💨', from: '#C4B5FD', to: '#6D28D9', hint: 'Yoʻtaltiring, keyin Heymlix usuli' },
  fainting: { emoji: '😵', from: '#93C5FD', to: '#2563EB', hint: 'Yotqizing, oyoqlarini koʻtaring' },
  fracture: { emoji: '🦴', from: '#7DD3FC', to: '#0369A1', hint: 'Harakatsiz tuting, sovuq qoʻying' },
}
const DEFAULT_LOOK = { emoji: '🩹', from: '#60A5FA', to: '#1D4ED8', hint: 'Qadamlarni ketma-ket bajaring' }
const lookOf = (slug: string) => LOOK[slug] ?? DEFAULT_LOOK

const URGENCY_LABEL: Record<FirstAidArticle['urgency'], { text: string; className: string; dot: string }> = {
  critical: {
    text: 'Shoshilinch',
    dot: '#DC2626',
    className: 'bg-[#FEE2E2] text-[#B91C1C]',
  },
  urgent: {
    text: 'Tez yordam',
    dot: '#EA580C',
    className: 'bg-[#FFEDD5] text-[#C2410C]',
  },
  caution: {
    text: 'Ehtiyot',
    dot: '#D97706',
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
        {/* Emergency line */}
        <a
          href="tel:103"
          onClick={() => haptic()}
          className="flex items-center gap-3 rounded-[18px] bg-[color:var(--card)] px-4 py-3.5 ring-1 ring-[color:var(--line)] transition active:scale-[0.99] sy-ring"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEF2F2]">
            <CallCalling size={18} color="#DC2626" variant="Linear" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[color:var(--ink)]">Tez yordam — 103</span>
            <span className="block text-[12px] text-[color:var(--ink-3)]">Hayotga xavf boʻlsa, avval qoʻngʻiroq qiling</span>
          </span>
          <ArrowRight2 size={16} color="var(--ink-3)" variant="Linear" />
        </a>

        <section className="relative overflow-hidden rounded-[24px] bg-[image:var(--grad-hero)] p-4 text-white shadow-[0_18px_36px_-18px_rgba(11,47,120,0.7)]">
          <img src="/images/consult.jpg" alt="" className="pointer-events-none absolute inset-y-0 right-0 h-full w-[45%] object-cover [mask-image:linear-gradient(90deg,transparent,#000_45%)]" />
          <div className="relative max-w-[62%]">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/70">Bilish foydali</p>
            <p className="mt-1 text-[17px] font-extrabold leading-tight">Toʻgʻri birinchi yordam hayotni saqlaydi</p>
            <p className="mt-1 text-[12px] font-medium text-white/80">Qisqa yoʻriqnoma — shifokor yordamining oʻrnini bosmaydi</p>
          </div>
        </section>


        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-[color:var(--ink)]">
            Holatni tanlang
          </h2>
          <div className="overflow-hidden rounded-[20px] bg-[color:var(--card)] ring-1 ring-[color:var(--line)]">
            {FIRST_AID.map((a, idx) => {
              const Icon = a.icon
              const look = lookOf(a.slug)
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
                    'flex w-full items-center gap-3.5 px-4 py-4 text-left transition active:bg-[color:var(--canvas)] sy-ring',
                    idx > 0 && 'border-t border-[color:var(--line)]'
                  )}
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[color:var(--canvas)] ring-1 ring-[color:var(--line)]">
                    <Icon size={20} color={look.to} variant="Linear" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold text-[color:var(--ink)]">{a.title}</span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-[color:var(--ink-3)]">{look.hint}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-[color:var(--ink-3)]">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: urgency.dot }} />
                    {urgency.text}
                  </span>
                  <ArrowRight2 size={16} color="var(--ink-3)" variant="Linear" />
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
  const [done, setDone] = useState<number[]>([])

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
  const look = lookOf(article.slug)
  const doneCount = done.length

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] pb-8">
      <FirstAidHeader title={article.title} onBack={() => navigate('/first-aid')} />

      <div className="mx-auto w-full max-w-lg space-y-4 px-5 pt-2">
        <section className="rounded-[22px] bg-[color:var(--card)] p-5 ring-1 ring-[color:var(--line)]">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[color:var(--canvas)] ring-1 ring-[color:var(--line)]">
              <Icon size={22} color={look.to} variant="Linear" />
            </span>
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[color:var(--ink-3)]">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: urgency.dot }} />
                {urgency.text}
              </span>
              <h2 className="mt-0.5 text-[22px] font-bold leading-tight tracking-[-0.02em] text-[color:var(--ink)]">{article.title}</h2>
            </div>
          </div>
          <p className="mt-3 text-[13.5px] leading-snug text-[color:var(--ink-2)]">{look.hint}</p>
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11.5px] text-[color:var(--ink-3)]">
              <span>{doneCount}/{article.steps.length} qadam bajarildi</span>
              <span>{doneCount === article.steps.length ? 'Hammasi bajarildi' : 'Qadamni bosib belgilang'}</span>
            </div>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[color:var(--line)]">
              <div className="h-full rounded-full bg-[color:var(--blue)] transition-all" style={{ width: `${(doneCount / article.steps.length) * 100}%` }} />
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
          <h3 className="mb-3 text-[15px] font-semibold text-[color:var(--ink)]">Nima qilish kerak</h3>
          <ol className="space-y-2.5">
            {article.steps.map((step, i) => {
              const isDone = done.includes(i)
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      haptic()
                      setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))
                    }}
                    className={cn(
                      'flex w-full gap-3 rounded-[16px] border px-3.5 py-3.5 text-left transition active:scale-[0.99] sy-ring',
                      isDone ? 'border-[color:var(--line)] bg-[color:var(--canvas)]' : 'border-[color:var(--line)] bg-[color:var(--card)]'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold',
                        isDone ? 'bg-[color:var(--blue)] text-white' : 'text-[color:var(--blue)] ring-1 ring-[color:var(--line)]'
                      )}
                    >
                      {isDone ? '✓' : i + 1}
                    </span>
                    <p className={cn('pt-1 text-[14px] font-medium leading-snug', isDone ? 'text-[color:var(--ink-3)] line-through' : 'text-[color:var(--ink)]')}>
                      {step}
                    </p>
                  </button>
                </li>
              )
            })}
          </ol>
        </section>

        <button
          type="button"
          onClick={() => {
            haptic()
            const q = `Birinchi yordam: ${article.title}. Ko'rsatmalarni bajardim. Keyin nima qilishim va qaysi shifokorga borishim kerak?`
            navigate(`/ai-chat?q=${encodeURIComponent(q)}`)
          }}
          className="flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--ink)] py-3.5 text-[15px] font-semibold text-white transition active:scale-[0.98] sy-ring"
        >
          <MagicStar size={18} color="#FFFFFF" variant="Linear" />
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
