import type { ReactNode } from 'react'
import { ArrowRight2 } from 'iconsax-react'
import { cn } from '@/lib/cn'

export function ListRow({
  left,
  title,
  caption,
  right,
  onClick,
  showChevron = true,
  className,
}: {
  left?: ReactNode
  title: string
  caption?: string
  right?: ReactNode
  onClick?: () => void
  showChevron?: boolean
  className?: string
}) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-muted/60 active:bg-surface-muted sy-ring',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {left}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold text-text-1">{title}</p>
        {caption ? <p className="mt-0.5 truncate text-[13px] font-medium text-text-3">{caption}</p> : null}
      </div>
      {right}
      {showChevron && onClick && !right ? (
        <ArrowRight2 size={16} color="var(--text-3)" variant="Linear" />
      ) : null}
    </Comp>
  )
}

export function ListDivider() {
  return <div className="ml-4 h-px bg-border" />
}
