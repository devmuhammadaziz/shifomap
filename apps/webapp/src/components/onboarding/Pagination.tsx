import { cn } from '@/lib/cn'

type Props = {
  count: number
  index: number
  onSelect?: (i: number) => void
  className?: string
}

/** Dash pagination: active 18×4 bar, inactive 4×4 squares. */
export function Pagination({ count, index, onSelect, className }: Props) {
  return (
    <div className={cn('flex items-center gap-1.5', className)} role="tablist" aria-label="Slaydlar">
      {Array.from({ length: count }).map((_, i) => {
        const active = i === index
        return (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={`Slayd ${i + 1}`}
            onClick={() => onSelect?.(i)}
            className="flex min-h-11 min-w-11 items-center justify-center sy-ring"
          >
            <span
              className={cn(
                'block rounded-[2px] transition-all duration-300',
                active ? 'h-1 w-[18px] bg-[color:var(--ink)]' : 'h-1 w-1 bg-[color:var(--ink-3)]'
              )}
            />
          </button>
        )
      })}
    </div>
  )
}
