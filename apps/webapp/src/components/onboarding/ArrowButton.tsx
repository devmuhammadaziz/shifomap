import { motion } from 'framer-motion'
import { ArrowRight2 } from 'iconsax-react'
import { cn } from '@/lib/cn'

type Props = {
  onClick: () => void
  /** Last slide — morphs into blue "Boshlash" pill */
  finish?: boolean
  finishLabel?: string
  className?: string
  'aria-label'?: string
}

export function ArrowButton({
  onClick,
  finish = false,
  finishLabel = 'Boshlash',
  className,
  'aria-label': ariaLabel,
}: Props) {
  return (
    <motion.button
      type="button"
      layout
      onClick={onClick}
      aria-label={ariaLabel || (finish ? finishLabel : 'Keyingi')}
      className={cn(
        'inline-flex min-h-11 items-center justify-center transition duration-150 sy-ring',
        finish
          ? 'h-11 rounded-full bg-[color:var(--blue)] px-6 text-[15px] font-semibold text-white shadow-[0_6px_0_var(--blue-deep)] active:translate-y-0.5 active:shadow-none'
          : 'h-10 w-10 rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent text-[color:var(--ink)] active:scale-94 active:border-[color:var(--blue)] active:bg-[color:var(--blue)] active:text-white',
        className
      )}
      whileTap={{ scale: finish ? 0.98 : 0.94 }}
      transition={{ duration: 0.15 }}
    >
      {finish ? (
        <span className="inline-flex items-center gap-2">
          {finishLabel}
          <ArrowRight2 size={18} color="#fff" variant="Linear" />
        </span>
      ) : (
        <ArrowRight2 size={18} color="currentColor" variant="Linear" />
      )}
    </motion.button>
  )
}
