import type { ComponentType, ReactNode } from 'react'
import { Box1 } from 'iconsax-react'
import { cn } from '@/lib/cn'
import { Button } from './Button'
import { GlassCard } from './Card'

type IconProps = { size?: number | string; color?: string; variant?: 'Linear' | 'Outline' | 'TwoTone' | 'Bulk' | 'Bold' }

export function EmptyState({
  title,
  caption,
  actionLabel,
  onAction,
  icon: Icon = Box1,
  className,
}: {
  title: string
  caption: string
  actionLabel?: string
  onAction?: () => void
  icon?: ComponentType<IconProps>
  className?: string
}) {
  return (
    <GlassCard className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <div className="mb-5 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-grad-brand shadow-[var(--shadow-cta)]">
        <Icon size={32} color="#fff" variant="Bulk" />
      </div>
      <h3 className="text-h3 text-text-1">{title}</h3>
      <p className="mt-2 max-w-[280px] text-body">{caption}</p>
      {actionLabel && onAction ? (
        <Button className="mt-5" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </GlassCard>
  )
}

export function ErrorState({
  title = 'Xatolik yuz berdi',
  caption = 'Qayta urinib ko‘ring. Muammo davom etsa, keyinroq qayting.',
  onRetry,
  className,
}: {
  title?: string
  caption?: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-[20px] border border-[color:color-mix(in_srgb,var(--err)_25%,var(--border))] bg-err-bg p-5',
        className
      )}
    >
      <h3 className="text-h3 text-err">{title}</h3>
      <p className="mt-2 text-[14px] font-medium text-text-2">{caption}</p>
      {onRetry ? (
        <Button variant="danger" className="mt-4" onClick={onRetry}>
          Qayta urinish
        </Button>
      ) : null}
    </div>
  )
}

export function OfflineBanner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'sticky top-0 z-40 bg-warn-bg px-4 py-2 text-center text-[13px] font-bold text-[color:var(--warn)]',
        className
      )}
      role="status"
    >
      Internet yo‘q
    </div>
  )
}

export function SuccessHint({ children }: { children: ReactNode }) {
  return <p className="text-[13px] font-semibold text-ok">{children}</p>
}
