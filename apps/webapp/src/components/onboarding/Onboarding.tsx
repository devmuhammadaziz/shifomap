import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { HeroSymbol, type HeroVariant } from './HeroSymbol'
import { Pagination } from './Pagination'
import { ArrowButton } from './ArrowButton'

export type OnboardingSlide = {
  variant: HeroVariant
  headline: string
  /** Optional short supporting line under headline */
  caption?: string
}

type Props = {
  slides: OnboardingSlide[]
  onFinish: () => void
  onSkip?: () => void
  finishLabel?: string
  skipLabel?: string
}

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

function Headline({ text }: { text: string }) {
  const lines = text.split('\n').filter(Boolean)
  const parts = lines.length > 1 ? lines : text.split(/(?<=[,.])\s+/).slice(0, 3)
  const chunks = parts.length ? parts : [text]

  return (
    <h1 className="max-w-[260px] text-left text-display text-[color:var(--ink)]">
      {chunks.map((line, i) => (
        <motion.span
          key={`${line}-${i}`}
          className="block"
          initial={{ y: 16, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.08 * i, duration: 0.35, ease: 'easeOut' }}
        >
          {line}
        </motion.span>
      ))}
    </h1>
  )
}

export function Onboarding({
  slides,
  onFinish,
  onSkip,
  finishLabel = 'Boshlash',
  skipLabel = 'Oʻtkazib yuborish',
}: Props) {
  const [index, setIndex] = useState(0)
  const reduce = useReducedMotion()
  const slide = slides[index]
  const isLast = index >= slides.length - 1

  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, next))
    if (clamped === index) return
    haptic()
    setIndex(clamped)
  }

  const next = () => {
    if (isLast) {
      haptic()
      onFinish()
      return
    }
    go(index + 1)
  }

  return (
    <div
      className="flex min-h-[100dvh] flex-col bg-[color:var(--canvas)] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Tanishtiruv"
    >
      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col overflow-hidden rounded-[36px] bg-[color:var(--card)] shadow-[var(--shadow-card)]">
        {/* Skip — top right, quiet */}
        {onSkip && !isLast ? (
          <button
            type="button"
            onClick={onSkip}
            className="absolute right-5 top-5 z-20 min-h-11 px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)] sy-ring"
          >
            {skipLabel}
          </button>
        ) : null}

        <AnimatePresence mode="wait" custom={index}>
          <motion.div
            key={slide.variant}
            className="relative flex flex-1 flex-col"
            drag={reduce ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) next()
              else if (info.offset.x > 60) go(index - 1)
            }}
            initial={reduce ? false : { opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -40 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
          >
            <div className="relative flex min-h-0 flex-[1.35] items-center justify-center overflow-visible px-3 pt-8">
              <HeroSymbol variant={slide.variant} />
            </div>

            <div className="flex shrink-0 flex-col justify-end px-6 pb-28 pt-2">
              <Headline text={slide.headline} />
              {slide.caption ? (
                <p className="mt-3 max-w-[280px] text-body">{slide.caption}</p>
              ) : null}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between px-6 pb-6">
          <Pagination count={slides.length} index={index} onSelect={go} />
          <ArrowButton onClick={next} finish={isLast} finishLabel={finishLabel} />
        </div>
      </div>
    </div>
  )
}
