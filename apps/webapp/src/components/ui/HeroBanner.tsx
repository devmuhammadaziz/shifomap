import type { ComponentType, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type IconProps = { size?: number | string; color?: string; variant?: 'Linear' | 'Outline' | 'TwoTone' | 'Bulk' | 'Bold' }

export function HeroBanner({
  overline,
  title,
  caption,
  cta,
  icon: Icon,
  className,
}: {
  overline: string
  title: string
  caption: string
  cta?: ReactNode
  icon?: ComponentType<IconProps>
  className?: string
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[28px] bg-grad-brand p-6 text-white shadow-[var(--shadow-float)]',
        className
      )}
    >
      <div className="relative z-10 max-w-[70%]">
        <p className="text-overline text-white/70">{overline}</p>
        <h2 className="mt-2 text-[24px] font-extrabold leading-tight tracking-tight">{title}</h2>
        <p className="mt-2 text-[14px] font-medium leading-relaxed text-white/80">{caption}</p>
        {cta ? <div className="mt-4">{cta}</div> : null}
      </div>
      {Icon ? (
        <div
          className="absolute -right-2 top-1/2 flex h-24 w-24 -translate-y-1/2 items-center justify-center rounded-full bg-white/15"
          aria-hidden
        >
          <Icon size={40} color="#fff" variant="Bulk" />
        </div>
      ) : null}
    </div>
  )
}
