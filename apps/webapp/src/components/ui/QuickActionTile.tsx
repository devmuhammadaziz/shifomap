import type { ComponentType } from 'react'
import { cn } from '@/lib/cn'
import { IconTile } from './IconTile'

type IconProps = { size?: number | string; color?: string; variant?: 'Linear' | 'Outline' | 'TwoTone' | 'Bulk' | 'Bold' }

type Tone = 'brand' | 'ai' | 'reminder' | 'quiz' | 'ok' | 'danger'

export function QuickActionTile({
  title,
  caption,
  icon,
  tone = 'brand',
  onClick,
  className,
}: {
  title: string
  caption: string
  icon: ComponentType<IconProps>
  tone?: Tone
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-[44px] flex-col items-start gap-3 rounded-[20px] border border-border bg-surface p-4 text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring',
        className
      )}
    >
      <IconTile icon={icon} tone={tone} size={44} />
      <div>
        <p className="text-[15px] font-bold text-text-1">{title}</p>
        <p className="mt-1 text-[13px] font-medium text-text-3">{caption}</p>
      </div>
    </button>
  )
}
