import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft2 } from 'iconsax-react'
import { GlassCard } from '@/components/ui'
import { cn } from '@/lib/cn'

/** Cover 220px + gradient + back + floating glass info overlapping by 40px. */
export function DetailCover({
  coverUrl,
  info,
  onBack,
  className,
}: {
  coverUrl: string
  info: ReactNode
  onBack?: () => void
  className?: string
}) {
  const navigate = useNavigate()
  return (
    <div className={cn('relative', className)}>
      <div className="relative h-[220px] w-full overflow-hidden bg-surface-muted">
        <img src={coverUrl} alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
        <button
          type="button"
          aria-label="Orqaga"
          onClick={onBack ?? (() => navigate(-1))}
          className="absolute left-4 top-[calc(12px+var(--safe-top))] flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/20 backdrop-blur-md sy-ring"
        >
          <ArrowLeft2 size={18} color="#fff" variant="Linear" />
        </button>
      </div>
      <div className="relative z-10 -mt-10 px-5">
        <GlassCard className="shadow-[var(--shadow-float)]">{info}</GlassCard>
      </div>
    </div>
  )
}

export function StickyCtaBar({
  left,
  children,
}: {
  left: ReactNode
  children: ReactNode
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--border-soft)] bg-[color:var(--surface-glass)] px-5 py-3 backdrop-blur-xl"
      style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 flex-1">{left}</div>
        <div className="shrink-0">{children}</div>
      </div>
    </div>
  )
}
