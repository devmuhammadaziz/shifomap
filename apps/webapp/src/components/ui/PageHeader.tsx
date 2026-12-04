import { useNavigate } from 'react-router-dom'
import { ArrowLeft2 } from 'iconsax-react'
import { cn } from '@/lib/cn'

/** Inner-flow sticky header: circular back + title. Used by detail/booking pages. */
export function PageHeader({
  title,
  onBack,
  right,
  align = 'left',
  className,
}: {
  title: string
  onBack?: () => void
  right?: React.ReactNode
  align?: 'left' | 'center'
  className?: string
}) {
  const navigate = useNavigate()
  const handleBack = onBack ?? (() => navigate(-1))

  return (
    <header
      className={cn(
        'sticky top-0 z-40 flex h-14 items-center gap-3 bg-[color:var(--surface-glass)] px-4 backdrop-blur-xl',
        className
      )}
      style={{ paddingTop: 'var(--safe-top)' }}
    >
      <button
        type="button"
        aria-label="Orqaga"
        onClick={handleBack}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface shadow-[var(--shadow-card)] sy-ring"
      >
        <ArrowLeft2 size={18} color="var(--text-1)" variant="Linear" />
      </button>

      <h1
        className={cn(
          'min-w-0 flex-1 truncate text-[20px] font-extrabold tracking-tight text-text-1',
          align === 'center' && 'pr-10 text-center'
        )}
      >
        {title}
      </h1>

      {right ? <div className="shrink-0">{right}</div> : null}
    </header>
  )
}
