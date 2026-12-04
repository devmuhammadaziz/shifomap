import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Location, TickCircle, Health } from 'iconsax-react'
import { cn } from '@/lib/cn'

export type HeroVariant = 'cross' | 'calendar' | 'sparkle' | 'shield'

type Props = {
  variant: HeroVariant
  size?: 'hero' | 'mini'
  className?: string
}

const spring = { type: 'spring' as const, stiffness: 240, damping: 20 }

function SelectionFrame({ draw }: { draw: boolean }) {
  return (
    <svg
      className="pointer-events-none absolute inset-[6%] h-[88%] w-[88%] overflow-visible"
      viewBox="0 0 240 240"
      fill="none"
      aria-hidden
    >
      <motion.rect
        x="12"
        y="12"
        width="216"
        height="216"
        rx="10"
        stroke="var(--blue)"
        strokeWidth="2"
        initial={draw ? { pathLength: 0, opacity: 0 } : false}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
      {[
        [12, 12],
        [228, 12],
        [12, 228],
        [228, 228],
      ].map(([x, y], i) => (
        <motion.rect
          key={i}
          x={x - 4}
          y={y - 4}
          width="8"
          height="8"
          fill="var(--blue)"
          initial={draw ? { scale: 0, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.35 + i * 0.04, duration: 0.2 }}
        />
      ))}
    </svg>
  )
}

function Orbit({
  className,
  size = 148,
}: {
  className?: string
  size?: number
}) {
  return (
    <div className={cn('pointer-events-none absolute', className)} aria-hidden>
      <svg width={size} height={size} viewBox="0 0 148 148" fill="none">
        <circle cx="74" cy="74" r="68" stroke="var(--ink)" strokeWidth="2" opacity="0.85" />
        <circle cx="74" cy="6" r="5.5" fill="var(--ink)" />
      </svg>
    </div>
  )
}

function DashedArc({ className }: { className?: string }) {
  return (
    <svg
      className={cn('pointer-events-none absolute overflow-visible', className)}
      width="100"
      height="100"
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden
    >
      <path
        d="M12 70C20 30 55 8 88 22"
        stroke="var(--ink)"
        strokeWidth="1.75"
        strokeDasharray="5 6"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="88" cy="22" r="4" fill="var(--blue)" />
    </svg>
  )
}

function MiniPlus({ className }: { className?: string }) {
  return (
    <svg
      className={cn('pointer-events-none absolute', className)}
      width="22"
      height="22"
      viewBox="0 0 22 22"
      aria-hidden
    >
      <path
        d="M11 3v16M3 11h16"
        stroke="var(--ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.75"
      />
    </svg>
  )
}

function MiniStar({ className, amber }: { className?: string; amber?: boolean }) {
  return (
    <svg
      className={cn('pointer-events-none absolute', className)}
      width="28"
      height="28"
      viewBox="0 0 28 28"
      aria-hidden
    >
      <path
        d="M14 2c2 6 5 9 12 11-7 2-10 5-12 13-2-8-5-11-12-13 7-2 10-5 12-11z"
        fill={amber ? 'var(--amber)' : 'var(--ink)'}
      />
    </svg>
  )
}

function Dots() {
  const spots: Array<Record<string, string>> = [
    { top: '6%', left: '18%' },
    { top: '14%', right: '12%' },
    { top: '38%', left: '4%' },
    { top: '42%', right: '6%' },
    { bottom: '22%', left: '10%' },
    { bottom: '16%', right: '14%' },
    { bottom: '8%', left: '28%' },
  ]
  return (
    <>
      {spots.map((pos, i) => (
        <span
          key={i}
          className="pointer-events-none absolute rounded-full"
          style={{
            ...pos,
            width: i === 1 ? 7 : i === 4 ? 5 : 4,
            height: i === 1 ? 7 : i === 4 ? 5 : 4,
            background: i === 1 ? 'var(--amber)' : 'var(--ink)',
            opacity: i === 1 ? 1 : 0.85,
          }}
          aria-hidden
        />
      ))}
    </>
  )
}

/** Fat shapes fill most of the 240 viewBox — bold, chunky, less empty padding */
function ExtrudedCross({ lag }: { lag: boolean }) {
  const path =
    'M88 18h64c14 0 24 10 24 24v22h22c14 0 24 10 24 24v64c0 14-10 24-24 24h-22v22c0 14-10 24-24 24H88c-14 0-24-10-24-24v-22H42c-14 0-24-10-24-24V88c0-14 10-24 24-24h22V42c0-14 10-24 24-24z'
  return (
    <svg width="100%" height="100%" viewBox="0 0 240 240" className="overflow-visible">
      <motion.path
        d={path}
        fill="var(--blue-deep)"
        transform="translate(10 10)"
        initial={lag ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.06 }}
      />
      <motion.path
        d={path}
        fill="var(--blue)"
        initial={lag ? { opacity: 0, scale: 0.92 } : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={spring}
      />
      <path
        d="M88 26h64c9 0 16 7 16 16v24h24c9 0 16 7 16 16v10H72v-10c0-9 7-16 16-16h24V42c0-9 7-16 16-16z"
        fill="var(--blue-light)"
        opacity="0.55"
      />
    </svg>
  )
}

function ExtrudedCalendar({ lag }: { lag: boolean }) {
  return (
    <svg width="100%" height="100%" viewBox="0 0 240 240" className="overflow-visible">
      <motion.g
        initial={lag ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.06 }}
      >
        <rect x="28" y="42" width="172" height="162" rx="28" fill="var(--blue-deep)" transform="translate(10 10)" />
      </motion.g>
      <motion.g initial={lag ? { scale: 0.9, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }} transition={spring}>
        <rect x="28" y="42" width="172" height="162" rx="28" fill="var(--blue)" />
        <rect x="28" y="42" width="172" height="44" rx="28" fill="var(--blue-light)" opacity="0.75" />
        <rect x="28" y="68" width="172" height="18" fill="var(--blue-light)" opacity="0.75" />
        <rect x="58" y="28" width="18" height="36" rx="9" fill="var(--blue-deep)" />
        <rect x="152" y="28" width="18" height="36" rx="9" fill="var(--blue-deep)" />
        {/* day cells hint */}
        <circle cx="68" cy="128" r="8" fill="white" opacity="0.25" />
        <circle cx="100" cy="128" r="8" fill="white" opacity="0.25" />
        <circle cx="132" cy="128" r="8" fill="white" opacity="0.25" />
        <circle cx="164" cy="128" r="8" fill="white" opacity="0.25" />
        <circle cx="68" cy="160" r="8" fill="white" opacity="0.25" />
        <circle cx="100" cy="160" r="10" fill="var(--amber)" />
        <path
          d="M72 152l22 22 52-58"
          fill="none"
          stroke="var(--amber)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>
    </svg>
  )
}

function ExtrudedSparkle({ lag }: { lag: boolean }) {
  const star =
    'M120 12c8 36 24 52 60 60-36 8-52 24-60 60-8-36-24-52-60-60 36-8 52-24 60-60z'
  const mini =
    'M52 48c2.5 10 7 14.5 17 17-10 2.5-14.5 7-17 17-2.5-10-7-14.5-17-17 10-2.5 14.5-7 17-17z'
  return (
    <svg width="100%" height="100%" viewBox="0 0 240 240" className="overflow-visible">
      <motion.path
        d={star}
        fill="var(--blue-deep)"
        transform="translate(10 10)"
        initial={lag ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.06 }}
      />
      <motion.path
        d={star}
        fill="var(--blue)"
        initial={lag ? { scale: 0.85, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring}
      />
      <path
        d="M120 28c5 26 16 36 42 42-22 4-32 14-36 32-3-16-10-24-26-28 18-3 28-16 20-46z"
        fill="var(--blue-light)"
        opacity="0.7"
      />
      {/* secondary mini sparkles wrapping the hero */}
      <motion.path
        d={mini}
        fill="var(--ink)"
        initial={lag ? { scale: 0, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 0.9 }}
        transition={{ ...spring, delay: 0.12 }}
      />
      <path
        d="M196 168c2 8 5.5 11.5 13.5 13.5-8 2-11.5 5.5-13.5 13.5-2-8-5.5-11.5-13.5-13.5 8-2 11.5-5.5 13.5-13.5z"
        fill="var(--amber)"
      />
      <circle cx="188" cy="64" r="12" fill="var(--amber)" />
      <circle cx="188" cy="64" r="5" fill="white" opacity="0.5" />
    </svg>
  )
}

function ExtrudedShield({ lag }: { lag: boolean }) {
  const shield =
    'M120 18c36 14 66 20 88 22v72c0 46-36 78-88 106-52-28-88-60-88-106V40c22-2 52-8 88-22z'
  return (
    <svg width="100%" height="100%" viewBox="0 0 240 240" className="overflow-visible">
      <motion.path
        d={shield}
        fill="var(--blue-deep)"
        transform="translate(10 10)"
        initial={lag ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ ...spring, delay: 0.06 }}
      />
      <motion.path
        d={shield}
        fill="var(--blue)"
        initial={lag ? { scale: 0.9, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={spring}
      />
      <path
        d="M120 34c28 12 52 16 72 18v28c-22-2-46-8-72-18-26 10-50 16-72 18V52c20-2 44-6 72-18z"
        fill="var(--blue-light)"
        opacity="0.55"
      />
      <path
        d="M86 118l26 26 48-54"
        fill="none"
        stroke="var(--amber)"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Cog({ className, slow, big }: { className?: string; slow?: boolean; big?: boolean }) {
  const reduce = useReducedMotion()
  const s = big ? 52 : 40
  return (
    <motion.svg
      width={s}
      height={s}
      viewBox="0 0 40 40"
      className={cn('pointer-events-none absolute', className)}
      animate={reduce || !slow ? undefined : { rotate: 360 }}
      transition={slow ? { duration: 28, repeat: Infinity, ease: 'linear' } : undefined}
      aria-hidden
    >
      <path
        d="M20 3.5l2.6 5 5.4.9-3.8 4 .8 5.4L20 16.6l-5.1 2.2.8-5.4-3.8-4 5.4-.9L20 3.5z"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="2"
        opacity="0.85"
      />
      <circle cx="20" cy="20" r="5.5" fill="none" stroke="var(--ink)" strokeWidth="2" opacity="0.85" />
      <path
        d="M20 25.5c1.4 2.8 3.2 4.2 6.5 4.8-2.6 1.2-4 2.8-4.8 6.2-1.2-2.8-2.8-4.2-6.2-4.8 2.8-.8 4.2-2.6 4.5-6.2z"
        fill="none"
        stroke="var(--ink)"
        strokeWidth="1.75"
        opacity="0.55"
        transform="translate(0 -2)"
      />
    </motion.svg>
  )
}

function Sticker({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'absolute z-[2] flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-[color:var(--card)] shadow-[var(--shadow-card)]',
        className
      )}
    >
      {children}
    </div>
  )
}

export function HeroSymbol({ variant, size = 'hero', className }: Props) {
  const reduce = useReducedMotion()
  const isMini = size === 'mini'
  const box = isMini
    ? 'h-16 w-16'
    : 'h-[min(72vw,340px)] w-[min(72vw,340px)] max-h-[360px] max-w-[360px]'

  const symbol =
    variant === 'cross' ? (
      <ExtrudedCross lag={!reduce && !isMini} />
    ) : variant === 'calendar' ? (
      <ExtrudedCalendar lag={!reduce && !isMini} />
    ) : variant === 'sparkle' ? (
      <ExtrudedSparkle lag={!reduce && !isMini} />
    ) : (
      <ExtrudedShield lag={!reduce && !isMini} />
    )

  if (isMini) {
    return (
      <div className={cn('relative flex items-center justify-center overflow-hidden', box, className)} aria-hidden>
        <div className="h-[150%] w-[150%] scale-[0.55]">{symbol}</div>
      </div>
    )
  }

  return (
    <motion.div
      className={cn('relative mx-auto flex items-center justify-center', box, className)}
      initial={reduce ? false : { scale: 0.85, rotate: -6, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={spring}
      aria-hidden
    >
      <motion.div
        className="relative flex h-full w-full items-center justify-center"
        animate={reduce ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <SelectionFrame draw={!reduce} />

        {/* wrapping ornaments — fill empty air around the symbol */}
        {variant === 'cross' ? (
          <>
            <Orbit className="-right-3 top-2" size={160} />
            <Orbit className="-left-8 bottom-6 scale-[0.65] opacity-60" size={110} />
            <DashedArc className="-left-2 top-4" />
            <MiniPlus className="left-[8%] top-[18%]" />
            <MiniPlus className="right-[10%] bottom-[24%]" />
            <Cog className="bottom-[12%] left-[6%]" slow />
          </>
        ) : null}

        {variant === 'calendar' ? (
          <>
            <Orbit className="-left-5 bottom-4 opacity-75" size={140} />
            <DashedArc className="right-0 top-2 rotate-12" />
            <Cog className="right-0 top-6" slow big />
            <Cog className="bottom-8 left-2 scale-90" slow />
            <MiniPlus className="right-[14%] bottom-[20%]" />
          </>
        ) : null}

        {variant === 'sparkle' ? (
          <>
            <Orbit className="-right-4 top-6" size={150} />
            <Orbit className="-left-6 bottom-10 scale-[0.7] opacity-55" size={120} />
            <MiniStar className="left-[6%] top-[20%]" />
            <MiniStar className="right-[8%] bottom-[18%]" amber />
            <DashedArc className="bottom-[8%] left-[4%] -rotate-12" />
            <Cog className="left-[4%] top-[40%] scale-75" slow />
          </>
        ) : null}

        {variant === 'shield' ? (
          <>
            <Orbit className="-left-3 top-2 opacity-75" size={150} />
            <DashedArc className="right-1 top-8" />
            <Cog className="right-1 top-10" slow big />
            <Cog className="bottom-10 left-1 scale-80" slow />
            <MiniPlus className="right-[12%] bottom-[22%]" />
            <MiniStar className="left-[10%] top-[28%]" amber />
          </>
        ) : null}

        <Dots />

        <div className="relative z-[1] h-[78%] w-[78%]">{symbol}</div>

        {variant === 'cross' ? (
          <Sticker className="-bottom-1 right-[12%]">
            <Location size={18} color="var(--blue)" variant="Bulk" />
          </Sticker>
        ) : null}
        {variant === 'calendar' ? (
          <Sticker className="bottom-1 left-[10%]">
            <TickCircle size={18} color="var(--ok)" variant="Bulk" />
          </Sticker>
        ) : null}
        {variant === 'sparkle' ? (
          <motion.div
            className="absolute -bottom-1 right-[14%]"
            animate={reduce ? undefined : { rotate: [0, 12, 0], y: [0, -4, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          >
            <Sticker className="relative">
              <Health size={18} color="var(--amber)" variant="Bulk" />
            </Sticker>
          </motion.div>
        ) : null}
        {variant === 'shield' ? (
          <Sticker className="right-[10%] top-[14%]">
            <TickCircle size={18} color="var(--blue)" variant="Bulk" />
          </Sticker>
        ) : null}
      </motion.div>
    </motion.div>
  )
}
