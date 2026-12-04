import type { HTMLAttributes, PropsWithChildren } from 'react'
import { cn } from '@/lib/cn'

type CardProps = PropsWithChildren<
  HTMLAttributes<HTMLDivElement> & {
    variant?: 'default' | 'glass'
    pressable?: boolean
  }
>

export function Card({
  children,
  className,
  variant = 'default',
  pressable = false,
  ...rest
}: CardProps) {
  return (
    <div
      className={cn(
        'rounded-[20px] border p-4',
        variant === 'glass'
          ? 'border-[color:var(--border-soft)] bg-[color:var(--surface-glass)] shadow-[var(--shadow-float)] backdrop-blur-xl'
          : 'border-border bg-surface shadow-[var(--shadow-card)] md:transition-all md:duration-200 md:hover:-translate-y-0.5 md:hover:shadow-[var(--shadow-float)]',
        pressable && 'active:scale-[0.98] transition-transform duration-120',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function GlassCard(props: Omit<CardProps, 'variant'>) {
  return <Card variant="glass" {...props} />
}
