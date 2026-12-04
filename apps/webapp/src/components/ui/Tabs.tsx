import { motion } from 'framer-motion'
import { cn } from '@/lib/cn'

export function UnderlineTabs({
  items,
  value,
  onChange,
  className,
}: {
  items: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
  className?: string
}) {
  return (
    <div className={cn('relative flex gap-4 border-b border-border', className)} role="tablist">
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative pb-3 text-[14px] font-semibold transition sy-ring',
              active ? 'text-brand-700' : 'text-text-3 hover:text-text-2'
            )}
          >
            {item.label}
            {active ? (
              <motion.span
                layoutId="underline-tab"
                className="absolute inset-x-0 -bottom-px h-0.5 bg-brand-600"
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              />
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

export function SegmentedControl({
  items,
  value,
  onChange,
  className,
}: {
  items: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
  className?: string
}) {
  return (
    <div
      className={cn('relative flex rounded-full bg-surface-muted p-1', className)}
      role="tablist"
    >
      {items.map((item) => {
        const active = item.id === value
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative z-10 min-h-11 flex-1 rounded-full px-3 text-[13px] font-bold transition sy-ring',
              active ? 'text-text-1' : 'text-text-3'
            )}
          >
            {active ? (
              <motion.span
                layoutId="segment-thumb"
                className="absolute inset-0 -z-10 rounded-full bg-surface shadow-[var(--shadow-card)]"
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              />
            ) : null}
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
