import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  ArrowRight2,
  Heart,
  TickCircle,
  Magicpen,
  Refresh,
} from 'iconsax-react'
import { Button } from '@/components/ui'
import { saveAssessment, type AssessmentSeverity } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/cn'

type Weight = 0 | 1 | 2
type QOption = { label: string; weight: Weight }
type Question = { q: string; options: QOption[] }

function haptic(style: 'light' | 'medium' = 'light') {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.(style)
  } catch {
    /* ignore */
  }
}

function severityFromScore(sum: number): AssessmentSeverity {
  if (sum <= 6) return 'low'
  if (sum <= 13) return 'medium'
  return 'high'
}

function buildQuestions(lang: string): Question[] {
  if (lang === 'ru') {
    return [
      {
        q: 'Как часто у вас болит голова?',
        options: [
          { label: 'Редко', weight: 0 },
          { label: 'Иногда', weight: 1 },
          { label: 'Часто', weight: 2 },
        ],
      },
      {
        q: 'Каков ваш уровень энергии в течение дня?',
        options: [
          { label: 'Бодрый', weight: 0 },
          { label: 'Иногда устаю', weight: 1 },
          { label: 'Постоянная усталость', weight: 2 },
        ],
      },
      {
        q: 'Как у вас со сном?',
        options: [
          { label: 'Хорошо', weight: 0 },
          { label: 'Иногда проблемы', weight: 1 },
          { label: 'Плохо / бессонница', weight: 2 },
        ],
      },
      {
        q: 'Каков уровень стресса?',
        options: [
          { label: 'Низкий', weight: 0 },
          { label: 'Средний', weight: 1 },
          { label: 'Высокий', weight: 2 },
        ],
      },
      {
        q: 'Есть ли боли в теле (поясница, шея)?',
        options: [
          { label: 'Нет', weight: 0 },
          { label: 'Иногда', weight: 1 },
          { label: 'Часто', weight: 2 },
        ],
      },
      {
        q: 'Как пищеварение?',
        options: [
          { label: 'Всё хорошо', weight: 0 },
          { label: 'Иногда дискомфорт', weight: 1 },
          { label: 'Часто проблемы', weight: 2 },
        ],
      },
      {
        q: 'Какая у вас физическая активность?',
        options: [
          { label: 'Регулярно', weight: 0 },
          { label: 'Иногда', weight: 1 },
          { label: 'Очень мало', weight: 2 },
        ],
      },
      {
        q: 'Какие привычки питания?',
        options: [
          { label: 'Сбалансированно', weight: 0 },
          { label: 'Иногда вредная еда', weight: 1 },
          { label: 'Нерегулярно / фастфуд', weight: 2 },
        ],
      },
      {
        q: 'Как настроение в течение дня?',
        options: [
          { label: 'Стабильное', weight: 0 },
          { label: 'Иногда меняется', weight: 1 },
          { label: 'Часто плохое / раздражительность', weight: 2 },
        ],
      },
      {
        q: 'Как внимание и концентрация?',
        options: [
          { label: 'Хорошо', weight: 0 },
          { label: 'Иногда сложно сосредоточиться', weight: 1 },
          { label: 'Часто «туман в голове»', weight: 2 },
        ],
      },
    ]
  }

  return [
    {
      q: 'Sizda bosh ogʻrigʻi qanchalik tez-tez boʻladi?',
      options: [
        { label: 'Kamdan-kam', weight: 0 },
        { label: 'Baʼzida', weight: 1 },
        { label: 'Tez-tez', weight: 2 },
      ],
    },
    {
      q: 'Kun davomida energiya darajangiz qanday?',
      options: [
        { label: 'Tetikman', weight: 0 },
        { label: 'Baʼzida charchayman', weight: 1 },
        { label: 'Doimiy charchoq bor', weight: 2 },
      ],
    },
    {
      q: 'Uyqungiz qanday?',
      options: [
        { label: 'Yaxshi', weight: 0 },
        { label: 'Baʼzida muammo boʻladi', weight: 1 },
        { label: 'Yomon / uyqusizlik', weight: 2 },
      ],
    },
    {
      q: 'Stress darajangiz qanday?',
      options: [
        { label: 'Past', weight: 0 },
        { label: 'Oʻrtacha', weight: 1 },
        { label: 'Yuqori', weight: 2 },
      ],
    },
    {
      q: 'Tanangizda ogʻriqlar bormi (bel, boʻyin)?',
      options: [
        { label: 'Yoʻq', weight: 0 },
        { label: 'Baʼzida', weight: 1 },
        { label: 'Tez-tez', weight: 2 },
      ],
    },
    {
      q: 'Ovqat hazm qilish qanday?',
      options: [
        { label: 'Hammasi yaxshi', weight: 0 },
        { label: 'Baʼzida noqulaylik bor', weight: 1 },
        { label: 'Tez-tez muammo bor', weight: 2 },
      ],
    },
    {
      q: 'Jismoniy faolligingiz qanday?',
      options: [
        { label: 'Muntazam', weight: 0 },
        { label: 'Baʼzida', weight: 1 },
        { label: 'Juda kam', weight: 2 },
      ],
    },
    {
      q: 'Ovqatlanish odatlaringiz qanday?',
      options: [
        { label: 'Muvozanatli', weight: 0 },
        { label: 'Baʼzida zararli ovqat yeyman', weight: 1 },
        { label: 'Notoʻgʻri / tez ovqat', weight: 2 },
      ],
    },
    {
      q: 'Kun davomida kayfiyatingiz qanday?',
      options: [
        { label: 'Barqaror', weight: 0 },
        { label: 'Baʼzida oʻzgaradi', weight: 1 },
        { label: 'Koʻpincha yomon / asabiy', weight: 2 },
      ],
    },
    {
      q: 'Diqqat va eʼtiboringiz qanday?',
      options: [
        { label: 'Yaxshi', weight: 0 },
        { label: 'Baʼzida jamlash qiyin', weight: 1 },
        { label: 'Koʻpincha «miya tuman» holati', weight: 2 },
      ],
    },
  ]
}

function localAdvice(score: number, severity: AssessmentSeverity, lang: string) {
  if (lang === 'ru') {
    if (severity === 'low') {
      return {
        condition: 'Хорошее общее состояние',
        advice:
          'По вашим ответам всё выглядит стабильно. Продолжайте спать 7–8 часов, двигаться и пить воду. Если появится новый симптом — обратитесь к врачу.',
      }
    }
    if (severity === 'medium') {
      return {
        condition: 'Нужно чуть больше внимания',
        advice:
          'Есть признаки усталости или стресса. Попробуйте режим сна, короткие прогулки и меньше кофеина вечером. Если самочувствие не улучшится за 1–2 недели — запишитесь к врачу.',
      }
    }
    return {
      condition: 'Рекомендуем консультацию',
      advice:
        'Ответы указывают на повышенную нагрузку на организм. Это не диагноз, но стоит обсудить симптомы со специалистом. Отдохните, пейте воду и избегайте самолечения.',
    }
  }

  if (severity === 'low') {
    return {
      condition: 'Umumiy holat yaxshi',
      advice:
        'Javoblaringiz asosan barqaror. 7–8 soat uxlang, harakat qiling va suv iching. Yangi belgilar chiqsa — shifokorga murojaat qiling.',
    }
  }
  if (severity === 'medium') {
    return {
      condition: 'Biroz eʼtibor kerak',
      advice:
        'Charchoq yoki stress belgilari bor. Uyqu rejimini yaxshilang, qisqa yurishlar qiling, kechqurun kofeinni kamaytiring. 1–2 haftada yaxshilanmasa — shifokorga yoziling.',
    }
  }
  return {
    condition: 'Maslahat tavsiya etiladi',
    advice:
      'Javoblar yuqori yuklama haqida gapiradi. Bu tashxis emas, lekin mutaxassis bilan gaplashish foydali. Dam oling, suv iching va oʻzingizni davolamang.',
  }
}

type Phase = 'intro' | 'quiz' | 'result'

export function HealthTestPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const questions = useMemo(() => buildQuestions(lang), [lang])

  const [phase, setPhase] = useState<Phase>('intro')
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<(QOption | null)[]>(() => questions.map(() => null))
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{
    condition: string
    advice: string
    severity: AssessmentSeverity
    score: number
  } | null>(null)

  useEffect(() => {
    setAnswers(questions.map(() => null))
    setStep(0)
    setPhase('intro')
    setResult(null)
  }, [questions])

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            title: 'Тест здоровья',
            overline: '10 вопросов',
            introTitle: 'Быстрая проверка самочувствия',
            introBody:
              'Ответьте на 10 коротких вопросов. Мы покажем общий уровень и мягкие рекомендации — это не диагноз.',
            start: 'Начать тест',
            back: 'Назад',
            next: 'Далее',
            getResult: 'Получить результат',
            analyzing: 'Считаем результат…',
            resultTitle: 'Ваш результат',
            advice: 'Рекомендации',
            score: 'Баллы',
            done: 'Готово',
            again: 'Пройти ещё раз',
            disclaimer: 'Не заменяет консультацию врача.',
            sev: { low: 'Низкий риск', medium: 'Средний', high: 'Высокий' },
          }
        : {
            title: 'Sogʻliq testi',
            overline: '10 ta savol',
            introTitle: 'Tezkor oʻzini tekshirish',
            introBody:
              '10 ta qisqa savolga javob bering. Umumiy holat va yumshoq tavsiyalar chiqadi — bu tashxis emas.',
            start: 'Testni boshlash',
            back: 'Orqaga',
            next: 'Keyingi',
            getResult: 'Natijani olish',
            analyzing: 'Natija hisoblanmoqda…',
            resultTitle: 'Natijangiz',
            advice: 'Tavsiyalar',
            score: 'Ball',
            done: 'Tayyor',
            again: 'Qayta topshirish',
            disclaimer: 'Shifokor maslahatini oʻrnini bosmaydi.',
            sev: { low: 'Past xavf', medium: 'Oʻrtacha', high: 'Yuqori' },
          },
    [lang]
  )

  const progress = ((step + 1) / questions.length) * 100
  const current = questions[step]
  const allAnswered = answers.every((a) => a != null)

  const pick = (opt: QOption) => {
    haptic()
    setAnswers((prev) => {
      const next = [...prev]
      next[step] = opt
      return next
    })
    window.setTimeout(() => {
      setStep((s) => {
        if (s < questions.length - 1) return s + 1
        return s
      })
    }, 160)
  }

  const finish = async () => {
    if (!allAnswered || busy) return
    setBusy(true)
    try {
      const score = answers.reduce((s, a) => s + (a?.weight ?? 0), 0)
      const severity = severityFromScore(score)
      const local = localAdvice(score, severity, lang)
      const payload = questions.map((q, i) => ({
        question: q.q,
        answer: answers[i]?.label ?? '',
      }))
      setResult({ ...local, severity, score })
      setPhase('result')
      haptic('medium')
      try {
        await saveAssessment({
          answers: payload,
          condition: local.condition,
          advice: local.advice,
          severity,
        })
      } catch {
        /* still show local result */
      }
    } finally {
      setBusy(false)
    }
  }

  const restart = () => {
    haptic()
    setAnswers(questions.map(() => null))
    setStep(0)
    setResult(null)
    setPhase('intro')
  }

  const sevTone =
    result?.severity === 'high'
      ? { bg: 'bg-[color:var(--err-bg)]', text: 'text-[color:var(--err)]', bar: 'bg-[color:var(--err)]' }
      : result?.severity === 'medium'
        ? { bg: 'bg-[color:var(--warn-bg)]', text: 'text-[color:var(--warn)]', bar: 'bg-[color:var(--amber)]' }
        : { bg: 'bg-[color:var(--ok-bg)]', text: 'text-[color:var(--ok)]', bar: 'bg-[color:var(--ok)]' }

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-[color:var(--canvas)]"
      style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
    >
      <header
        className="flex items-center gap-3 px-5 pb-2"
        style={{ paddingTop: 'max(28px, calc(16px + env(safe-area-inset-top)))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            if (phase === 'quiz' && step > 0) {
              setStep((s) => s - 1)
              return
            }
            if (phase === 'quiz') {
              setPhase('intro')
              return
            }
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-h1 text-[color:var(--ink)]">
            {phase === 'result' ? copy.resultTitle : copy.title}
          </h1>
          {phase === 'quiz' ? (
            <p className="text-[12px] font-medium text-[color:var(--ink-3)]">
              {step + 1} / {questions.length}
            </p>
          ) : null}
        </div>
      </header>

      {phase === 'quiz' ? (
        <div className="px-5 pb-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--surface-muted)]">
            <div
              className="h-full rounded-full bg-[color:var(--blue)] transition-[width] duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      ) : null}

      {phase === 'intro' ? (
        <div className="flex flex-1 flex-col px-5 pt-4">
          <div className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-[18px] bg-[color:var(--blue)]">
              <Heart size={28} color="#fff" variant="Bulk" />
            </span>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              {copy.overline}
            </p>
            <h2 className="mt-2 max-w-[280px] text-h1 text-[color:var(--ink)]">{copy.introTitle}</h2>
            <p className="mt-3 text-[15px] font-medium leading-relaxed text-[color:var(--ink-2)]">
              {copy.introBody}
            </p>
            <ul className="mt-5 space-y-3">
              {[
                lang === 'ru' ? 'Один вопрос — один экран' : 'Har bir savol alohida ekran',
                lang === 'ru' ? '3 варианта ответа' : '3 ta javob varianti',
                lang === 'ru' ? 'Мягкие рекомендации в конце' : 'Oxirida yumshoq tavsiyalar',
              ].map((line) => (
                <li key={line} className="flex items-center gap-3 text-[14px] font-semibold text-[color:var(--ink)]">
                  <TickCircle size={18} color="var(--blue)" variant="Bold" />
                  {line}
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 text-center text-[12px] font-medium text-[color:var(--ink-3)]">{copy.disclaimer}</p>
          <div className="mt-auto pt-6">
            <Button
              size="lg"
              className="w-full"
              onClick={() => {
                haptic()
                setPhase('quiz')
              }}
            >
              {copy.start}
              <ArrowRight2 size={18} color="#fff" variant="Linear" />
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'quiz' && current ? (
        <div className="flex flex-1 flex-col px-5 pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--blue)]">
            {copy.overline}
          </p>
          <h2 className="mt-2 text-h2 text-[color:var(--ink)]">{current.q}</h2>

          <div className="mt-5 space-y-3">
            {current.options.map((opt) => {
              const selected =
                answers[step]?.label === opt.label && answers[step]?.weight === opt.weight
              return (
                <button
                  key={`${opt.label}-${opt.weight}`}
                  type="button"
                  onClick={() => pick(opt)}
                  className={cn(
                    'flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[20px] border-[1.5px] px-4 py-3.5 text-left transition active:scale-[0.98] sy-ring',
                    selected
                      ? 'border-[color:var(--blue)] bg-[color:var(--blue)] text-white'
                      : 'border-[color:var(--line)] bg-[color:var(--card)] text-[color:var(--ink)] shadow-[var(--shadow-card)]'
                  )}
                >
                  <span className="text-[15px] font-semibold leading-snug">{opt.label}</span>
                  {selected ? <TickCircle size={20} color="#fff" variant="Bold" /> : null}
                </button>
              )
            })}
          </div>

          <div className="mt-auto flex gap-3 pt-6">
            {step > 0 ? (
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={() => {
                  haptic()
                  setStep((s) => Math.max(0, s - 1))
                }}
              >
                {copy.back}
              </Button>
            ) : null}
            {step < questions.length - 1 ? (
              <Button
                size="lg"
                className="flex-[1.4]"
                disabled={answers[step] == null}
                onClick={() => {
                  haptic()
                  setStep((s) => Math.min(questions.length - 1, s + 1))
                }}
              >
                {copy.next}
                <ArrowRight2 size={18} color="#fff" variant="Linear" />
              </Button>
            ) : (
              <Button
                size="lg"
                className="flex-[1.4]"
                loading={busy}
                disabled={!allAnswered || busy}
                onClick={() => void finish()}
              >
                {busy ? copy.analyzing : copy.getResult}
                {!busy ? <Magicpen size={18} color="#fff" variant="Linear" /> : null}
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {phase === 'result' && result ? (
        <div className="flex flex-1 flex-col px-5 pt-4">
          <div className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--blue)]">
              <Magicpen size={22} color="#fff" variant="Bulk" />
            </span>
            <h2 className="mt-4 text-h1 text-[color:var(--ink)]">{result.condition}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-[12px] font-semibold',
                  sevTone.bg,
                  sevTone.text
                )}
              >
                {copy.sev[result.severity]}
              </span>
              <span className="rounded-full border border-[color:var(--line)] px-3 py-1 text-[12px] font-semibold text-[color:var(--ink-2)]">
                {copy.score}: {result.score}/20
              </span>
            </div>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[color:var(--surface-muted)]">
              <div
                className={cn('h-full rounded-full', sevTone.bar)}
                style={{ width: `${Math.min(100, (result.score / 20) * 100)}%` }}
              />
            </div>
          </div>

          <div className="mt-4 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-5 shadow-[var(--shadow-card)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
              {copy.advice}
            </p>
            <p className="mt-2 text-[15px] font-medium leading-relaxed text-[color:var(--ink-2)]">
              {result.advice}
            </p>
            <p className="mt-4 text-[12px] font-medium text-[color:var(--ink-3)]">{copy.disclaimer}</p>
          </div>

          <div className="mt-auto space-y-3 pt-6">
            <Button size="lg" className="w-full" onClick={() => navigate(-1)}>
              {copy.done}
            </Button>
            <Button variant="secondary" size="lg" className="w-full" onClick={restart}>
              <Refresh size={18} color="currentColor" variant="Linear" />
              {copy.again}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
